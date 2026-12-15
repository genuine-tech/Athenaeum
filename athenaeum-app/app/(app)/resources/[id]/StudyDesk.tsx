"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Copy,
  FileText,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  ChevronDown,
  ChevronRight,
  Type,
  Search,
  Layers,
  NotebookPen,
  RotateCw,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { readAid, type Question, type Card, type Aid, type Kind } from "@/lib/study-aid";
import type { Resource } from "../../browse/resource";
import { Cover, FilePreview, fileInfo, titleOf } from "../../browse/ResourcePresentation";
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
const Guide = dynamic(() => import("../../chat/FormattedAnswer"), {
  loading: () => <p role="status">Formatting study guide…</p>,
});

const sections = [
  ["overview", "Overview", BookOpen],
  ["document", "Document", FileText],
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
  const fields = useRef<(HTMLFieldSetElement | null)[]>([]);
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
      <div className={s.jump} role="group" aria-label="Go to question">
        {questions.map((q, i) => {
          const correct = answers[i] === q.correct;
          if (reviewOnly && correct) return null;
          const status = graded ? (correct ? "Correct" : "Missed")
            : answers[i] ? "Answered" : "Unanswered";
          return (
            <button
              key={i}
              data-status={status}
              title={status}
              aria-label={`Question ${i + 1}, ${status.toLowerCase()}`}
              onClick={() => {
                const field = fields.current[i];
                if (!field) return;
                const target = field.querySelector<HTMLInputElement>("input:checked")
                  ?? field.querySelector<HTMLInputElement>("input");
                if (graded || !target) field.focus({ preventScroll: true });
                else target.focus({ preventScroll: true });
                field.scrollIntoView({ block: "start" });
              }}
            >
              {i + 1}
              {status === "Missed" ? <Minus /> : status !== "Unanswered" && <Check />}
            </button>
          );
        })}
      </div>
      {graded && score < total && (
        <button aria-pressed={reviewOnly} onClick={() => setReviewOnly(!reviewOnly)}>
          {reviewOnly ? "Show all questions" : `Review missed questions (${total - score})`}
        </button>
      )}
      {questions.map((q, i) => (
        <fieldset className={s.question} key={i} disabled={graded}
          tabIndex={-1} ref={el => { fields.current[i] = el; }}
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
        <span aria-live="polite" key={current + ":" + back}>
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

function DocumentReader({ resource }: { resource: Resource }) {
  const { format, url } = fileInfo(resource);
  const image = !!url && ["PNG", "JPG", "WEBP"].includes(format);
  const [zoom, setZoom] = useState(100);
  const frame = useRef<HTMLDivElement>(null);
  const anchor = useRef<{ x: number; y: number } | null>(null);

  function magnify(value: number) {
    const el = frame.current;
    if (!el || value === zoom) return;
    anchor.current = {
      x: (el.scrollLeft + el.clientWidth / 2) / el.scrollWidth,
      y: (el.scrollTop + el.clientHeight / 2) / el.scrollHeight,
    };
    setZoom(value);
  }

  useLayoutEffect(() => {
    const el = frame.current;
    const point = anchor.current;
    if (!el || !point) return;
    el.scrollLeft = point.x * el.scrollWidth - el.clientWidth / 2;
    el.scrollTop = point.y * el.scrollHeight - el.clientHeight / 2;
    anchor.current = null;
  }, [zoom]);

  return (
    <div className={s.document}>
      <div className={s.documentHeading}>
        <h2>Original document</h2>
        {image && (
          <div className={s.stepper} role="group" aria-label="Image zoom">
            <button aria-label="Zoom out" disabled={zoom <= 100} onClick={() => magnify(zoom - 25)}><Minus /></button>
            <output aria-label="Zoom level">{zoom}%</output>
            <button aria-label="Zoom in" disabled={zoom >= 300} onClick={() => magnify(zoom + 25)}><Plus /></button>
            <button disabled={zoom === 100} onClick={() => magnify(100)}>Fit width</button>
          </div>
        )}
      </div>
      {image ? (
        <div ref={frame} className={s.imageFrame} tabIndex={0} role="region"
          aria-label="Scrollable document image" style={{ "--image-width": zoom + "%" } as React.CSSProperties}>
          <FilePreview resource={resource} />
        </div>
      ) : <FilePreview resource={resource} />}
    </div>
  );
}

export function StudyDesk({ resource: r, tab }: {
  resource: Resource;
  tab: string | null;
}) {
  const [active, label] = sections.find(([key]) => key === tab) ?? sections[0];
  const [focus, setFocus] = useState(false);
  const [size, resize] = useState(17);
  const [serif, setSerif] = useState(false);
  const [spacious, setSpacious] = useState(false);
  const [settings, setSettings] = useState(false);
  const [visitedDocument, setVisitedDocument] = useState(active === "document");
  const readable = active === "overview" || active === "summary";
  const desk = useRef<HTMLDivElement>(null);
  const focusButton = useRef<HTMLButtonElement>(null);
  const settingsButton = useRef<HTMLButtonElement>(null);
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
  const load = useCallback(async (kind: Kind) => {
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
      if (requests.current.get(kind) === controller)
        setAids((prev) => ({ ...prev, [kind]: "error" }));
    } finally {
      clearTimeout(timeout);
      if (requests.current.get(kind) === controller) requests.current.delete(kind);
    }
  }, [r.id]);

  useEffect(() => {
    if (active === "overview" || active === "document" || aids[active]) return;
    const timer = window.setTimeout(() => {
      if (r.status === "ready") void load(active);
      else setAids(prev => ({ ...prev, [active]: "empty" }));
    }, 0);
    return () => clearTimeout(timer);
  }, [active, aids, load, r.status]);

  useEffect(() => {
    if (!focus && !settings) return;
    function exit(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented || document.querySelector("dialog[open]")) return;
      if (settings) {
        setSettings(false);
        settingsButton.current?.focus();
      } else {
        setFocus(false);
        focusButton.current?.focus({ preventScroll: true });
      }
    }
    document.addEventListener("keydown", exit);
    return () => document.removeEventListener("keydown", exit);
  }, [focus, settings]);

  function choose(next: Section) {
    setSettings(false);
    if (next === "document") setVisitedDocument(true);
    const url = new URL(location.href);
    if (next === "overview") url.searchParams.delete("tab");
    else url.searchParams.set("tab", next);
    window.history.replaceState(null, "", url);
    desk.current?.scrollIntoView({ block: "start" });
  }
  const tags = [...new Set(r.ai_tags?.filter(Boolean))];
  return (
    <div className={s.desk} ref={desk} data-focus={focus}>
      <div className={s.tabs} role="group" aria-label="Reading and study tools">
        <Cover resource={r} />
        {sections.map(([key, label, Icon]) => (
          <button
            key={key}
            aria-pressed={active === key}
            onClick={() => choose(key)}
          >
            <Icon aria-hidden="true" />
            {label}
            <ChevronRight aria-hidden="true" />
          </button>
        ))}
      </div>
      <section className={s.paper} aria-label={label} data-serif={serif} data-spacious={spacious}
        style={{ "--reading-size": size + "px" } as React.CSSProperties}>
        <div className={s.toolbar}>
        <div className={s.readerTools}>
          {focus ? (
            <label className={s.sectionPicker}>
              <select aria-label="Study section" value={active}
                onChange={event => choose(event.currentTarget.value as Section)}>
                {sections.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
              </select>
              <ChevronDown aria-hidden="true" />
            </label>
          ) : <span>Study desk</span>}
          {readable && (
            <button ref={settingsButton} type="button" aria-label="Reading settings"
              title="Reading settings" aria-expanded={settings} aria-controls="reading-settings"
              onClick={() => setSettings(!settings)}>
              <Type aria-hidden="true" /><span className={s.settingLabel}>Reading settings</span>
            </button>
          )}
          <button
            ref={focusButton}
            onClick={() => {
              setSettings(false);
              setFocus(!focus);
              requestAnimationFrame(() => desk.current?.scrollIntoView({ block: "start" }));
            }}
            aria-pressed={focus}
            title={focus ? "Exit focus (Escape)" : "Hide the header and study tools"}
          >
            {focus ? <Minimize2 /> : <Maximize2 />}
            {focus ? "Exit focus" : "Focus"}
          </button>
        </div>
        {readable && (
          <div id="reading-settings" className={s.preferences} hidden={!settings}
            role="group" aria-label="Reading settings">
            <div className={s.stepper} role="group" aria-label="Reading text size">
              <button aria-label="Decrease text size" disabled={size <= 15} onClick={() => resize(size - 2)}><Minus /></button>
              <output aria-label="Text size">{size}px</output>
              <button aria-label="Increase text size" disabled={size >= 25} onClick={() => resize(size + 2)}><Plus /></button>
            </div>
            <button aria-pressed={serif} onClick={() => setSerif(!serif)}>Serif text</button>
            <button aria-pressed={spacious} onClick={() => setSpacious(!spacious)}>Extra spacing</button>
            <button onClick={() => { resize(17); setSerif(false); setSpacious(false); }}>
              <RotateCw aria-hidden="true" /> Reset
            </button>
          </div>
        )}
        </div>
        {focus && <p className={s.readingTitle}>{titleOf(r)}</p>}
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
                study tool.
              </p>
            )}
            {tags.length > 0 && (
              <>
                <h3>Topics</h3>
                <ul>
                  {tags.map((tag) => (
                    <li key={tag}>
                      <Link href={"/browse?search=" + encodeURIComponent(tag)} aria-label={"Find " + tag + " in the Vault"}>
                        <Search aria-hidden="true" />{tag}
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}
        {(visitedDocument || active === "document") && (
          <div hidden={active !== "document"}>
            <DocumentReader resource={r} />
          </div>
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
                  <div className={s.guide}>
                    <Guide text={aid.text} sources={[]} />
                  </div>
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
    </div>
  );
}
