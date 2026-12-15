"use client";
import { Suspense, useEffect, useRef, useState, useLayoutEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowUp,
  ArrowUpLeft,
  Check,
  Network,
  Cpu,
  Database,
  Library,
  Layers,
  BrainCircuit,
  Scale,
  Lightbulb,
  ListChecks,
  ArrowUpRight,
  PencilLine,
  X,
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
import { buildSources, messageLimit } from "@/lib/chat-presentation";
import { useAuth } from "@/components/providers/AuthProvider";
import { Answer, exportNotes, type Turn } from "./Answer";
import { useVoice } from "./useVoice";
import s from "./chat.module.css";
import { HistoryButton } from "./HistoryPanel";
import { ThreadIndex } from "./ThreadIndex";
import { authHeaders, saveGuest, type Saved } from "./history";
type Subject = { id: string; name: string; code: string | null };
const courses = [
  {
    name: "Data Structures", icon: Layers,
    examples: [
      "Why does Dijkstra’s algorithm need nonnegative edge weights?",
      "Compare QuickSort and MergeSort for nearly sorted data.",
      "Give me three practice questions about B-trees.",
    ],
  },
  {
    name: "Database Management Systems", icon: Database,
    examples: [
      "Explain ACID properties using a bank transfer.",
      "Compare 3NF and BCNF with a student database example.",
      "Quiz me on functional dependencies, one question at a time.",
    ],
  },
  {
    name: "Computer Networks", icon: Network,
    examples: [
      "Walk me through a TCP handshake.",
      "Compare TCP and UDP for video calls.",
      "Give me a subnetting problem with a worked solution.",
    ],
  },
  {
    name: "Operating Systems", icon: Cpu,
    examples: [
      "Explain the four conditions for deadlock.",
      "Compare paging and segmentation with an example.",
      "Give me a practice problem on page replacement.",
    ],
  },
  {
    name: "Machine Learning", icon: BrainCircuit,
    examples: [
      "Explain backpropagation in simple terms.",
      "Compare supervised and unsupervised learning.",
      "Quiz me on precision and recall using a confusion matrix.",
    ],
  },
];
const intentions = [
  { name: "Explain", icon: Lightbulb },
  { name: "Compare", icon: Scale },
  { name: "Practice", icon: ListChecks },
];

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
  const remaining = messageLimit - draft.trim().length;
  const selected = subjects.find(item => item.id === subject);
  const course = courses.find(item => item.name === selected?.name);
  const examples = course?.examples ?? (selected ? [
    `Explain a core concept from my ${selected.name} materials.`,
    `Compare two related ideas from ${selected.name} with examples.`,
    `Give me three practice questions about ${selected.name}.`,
  ] : [courses[0].examples[0], courses[4].examples[1], courses[1].examples[2]]);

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
  const thread = useRef<HTMLDivElement>(null);
  const voice = useVoice(draft, write);
  const last = turns.at(-1);
  const busy = !!last && !last.answer && !last.error;
  function subjectName(id: string) {
    return id ? subjects.find(item => item.id === id)?.name ?? "Course materials" : "All subjects";
  }
  function jump(index: number) {
    const turn = thread.current?.children[index];
    if (!(turn instanceof HTMLElement)) return;
    turn.focus({ preventScroll: true });
    turn.scrollIntoView({ block: "start" });
  }
  function prepareQuestion(turn: Turn, prefix?: string) {
    if (busy || draft) return;
    voice.stop();
    setSubject(turn.subject);
    const question = prefix ? `${prefix}\n\n${turn.question}` : turn.question;
    write(question);
    input.current?.focus();
  }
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
    if (!question || question.length > messageLimit || request.current) return;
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
      patch(id, {
        answer: data.answer,
        sources: buildSources(data),
        related: data.mode === "related",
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
      <div className={s.workspace}>
        <aside className={s.library} aria-label="Subject library">
          <div className={s.illustration}>
            <Image src="/vault-book.webp" alt="" width={640} height={213} unoptimized />
          </div>
          <h2>Study subjects</h2>
          <div role="group" aria-label="Choose a subject">
            {[{ id: "", name: "All subjects" }, ...subjects].map(item => {
              const Icon = item.id
                ? courses.find(course => course.name === item.name)?.icon ?? BookOpen
                : Library;
              return (
                <button key={item.id} aria-pressed={subject === item.id}
                  onClick={() => setSubject(item.id)}>
                  <Icon aria-hidden="true" />
                  {item.name}
                  {subject === item.id && <Check aria-hidden="true" />}
                </button>
              );
            })}
          </div>
          <Link href={subject ? "/browse?subject=" + encodeURIComponent(subject) : "/browse"}>
            Browse materials <ArrowUpRight aria-hidden="true" />
          </Link>
        </aside>
      <div className={last ? s.conversation : s.welcome}>
        {!last ? (
          <div className={s.intro}>
            <div className={s.eyebrow}><Sparkles aria-hidden="true" />Study session</div>
            <Image className={s.mobileBook} src="/vault-book.webp" alt="" width={640} height={213} unoptimized />
            <h1>
              What are we <em>studying?</em>
            </h1>
            <p>
              Ask a question and check the passages Copilot cites from your course materials.
            </p>
          </div>
        ) : (
          <div
            ref={thread}
            className={s.thread}
            aria-label="Conversation"
            role="log"
            aria-live="polite"
          >
            {turns.map((t, index) => (
              <div
                key={t.id}
                ref={t === last ? latest : undefined}
                className={s.turn}
                role="group"
                aria-label={`Question ${index + 1} of ${turns.length}`}
                tabIndex={-1}
              >
                <div className={s.context}>
                  <span>Question {String(index + 1).padStart(2, "0")}</span>
                  <span>{subjectName(t.subject)}</span>
                </div>
                <div className={s.question}>
                  <p>{t.question}</p>
                  {!busy && !draft && (
                    <button
                      type="button"
                      aria-label="Reuse question"
                      title="Reuse question"
                      onClick={() => prepareQuestion(t)}
                    >
                      <PencilLine />
                    </button>
                  )}
                </div>
                {t.answer ? (
                  <>
                    <Answer turn={t} />
                    <div className={s.followUps} role="group" aria-label={`Follow up on question ${index + 1}`}>
                      <button disabled={busy || !!draft}
                        onClick={() => prepareQuestion(t, "Explain this in simpler terms with a short example.")}>
                        <Lightbulb aria-hidden="true" /> Simplify
                      </button>
                      <button disabled={busy || !!draft}
                        onClick={() => prepareQuestion(t, "Walk me through a worked example for this question.")}>
                        <BookOpen aria-hidden="true" /> Show example
                      </button>
                      <button disabled={busy || !!draft}
                        onClick={() => prepareQuestion(t, "Quiz me on this topic one question at a time. Wait for my answer.")}>
                        <ListChecks aria-hidden="true" /> Quiz me
                      </button>
                    </div>
                  </>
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
          {turns.length > 1 && (
            <ThreadIndex turns={turns} jump={jump} subjectName={subjectName} />
          )}
          <form
            id="copilot-composer"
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
              aria-describedby="composer-hint"
              aria-invalid={remaining < 0}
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
              {draft && (
                <button type="button" aria-label="Clear draft" title="Clear draft"
                  onClick={() => {
                    voice.stop();
                    write("");
                    input.current?.focus();
                  }}>
                  <X />
                </button>
              )}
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
                  disabled={!draft.trim() || remaining < 0}
                  aria-label="Send message"
                >
                  <span>Send</span><ArrowUp />
                </button>
              )}
            </div>
          </form>
          <div id="composer-hint" className={s.hint} role="status">
            {remaining < 0
              ? `Remove ${-remaining} character${remaining === -1 ? "" : "s"} to send (4,000 maximum).`
              : remaining <= 200
              ? `${remaining} characters remaining`
              : voice.listening
              ? "Listening…"
              : voice.notice ||
                (subjectError
                  ? "Subject filters are unavailable."
                  : last
                    ? "Check important details against the original materials."
                    : <><span className={s.keys}>Enter to send · Shift + Enter for a new line</span><span className={s.touch}>Choose a subject to narrow your search.</span></>)}
          </div>
        </div>
        {!last && (
          <section className={s.examples} aria-label="Example questions">
            <h2>Start with a question</h2>
            <div className={s.prompts} key={subject}>
              {examples.map((prompt, index) => {
                const { name, icon: Icon } = intentions[index];
                return (
                  <button key={prompt} className={s.prompt}
                    onClick={() => {
                      voice.stop();
                      const existing = draft.trimEnd();
                      write(existing && !examples.includes(existing)
                        ? existing + "\n" + prompt : prompt);
                      input.current?.focus();
                    }}>
                    <Icon aria-hidden="true" />
                    <span><strong>{name}</strong>{prompt}</span>
                    <ArrowUpLeft aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </div>
      </div>
    </div>
  );
}
