import { useState } from "react";
import { Check, Copy, RefreshCw } from "lucide-react";
import type { LibraryAction, LibrarySnapshot } from "@/lib/library";
import s from "./library.module.css";
import sheet from "./reading.module.css";

const pickupTime = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit",
});
const dueDate = new Intl.DateTimeFormat("en-IN", {
  timeZone: "UTC", day: "numeric", month: "short", year: "numeric",
});

function Reference({ id }: { id: string }) {
  const [status, setStatus] = useState<"copied" | "manual" | null>(null);
  async function copy() {
    try {
      await navigator.clipboard.writeText(id);
      setStatus("copied");
    } catch {
      setStatus("manual");
    }
  }
  return (
    <details className={sheet.reference}>
      <summary>Desk reference</summary>
      <code>{id}</code>
      <button className={s.action} type="button" onClick={copy}>
        {status === "copied" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
        {status === "copied" ? "Copied" : "Copy reference"}
      </button>
      {status === "manual" && <p role="status">Select the code above to copy it manually.</p>}
    </details>
  );
}

export default function ReaderShelf({ data, busy, perform, refresh, watching, delayed, onWatch }: {
  data: LibrarySnapshot;
  busy: boolean;
  perform: (action: LibraryAction) => void;
  refresh: () => void;
  watching: boolean;
  delayed: boolean;
  onWatch: (value: boolean) => void;
}) {
  const holds = data.items.filter(item => item.pickup).length;
  return (
    <section className={s.loans} aria-labelledby="shelf-heading">
      <div className={sheet.shelfTop}>
        <div>
          <h3 id="shelf-heading">My shelf <span>{data.items.length} / 6</span></h3>
          <p>{data.items.length
            ? `${holds} on hold · ${data.items.length - holds} on loan · Show your reference at the desk.`
            : "No holds or loans. Online reading doesn’t use a slot."}</p>
        </div>
        <button className={s.action} type="button" onClick={refresh} disabled={busy}>
          <RefreshCw aria-hidden="true" /> Refresh
        </button>
      </div>
      <div className={sheet.monitor}>
        <label className={s.check}>
          <input type="checkbox" checked={watching} onChange={event => onWatch(event.target.checked)} />
          Refresh availability every minute
        </label>
        {watching && <span role="status" className={delayed ? s.error : undefined}>
          {delayed ? "Update delayed. Retrying automatically." : "While this tab is visible"}
        </span>}
      </div>
      {data.items.length > 0 && (
        <ul className={s.loanList} role="list">
          {data.items.map(item => {
            const overdue = item.due !== null && item.due < data.today;
            const title = data.catalog.find(book => book.id === item.book)?.title ?? "Library copy";
            return (
              <li className={s.loan} key={item.id}>
                <div className={s.loanInfo}>
                  <h4>{title}</h4>
                  <p>Copy {item.accession}</p>
                  <Reference id={item.id} />
                </div>
                <div className={s.loanAction}>
                  <div className={s.due}>
                    <span>{item.pickup ? "Pick up by" : overdue ? "Overdue since" : "Due date"}</span>
                    <strong className={overdue ? s.error : undefined}>
                      {item.pickup !== null
                        ? pickupTime.format(new Date(item.pickup)) + " IST"
                        : dueDate.format(new Date(item.due))}
                    </strong>
                  </div>
                  {overdue || item.renewed ? (
                    <span className={s.unavailable}>{overdue ? "Return at the desk" : "Renewal used"}</span>
                  ) : (
                    <button className={s.action} type="button" disabled={busy}
                      onClick={() => perform({ action: item.pickup ? "cancel" : "renew", target: item.id })}>
                      {item.pickup ? "Cancel hold" : "Renew for 14 days"}
                      <span className="sr-only">for {title}</span>
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
