import { answerWithReferences } from "@/lib/chat-presentation";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowUpRight, BookOpen, Sparkles } from "lucide-react";
import { CopyButton } from "../resources/[id]/StudyDesk";
import s from "./chat.module.css";

export type Source = { id: string; title: string; quotes?: string[] };
export type Turn = {
  id: string;
  question: string;
  subject: string;
  answer?: string;
  sources: Source[];
  related?: boolean;
  error?: string;
};
const path = (id: string) => "/resources/" + encodeURIComponent(id);
export function exportNotes(turns: Turn[]) {
  const notes = turns
    .map((t) =>
      [
        "## " + t.question,
        answerWithReferences(
          t.answer || t.error || "Awaiting an answer",
          t.sources,
          location.origin,
          t.related,
        ),
      ].join("\n\n"),
    )
    .join("\n\n---\n\n");
  const url = URL.createObjectURL(
    new Blob(["# Athenaeum study notes\n\n" + notes], {
      type: "text/markdown;charset=utf-8",
    }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "athenaeum-" + new Date().toISOString().slice(0, 10) + ".md";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const FormattedAnswer = dynamic(() => import("./FormattedAnswer"), {
  loading: () => <p role="status">Formatting answer…</p>,
});
export function Answer({ turn }: { turn: Turn }) {
  const { answer = "", sources } = turn;
  return (
    <article className={s.answer}>
      <header>
        <Sparkles />
        Athenaeum Copilot
      </header>
      <FormattedAnswer text={answer} sources={sources} />
      {sources.length ? (
        <section className={s.sources}>
          <h3>{turn.related ? "Related reading" : "Sources"} · {sources.length}</h3>
          {sources.map(({ id, title, quotes }, i) => (
            <div key={id} className={s.source}>
              <Link href={path(id)}>
                <span>{i + 1}</span>
                <BookOpen aria-hidden="true" />
                {title}
                <ArrowUpRight aria-hidden="true" />
              </Link>
              {!!quotes?.length && (
                <details
                  onToggle={event => {
                    const details = event.currentTarget;
                    if (details.open) {
                      const composer = document.getElementById("copilot-composer");
                      const bottom = composer?.getBoundingClientRect().top ?? window.innerHeight;
                      const rect = details.getBoundingClientRect();
                      const overlap = rect.bottom - Math.min(window.innerHeight, bottom) + 22;
                      if (overlap > 0) {
                        window.scrollBy(0, Math.min(overlap, Math.max(0, rect.top - 96)));
                      }
                    }
                  }}
                >
                  <summary>
                    {quotes.length === 1 ? "Supporting passage" : `${quotes.length} supporting passages`}
                  </summary>
                  {quotes.map(quote => <blockquote key={quote}>{quote}</blockquote>)}
                </details>
              )}
            </div>
          ))}
        </section>
      ) : (
        <small>No sources were cited for this answer.</small>
      )}
      <CopyButton
        label="Copy answer"
        text={() => answerWithReferences(answer, sources, location.origin, turn.related)}
      />
    </article>
  );
}
