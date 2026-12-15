"use client";

import { useLayoutEffect, useId, useRef, useState } from "react";

import Link from "next/link";
import { ArrowUpRight, ChevronLeft, ChevronRight, Eye, Sparkles, ThumbsUp, X, Clock3 } from "lucide-react";
import type { Resource } from "./resource";
import { resourceHref } from "@/lib/vault-navigation";
import s from "./cards.module.css";

import {
  Cover,
  FilePreview,
  coverFor,
  dateLabel,
  titleOf,
  subjectOf,
  fileInfo,
  copilot,
} from "./ResourcePresentation";

function Preview({
  resource: r,
  index,
  resources,
  onSelect,
  href,
  trigger,
  close,
}: {
  resource: Resource;
  index: number;
  resources: Resource[];
  onSelect: (resource: Resource) => void;
  href: string;
  trigger: HTMLButtonElement | null;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const backdrop = useRef(false);
  const heading = useId();
  const previous = resources[index - 1];
  const next = resources[index + 1];
  const position = `${index + 1} of ${resources.length}`;
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    closeButton.current?.focus({ preventScroll: true });
    return () => {
      el.close();
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [trigger]);
  const tags = [...new Set(r.ai_tags?.filter(Boolean))];
  return (
    <dialog
      ref={dialog}
      className={s.dialog}
      aria-labelledby={heading}
      onKeyDown={(event) => {
        if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey ||
            event.shiftKey || event.repeat || event.target instanceof HTMLObjectElement) return;
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        const target = event.key === "ArrowLeft" ? previous : next;
        if (target) {
          if (event.target instanceof Element && event.target.closest('[role="region"]')) {
            closeButton.current?.focus({ preventScroll: true });
          }
          onSelect(target);
        }
      }}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onPointerDown={(event) => {
        backdrop.current = event.target === dialog.current;
      }}
      onClick={(e) => {
        if (backdrop.current && e.target === dialog.current) close();
      }}
    >
      <div className={s.dialogInner}>
        <header>
          <span className={s.previewLabel}>Resource preview</span>
          {resources.length > 1 && (
            <div className={s.pager} role="group" aria-label="Browse results">
              <button type="button" aria-label="Previous resource" aria-keyshortcuts="ArrowLeft"
                title={previous ? titleOf(previous) : "First result"} aria-disabled={!previous}
                onClick={() => previous && onSelect(previous)}>
                <ChevronLeft aria-hidden="true" />
              </button>
              <span>{position}</span>
              <button type="button" aria-label="Next resource" aria-keyshortcuts="ArrowRight"
                title={next ? titleOf(next) : "Last result"} aria-disabled={!next}
                onClick={() => next && onSelect(next)}>
                <ChevronRight aria-hidden="true" />
              </button>
            </div>
          )}
          <button ref={closeButton} aria-label="Close preview" onClick={close}>
            <X aria-hidden="true" />
          </button>
        </header>
        <span className="sr-only" role="status">{position} · {titleOf(r)}</span>
        <div className={s.content} key={r.id} tabIndex={0} aria-label="Resource details" role="region">
          <Cover resource={r} />
          <p className={s.subject}>{subjectOf(r)}</p>
          <h2 id={heading}>{titleOf(r)}</h2>
          <p>
            {[
              dateLabel(r.created_at),
              r.profiles?.full_name,
              Number.isFinite(r.freshness_score)
                ? Math.round(r.freshness_score * 100) + "% freshness"
                : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {r.match_excerpt && (
            <section className={s.matchPanel}>
              <h3>Matching passage</h3>
              <p className={s.full}>{r.match_excerpt}</p>
            </section>
          )}
          {r.ai_summary && (
            <section>
              <h3>AI summary</h3>
              <p className={s.full}>{r.ai_summary}</p>
            </section>
          )}
          {tags.length > 0 && (
            <ul>
              {tags.map((tag) => (
                <li key={tag}>{tag}</li>
              ))}
            </ul>
          )}
          <FilePreview resource={r} deferPdf />
        </div>
        <footer>
          <Link href={copilot(r)}>
            <Sparkles />
            Ask Copilot
          </Link>
          <Link href={href}>
            Open in Study Desk <ArrowUpRight />
          </Link>
        </footer>
      </div>
    </dialog>
  );
}

export function ResourceGrid({ resources, context, table }: {
  table: boolean;
  resources: Resource[];
  context: Pick<URLSearchParams, "get">;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const index = resources.findIndex(item => item.id === selectedId);
  const selected = resources[index];
  const select = (resource: Resource) => setSelectedId(resource.id);
  const [trigger, setTrigger] = useState<HTMLButtonElement | null>(null);
  return (
    <>
      {table ? (
        <table className={s.table} aria-label="Vault resources">
          <thead>
            <tr>
              <th scope="col">Material</th>
              <th scope="col">Format</th>
              <th scope="col">Added</th>
              <th scope="col">Freshness</th>
              <th scope="col">Votes</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {resources.map((r) => {
              const href = resourceHref(r.id, context);
              const title = titleOf(r);
              const { icon: Icon, label, art } = coverFor(r.resource_type);
              const freshness = Number.isFinite(r.freshness_score)
                ? Math.round(r.freshness_score * 100) + "%" : "—";
              return (
                <tr key={r.id}>
                  <th scope="row">
                    <span className={s.subject}>{subjectOf(r)}</span>
                    <Link href={href} className={s.tableTitle}>{title}</Link>
                    {r.match_excerpt ? (
                      <p className={s.tableMatch}>
                        <strong>Matching passage</strong> {r.match_excerpt}
                      </p>
                    ) : r.ai_summary && (
                      <p className={s.tableSummary}>{r.ai_summary}</p>
                    )}
                  </th>
                  <td>
                    <span data-plate={art} className={s.format}><Icon />{label}</span>
                  </td>
                  <td>{dateLabel(r.created_at) || "—"}</td>
                  <td><span className={s.mobileLabel}>Freshness </span>{freshness}</td>
                  <td><span className={s.voteCount}><ThumbsUp />{r.upvotes ?? 0}</span></td>
                  <td>
                    <div className={s.tools}>
                      <button
                        title="Preview"
                        aria-label={"Preview " + title}
                        aria-haspopup="dialog"
                        onClick={(event) => {
                          setTrigger(event.currentTarget);
                          select(r);
                        }}
                      >
                        <Eye /><span className={s.mobileLabel}>Preview</span>
                      </button>
                      <Link href={copilot(r)} aria-label={"Ask Copilot about " + title} title="Ask Copilot">
                        <Sparkles /><span className={s.mobileLabel}>Ask Copilot</span>
                      </Link>
                      <Link href={href} aria-label={"Open " + title + " in Study Desk"} title="Open Study Desk">
                        <ArrowUpRight />
                      </Link>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : (
        <div className={s.grid}>
          {resources.map((r) => {
            const href = resourceHref(r.id, context);
            const title = titleOf(r),
              date = dateLabel(r.created_at);
            const old =
              Number.isFinite(r.freshness_score) && r.freshness_score < 0.5;
            const status =
              r.status === "processing"
                ? "Processing"
                : r.status === "pending_approval"
                  ? "Awaiting review"
                  : r.status === "needs_review"
                    ? "Needs review"
                    : old
                      ? "May be outdated"
                      : "";
            return (
              <article className={s.card} key={r.id}>
                <Cover resource={r} />
                <div className={s.body}>
                  <p className={s.subject} title={subjectOf(r)}>
                    {subjectOf(r)}
                  </p>
                  <h3>
                    <Link href={href} title={title}>
                      {title}
                    </Link>
                  </h3>
                  {r.match_excerpt ? (
                    <div className={s.matchPanel}>
                      <strong>Matching passage</strong>
                      <p className={s.summary}>{r.match_excerpt}</p>
                    </div>
                  ) : r.ai_summary?.trim() && (
                    <p className={s.summary}>{r.ai_summary}</p>
                  )}
                  <div className={s.meta}>
                    {status && (
                      <span className={s.warning}>
                        <Clock3 />
                        {status}
                      </span>
                    )}
                    {date && <time dateTime={r.created_at}>{date}</time>}
                    <span className={s.votes} title="Upvotes">
                      <ThumbsUp />
                      <span className="sr-only">Upvotes </span>
                      {r.upvotes ?? 0}
                    </span>
                  </div>
                </div>
                <footer>
                  <button
                    className={s.quickPreview}
                    aria-label={"Preview " + title}
                    aria-haspopup="dialog"
                    onClick={(event) => {
                      setTrigger(event.currentTarget);
                      select(r);
                    }}
                  >
                    <Eye />
                    Preview
                  </button>
                  <Link
                    href={copilot(r)}
                    aria-label={"Ask Copilot about " + title}
                  >
                    <Sparkles />
                    Ask Copilot
                  </Link>
                  <Link
                    className={s.open}
                    href={href}
                    aria-label={"Open " + title}
                    title="Open resource"
                  >
                    <ArrowUpRight />
                  </Link>
                </footer>
              </article>
            );
          })}
        </div>
      )}
      {selected && (
        <Preview
          resource={selected}
          resources={resources}
          index={index}
          onSelect={select}
          href={resourceHref(selected.id, context, !!fileInfo(selected).url)}
          trigger={trigger}
          close={() => {
            setSelectedId(null);
            setTrigger(null);
          }}
        />
      )}
    </>
  );
}
