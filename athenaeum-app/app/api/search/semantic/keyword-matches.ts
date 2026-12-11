import type { createServiceClient } from "@/lib/supabase/server";

const maximumResults = 20;

export async function keywordMatches(
  client: ReturnType<typeof createServiceClient>,
  { query, subject_id, resource_type }: { query: string; subject_id: string | null; resource_type: string | null },
  signal: AbortSignal,
) {
  const baseQuery = () => {
    let matches = client.from("resources")
      .select("*, subjects(id, name, code), profiles!uploader_id(id, full_name, role)")
      .eq("status", "ready")
      .order("created_at", { ascending: false })
      .order("id")
      .limit(maximumResults)
      .abortSignal(signal);
    if (subject_id) matches = matches.eq("subject_id", subject_id);
    if (resource_type) matches = matches.eq("resource_type", resource_type);
    return matches;
  };

  // PostgREST treats an asterisk as a LIKE wildcard. Check those matches below.
  const pattern = `%${query.replace(/[\\%_]/g, "\\$&").replace(/\*/g, "_")}%`;
  const responses = await Promise.all([
    baseQuery().ilike("title", pattern),
    baseQuery().ilike("ai_summary", pattern),
    baseQuery().filter("ai_tags", "cs", `{${JSON.stringify(query)}}`),
  ]);
  if (responses.every(({ error }) => error)) throw new Error("Keyword search failed.");

  const term = query.toLowerCase();
  const resources = new Map();
  for (const response of responses) {
    for (const resource of response.data ?? []) {
      if (query.includes("*") && ![resource.title, resource.ai_summary, ...(resource.ai_tags ?? [])]
          .some((field) => typeof field === "string" && field.toLowerCase().includes(term))) continue;
      if (!resources.has(resource.id)) resources.set(resource.id, resource);
    }
  }
  return [...resources.values()].slice(0, maximumResults);
}
