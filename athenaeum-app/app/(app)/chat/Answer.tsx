import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowUpRight, BookOpen, Sparkles } from "lucide-react";
import { CopyButton } from "../resources/[id]/StudyDesk";
import s from "./chat.module.css";

export type Source = { id: string; title: string };
export type Turn = {
  id: string;
  question: string;
  subject: string;
  answer?: string;
  sources: Source[];
  error?: string;
};
const path = (id: string) => "/resources/" + encodeURIComponent(id);
export function exportNotes(turns: Turn[]) {
  const notes = turns
    .map((t) =>
      [
        "## " + t.question,
        t.answer || t.error || "Awaiting an answer",
        ...t.sources.map(
          (source, i) =>
            "[" +
            (i + 1) +
            "] [" +
            source.title.replace(/[\[\]]/g, "") +
            "](" +
            location.origin +
            path(source.id) +
            ")",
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
          <h3>Sources</h3>
          {sources.map(({ id, title }, i) => (
            <Link key={id} href={path(id)}>
              <span>{i + 1}</span>
              <BookOpen />
              {title}
              <ArrowUpRight />
            </Link>
          ))}
        </section>
      ) : (
        <small>No sources were cited for this answer.</small>
      )}
      <CopyButton label="Copy answer" text={answer} />
    </article>
  );
}
