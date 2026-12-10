"use client";
import { Suspense, useEffect, useRef, useState, useLayoutEffect } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowUp,
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  Download,
  Mic,
  MicOff,
  Plus,
  RotateCw,
  Sparkles,
  Square,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/components/providers/AuthProvider";
import { Answer, exportNotes, type Turn } from "./Answer";
import { useVoice } from "./useVoice";
import s from "./chat.module.css";
import { HistoryButton } from "./HistoryPanel";
import { authHeaders, saveGuest, type Saved } from "./history";
type Subject = { id: string; name: string; code: string | null };
const promptCategories = [
  {
    name: "Algorithms",
    prompts: [
      "Explain QuickSort and MergeSort. When would I choose each one?",
      "Give me three practice questions about B-trees.",
      "Why can Dijkstra’s algorithm fail with negative edge weights?",
    ],
  },
  {
    name: "Systems",
    prompts: [
      "Summarize the ACID properties in DBMS with real examples.",
      "What is deadlock in Operating Systems and the four Coffman conditions?",
      "Explain normal forms 1NF through BCNF with student database examples.",
    ],
  },
  {
    name: "Machine learning",
    prompts: [
      "Explain backpropagation in neural networks simply.",
      "Compare supervised and unsupervised learning with examples.",
      "How does attention work in a transformer?",
    ],
  },
];

function OrbitMark() {
  return (
    <svg
      className={s.mark}
      viewBox="0 0 260 116"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
    >
      <g opacity=".65" strokeWidth=".8">
        {[0, 30, 60, 90, 120, 150].map((angle) => (
          <ellipse
            key={angle}
            cx="130"
            cy="58"
            rx="51"
            ry="23"
            transform={"rotate(" + angle + " 130 58)"}
          />
        ))}
        <ellipse
          cx="130"
          cy="58"
          rx="102"
          ry="18"
          transform="rotate(-12 130 58)"
        />
        <circle cx="130" cy="58" r="56" strokeDasharray="1 5" />
      </g>
      <g fill="currentColor" stroke="none">
        <circle cx="47" cy="86" r="3" />
        <circle cx="217" cy="31" r="3" />
        <path d="M130 23Q134 54 161 58Q134 62 130 93Q126 62 99 58Q126 54 130 23M57 24l2 6 6 2-6 2-2 6-2-6-6-2 6-2ZM205 77l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" />
      </g>
    </svg>
  );
}

