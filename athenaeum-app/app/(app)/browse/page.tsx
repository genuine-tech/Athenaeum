"use client";
import React, { useState, useEffect } from "react";
import { Discovery, useFilters } from "./Discovery";
import { ResourceGrid } from "./ResourceGrid";
import type { Resource } from "./resource";
import { useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import { orderResults, readVaultSort } from "@/lib/vault-sort";
import type { VaultFallback } from "@/lib/vault-search";
import { readVaultFilters, readVaultView, resourceHref, type VaultView } from "@/lib/vault-navigation";
const ResourceConstellation = dynamic(
  () => import("@/components/3d/ResourceConstellation"),
  { ssr: false, loading: () => <p role="status">Opening constellation…</p> },
);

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
  const sort = readVaultSort(params);
  const resources = React.useMemo(
    () => orderResults(current?.items ?? [], sort),
    [current, sort],
  );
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
        sort={sort}
        setSort={(value) => {
          const url = new URL(location.href);
          if (value === "default") url.searchParams.delete("sort");
          else url.searchParams.set("sort", value);
          window.history.replaceState(null, "", url);
        }}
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
      ) : (
        <ResourceGrid table={viewMode === "table"} resources={resources} context={params} />
      )}
    </div>
  );
}
