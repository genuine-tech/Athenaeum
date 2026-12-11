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
type Question = {
  question: string;
  options: string[];
  correct: string;
  explanation?: string;
};
type Card = { front: string; back: string };
type Aid =
  | { kind: "summary"; text: string }
  | { kind: "quiz"; questions: Question[] }
  | { kind: "flashcards"; cards: Card[] };
type Kind = Aid["kind"];
const sections = [
  ["overview", "Overview", BookOpen],
  ["file", "Document", FileText],
  ["summary", "Study guide", Sparkles],
  ["quiz", "Quiz", NotebookPen],
  ["flashcards", "Flashcards", Layers],
] as const;
type Section = (typeof sections)[number][0];
function parse(kind: Kind, value: unknown): Aid {
  if (typeof value === "string" && value.trim().startsWith("{")) {
    try {
      value = JSON.parse(value);
    } catch {
      /* Plain summaries may contain braces. */
    }
  }
  const obj =
    value && typeof value === "object"
      ? (value as Record<string, unknown>)
      : {};
  const text = typeof value === "string" ? value : obj.summary;
  if (kind === "summary" && typeof text === "string" && text.trim())
    return { kind, text };
  if (
    kind === "quiz" &&
    Array.isArray(obj.questions) &&
    obj.questions.length &&
    obj.questions.every(
      (q) =>
        typeof q?.question === "string" &&
        Array.isArray(q.options) &&
        q.options.length > 1 &&
        q.options.every((o: unknown) => typeof o === "string") &&
        typeof q.correct === "string" &&
        (!q.explanation || typeof q.explanation === "string"),
    )
  )
    return { kind, questions: obj.questions };
  if (
    kind === "flashcards" &&
    Array.isArray(obj.cards) &&
    obj.cards.length &&
    obj.cards.every(
      (c) => typeof c?.front === "string" && typeof c?.back === "string",
    )
  )
    return { kind, cards: obj.cards };
  throw Error("Incomplete study material");
}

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
    (q, i) => answers[i] === q.correct.trim().toUpperCase()[0],
  ).length;
  const answered = Object.keys(answers).length;
  const top = useRef<HTMLHeadingElement>(null);
  return (
    <>
      <h2 ref={top} tabIndex={-1}>
        Practice quiz
      </h2>
      <p role="status">
        {graded
          ? score +
            " of " +
            questions.length +
            " correct · " +
            Math.round((100 * score) / questions.length) +
            "%"
          : answered + " of " + questions.length + " answered"}
      </p>
      {questions.map((q, i) => (
        <fieldset className={s.question} key={i} disabled={graded}>
          <legend>
            {i + 1}. {q.question}
          </legend>
          {q.options.map((option, j) => {
            const letter = String.fromCharCode(65 + j);
            const correct = letter === q.correct.trim().toUpperCase()[0];
            return (
              <label key={j} data-correct={graded && correct}>
                <input
                  type="radio"
                  name={"question-" + i}
                  checked={answers[i] === letter}
                  onChange={() => set((prev) => ({ ...prev, [i]: letter }))}
                />
                {option}
                {graded && correct && <strong>Correct</strong>}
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
          if (graded) set({});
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
  function move(delta: number) {
    set((i) => Math.max(0, Math.min(cards.length - 1, i + delta)));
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
      <h2>Flashcards</h2>
      <button
        ref={card}
        className={s.card}
        onClick={() => flip(!back)}
        aria-pressed={back}
      >
        <small>
          {back ? "Answer" : "Question"} · {index + 1} of {cards.length}
        </small>
        <span aria-live="polite">
          {back ? cards[index].back : cards[index].front}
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
        <button disabled={index === cards.length - 1} onClick={() => move(1)}>
          Next
          <ArrowRight />
        </button>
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
    Partial<Record<Kind, Aid | "loading" | "error">>
  >({});
  async function load(kind: Kind) {
    setAids((prev) => ({ ...prev, [kind]: "loading" }));
    try {
      const res = await fetch(
        "/api/resources/" + encodeURIComponent(r.id) + "/generate-aid",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ aid_type: kind }),
        },
      );
      if (!res.ok) throw Error();
      const { aid } = await res.json();
      const parsed = parse(kind, aid?.content ?? aid);
      setAids((prev) => ({ ...prev, [kind]: parsed }));
    } catch {
      setAids((prev) => ({ ...prev, [kind]: "error" }));
    }
  }
  function choose(next: Section) {
    setActive(next);
    if (next !== "overview" && next !== "file" && !aids[next]) load(next);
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
