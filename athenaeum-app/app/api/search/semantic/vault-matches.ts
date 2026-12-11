import type { createServiceClient } from "@/lib/supabase/server";

type Candidate = { resource_id: string; similarity: number; matched_excerpt?: string; content?: string };

export async function vaultMatches(
  client: ReturnType<typeof createServiceClient>,
  vector: number[],
  subjectId: string | null,
  format: string | null,
  signal: AbortSignal,
) {
  const result = await client.rpc("search_vault_resources", {
    query_embedding: vector,
    filter_subject_id: subjectId,
    filter_resource_type: format,
  }).abortSignal(signal);
  const response = result.error?.code === "PGRST202" || result.error?.code === "42883"
    ? await client.rpc("match_resource_chunks", {
        query_embedding: vector,
        match_threshold: 0.45,
        match_count: 100,
        filter_subject_id: subjectId,
      }).abortSignal(signal)
    : result;
  if (response.error) throw new Error("Vault vector lookup failed.");

  const byResource = new Map<string, Candidate>();
  for (const match of (response.data ?? []) as Candidate[]) {
    if (typeof match.resource_id !== "string" || !Number.isFinite(match.similarity)) continue;
    const previous = byResource.get(match.resource_id);
    if (!previous || previous.similarity < match.similarity) byResource.set(match.resource_id, match);
  }
  if (byResource.size === 0) return [];

  let matches = client.from("resources")
    .select("*, subjects(id, name, code), profiles!uploader_id(id, full_name, role)")
    .in("id", [...byResource.keys()])
    .eq("status", "ready");
  if (subjectId) matches = matches.eq("subject_id", subjectId);
  if (format) matches = matches.eq("resource_type", format);
  const { data, error } = await matches.abortSignal(signal);
  if (error) throw new Error("Vault resources could not be read.");

  const resources = new Map((data ?? []).map((resource) => [resource.id, resource]));
  return [...byResource.values()]
    .sort((a, b) => b.similarity - a.similarity || a.resource_id.localeCompare(b.resource_id))
    .flatMap((match) => {
      const resource = resources.get(match.resource_id);
      if (!resource) return [];
      const excerpt = match.matched_excerpt ?? match.content;
      return [{
        ...resource,
        similarity: Math.max(-1, Math.min(1, match.similarity)),
        match_excerpt: typeof excerpt === "string" ? excerpt.trim().replace(/\s+/g, " ").slice(0, 360) : "",
      }];
    })
    .slice(0, 20);
}