export default function ChatPage() {
  return (
    <Suspense fallback={<p role="status">Opening Copilot…</p>}>
      <Entry />
    </Suspense>
  );
}
function Entry() {
  const params = useSearchParams();
  const query = params.get("q")?.trim() || "";
  const { user, loading } = useAuth();
  if (loading) return <p role="status">Opening Copilot…</p>;
  return (
    <Conversation
      key={(user?.id || "guest") + ":" + query}
      initial={query}
      userId={user?.id}
    />
  );
}
function Conversation({
  initial,
  userId,
}: {
  initial: string;
  userId?: string;
}) {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [subjectError, setSubjectError] = useState(false);
  const [subject, setSubject] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, write] = useState(initial);
  const [category, choose] = useState(0);

  const [session, setSession] = useState<string | null>(null);
  const [updated, setUpdated] = useState("");
  const [storageError, warn] = useState(false);
  const drafts = useRef(new Map<string, string>());
  useEffect(() => {
    if (userId || !session || !updated) return;
    const completed = turns.filter((t) => t.answer);
    if (!completed.length) return;
    void saveGuest({
      id: session,
      title: completed[0].question,
      subject: completed[completed.length - 1].subject,
      updated,
      turns: completed,
    }).then(
      () => warn(false),
      () => warn(true),
    );
  }, [turns, session, userId, updated]);
  function resume(chat: Saved) {
    drafts.current.set(session || "", draft);
    voice.stop();
    setSession(chat.id);
    setSubject(chat.subject);
    setUpdated(chat.updated);
    setTurns(chat.turns);
    write(drafts.current.get(chat.id) || "");
  }
  const request = useRef<AbortController | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const latest = useRef<HTMLDivElement>(null);
  const voice = useVoice(draft, write);
  const last = turns.at(-1);
  const busy = !!last && !last.answer && !last.error;
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/subjects", { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw Error();
        const data = await res.json();
        if (!Array.isArray(data.subjects)) throw Error();
        setSubjects(data.subjects);
      })
      .catch(() => {
        if (!controller.signal.aborted) setSubjectError(true);
      });
    const timer = initial
      ? window.setTimeout(() => form.current?.requestSubmit(), 0)
      : undefined;
    return () => {
      clearTimeout(timer);
      controller.abort();
      request.current?.abort();
    };
  }, [initial]);
  useLayoutEffect(() => {
    const el = input.current;
    if (el) {
      el.style.height = "auto";
      el.style.height = el.scrollHeight + "px";
    }
  }, [draft]);
  useEffect(() => {
    latest.current?.scrollIntoView({ block: "start" });
  }, [last?.id]);
  function patch(id: string, changes: Partial<Turn>) {
    setTurns((prev) =>
      prev.map((t) => (t.id === id ? { ...t, ...changes } : t)),
    );
  }
  async function send(retry?: Turn) {
    const question = retry?.question ?? draft.trim();
    if (!question || request.current) return;
    voice.stop();
    const id = crypto.getRandomValues(new Uint32Array(4)).join("-");
    const scope = retry?.subject ?? subject;
    const turn = { id, question, subject: scope, sources: [] };
    setTurns((prev) => [...(retry ? prev.slice(0, -1) : prev), turn]);
    if (!retry) write("");
    const controller = new AbortController();
    request.current = controller;
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          ...(await authHeaders(userId)),
        },
        body: JSON.stringify({
          session_id: userId ? session : null,
          subject_id: scope || null,
          message: question,
          history: userId
            ? undefined
            : turns
                .filter((t) => t.answer)
                .slice(-4)
                .flatMap((t) => [
                  { role: "user", content: t.question },
                  { role: "assistant", content: t.answer },
                ]),
        }),
      });
      if (!res.ok) throw Error();
      const data = await res.json();
      if (controller.signal.aborted) return;
      if (typeof data.answer !== "string" || !data.answer.trim()) throw Error();
      setSession(userId ? data.session_id : session || "guest-" + id);
      setUpdated(new Date().toISOString());
      const ids = [
        ...new Set<string>(
          (Array.isArray(data.cited_resource_ids)
            ? data.cited_resource_ids
            : []
          ).filter((v: unknown) => typeof v === "string" && v.length > 0),
        ),
      ];
      const sources = ids.map((id, i) => ({
        id,
        title: "Library resource " + (i + 1),
      }));
      patch(id, { answer: data.answer, sources });
      if (ids.length)
        void createClient()
          .from("resources")
          .select("id,title")
          .in("id", ids)
          .then(({ data: rows }) => {
            if (rows?.length)
              patch(id, {
                sources: sources.map((source) => ({
                  ...source,
                  title:
                    rows.find((row) => row.id === source.id)?.title ||
                    source.title,
                })),
              });
          });
    } catch {
      if (!controller.signal.aborted)
        patch(id, {
          error:
            "Copilot couldn’t answer this time. Your question is still here.",
        });
    } finally {
      if (request.current === controller) request.current = null;
    }
  }
  function stop() {
    request.current?.abort();
    request.current = null;
    if (last) patch(last.id, { error: "Response stopped." });
  }
  function reset() {
    request.current?.abort();
    request.current = null;
    if (session) drafts.current.set(session, draft);
    setSession(null);
    setUpdated("");
    setSubject("");
    warn(false);
    voice.stop();
    setTurns([]);
    write(drafts.current.get("") || "");
    drafts.current.delete("");
    if (initial) window.history.replaceState(null, "", "/chat");
    input.current?.focus();
  }
  return (
    <div className={s.page}>
      <header className={s.toolbar}>
        <span>
          <Sparkles />
          Academic Copilot
        </span>
        <HistoryButton
          userId={userId}
          active={session}
          busy={busy}
          openChat={resume}
          reset={reset}
        />
        {last && (
          <>
            <button
              onClick={() => exportNotes(turns)}
              title="Export study notes"
              aria-label="Export study notes"
            >
              <Download />
              <span>Export</span>
            </button>
            <button onClick={reset}>
              <Plus />
              New chat
            </button>
          </>
        )}
      </header>
      {storageError && (
        <p role="alert">
          This browser could not save the conversation. Export your notes before
          leaving.
        </p>
      )}
      <div className={last ? s.conversation : s.welcome}>
        {!last ? (
          <div className={s.intro}>
            <OrbitMark />
            <h1>
              What are we <em>studying?</em>
            </h1>
            <p>
              Ask about your course materials and follow the sources back to the
              Vault.
            </p>
          </div>
        ) : (
          <div
            className={s.thread}
            aria-label="Conversation"
            role="log"
            aria-live="polite"
          >
            {turns.map((t) => (
              <div
                key={t.id}
                ref={t === last ? latest : undefined}
                className={s.turn}
              >
                <p className={s.question}>{t.question}</p>
                {t.answer ? (
                  <Answer turn={t} />
                ) : t.error ? (
                  <div className={s.failure}>
                    <p>{t.error}</p>
                    {t === last && (
                      <button onClick={() => send(t)}>
                        <RotateCw />
                        Try again
                      </button>
                    )}
                  </div>
                ) : (
                  <p className={s.pending}>
                    <Sparkles />
                    Looking through the Vault…
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
        <div className={s.dock}>
          <form
            ref={form}
            className={s.composer}
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
          >
            <textarea
              ref={input}
              aria-label="Message Copilot"
              placeholder={
                last
                  ? "Ask a follow-up question…"
                  : "Ask a question about your notes…"
              }
              rows={2}
              value={draft}
              onChange={(e) => {
                if (voice.listening) voice.stop();
                write(e.target.value);
              }}
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  if (!busy) form.current?.requestSubmit();
                }
              }}
            />
            <div className={s.controls}>
              <label>
                <BookOpen />
                <select
                  aria-label="Search subject"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  disabled={!subjects.length}
                >
                  <option value="">All subjects</option>
                  {subjects.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                      {item.code ? " (" + item.code + ")" : ""}
                    </option>
                  ))}
                </select>
                <ChevronDown />
              </label>
              <button
                type="button"
                aria-label={voice.listening ? "Stop listening" : "Voice input"}
                aria-pressed={voice.listening}
                onClick={voice.toggle}
              >
                {voice.listening ? <MicOff /> : <Mic />}
              </button>
              {busy ? (
                <button
                  key="stop"
                  type="button"
                  className={s.send}
                  aria-label="Stop response"
                  onClick={stop}
                >
                  <Square />
                </button>
              ) : (
                <button
                  key="send"
                  className={s.send}
                  type="submit"
                  disabled={!draft.trim()}
                  aria-label="Send message"
                >
                  <ArrowUp />
                </button>
              )}
            </div>
          </form>
          <div className={s.hint} role="status">
            {voice.listening
              ? "Listening…"
              : voice.notice ||
                (subjectError
                  ? "Subject filters are unavailable."
                  : last
                    ? "Check important details against the original materials."
                    : "Enter to send · Shift + Enter for a new line")}
          </div>
        </div>
        {!last && (
          <section className={s.examples} aria-label="Example questions">
            <div
              className={s.categories}
              role="group"
              aria-label="Example topics"
            >
              {promptCategories.map(({ name }, i) => (
                <button
                  key={name}
                  aria-pressed={category === i}
                  onClick={() => choose(i)}
                >
                  {name}
                </button>
              ))}
            </div>
            {promptCategories[category].prompts.map((prompt) => (
              <button
                key={prompt}
                className={s.prompt}
                onClick={() => {
                  voice.stop();
                  write(prompt);
                  input.current?.focus();
                }}
              >
                {prompt}
                <ArrowUpRight />
              </button>
            ))}
          </section>
        )}
      </div>
    </div>
  );
}
