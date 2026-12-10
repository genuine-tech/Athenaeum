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
    } = await request.json();
    if (typeof message !== "string" || !message.trim()) {
      return NextResponse.json(
        { error: "Message is required" },
        { status: 400 },
      );
    }
    const effectiveSubjectId =
      subject_id && subject_id !== "all" ? subject_id : null;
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

    let answer: string;
    let citedResourceIds: string[] = [];

    try {
      // Step 1: Embed the question
      const queryEmbedding = await embedText(message);

      // Step 2: Retrieve top-k chunks (subject-scoped)
      const { data: chunks, error: searchError } = await supabase.rpc(
        "match_resource_chunks",
        {
          query_embedding: queryEmbedding,
          match_threshold: 0.3,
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
      const { data: resources } = await supabase
        .from("resources")
        .select("id, title")
        .in("id", resourceIds.length > 0 ? resourceIds : ["none"]);

      const resourceMap = new Map(
        (resources || []).map((r) => [r.id, r.title]),
      );

      const contextChunks = (chunks || []).map(
        (c: { content: string; resource_id: string }) => ({
          content: c.content,
          resourceId: c.resource_id,
          resourceTitle: resourceMap.get(c.resource_id) || "Unknown Resource",
        }),
      );

      // Step 3: Generate grounded answer
      const result = await generateAnswer(
        message,
        contextChunks,
        conversationHistory,
      );
      answer = result.answer;
      citedResourceIds = result.citedResourceIds;
    } catch (aiError) {
      console.error("RAG pipeline failed:", aiError);

      // Fallback: keyword search + honest notice (§22)
      let query = supabase
        .from("resources")
        .select("id, title, ai_summary")
        .eq("status", "ready");

      if (effectiveSubjectId) {
        query = query.eq("subject_id", effectiveSubjectId);
      }

      const { data: keywordResults } = await query
        .or(`title.ilike.%${message}%,ai_summary.ilike.%${message}%`)
        .limit(5);

      if (keywordResults && keywordResults.length > 0) {
        answer = `⚠️ AI grounding is temporarily unavailable — showing keyword matches:\n\n${keywordResults
          .map(
            (r) =>
              `• **${r.title}**: ${r.ai_summary || "No summary available"}`,
          )
          .join("\n")}`;
        citedResourceIds = keywordResults.map((r) => r.id);
      } else {
        answer =
          "I couldn't find any relevant resources for this question. The AI grounding service is temporarily unavailable. Please try again later.";
      }
    }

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
