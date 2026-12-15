import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, ChevronDown, Lightbulb, RotateCcw } from "lucide-react";
import { prepTargetKey, type PrepGuide, type PrepTarget } from "@/lib/placement-prep";
import styles from "./coach.module.css";
import placement from "./placement.module.css";

type Draft = { text: string; checks: number[]; reviewing: boolean };
const blank: Draft = { text: "", checks: [], reviewing: false };

const warmupChecks = [
  ["I named a relevant project", "Name the project and the problem it solved."],
  ["I described my contribution", "Explain one decision you made and why."],
  ["I connected the result to the role", "Close with an outcome and how it prepares you for this role."],
];
const technicalChecks = [
  ["I explained my approach", "Start by stating your assumptions and how you would solve the problem."],
  ["I worked through an example", "Use a concrete example to show how your approach works."],
  ["I discussed a trade-off", "Explain one limitation and when you would choose another approach."],
];

export function PracticeDesk({ target, guide, sample }: {
  target: PrepTarget;
  guide?: PrepGuide;
  sample: boolean;
}) {
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [positions, setPositions] = useState<Record<string, number>>({});
  const heading = useRef<HTMLHeadingElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const questions = [
    ...(guide?.technicalQuestions ?? []),
    {
      topic: "Warm-up",
      question: `Which project best prepared you for the ${target.role} role at ${target.company}?`,
      hint: "Choose one project. Describe the challenge, what you personally did and what changed as a result.",
    },
  ];
  const role = prepTargetKey(target);
  const keys = questions.map(({ topic, question }, i) =>
    JSON.stringify([role, i === questions.length - 1 ? "warmup" : i, topic, question]));
  const setKey = JSON.stringify(keys);
  const index = positions[setKey] ?? 0;
  const current = questions[index];
  const key = keys[index];
  const draft = drafts[key] ?? blank;
  const checks = index === questions.length - 1 ? warmupChecks : technicalChecks;
  const words = draft.text.trim().split(/\s+/).filter(Boolean).length;
  const complete = (id: string) => drafts[id]?.checks.length === checks.length;
  const done = keys.filter(complete).length;
  const suggestion = checks.find((_, i) => !draft.checks.includes(i))?.[1];

  function update(changes: Partial<Draft>) {
    setDrafts(previous => ({ ...previous, [key]: { ...(previous[key] ?? blank), ...changes } }));
  }

  function select(next: number) {
    setPositions(previous => ({ ...previous, [setKey]: next }));
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "start" });
  }

  return (
    <div className={styles.study}>
      <section className={styles.question} aria-labelledby="practice-prompt">
        <div className={styles.kicker}>
          <span className={styles.topic}>{current.topic}</span>
          {guide && <span>Question {index + 1} of {questions.length}</span>}
        </div>
        <h3 id="practice-prompt" ref={heading} tabIndex={-1}>{current.question}</h3>
        <details className={styles.hint} key={key}>
          <summary>
            <Lightbulb aria-hidden="true" />
            <span className={styles.showHint}>Show hint</span>
            <span className={styles.hideHint}>Hide hint</span>
            <ChevronDown aria-hidden="true" />
          </summary>
          <p>{current.hint}</p>
        </details>
        <div className={styles.kicker}>
          <label htmlFor="practice-answer">Your answer</label>
          <span>{words} {words === 1 ? "word" : "words"}</span>
        </div>
        <textarea
          ref={input}
          id="practice-answer"
          rows={5}
          placeholder="Write your answer as you would say it in the interview…"
          aria-describedby="draft-note"
          autoComplete="off"
          spellCheck={false}
          value={draft.text}
          onChange={event => update({ text: event.target.value, reviewing: false, checks: [] })}
        />
        <p id="draft-note" className={styles.privacy}>
          Drafts stay in this tab until you leave Placements or refresh.
          {guide && " A new guide replaces the technical questions."}
        </p>
        <div className={styles.actions}>
          <button type="button" className={placement.primary} disabled={!words}
            aria-expanded={draft.reviewing}
            onClick={() => update({ reviewing: !draft.reviewing })}>
            {draft.reviewing ? "Hide self-review" : "Review my answer"} <ChevronDown aria-hidden="true" />
          </button>
          {guide && index > 0 && (
            <button type="button" className={placement.secondary} onClick={() => select(index - 1)}>
              <ArrowLeft aria-hidden="true" /> Previous
            </button>
          )}
          {guide && index + 1 < questions.length && (
            <button type="button" className={placement.secondary} onClick={() => select(index + 1)}>
              Next question <ArrowRight aria-hidden="true" />
            </button>
          )}
        </div>
        {draft.reviewing && (
          <fieldset className={styles.review}>
            <legend>Check your answer</legend>
            {checks.map(([label], i) => (
              <label key={label}>
                <input type="checkbox" checked={draft.checks.includes(i)}
                  onChange={event => update({
                    checks: event.target.checked ? [...draft.checks, i] : draft.checks.filter(n => n !== i),
                  })} />
                {label}
              </label>
            ))}
            <p role="status">{suggestion ?? "All three points covered. Try saying your answer aloud without reading it."}</p>
            <button type="button" className={placement.secondary} onClick={() => input.current?.focus()}>
              <RotateCcw aria-hidden="true" /> Revise answer
            </button>
          </fieldset>
        )}
      </section>
      <aside className={styles.notes} aria-label="Practice guide">
        {guide && (
          <section className={styles.note}>
            <div className={styles.kicker}>
              <h3>Practice set</h3>
              <span>{done} of {keys.length} reviewed</span>
            </div>
            <progress value={done} max={keys.length} aria-label="Questions reviewed" />
            {questions.map(({ topic }, i) => (
              <button className={styles.step} key={keys[i]} type="button"
                aria-current={i === index ? "step" : undefined} onClick={() => select(i)}>
                <span>{String(i + 1).padStart(2, "0")}</span>{topic}
                {complete(keys[i]) && <><Check aria-hidden="true" /><span className="sr-only">Reviewed</span></>}
              </button>
            ))}
          </section>
        )}
        <section className={styles.note}>
          <span className={styles.company}>{guide ? sample ? "Sample guide" : "AI-generated practice" : target.company}</span>
          <h3>{guide ? "Practice focus" : "Structure your answer"}</h3>
          {guide ? <p>{guide.interviewFocus}</p> : (
            <ol className={styles.outline}>
              <li><strong>Context</strong>What problem were you solving?</li>
              <li><strong>Action</strong>Which decision did you own?</li>
              <li><strong>Result</strong>What changed, and why does it matter here?</li>
            </ol>
          )}
        </section>
        {guide && (
          <section className={styles.note}>
            <h3>Behavioral prep</h3>
            <p>{guide.behavioralTip}</p>
            {guide.dosAndDonts.length > 0 && (
              <ul>{guide.dosAndDonts.map((tip, i) => <li key={i}>{tip}</li>)}</ul>
            )}
          </section>
        )}
      </aside>
    </div>
  );
}
