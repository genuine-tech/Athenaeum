import { useEffect, useState } from "react";
import { BookOpenCheck, ChevronDown, RefreshCw } from "lucide-react";
import { campusRequest } from "@/lib/campus-request";
import { editionReview, type EditionReview } from "@/lib/edition-review";
import EditionRows from "./EditionRows";
import s from "./comparison.module.css";

const time = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit",
});

function LiveResults({ account }: { account: string }) {
  const [attempt, setAttempt] = useState(0);
  const [response, setResponse] = useState<{ attempt: number; result: EditionReview | null }>();
  const pending = response?.attempt !== attempt;
  const result = pending ? null : response.result;

  useEffect(() => {
    const controller = new AbortController();
    async function compare() {
      try {
        const res = await campusRequest("/api/library/inventory?view=editions", account, {
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]),
        });
        if (!res.ok) throw new Error();
        const result = editionReview(await res.json());
        if (!controller.signal.aborted) setResponse({ attempt, result });
      } catch {
        if (!controller.signal.aborted) setResponse({ attempt, result: null });
      }
    }
    void compare();
    return () => controller.abort();
  }, [account, attempt]);

  return (
    <div className={s.body}>
      <div className={s.toolbar}>
        <div role="status" aria-atomic="true">
          {pending ? "Checking digital titles…" : result ? (
            <>
              <strong>{result.issues ? result.issues + " to review" : "All titles matched"}</strong>
              <p>{result.rows.length} checked · <time dateTime={result.checkedAt}>{time.format(new Date(result.checkedAt))} IST</time></p>
            </>
          ) : "Couldn’t compare titles. Try again."}
        </div>
        <button type="button" className={s.retry} aria-disabled={pending}
          onClick={() => { if (!pending) setAttempt(value => value + 1); }}>
          <RefreshCw size={14} aria-hidden="true" /> Check again
        </button>
      </div>
      {result && <EditionRows rows={result.rows} />}
    </div>
  );
}

export default function CatalogueComparison({ account }: { account: string }) {
  const [open, setOpen] = useState(false);
  return (
    <details className={s.compare} onToggle={event => setOpen(event.currentTarget.open)}>
      <summary>
        <BookOpenCheck size={16} aria-hidden="true" />
        Compare live titles
        <ChevronDown size={16} aria-hidden="true" />
      </summary>
      {open && <LiveResults key={account} account={account} />}
    </details>
  );
}
