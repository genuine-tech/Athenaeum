import { readVaultSort } from "@/lib/vault-sort";
import { resourceFormats } from "@/lib/resource-formats";
import { uploadSubjectId } from "@/lib/upload-subject";
import {
  maxSemanticQueryLength,
  minSemanticQueryLength,
  normalizeSearchQuery,
} from "@/lib/vault-search";

type Params = Pick<URLSearchParams, "get">;
export type VaultView = "grid" | "table" | "constellation";

export function readVaultView(params: Params): VaultView {
  const value = params.get("view");
  return value === "table" || value === "constellation" ? value : "grid";
}

export function readVaultFilters(params: Params) {
  const search = params.get("search") || "";
  const length = normalizeSearchQuery(search).length;
  return {
    search,
    subject: uploadSubjectId(params.get("subject")),
    type: resourceFormats.find(([key]) => key === params.get("type"))?.[0] || "",
    ai: params.get("mode") === "ai" && length >= minSemanticQueryLength && length <= maxSemanticQueryLength,
  };
}

export function vaultQuery(params: Params) {
  const { search, subject, type, ai } = readVaultFilters(params);
  const view = readVaultView(params);
  const query = new URLSearchParams();
  if (search.trim()) query.set("search", search);
  if (subject) query.set("subject", subject);
  if (type) query.set("type", type);
  if (ai) query.set("mode", "ai");
  if (view !== "grid") query.set("view", view);
  const sort = readVaultSort(params);
  if (sort !== "default") query.set("sort", sort);
  return query;
}

export function vaultHref(params: Params) {
  const query = vaultQuery(params).toString();
  return query ? `/browse?${query}` : "/browse";
}

export function resourceHref(id: string, context?: Params, document = false) {
  const path = `/resources/${encodeURIComponent(id)}`;
  const params = context ? vaultQuery(context) : new URLSearchParams();
  if (document) params.set("tab", "document");
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}
