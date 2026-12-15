"use client";
import { Suspense, use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Copy,
  ShieldCheck,
  Sparkles,
  ThumbsUp,
  ThumbsDown,
  Trash2,
  RotateCw,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { hasStaffAccess } from "@/lib/campus-access";
import { useAuth } from "@/components/providers/AuthProvider";
import { resourceHref, vaultHref } from "@/lib/vault-navigation";
import type { Resource } from "../../browse/resource";
import {
  coverFor,
  copilot,
  dateLabel,
  fileInfo,
  subjectOf,
  titleOf,
} from "../../browse/ResourcePresentation";
import { StudyDesk, CopyButton } from "./StudyDesk";
import s from "./detail.module.css";

type Detail = Resource & {
  academic_year: string | null;
  approved_by: string | null;
  supersedes_resource_id: string | null;
};
type Vote = "up" | "down";
type Decision = "approve" | "reject" | "archive" | "delete";
export default function ResourceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { user, loading } = useAuth();
  if (loading) return <p role="status">Opening resource…</p>;
  return (
    <Suspense fallback={<p role="status">Opening resource…</p>}>
      <Reader key={id + ":" + (user?.id ?? "guest")} id={id} />
    </Suspense>
  );
}

function Reader({ id }: { id: string }) {
  const { user } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const backHref = vaultHref(params);
  const tab = params.get("tab");
  const [resource, setResource] = useState<Detail | null>(null);
  const [failure, fail] = useState("");
  const [attempt, reload] = useState(0);
  const [vote, setVote] = useState<{ user: string; value: Vote } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const userId = user?.id;
  const base = "/api/resources/" + encodeURIComponent(id);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fail("Opening this resource took too long. Please try again.");
      controller.abort();
    }, 12000);
    async function read() {
      try {
        const { data, error } = await createClient()
          .from("resources")
          .select(
            "*, subjects(id,name,code,department), profiles!uploader_id(id,full_name,role)",
          )
          .eq("id", id)
          .abortSignal(controller.signal)
          .maybeSingle();
        if (controller.signal.aborted) return;
        if (error) throw error;
        if (!data)
          fail("This resource is unavailable or you may need to sign in.");
        else setResource(data);
      } catch {
        if (!controller.signal.aborted)
          fail(
            "The library couldn’t load this resource. Check your connection and try again.",
          );
      } finally {
        clearTimeout(timer);
      }
    }
    read();
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [id, attempt]);
  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    createClient()
      .from("resource_feedback")
      .select("vote")
      .eq("resource_id", id)
      .eq("user_id", userId)
      .abortSignal(controller.signal)
      .maybeSingle()
      .then(({ data }) => {
        if (!controller.signal.aborted)
          setVote(data ? { user: userId, value: data.vote } : null);
      });
    return () => controller.abort();
  }, [id, userId]);
  async function act(action: Vote | Decision) {
    if (!userId) {
      router.push("/auth");
      return;
    }
    if (busy) return;
    if (
      action === "delete" &&
      !confirm(
        "Permanently delete this resource and its file? This cannot be undone.",
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      const voting = action === "up" || action === "down";
      const { data: { session } } = await createClient().auth.getSession();
      if (!session || session.user.id !== userId) throw Error();
      const authorization = "Bearer " + session.access_token;
      const response = action === "delete"
        ? await fetch(base, { method: "DELETE", headers: { authorization } })
        : await fetch(base + (voting ? "/vote" : "/approve"), {
            method: "POST",
            headers: { "Content-Type": "application/json", authorization },
            body: JSON.stringify(voting ? { vote: action } : { decision: action }),
          });
      if (response.status === 409 && !voting) {
        setError("This resource has changed. Review its latest status.");
        reload((n) => n + 1);
        return;
      }
      if (!response.ok) throw Error();
      if (action === "delete") {
        router.replace(backHref);
        return;
      }
      const data = await response.json();
      if (voting) {
        setVote({ user: userId, value: action });
        setResource(
          (prev) =>
            prev && {
              ...prev,
              upvotes: data.upvotes,
              downvotes: data.downvotes,
            },
        );
      } else {
        setResource(
          (prev) =>
            prev && {
              ...prev,
              status: data.status,
              approved_by: action === "approve" ? userId : prev.approved_by,
            },
        );
        reload((n) => n + 1);
      }
    } catch {
      setError("Your change couldn’t be saved. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  const back = (
    <Link className={s.back} href={backHref}>
      <ArrowLeft />
      {backHref === "/browse" ? "Resource Vault" : "Back to Vault results"}
    </Link>
  );
  if (!resource)
    return (
      <div className={s.page}>
        {back}
        <section className={s.message}>
          <p role={failure ? "alert" : "status"}>{failure || "Opening resource…"}</p>
          {failure && (
            <button
              onClick={() => {
                fail("");
                reload((n) => n + 1);
              }}
            >
              <RotateCw />
              Try again
            </button>
          )}
        </section>
      </div>
    );
  const r = resource;
  const { url, format } = fileInfo(r);
  const faculty = hasStaffAccess(user);
  const manager = !!userId && (faculty || userId === r.profiles?.id);
  const active = vote?.user === userId ? vote?.value : null;
  const fresh = Number.isFinite(r.freshness_score)
    ? Math.round(r.freshness_score * 100)
    : null;
  return (
    <div className={s.page}>
      <nav className={s.top} aria-label="Resource navigation">
        {back}
        <CopyButton
          label="Copy link"
          icon={Copy}
          text={() => {
            const link = new URL(resourceHref(id), location.origin);
            if (tab && ["document", "summary", "quiz", "flashcards"].includes(tab))
              link.searchParams.set("tab", tab);
            return link.href;
          }}
        />
      </nav>
      <div className={s.layout}>
        <div className={s.intro}>
          <p className={s.eyebrow}>{subjectOf(r)}</p>
          <h1>{titleOf(r)}</h1>
          <div className={s.byline}>
            <span>{coverFor(r.resource_type).label}</span>
            {r.profiles?.full_name && <span>By {r.profiles.full_name}</span>}
            {dateLabel(r.created_at) && (
              <time dateTime={r.created_at}>{dateLabel(r.created_at)}</time>
            )}
            {r.status === "ready" && r.approved_by && (
              <span>
                <ShieldCheck />
                Faculty verified
              </span>
            )}
          </div>
        </div>
        <div className={s.actions}>
          {url && (
            <a
              className={s.primary}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open {format || "original file"} <ArrowUpRight />
            </a>
          )}
          <Link prefetch={false} href={copilot(r)}>
            <Sparkles />
            Ask Copilot
          </Link>
        </div>
        <StudyDesk resource={r} tab={tab} />
        <aside className={s.side} aria-label="Resource information">
          <div className={s.info}>
            <h2>Resource details</h2>
            <dl>
              <div>
                <dt>Status</dt>
                <dd>
                  {r.status === "ready"
                    ? "Published"
                    : r.status?.replaceAll("_", " ") || "Unknown"}
                </dd>
              </div>
              {r.academic_year && (
                <div>
                  <dt>Academic year</dt>
                  <dd>{r.academic_year}</dd>
                </div>
              )}
              {r.subjects?.code && (
                <div>
                  <dt>Course code</dt>
                  <dd>{r.subjects.code}</dd>
                </div>
              )}
              {fresh !== null && (
                <div>
                  <dt>Freshness</dt>
                  <dd>
                    {fresh}%{fresh < 50 ? " · May be outdated" : ""}
                  </dd>
                </div>
              )}
            </dl>
            {r.supersedes_resource_id && (
              <Link
                href={resourceHref(r.supersedes_resource_id, params)}
              >
                Previous edition <ArrowUpRight />
              </Link>
            )}
            <section className={s.feedback}>
              <h3>Was this helpful?</h3>
              <div>
                {(["up", "down"] as const).map((v) => (
                  <button
                    key={v}
                    disabled={busy}
                    aria-pressed={active === v}
                    onClick={() => act(v)}
                  >
                    {v === "up" ? <ThumbsUp /> : <ThumbsDown />}
                    {v === "up" ? "Yes" : "No"} ·{" "}
                    {(v === "up" ? r.upvotes : r.downvotes) ?? 0}
                    {active === v && <Check />}
                  </button>
                ))}
              </div>
              {!user && <small>Sign in to vote.</small>}
            </section>
            {manager && (
              <details>
                <summary>Manage resource</summary>
                {faculty && (r.status === "pending_approval" || r.status === "needs_review") && (
                  <>
                    <button disabled={busy} onClick={() => act("approve")}>
                      Approve
                    </button>
                    <button disabled={busy} onClick={() => act("reject")}>
                      Reject
                    </button>
                  </>
                )}
                {r.status === "ready" && (
                  <button disabled={busy} onClick={() => act("archive")}>
                    Archive
                  </button>
                )}
                <button
                  className={s.danger}
                  disabled={busy}
                  onClick={() => act("delete")}
                >
                  <Trash2 />
                  Delete resource
                </button>
              </details>
            )}
            {error && <p role="alert">{error}</p>}
          </div>
        </aside>
      </div>
    </div>
  );
}
