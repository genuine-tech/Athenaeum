import { useState } from "react";
import { ArrowLeft, Check, Search } from "lucide-react";
import { matchesIsbn } from "@/lib/isbn.mjs";
import { inventoryTotals, type StockPlan } from "@/lib/inventory";
import s from "./inventory.module.css";

const status = { create: "New edition", add: "Add copy", skip: "Already registered" };

type Props = {
  plan: StockPlan;
  source: string;
  manual: boolean;
  busy: boolean;
  back: () => void;
  save: () => void;
};

export default function InventoryReview({ plan, source, manual, busy, back, save }: Props) {
  const [query, setQuery] = useState("");
  const { copies, editions, skipped } = inventoryTotals(plan.entries);
  const term = query.trim().toLowerCase();
  const entries = plan.entries.filter(row =>
    matchesIsbn(row.isbn, term) || [row.accession, row.title, row.isbn, status[row.action]].join(" ").toLowerCase().includes(term));
  const label = copies === 1 ? "Register 1 copy" : "Register " + copies + " copies";

  return (
    <section className={s.review} aria-labelledby="inventory-review-heading">
      <div>
        <h4 id="inventory-review-heading">Review changes</h4>
        <p className={s.source}><span title={source}>{source}</span>
          <span>· {plan.entries.length} {plan.entries.length === 1 ? "row" : "rows"}</span>
        </p>
      </div>
      <dl className={s.totals}>
        <div><dt>Copies to add</dt><dd>{copies}</dd></div>
        <div><dt>New editions</dt><dd>{editions}</dd></div>
        <div><dt>Unchanged</dt><dd>{skipped}</dd></div>
      </dl>
      {plan.entries.length > 6 && (
        <label className={s.filter}>
          <Search size={17} aria-hidden="true" />
          <input type="search" value={query} aria-label="Filter preview rows"
            placeholder="Search preview" onChange={e => setQuery(e.target.value)} />
          <span role="status">{entries.length} of {plan.entries.length}</span>
        </label>
      )}
      {entries.length ? (
        <ul className={s.entries} aria-label="Registration preview" role="list"
          tabIndex={entries.length > 2 ? 0 : undefined}>
          {entries.map(row => (
            <li key={row.accession}>
              <div className={s.copy}>
                <span>Line {row.line - (manual ? 1 : 0)}</span>
                <code>{row.accession}</code>
              </div>
              <div className={s.edition}>
                <strong>{row.title}</strong>
                <span>{row.authors}</span>
                <span>{[row.isbn && "ISBN " + row.isbn, row.category, row.course_code, row.call_no, row.rack]
                  .filter(Boolean).join(" · ")}</span>
              </div>
              <span className={s.tag} data-action={row.action}>{status[row.action]}</span>
            </li>
          ))}
        </ul>
      ) : <p>No preview rows match. Clear the search to see the full batch.</p>}
      {!copies && <p role="status">Every copy is already registered. No changes are needed.</p>}
      <div className={s.footer}>
        <button type="button" disabled={busy} className={s.secondary} onClick={back}>
          <ArrowLeft size={16} aria-hidden="true" /> Back to entry
        </button>
        {copies > 0 && <>
          <p>{term ? "Saving includes all rows, even those hidden by search." : "Existing copies and loans stay unchanged."}</p>
          <button type="button" disabled={busy} className={s.primary} onClick={save}>
            <Check size={16} aria-hidden="true" /> {busy ? "Registering…" : label}
          </button>
        </>}
      </div>
    </section>
  );
}
