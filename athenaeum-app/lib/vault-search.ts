import { resourceFormats } from "@/lib/resource-formats";
import { uploadSubjectId as readSubjectId } from "@/lib/upload-subject";

export const minSemanticQueryLength = 3;
export const maxSemanticQueryLength = 320;
export type VaultFallback = "unavailable" | "no_semantic_matches";

export function normalizeSearchQuery(query: string) {
  return query.normalize("NFKC").trim().replace(/\s+/g, " ");
}

export function readSemanticSearch(input: unknown) {
  if (!input || typeof input !== "object" || Array.isArray(input))
    return { error: "Send a search query as a JSON object." } as const;

  const data = input as Record<string, unknown>;
  const query = typeof data.query === "string" ? normalizeSearchQuery(data.query) : "";
  if (query.length < minSemanticQueryLength || query.length > maxSemanticQueryLength)
    return { error: `Enter ${minSemanticQueryLength} to ${maxSemanticQueryLength} characters to search by meaning.` } as const;

  const subjectId = typeof data.subject_id === "string" ? readSubjectId(data.subject_id) : "";
  if (data.subject_id != null && data.subject_id !== "" && !subjectId)
    return { error: "Choose a valid subject filter." } as const;

  const format = resourceFormats.find(([value]) => value === data.resource_type)?.[0];
  if (data.resource_type != null && data.resource_type !== "" && !format)
    return { error: "Choose a supported resource format." } as const;

  return { query, subject_id: subjectId || null, resource_type: format ?? null } as const;
}
