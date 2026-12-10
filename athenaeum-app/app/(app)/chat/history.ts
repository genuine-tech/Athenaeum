import { createClient } from "@/lib/supabase/client";
import type { Turn } from "./Answer";

export type Listing = {
  id: string;
  title: string;
  subject: string;
  updated: string;
};
export type Saved = Listing & { turns: Turn[] };
const key = "athenaeum:guest-chats:v1";
export function guests(): Saved[] {
  const rows = JSON.parse(sessionStorage.getItem(key) || "[]");
  return Array.isArray(rows) ? rows : [];
}
export async function saveGuest(chat: Saved) {
  sessionStorage.setItem(
    key,
    JSON.stringify([chat, ...guests().filter((row) => row.id !== chat.id)]),
  );
}
export async function authHeaders(
  userId?: string,
): Promise<Record<string, string>> {
  if (!userId) return {};
  const {
    data: { session },
  } = await createClient().auth.getSession();
  if (!session || session.user.id !== userId) throw Error("Account changed");
  return { Authorization: "Bearer " + session.access_token };
}
export async function removeChat(id: string, userId?: string) {
  if (!userId) {
    sessionStorage.setItem(
      key,
      JSON.stringify(guests().filter((row) => row.id !== id)),
    );
    return;
  }
  const res = await fetch("/api/chat?session=" + encodeURIComponent(id), {
    method: "DELETE",
    headers: await authHeaders(userId),
  });
  if (!res.ok) throw Error("Delete failed");
}
export async function listChats(userId?: string): Promise<Listing[]> {
  if (!userId) return guests();
  const db = createClient();
  const rows: Listing[] = [];
  for (let offset = 0; ; offset += 100) {
    const { data, error } = await db
      .from("chat_sessions")
      .select(
        "id,subject_id,created_at,first:chat_messages(content),latest:chat_messages(created_at)",
      )
      .eq("user_id", userId)
      .eq("first.role", "user")
      .order("created_at", { ascending: false })
      .order("id")
      .order("created_at", { referencedTable: "first" })
      .limit(1, { referencedTable: "first" })
      .order("created_at", { ascending: false, referencedTable: "latest" })
      .limit(1, { referencedTable: "latest" })
      .range(offset, offset + 99);
    if (error) throw error;
    for (const row of data)
      if (row.first[0])
        rows.push({
          id: row.id,
          title: row.first[0].content,
          subject: row.subject_id || "",
          updated: row.latest[0]?.created_at || row.created_at,
        });
    if (data.length < 100) return rows;
  }
}
export async function restore(row: Listing, userId?: string): Promise<Saved> {
  if (!userId) {
    const chat = guests().find((item) => item.id === row.id);
    if (!chat) throw Error("Missing chat");
    return chat;
  }
  const db = createClient();
  const turns: Turn[] = [];
  const ids = new Set<string>();
  for (let offset = 0; ; offset += 200) {
    const { data, error } = await db
      .from("chat_messages")
      .select("id,role,content,cited_resource_ids,chat_sessions!inner(user_id)")
      .eq("session_id", row.id)
      .eq("chat_sessions.user_id", userId)
      .order("created_at")
      .order("id")
      .range(offset, offset + 199);
    if (error) throw error;
    for (const line of data) {
      if (line.role === "user")
        turns.push({
          id: line.id,
          question: line.content,
          subject: row.subject,
          sources: [],
          error: "No answer was saved.",
        });
      else {
        const turn = turns.at(-1);
        if (!turn || turn.answer) continue;
        turn.answer = line.content;
        delete turn.error;
        const citations: string[] = line.cited_resource_ids || [];
        turn.sources = citations.map((id, i) => {
          ids.add(id);
          return { id, title: "Library resource " + (i + 1) };
        });
      }
    }
    if (data.length < 200) break;
  }
  if (!turns.length) throw Error("Missing chat");
  if (ids.size) {
    const { data } = await db
      .from("resources")
      .select("id,title")
      .in("id", [...ids]);
    const titles = new Map(data?.map((r) => [r.id, r.title]));
    for (const turn of turns)
      for (const source of turn.sources)
        source.title = titles.get(source.id) || source.title;
  }
  return { ...row, turns };
}
