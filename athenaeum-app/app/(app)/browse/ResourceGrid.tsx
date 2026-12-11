"use client";

import { useLayoutEffect, useId, useRef, useState } from "react";

import Link from "next/link";
import { ArrowUpRight, Eye, Sparkles, ThumbsUp, X, Clock3 } from "lucide-react";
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
  href,
  trigger,
  close,
}: {
  resource: Resource;
  href: string;
  trigger: HTMLButtonElement | null;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const backdrop = useRef(false);
  const heading = useId();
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
          <span>Resource preview</span>
          <button ref={closeButton} aria-label="Close preview" onClick={close}>
            <X />
          </button>
        </header>
        <div className={s.content}>
          <p className={s.subject}>{subjectOf(r)}</p>
          <h2 id={heading}>{titleOf(r)}</h2>
          <p>
            {[
              coverFor(r.resource_type).label,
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

export function ResourceGrid({ resources, context }: {
  resources: Resource[];
  context: Pick<URLSearchParams, "get">;
}) {
  const [selected, select] = useState<Resource | null>(null);
  const [trigger, setTrigger] = useState<HTMLButtonElement | null>(null);
  return (
    <>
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
      {selected && (
        <Preview
          resource={selected}
          href={resourceHref(selected.id, context, !!fileInfo(selected).url)}
          trigger={trigger}
          close={() => {
            select(null);
            setTrigger(null);
          }}
        />
      )}
    </>
  );
}
