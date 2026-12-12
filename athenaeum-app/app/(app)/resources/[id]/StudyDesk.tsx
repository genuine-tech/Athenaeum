"use client";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Copy,
  FileText,
  Layers,
  NotebookPen,
  RotateCw,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { readAid, type Question, type Card, type Aid, type Kind } from "@/lib/study-aid";
import type { Resource } from "../../browse/resource";
import { FilePreview } from "../../browse/ResourcePresentation";
import s from "./detail.module.css";

export function CopyButton({
  label,
  text,
  icon: Icon = Copy,
}: {
  label: string;
  text?: string | (() => string);
  icon?: LucideIcon;
}) {
  const fallback = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const [status, set] = useState("");
  useEffect(() => {
    if (!status) return;
    const timer = setTimeout(() => set(""), 2300);
    return () => clearTimeout(timer);
  }, [status]);
  return (
    <>
      <button
        aria-live="polite"
        onClick={async () => {
          const value = typeof text === "function" ? text() : text ?? location.href;
          try {
            await navigator.clipboard.writeText(value);
            set("Copied");
          } catch {
            if (!field.current || !fallback.current) return;
            field.current.value = value;
            fallback.current.showModal();
            field.current.focus();
            field.current.select();
          }
        }}
      >
        {status === "Copied" ? <Check /> : <Icon />}
        {status || label}
      </button>
      <dialog ref={fallback} className={s.manual} aria-label={label}>
        <h2>{label}</h2>
        <p>
          Automatic copying is unavailable. Copy the selected text using your
          device’s copy command.
        </p>
        <textarea
          ref={field}
          aria-label="Text to copy"
          readOnly
          rows={typeof text === "string" ? 8 : 3}
          onFocus={(event) => event.currentTarget.select()}
        />
        <form method="dialog">
          <button>Done</button>
        </form>
      </dialog>
    </>
  );
}
const sections = [
  ["overview", "Overview", BookOpen],
  ["file", "Document", FileText],
  ["summary", "Study guide", Sparkles],
  ["quiz", "Quiz", NotebookPen],
  ["flashcards", "Flashcards", Layers],
] as const;
type Section = (typeof sections)[number][0];
function Prose({ text }: { text: string }) {
  return (
    <div className={s.prose}>
      {text.split(/\r?\n/).map((line, i) => {
        const heading = /^#{1,6}\s+/.test(line);
        const content = line
          .replace(/^#{1,6}\s+/, "")
          .replace(/^\s*[-*]\s+/, "• ")
          .split(/(\*\*[^*]+\*\*)/g)
          .map((part, j) =>
            j % 2 ? <strong key={j}>{part.slice(2, -2)}</strong> : part,
          );
        return heading ? <h3 key={i}>{content}</h3> : <p key={i}>{content}</p>;
      })}
    </div>
  );
}

function Quiz({ questions }: { questions: Question[] }) {
  const [answers, set] = useState<Record<number, string>>({});
  const [graded, grade] = useState(false);
  const score = questions.filter(
    (q, i) => answers[i] === q.correct,
  ).length;
  const answered = Object.keys(answers).length;
  const top = useRef<HTMLHeadingElement>(null);
  const [reviewOnly, setReviewOnly] = useState(false);
  const total = questions.length;
  const progress = graded ? score : answered;
  return (
    <>
      <div className={s.quizHeader}>
        <h2 ref={top} tabIndex={-1}>Practice quiz</h2>
        <p role="status">
          {graded
            ? `${score} of ${total} correct · ${Math.round(100 * score / total)}%`
            : `${answered} of ${total} answered`}
        </p>
      </div>
      <progress className={s.progress} value={progress} max={total}
        aria-label={graded ? "Correct answers" : "Questions answered"} />
      {graded && score < total && (
        <button aria-pressed={reviewOnly} onClick={() => setReviewOnly(!reviewOnly)}>
          {reviewOnly ? "Show all questions" : `Review missed questions (${total - score})`}
        </button>
      )}
      {questions.map((q, i) => (
        <fieldset className={s.question} key={i} disabled={graded}
          hidden={reviewOnly && answers[i] === q.correct}>
          <legend>
            {i + 1}. {q.question}
          </legend>
          {q.options.map((option, j) => {
            const letter = String.fromCharCode(65 + j);
            const correct = letter === q.correct;
            return (
              <label key={j} data-correct={graded && correct}
                data-missed={graded && !correct && answers[i] === letter}>
                <input
                  type="radio"
                  name={"question-" + i}
                  checked={answers[i] === letter}
                  onChange={() => set((prev) => ({ ...prev, [i]: letter }))}
                />
                <span>{letter}. {option}</span>
                {graded && correct && <strong>Correct</strong>}
                {graded && !correct && answers[i] === letter && <strong>Your answer</strong>}
              </label>
            );
          })}
          {graded && q.explanation && <p>{q.explanation}</p>}
        </fieldset>
      ))}
      <button
        className={s.primary}
        disabled={!graded && answered !== questions.length}
        onClick={() => {
          if (graded) {
            set({});
            setReviewOnly(false);
          }
          grade(!graded);
          top.current?.focus();
        }}
      >
        {graded ? "Try again" : "Check answers"}
      </button>
    </>
  );
}

function Deck({ cards }: { cards: Card[] }) {
  const [index, set] = useState(0);
  const [back, flip] = useState(false);
  const card = useRef<HTMLButtonElement>(null);
  const [marked, setMarked] = useState<number[]>([]);
  const [review, setReview] = useState<number[] | null>(null);
  const current = review?.[index] ?? index;
  const total = review?.length ?? cards.length;
  const markedForReview = marked.includes(current);
  function startRound(indices: number[] | null) {
    setReview(indices);
    set(0);
    flip(false);
    card.current?.focus();
  }
  function move(delta: number) {
    if (index + delta < 0 || index + delta >= total) return;
    set(index + delta);
    flip(false);
  }
  return (
    <div
      onKeyDown={(e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          e.preventDefault();
          move(e.key === "ArrowRight" ? 1 : -1);
          card.current?.focus();
        }
      }}
    >
      <div className={s.pager}>
        <h2>{review ? "Review cards" : "Flashcards"}</h2>
        <button onClick={() => setMarked(prev => markedForReview
          ? prev.filter(i => i !== current) : [...prev, current])}
          aria-pressed={markedForReview} aria-label="Mark for review">
          {markedForReview ? "Marked" : "Mark for review"}
        </button>
      </div>
      <button
        ref={card}
        className={s.card}
        onClick={() => flip(!back)}
        aria-pressed={back}
      >
        <small>
          {back ? "Answer" : "Question"} · {index + 1} of {total}
        </small>
        <span aria-live="polite">
          {back ? cards[current].back : cards[current].front}
        </span>
        <small>
          <RotateCw />
          Show {back ? "question" : "answer"}
        </small>
      </button>
      <div className={s.pager}>
        <button disabled={!index} onClick={() => move(-1)}>
          <ArrowLeft />
          Previous
        </button>
        {index < total - 1 ? (
          <button onClick={() => move(1)}>Next <ArrowRight /></button>
        ) : (
          <button onClick={() => startRound(review)}>Start over <RotateCw /></button>
        )}
      </div>
      <div className={s.reviewActions}>
        {review ? (
          <button onClick={() => startRound(null)}>All cards ({cards.length})</button>
        ) : marked.length > 0 && (
          <button onClick={() => startRound([...marked])}>Review marked ({marked.length})</button>
        )}
      </div>
    </div>
  );
}

