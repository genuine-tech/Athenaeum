"use client";

import type { Ref } from "react";
import {
  BookOpen,
  ChevronDown,
  CircleAlert,
  Loader2,
  Sparkles,
} from "lucide-react";
import {
  prepTargetKey,
  type PrepGuide,
  type PrepTarget,
} from "@/lib/placement-prep";
import placement from "./placement.module.css";
import styles from "./coach.module.css";

export type CoachSession = { target: PrepTarget } & (
  | { state: "idle" | "loading" | "error" }
  | { state: "ready"; guide: PrepGuide; isSample: boolean }
);

interface InterviewCoachProps {
  targets: PrepTarget[];
  session: CoachSession | null;
  headingRef: Ref<HTMLHeadingElement>;
  onSelect: (target: PrepTarget) => void;
  onGenerate: (target: PrepTarget) => void;
  onBrowseDrives: () => void;
}

export function InterviewCoach({
  targets,
  session,
  headingRef,
  onSelect,
  onGenerate,
  onBrowseDrives,
}: InterviewCoachProps) {
  const target = session?.target ?? targets[0];
  const state = session?.state ?? "idle";
  const actionLabel = {
    idle: "Generate guide",
    loading: "Preparing guide…",
    error: "Try again",
    ready: "Generate again",
  }[state];

  return (
    <section className={styles.coach} aria-labelledby="interview-coach-title">
      <header className={styles.header}>
        <h2 id="interview-coach-title" ref={headingRef} tabIndex={-1}>
          Interview coach
        </h2>
        <p>
          Practice technical questions and prepare examples for your interview.
        </p>
      </header>

      {target ? (
        <form
          className={styles.controls}
          onSubmit={(event) => {
            event.preventDefault();
            if (state !== "loading") onGenerate(target);
          }}
        >
          <label className={styles.field}>
            <span>Role to prepare for</span>
            <span className={styles.select}>
              <select
                value={prepTargetKey(target)}
                onChange={(event) => {
                  const next = targets.find(
                    (option) => prepTargetKey(option) === event.target.value,
                  );
                  if (next) onSelect(next);
                }}
              >
                {targets.map((option) => (
                  <option
                    key={prepTargetKey(option)}
                    value={prepTargetKey(option)}
                  >
                    {option.company} · {option.role}
                  </option>
                ))}
              </select>
              <span className={styles.selectedText} aria-hidden="true">
                {target.company} · {target.role}
              </span>
              <ChevronDown aria-hidden="true" />
            </span>
          </label>
          <button
            type="submit"
            aria-disabled={state === "loading"}
            className={`${placement.primary} ${styles.generate}`}
          >
            {state === "loading" ? (
              <Loader2
                className="animate-spin motion-reduce:animate-none"
                aria-hidden="true"
              />
            ) : (
              <Sparkles aria-hidden="true" />
            )}
            {actionLabel}
          </button>
        </form>
      ) : (
        <div className={placement.empty}>
          <BookOpen aria-hidden="true" />
          <h3>No roles available for prep</h3>
          <button
            type="button"
            className={placement.secondary}
            onClick={onBrowseDrives}
          >
            Browse drives
          </button>
        </div>
      )}

      {target && (
        <div className={styles.status} role="status">
          {state === "loading" && (
            <p>
              Preparing questions for {target.role} at {target.company}.
            </p>
          )}
          {state === "ready" && (
            <span className="sr-only">
              Practice guide ready for {target.role} at {target.company}.
            </span>
          )}
        </div>
      )}
      {state === "error" && (
        <p role="alert" className={styles.error}>
          <CircleAlert aria-hidden="true" /> The guide could not be loaded. You
          can try again for the same role.
        </p>
      )}

      {session?.state === "ready" && (
        <div className={styles.guide}>
          <section className={styles.focus} aria-label="Practice focus">
            <div>
              <p className={styles.company}>{session.target.company}</p>
              <h3>{session.target.role}</h3>
              <span className={styles.source}>
                {session.isSample ? "Sample guide" : "AI-generated practice"}
              </span>
            </div>
            <div>
              <p className={styles.focusLabel}>Practice focus</p>
              <p>{session.guide.interviewFocus}</p>
              {session.isSample && (
                <p className={styles.sampleNote}>
                  This guide uses general practice questions.
                </p>
              )}
            </div>
          </section>

          <div className={styles.study}>
            <section
              className={styles.questions}
              aria-labelledby="practice-questions-title"
            >
              <h3 id="practice-questions-title">Technical practice</h3>
              {session.guide.technicalQuestions.map(
                ({ topic, question, hint }, index) => (
                  <article
                    className={styles.question}
                    key={`${index}-${question}`}
                  >
                    <p className={styles.topic}>{topic}</p>
                    <h4>{question}</h4>
                    <details className={styles.hint}>
                      <summary>
                        <span className={styles.showHint}>Show hint</span>
                        <span className={styles.hideHint}>Hide hint</span>
                        <span className="sr-only">
                          {" "}
                          for question {index + 1}
                        </span>
                        <ChevronDown aria-hidden="true" />
                      </summary>
                      <p>{hint}</p>
                    </details>
                  </article>
                ),
              )}
            </section>

            <aside
              className={styles.notes}
              aria-label="Interview preparation notes"
            >
              <section className={styles.note}>
                <h3>Behavioral prep</h3>
                <p>{session.guide.behavioralTip}</p>
              </section>
              {session.guide.dosAndDonts.length > 0 && (
                <section className={styles.note}>
                  <h3>Interview tips</h3>
                  <ul>
                    {session.guide.dosAndDonts.map((tip, index) => (
                      <li key={`${index}-${tip}`}>{tip}</li>
                    ))}
                  </ul>
                </section>
              )}
            </aside>
          </div>
        </div>
      )}
    </section>
  );
}
