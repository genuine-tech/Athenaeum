"use client";
import React, { useState, useEffect } from "react";
import { ThumbsUp, MessageSquare, ExternalLink } from "lucide-react";
import { Discovery, useFilters } from "./Discovery";
import { ResourceGrid } from "./ResourceGrid";
import type { Resource } from "./resource";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import resultStyles from "./cards.module.css";
import type { VaultFallback } from "@/lib/vault-search";
import { readVaultFilters, readVaultView, resourceHref, type VaultView } from "@/lib/vault-navigation";
const ResourceConstellation = dynamic(
  () => import("@/components/3d/ResourceConstellation"),
  { ssr: false, loading: () => <p role="status">Opening constellation…</p> },
);

const typeLabels: Record<string, { label: string; color: string }> = {
  notes: { label: "Notes", color: "#3B82F6" },
  question_paper: { label: "Question Paper", color: "#8B5CF6" },
  syllabus: { label: "Syllabus", color: "#10B981" },
  ppt: { label: "PPT", color: "#F59E0B" },
  assignment: { label: "Assignment", color: "#EF4444" },
  reference: { label: "Reference", color: "#06B6D4" },
  other: { label: "Other", color: "#64748B" },
};

export default function BrowsePage() {
  return (
    <React.Suspense fallback={<p role="status">Opening the Vault…</p>}>
      <Vault />
    </React.Suspense>
  );
}

type Result = {
  key: string;
  items: Resource[];
  failed: boolean;
  fallback: VaultFallback | null;
};
function Vault() {
  const params = useSearchParams();
  const [filters, update] = useFilters(readVaultFilters(params));
  const viewMode = readVaultView(params);
  function setViewMode(view: VaultView) {
    const url = new URL(location.href);
    if (view === "grid") url.searchParams.delete("view");
    else url.searchParams.set("view", view);
    window.history.replaceState(null, "", url);
  }
  const [attempt, retry] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const { subject, type, ai } = filters;
  const search = filters.search.trim();
  const key = JSON.stringify([search, subject, type, ai, attempt]);
  const current = result?.key === key ? result : null;
  const loading = !current;
  const resources = current?.items ?? [];
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      try {
        const query = new URLSearchParams();
        if (search) query.set("search", search);
        if (subject) query.set("subject_id", subject);
        if (type) query.set("resource_type", type);
        const response = ai
          ? await fetch("/api/search/semantic", {
              method: "POST",
              signal,
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                query: search,
                subject_id: subject || undefined,
                resource_type: type || undefined,
              }),
            })
          : await fetch("/api/resources?" + query, { signal });
        if (!response.ok) throw Error();
        const data = await response.json();
        const items = ai ? data.results : data.resources;
        if (!Array.isArray(items)) throw Error();
        if (!signal.aborted)
          setResult({ key, items, failed: false, fallback: data.fallback
            ? data.fallback_reason === "no_semantic_matches" ? "no_semantic_matches" : "unavailable"
            : null });
      } catch {
        if (!signal.aborted)
          setResult({ key, items: [], failed: true, fallback: null });
      }
    }
    const timer = setTimeout(load, search && !ai ? 240 : 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key, search, subject, type, ai]);
  return (
    <div className="max-w-[1180px] mx-auto">
      <Discovery
        filters={filters}
        update={update}
        view={viewMode}
        setView={setViewMode}
        count={resources.length}
        loading={loading}
        failed={!!current?.failed}
        fallback={current?.fallback ?? null}
        retry={() => retry((n) => n + 1)}
        reset={() => update({ search: "", subject: "", type: "", ai: false })}
        filtered={!!(search || type || subject)}
      />
      {loading ? (
        <div
          aria-hidden="true"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
        >
          {[1, 2, 3].map((i) => (
            <div key={i} className="skeleton h-80 rounded-2xl" />
          ))}
        </div>
      ) : !resources.length ? null : viewMode === "constellation" ? (
        <ResourceConstellation resources={resources} openResource={(id) => resourceHref(id, params)} />
      ) : viewMode === "table" ? (
        /* High-Density Academic Table */
        <div className="glass-panel overflow-hidden">
          <div className="overflow-x-auto">
            <table className="academic-table">
              <thead>
                <tr>
                  <th>Resource Title</th>
                  <th>Subject</th>
                  <th>Category</th>
                  <th>Freshness</th>
                  <th>Upvotes</th>
                  <th>Date Added</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {resources.map((resource) => (
                  <tr key={resource.id} className="group">
                    <td>
                      <Link
                        href={resourceHref(resource.id, params)}
                        className={resultStyles.tableTitle}
                      >
                        {resource.title}
                      </Link>
                      {resource.match_excerpt ? (
                        <p className={resultStyles.tableMatch}>
                          <strong>Matching passage</strong> {resource.match_excerpt}
                        </p>
                      ) : resource.ai_summary && (
                        <p className={resultStyles.tableSummary}>{resource.ai_summary}</p>
                      )}
                    </td>
                    <td>
                      <span className="text-xs text-slate-300">
                        {resource.subjects?.name || "Uncategorized"}
                      </span>
                    </td>
                    <td>
                      <span
                        className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full uppercase tracking-wider whitespace-nowrap"
                        style={{
                          background: `${typeLabels[resource.resource_type]?.color || "#64748B"}20`,
                          color:
                            typeLabels[resource.resource_type]?.color ||
                            "#64748B",
                          border: `1px solid ${typeLabels[resource.resource_type]?.color || "#64748B"}40`,
                        }}
                      >
                        {typeLabels[resource.resource_type]?.label || "Other"}
                      </span>
                    </td>
                    <td>
                      <div className="flex items-center gap-2">
                        <div className="w-16 bg-white/10 rounded-full h-1.5 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              resource.freshness_score >= 0.8
                                ? "bg-emerald-500"
                                : resource.freshness_score >= 0.5
                                  ? "bg-amber-500"
                                  : "bg-red-500"
                            }`}
                            style={{
                              width: `${Math.round(resource.freshness_score * 100)}%`,
                            }}
                          />
                        </div>
                        <span className="text-[10px] font-mono text-slate-400">
                          {Math.round(resource.freshness_score * 100)}%
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className="text-xs font-mono text-slate-300 flex items-center gap-1">
                        <ThumbsUp className="w-3 h-3 text-slate-500" />
                        {resource.upvotes}
                      </span>
                    </td>
                    <td>
                      <span className="text-xs text-slate-400 whitespace-nowrap">
                        {new Date(resource.created_at).toLocaleDateString()}
                      </span>
                    </td>
                    <td className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          href={`/chat?q=${encodeURIComponent(`Explain key concepts from "${resource.title}"`)}`}
                          className="p-1.5 rounded-lg bg-white/5 hover:bg-orange-500/20 text-slate-400 hover:text-orange-400 border border-white/5 transition-colors"
                          title="Ask Copilot about this"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                        </Link>
                        <Link
                          href={resourceHref(resource.id, params)}
                          className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-slate-300 hover:text-white border border-white/5 transition-colors"
                          aria-label={`Open ${resource.title} in Study Desk`}
                          title="Open Study Desk"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <ResourceGrid resources={resources} context={params} />
      )}
    </div>
  );
}