export function StudyDesk({ resource: r, initialDocument }: {
  resource: Resource;
  initialDocument: boolean;
}) {
  const [active, setActive] = useState<Section>(initialDocument ? "file" : "overview");
  const [aids, setAids] = useState<
    Partial<Record<Kind, Aid | "loading" | "error" | "empty">>
  >({});
  const requests = useRef(new Map<Kind, AbortController>());
  useEffect(() => {
    const pending = requests.current;
    return () => {
      pending.forEach(controller => controller.abort());
      pending.clear();
    };
  }, []);
  async function load(kind: Kind) {
    if (requests.current.has(kind)) return;
    const controller = new AbortController();
    requests.current.set(kind, controller);
    const timeout = setTimeout(() => controller.abort(), 60_000);
    setAids((prev) => ({ ...prev, [kind]: "loading" }));
    try {
      const res = await fetch(
        "/api/resources/" + encodeURIComponent(r.id) + "/generate-aid",
        {
          method: "POST",
          signal: controller.signal,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ aid_type: kind }),
        },
      );
      if (res.status === 404 || res.status === 422) {
        setAids(prev => ({ ...prev, [kind]: "empty" }));
        return;
      }
      if (!res.ok) throw Error();
      const { aid } = await res.json();
      const parsed = readAid(kind, aid?.content ?? aid);
      if (!parsed) throw Error();
      setAids((prev) => ({ ...prev, [kind]: parsed }));
    } catch {
      if (requests.current.has(kind))
        setAids((prev) => ({ ...prev, [kind]: "error" }));
    } finally {
      clearTimeout(timeout);
      requests.current.delete(kind);
    }
  }
  function choose(next: Section) {
    setActive(next);
    if (next === "overview" || next === "file" || aids[next]) return;
    if (r.status !== "ready") setAids(prev => ({ ...prev, [next]: "empty" }));
    else void load(next);
  }
  const tags = [...new Set(r.ai_tags?.filter(Boolean))];
  return (
    <>
      <div className={s.tabs} role="group" aria-label="Reading and study tools">
        {sections.map(([key, label, Icon]) => (
          <button
            key={key}
            aria-pressed={active === key}
            onClick={() => choose(key)}
          >
            <Icon />
            {label}
          </button>
        ))}
      </div>
      <section className={s.paper}>
        {active === "overview" && (
          <>
            <h2>At a glance</h2>
            {r.ai_summary ? (
              <>
                <Prose text={r.ai_summary} />
                <small>AI-generated overview</small>
              </>
            ) : (
              <p>
                No overview is available yet. Open the document or select a
                study tool above.
              </p>
            )}
            {tags.length > 0 && (
              <>
                <h3>Topics</h3>
                <ul>
                  {tags.map((tag) => (
                    <li key={tag}>{tag}</li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}
        {active === "file" && (
          <>
            <h2>Original document</h2>
            <FilePreview resource={r} />
          </>
        )}
        {(["summary", "quiz", "flashcards"] as const).map((kind) => {
          const aid = aids[kind];
          if (!aid) return null;
          return (
            <div key={kind} hidden={active !== kind}>
              {aid === "loading" ? (
                <p role="status">Preparing study material…</p>
              ) : aid === "empty" ? (
                <p role="status">
                  {r.status === "ready"
                    ? "There isn’t enough readable material for this tool. Open the Document tab to view the file."
                    : "Study tools are available once this resource is published."}
                </p>
              ) : aid === "error" ? (
                <>
                  <p role="alert">
                    This study tool couldn’t load. Your other work is still
                    here.
                  </p>
                  <button onClick={() => load(kind)}>
                    <RotateCw />
                    Try again
                  </button>
                </>
              ) : aid.kind === "summary" ? (
                <>
                  <div className={s.pager}>
                    <h2>Study guide</h2>
                    <CopyButton label="Copy guide" text={aid.text} />
                  </div>
                  <Prose text={aid.text} />
                </>
              ) : aid.kind === "quiz" ? (
                <Quiz questions={aid.questions} />
              ) : (
                <Deck cards={aid.cards} />
              )}
            </div>
          );
        })}
      </section>
    </>
  );
}
