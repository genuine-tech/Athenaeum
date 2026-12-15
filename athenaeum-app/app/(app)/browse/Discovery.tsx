import { useEffect, useRef, useState } from "react";
import { sortOptions, type VaultSort } from "@/lib/vault-sort";
import Image from "next/image";
import Link from "next/link";
import { resourceFormats } from "@/lib/resource-formats";
import { readVaultFilters, type VaultView } from "@/lib/vault-navigation";
import { maxSemanticQueryLength, minSemanticQueryLength, normalizeSearchQuery, type VaultFallback } from "@/lib/vault-search";
import {
  ArrowDownWideNarrow,
  Search,
  X,
  Sparkles,
  BookOpen,
  ChevronDown,
  LayoutGrid,
  Rows3,
  Orbit,
  RotateCw,
  CloudOff,
  SearchX,
  Library,
  ArrowRight,
  Plus,
  SlidersHorizontal,
} from "lucide-react";
import s from "./discovery.module.css";

export const formats = [["", "All types"], ...resourceFormats] as const;
const views = [
  ["grid", "Grid", LayoutGrid],
  ["table", "Table", Rows3],
  ["constellation", "Constellation", Orbit],
] as const;
export type Filters = {
  search: string;
  subject: string;
  type: string;
  ai: boolean;
};
export function useFilters(initial: Filters) {
  const [filters, set] = useState(initial);
  useEffect(() => {
    const restore = () =>
      set(readVaultFilters(new URLSearchParams(location.search)));
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);
  function update(change: Partial<Filters>) {
    const next = { ...filters, ...change };
    const url = new URL(location.href);
    for (const [key, value] of Object.entries({
      search: next.search,
      subject: next.subject,
      type: next.type,
      mode: next.ai ? "ai" : "",
    })) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    window.history.replaceState(null, "", url);
    set(next);
  }
  return [filters, update] as const;
}
type Subject = { id: string; name: string; code: string | null };
type Props = {
  filters: Filters;
  update: (change: Partial<Filters>) => void;
  sort: VaultSort;
  setSort: (value: VaultSort) => void;
  view: VaultView;
  setView: (v: VaultView) => void;
  count: number;
  loading: boolean;
  failed: boolean;
  fallback: VaultFallback | null;
  retry: () => void;
  reset: () => void;
  filtered: boolean;
};
export function Discovery({
  filters,
  update,
  sort,
  setSort,
  view,
  setView,
  count,
  loading,
  failed,
  fallback,
  retry,
  reset,
  filtered,
}: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [subjects, setSubjects] = useState<Subject[] | null>(null);
  const [subjectError, setSubjectError] = useState(false);
  const [attempt, refresh] = useState(0);
  const [draft, setDraft] = useState<{ applied: string; text: string } | null>(null);
  const { search, subject, type, ai } = filters;
  const displayQuery = ai && draft?.applied === search ? draft.text : search;
  const normalized = normalizeSearchQuery(displayQuery);
  const edited = ai && normalized !== normalizeSearchQuery(search);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/subjects", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw Error();
        const data = await response.json();
        if (!Array.isArray(data.subjects)) throw Error();
        if (!controller.signal.aborted) setSubjects(data.subjects);
      })
      .catch(() => {
        if (!controller.signal.aborted) setSubjectError(true);
      });
    return () => controller.abort();
  }, [attempt]);
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (
        e.key !== "/" ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        document.querySelector("dialog[open]") ||
        (e.target instanceof HTMLElement &&
          e.target.closest("input,textarea,select,[contenteditable]"))
      )
        return;
      e.preventDefault();
      input.current?.focus();
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, []);
  const canAsk = normalized.length >= minSemanticQueryLength && normalized.length <= maxSemanticQueryLength;
  const activeSubject = subjects?.find(item => item.id === subject)?.name ?? "Selected subject";
  const activeFormat = formats.find(([key]) => key === type)?.[1] ?? "Selected format";
  const clear = () => {
    setDraft(null);
    update({ search: "", ai: false });
    input.current?.focus();
  };
  const useKeywords = () => {
    setDraft(null);
    update({ search: displayQuery, ai: false });
  };
  const retryAll = () => {
    if (subjectError) {
      setSubjectError(false);
      refresh((n) => n + 1);
    }
    retry();
  };
  return (
    <section className={s.discovery} aria-label="Find resources">
      <header className={s.intro}>
        <div>
          <p className={s.kicker}>Campus library</p>
          <h1>
            Resource <em>Vault</em>
          </h1>
          <p>
            Type to search titles and summaries. Use AI search to find related concepts.
          </p>
        </div>
        <Image
          src="/vault-book.webp"
          alt=""
          width={640}
          height={213}
          unoptimized
          className={s.book}
        />
      </header>
      <form
        role="search"
        aria-label="Resource Vault"
        className={s.search}
        onSubmit={(e) => {
          e.preventDefault();
          if (canAsk && (!ai || edited)) {
            setDraft(null);
            update({ search: normalized, ai: true });
          } else input.current?.focus();
        }}
      >
        <div className={s.field}>
          <Search aria-hidden="true" />
          <input
            aria-label="Search resources"
            aria-keyshortcuts="/"
            ref={input}
            value={displayQuery}
            maxLength={maxSemanticQueryLength}
            placeholder={ai ? "Describe what you want to find…" : "Search titles and summaries…"}
            onChange={(e) => {
              const value = e.target.value;
              if (ai) setDraft({ applied: search, text: value });
              else update({ search: value, ai: false });
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape" && displayQuery) {
                e.preventDefault();
                clear();
              }
            }}
          />
          {displayQuery ? (
            <button type="button" aria-label="Clear search" onClick={clear}>
              <X />
            </button>
          ) : (
            <kbd>/</kbd>
          )}
        </div>
        <label className={s.subject}>
          <BookOpen />
          <select
            aria-label="Subject"
            value={subject}
            disabled={!subjects && !subject}
            onChange={(e) => update({ subject: e.target.value })}
          >
            <option value="">
              {subjectError
                ? "Unavailable"
                : subjects
                  ? "All subjects"
                  : "Loading subjects…"}
            </option>
            {subject && !subjects?.some((item) => item.id === subject) && (
              <option value={subject}>Selected subject</option>
            )}
            {subjects?.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
          <ChevronDown />
        </label>
        <button
          className={s.ai}
          type="submit"
          aria-pressed={ai}
          disabled={!canAsk || (ai && !edited)}
          title={
            canAsk
              ? "Find related concepts"
              : "Enter 3 to 320 characters for AI search"
          }
        >
          <Sparkles />
          AI search
        </button>
      </form>
      {subjectError && !failed && (
        <p className={s.note}>
          Subjects could not load.{" "}
          <button
            onClick={() => {
              setSubjectError(false);
              refresh((n) => n + 1);
            }}
          >
            Retry subjects
          </button>
        </p>
      )}
      {displayQuery && !canAsk && (
        <p className={s.note}>
          Enter {minSemanticQueryLength} to {maxSemanticQueryLength} characters to use AI search.
        </p>
      )}
      {ai && (!loading || edited) && (
        <div className={s.searchMode}>
          <p>{edited
            ? "Submit your edit to run a new AI search."
            : fallback === "unavailable"
              ? "AI search is unavailable. Showing keyword matches."
              : fallback === "no_semantic_matches"
                ? "No related concepts matched. Showing keyword matches."
                : "AI search matches concepts in published materials."}</p>
          <div className={s.searchModeActions}>
            {fallback === "unavailable" && !edited && (
              <button type="button" onClick={() => {
                input.current?.focus();
                retry();
              }}>
                <RotateCw aria-hidden="true" /> Retry AI search
              </button>
            )}
            <button type="button" onClick={useKeywords}>Use keyword search</button>
          </div>
        </div>
      )}
      <div className={s.toolbar}>
        <div className={s.tabs} role="group" aria-label="Resource type">
          {formats.map(([key, label]) => (
            <button
              key={key}
              aria-pressed={type === key}
              onClick={() => update({ type: key })}
            >
              {label}
            </button>
          ))}
        </div>
        <label className={s.mobile}>
          <SlidersHorizontal />
          <select
            aria-label="Resource type"
            value={type}
            onChange={(e) => update({ type: e.target.value })}
          >
            {formats.map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
          <ChevronDown />
        </label>
        <div className={s.views} role="group" aria-label="Results view">
          {views.map(([key, label, Icon]) => (
            <button
              key={key}
              title={label}
              aria-label={label + " view"}
              aria-pressed={view === key}
              onClick={() => setView(key)}
            >
              <Icon />
            </button>
          ))}
        </div>
      </div>
      <div className={s.status}>
        <span role="status" tabIndex={-1} id="vault-result-count">
          {loading
            ? ai ? "Searching by meaning…" : "Looking for resources…"
            : failed
              ? "Library unavailable"
              : ai && fallback
                ? `${count} keyword ${count === 1 ? "match" : "matches"}`
                : ai && count > 0
                  ? `${count} semantic ${count === 1 ? "match" : "matches"}`
                  : count +
                " resource" +
                (count === 1 ? "" : "s") +
                (count === 50 ? " shown" : "")}
        </span>
        {filtered && (
          <div className={s.applied} role="group" aria-label="Applied filters">
            {subject && (
              <button type="button" aria-label={`Remove subject filter: ${activeSubject}`}
                onClick={() => {
                  update({ subject: "" });
                  document.getElementById("vault-result-count")?.focus();
                }}>
                <span>{activeSubject}</span><X aria-hidden="true" />
              </button>
            )}
            {type && (
              <button type="button" aria-label={`Remove format filter: ${activeFormat}`}
                onClick={() => {
                  update({ type: "" });
                  document.getElementById("vault-result-count")?.focus();
                }}>
                <span>{activeFormat}</span><X aria-hidden="true" />
              </button>
            )}
            <button type="button" className={s.resetFilters} onClick={() => {
              setDraft(null);
              reset();
              input.current?.focus();
            }}>
              Clear all
            </button>
          </div>
        )}
        {view !== "constellation" && (
          <label className={s.sort}>
            <ArrowDownWideNarrow aria-hidden="true" />
            <select
              aria-label="Sort displayed resources"
              value={sort}
              onChange={(event) => setSort(event.target.value as VaultSort)}
            >
              {Object.entries(sortOptions).map(([value, label]) => (
                <option key={value} value={value}>
                  {value === "default" && ai && !fallback ? "Relevance" : label}
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden="true" />
          </label>
        )}
      </div>
      {!loading && (failed || count === 0) && (
        <div className={s.empty}>
          {failed ? <CloudOff /> : filtered ? <SearchX /> : <Library />}
          <h2>
            {failed
              ? "Couldn’t load resources"
              : filtered
                ? "No matching resources"
                : "Your library is empty"}
          </h2>
          <p>
            {failed
              ? "The library didn’t respond. Try again without losing your filters."
              : filtered
                ? ai
                  ? "Try describing the concept another way, or use keyword search for an exact title."
                  : "Try a shorter search or clear the filters to see the full collection."
                : "Upload the first set of course materials to get started."}
          </p>
          {failed ? (
            <button onClick={retryAll}>
              <RotateCw />
              Try again
            </button>
          ) : filtered ? (
            <button onClick={reset}>
              Browse all resources <ArrowRight />
            </button>
          ) : (
            <Link href="/upload">
              <Plus />
              Upload a resource
            </Link>
          )}
        </div>
      )}
    </section>
  );
}
