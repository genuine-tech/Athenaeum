import { messageLimit } from "@/lib/chat-presentation";
import { GeminiOperationError } from "@/lib/ai/gemini-errors";
import { keywordMatches } from "../search/semantic/keyword-matches";
import type { Evidence, Passage } from "@/lib/ai/tutor-evidence";
import { uploadSubjectId } from "@/lib/upload-subject";
import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { embedText, generateAnswer } from "@/lib/ai/gemini";

// F-06: Ask Athenaeum — Grounded RAG Chat
// POST — Embed question → retrieve top-k → grounded generate → cited answer
export async function POST(request: NextRequest) {
  const supabase = createServiceClient();

  try {
    const {
      session_id,
      subject_id,
      message,
      history: guestHistory,
    } = (await request.json().catch(() => null)) ?? {};
    if (typeof message !== "string" || !message.trim()) {
      return NextResponse.json(
        { error: "Message is required" },
        { status: 400 },
      );
    }
    if (message.length > messageLimit) {
      return NextResponse.json({ error: "Questions can contain up to 4,000 characters." }, { status: 400 });
    }
    const effectiveSubjectId = subject_id === "all" || subject_id === "" ? null : subject_id ?? null;
    for (const id of [session_id, effectiveSubjectId]) {
      if (id != null && (typeof id !== "string" || !uploadSubjectId(id) || id.trim() !== id)) {
        return NextResponse.json({ error: "Invalid session or subject." }, { status: 400 });
      }
    }
    const authorization = request.headers.get("authorization");
    let userId: string | null = null;
    if (authorization) {
      const token = authorization.match(/^Bearer (.+)$/i)?.[1];
      const user = token
        ? (await supabase.auth.getUser(token)).data.user
        : null;
      if (!user)
        return NextResponse.json(
          { error: "Please sign in again" },
          { status: 401 },
        );
      userId = user.id;
    }
    let sessionId: string | null = session_id || null;
    type Line = { role: string; content: string };
    let conversationHistory: Line[] = [];
    if (sessionId) {
      if (!userId)
        return NextResponse.json(
          { error: "Sign in to resume this chat" },
          { status: 401 },
        );
      const { data: owned, error } = await supabase
        .from("chat_sessions")
        .select("id")
        .eq("id", sessionId)
        .eq("user_id", userId)
        .maybeSingle();
      if (error) throw error;
      if (!owned)
        return NextResponse.json(
          { error: "Chat unavailable" },
          { status: 404 },
        );
      const { data: recent, error: readError } = await supabase
        .from("chat_messages")
        .select("role,content")
        .eq("session_id", sessionId)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(8);
      if (readError) throw readError;
      conversationHistory = (recent || []).reverse();
    } else if (!userId && Array.isArray(guestHistory)) {
      conversationHistory = guestHistory
        .slice(-8)
        .filter(
          (m) =>
            ["user", "assistant"].includes(m?.role) &&
            typeof m.content === "string",
        )
        .map(({ role, content }) => ({
          role,
          content: content.slice(0, 16000),
        }));
    }

    let mode: "grounded" | "no_evidence" | "related" | "unavailable" = "grounded";
    let answer: string;
    let evidence: Evidence[] = [];
    const contextChunks: Passage[] = [];
    let citedResourceIds: string[] = [];
    const sourceTitles = new Map<string, string>();

    try {
      // Step 1: Embed the question
      const queryEmbedding = await embedText(message, request.signal);

      // Step 2: Retrieve top-k chunks (subject-scoped)
      const { data: chunks, error: searchError } = await supabase.rpc(
        "match_resource_chunks",
        {
          query_embedding: queryEmbedding,
          match_threshold: 0.45,
          match_count: 8,
          filter_subject_id: effectiveSubjectId,
        },
      );

      if (searchError) throw searchError;

      // Get resource titles for context
      const resourceIds = [
        ...new Set(
          (chunks || []).map((c: { resource_id: string }) => c.resource_id),
        ),
      ];
      if (resourceIds.length) {
        let lookup = supabase.from("resources").select("id,title")
          .in("id", resourceIds).eq("status", "ready");
        if (effectiveSubjectId) lookup = lookup.eq("subject_id", effectiveSubjectId);
        const { data: resources, error } = await lookup.abortSignal(request.signal);
        if (error) throw error;
        const titles = new Map(resources?.map(r => [r.id, r.title]));
        for (const chunk of chunks ?? []) {
          const title = titles.get(chunk.resource_id);
          if (typeof title === "string" && chunk.content?.trim()) {
            sourceTitles.set(chunk.resource_id, title);
            contextChunks.push({ resourceTitle: title, resourceId: chunk.resource_id, content: chunk.content });
          }
        }
      }

      // Step 3: Generate grounded answer
      const result = await generateAnswer(
        message,
        contextChunks,
        conversationHistory,
        request.signal,
      );
      evidence = result.evidence;
      answer = result.answer;
      citedResourceIds = result.citedResourceIds;
      if (!evidence.length) mode = "no_evidence";
    } catch (error) {
      if (request.signal.aborted) return new NextResponse(null, { status: 499 });
      console.warn("Tutor verification failed", error instanceof GeminiOperationError ? error.failure : "retrieval unavailable");
      if (!sourceTitles.size && message.trim().length <= 160) {
        const matches = await keywordMatches(supabase, {
          query: message.trim(), subject_id: effectiveSubjectId, resource_type: null,
        }, request.signal).catch(() => []);
        for (const row of matches) sourceTitles.set(row.id, row.title);
      }

      // Label retrieval separately so a provider outage never looks like a verified answer.
      const links = [...sourceTitles].slice(0, 3);
      mode = links.length ? "related" : "unavailable";
      answer = "I couldn't verify an answer right now. Please try again later.";
      if (links.length) {
        answer += "\n\nRelated materials to check directly\n\n" + links.map(([id, title]) =>
          "- " + title.replace(/[[\]<>*_~`\\]/g, " ").replace(/\s+/g, " ").trim()
          + " [Source: " + id + "]").join("\n");
        citedResourceIds = links.map(([id]) => id);
      }
    }

    if (request.signal.aborted) return new NextResponse(null, { status: 499 });
    // Guests keep their transcript in the browser. Never attach it to an account.
    if (userId) {
      if (!sessionId) {
        const { data, error } = await supabase
          .from("chat_sessions")
          .insert({ user_id: userId, subject_id: effectiveSubjectId })
          .select("id")
          .single();
        if (error) throw error;
        sessionId = data.id;
      } else {
        const { error } = await supabase
          .from("chat_sessions")
          .update({ subject_id: effectiveSubjectId })
          .eq("id", sessionId)
          .eq("user_id", userId);
        if (error) throw error;
      }
      // Store both sides together, with distinct timestamps for chronological reads.
      const now = Date.now();
      const { error } = await supabase.from("chat_messages").insert([
        {
          session_id: sessionId,
          role: "user",
          content: message,
          created_at: new Date(now).toISOString(),
        },
        {
          session_id: sessionId,
          role: "assistant",
          content: answer,
          cited_resource_ids: citedResourceIds,
          created_at: new Date(now + 1).toISOString(),
        },
      ]);
      if (error) throw error;
    }

    return NextResponse.json({
      session_id: sessionId,
      mode,
      evidence,
      source_titles: Object.fromEntries(citedResourceIds.map(id => [id, sourceTitles.get(id)])),
      answer,
      cited_resource_ids: citedResourceIds,
    });
  } catch (error) {
    console.error("Chat error:", error);
    return NextResponse.json({ error: "Chat failed" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("session");
  const token = request.headers
    .get("authorization")
    ?.match(/^Bearer (.+)$/i)?.[1];
  if (!token)
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  if (!id)
    return NextResponse.json({ error: "Missing session" }, { status: 400 });
  try {
    const db = createServiceClient();
    const {
      data: { user },
    } = await db.auth.getUser(token);
    if (!user)
      return NextResponse.json({ error: "Sign in required" }, { status: 401 });
    const { data, error } = await db
      .from("chat_sessions")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id)
      .select("id")
      .maybeSingle();
    if (error) throw error;
    if (!data)
      return NextResponse.json({ error: "Chat unavailable" }, { status: 404 });
    return NextResponse.json({ deleted: true });
  } catch {
    return NextResponse.json(
      { error: "Could not delete chat" },
      { status: 500 },
    );
  }
}
