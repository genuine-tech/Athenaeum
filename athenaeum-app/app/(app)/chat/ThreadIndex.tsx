import { useId, useRef, useState } from "react";
import { ArrowDown, ArrowUpRight, ListFilter, Search, X } from "lucide-react";
import type { Turn } from "./Answer";
import s from "./chat.module.css";

export function ThreadIndex({ turns, jump, subjectName }: {
  turns: Turn[];
  jump: (index: number) => void;
  subjectName: (id: string) => string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const heading = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const matches = open ? turns.flatMap((turn, index) => {
    const subject = subjectName(turn.subject);
    const text = [subject, turn.question, turn.answer].join(" ").toLowerCase();
    if (!terms.every(term => text.includes(term))) return [];
    const answer = turn.answer ?? "";
    const hit = terms.length ? answer.toLowerCase().indexOf(terms[0]) : -1;
    const start = Math.max(0, hit - 36);
    return [{
      turn, subject, index,
      excerpt: (start ? "…" : "") + answer.slice(start, start + 160),
    }];
  }) : [];

  function choose(index: number) {
    dialog.current?.close();
    jump(index);
  }

  return (
    <div className={s.navigator}>
      <button type="button" aria-haspopup="dialog" onClick={() => {
        setOpen(true);
        dialog.current?.showModal();
        search.current?.focus();
      }}>
        <ListFilter aria-hidden="true" /> Find in chat <span>{turns.length}</span>
      </button>
      <button type="button" onClick={() => jump(turns.length - 1)}>
        Latest <ArrowDown aria-hidden="true" />
      </button>
      <dialog ref={dialog} aria-labelledby={heading} className={s.index}
        onClose={() => {
          setOpen(false);
          setQuery("");
        }}>
        <header>
          <h2 id={heading}>Find in chat</h2>
          <button type="button" aria-label="Close chat search" onClick={() => dialog.current?.close()}>
            <X aria-hidden="true" />
          </button>
        </header>
        <div className={s.findField}>
          <Search aria-hidden="true" />
          <input type="search" ref={search} value={query} autoComplete="off"
            aria-label="Search questions, answers and subjects"
            placeholder="Search this conversation…"
            onChange={event => setQuery(event.currentTarget.value)}
            onKeyDown={event => {
              if (event.key === "Enter" && !event.nativeEvent.isComposing && matches.length) {
                event.preventDefault();
                choose(matches[0].index);
              }
            }} />
        </div>
        <p role="status">
          {matches.length ? `${matches.length} of ${turns.length} questions` : "No matches. Try a different term."}
        </p>
        <ol key={query} className={s.matchList}>
          {matches.map(({ turn, subject, index, excerpt }) => (
            <li key={turn.id}>
              <button type="button" onClick={() => choose(index)}>
                <span>
                  <small>Question {index + 1} · {subject}</small>
                  <strong>{turn.question}</strong>
                  <span>{excerpt || turn.error || "Waiting for a reply…"}</span>
                </span>
                <ArrowUpRight aria-hidden="true" />
              </button>
            </li>
          ))}
        </ol>
      </dialog>
    </div>
  );
}
