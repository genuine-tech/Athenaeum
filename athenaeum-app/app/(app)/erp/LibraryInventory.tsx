import { useEffect, useRef, useState } from "react";
import { CheckCircle2, ChevronDown, PackagePlus, TriangleAlert } from "lucide-react";
import { campusRequest } from "@/lib/campus-request";
import type { LibraryBook } from "@/lib/library";
import {
  copyNumbersCsv, displayIssue, emptyDraft, inventoryTotals,
  type StockDraft, type StockIssue, type StockPlan,
} from "@/lib/inventory";
import InventoryJobStatus from "./InventoryStatus";
import InventoryEntry from "./InventoryEntry";
import InventoryReview from "./InventoryReview";
import base from "./library.module.css";
import s from "./inventory.module.css";

type Props = {
  account: string;
  catalog: LibraryBook[];
  refresh: () => void;
};

type Step =
  | { kind: "entry"; issues: StockIssue[] }
  | { kind: "review"; plan: StockPlan }
  | { kind: "receipt"; copies: number; editions: number; skipped: number };

const entry: Step = { kind: "entry", issues: [] };

export default function LibraryInventory({ account, catalog, refresh }: Props) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<StockDraft>(emptyDraft);
  const [step, setStep] = useState<Step>(entry);
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const total = catalog.reduce((count, book) => count + book.total, 0);

  useEffect(() => () => request.current?.abort(), []);

  function show(next: Step) {
    setStep(next);
    requestAnimationFrame(() => {
      const container = panel.current?.closest("details");
      if (!container?.open) return;
      panel.current?.focus({ preventScroll: true });
      const { top, bottom } = container.getBoundingClientRect();
      if (top < 82 || bottom > window.innerHeight) container.scrollIntoView({ block: "start" });
    });
  }

  async function submit(plan?: StockPlan) {
    if (request.current) return;
    const body = draft.mode === "csv" ? draft.file : copyNumbersCsv(draft.id, draft.numbers);
    if (!body) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    try {
      const response = await campusRequest("/api/library/inventory", account, {
        method: plan ? "PUT" : "POST",
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          ...(plan && { "If-Match": '"' + plan.revision + '"' }),
        },
        body, signal: AbortSignal.any([controller.signal, AbortSignal.timeout(25000)]),
      });
      const result = await response.json();
      if (controller.signal.aborted) return;
      if (!response.ok) {
        if (Array.isArray(result.issues) && result.issues.length) {
          show({ kind: "entry", issues: result.issues.map((issue: StockIssue) => displayIssue(issue, draft.mode)) });
        } else if (result.error) {
          show({ kind: "entry", issues: [{ line: null, problem: result.error }] });
        } else throw new Error();
      } else if (!plan && result.revision && result.entries?.length) {
        show({ kind: "review", plan: result });
      } else if (plan && result.added === inventoryTotals(plan.entries).copies) {
        show({ kind: "receipt", ...inventoryTotals(plan.entries) });
        setDraft(emptyDraft);
      } else throw new Error();
    } catch {
      if (!controller.signal.aborted) {
        show({ kind: "entry", issues: [{ line: null, problem: plan
          ? "Couldn’t confirm the save. Preview this batch again to check which copies are registered."
          : "Couldn’t check the file. Check your connection or select the file again." }] });
      }
    } finally {
      if (!controller.signal.aborted) {
        request.current = null;
        setBusy(false);
        // A lost response or a competing import may have changed the catalogue.
        if (plan) refresh();
      }
    }
  }

  return (
    <details className={base.loans} onToggle={event => setOpen(event.currentTarget.open)}>
      <summary className={base.loanSummary}>
        <PackagePlus aria-hidden="true" /> Print inventory
        <span className={s.count}>{total} {total === 1 ? "copy" : "copies"}</span>
        <ChevronDown aria-hidden="true" className={base.arrow} />
      </summary>
      <div ref={panel} className={s.panel} tabIndex={-1} aria-busy={busy}>
        <div role="status" className="sr-only">
          {busy ? (step.kind === "review" ? "Registering copies" : "Checking inventory") : ""}
        </div>
        {step.kind === "entry" && (
          <>
            {open && <InventoryJobStatus key={account} account={account} />}
            {step.issues.length > 0 && (
              <div className={s.problems} role="alert">
                <h4><TriangleAlert aria-hidden="true" size={17} /> Inventory needs review</h4>
                <ul tabIndex={step.issues.length > 3 ? 0 : undefined}>
                  {step.issues.map(({ line, problem }, i) => (
                    <li key={i}>{line && <strong>Line {line} · </strong>}{problem}</li>
                  ))}
                </ul>
              </div>
            )}
            <InventoryEntry draft={draft} catalog={catalog} busy={busy}
              change={next => { setStep(entry); setDraft(next); }} preview={() => void submit()} />
          </>
        )}
        {step.kind === "review" && (
          <InventoryReview plan={step.plan} busy={busy} manual={draft.mode === "copies"}
            source={draft.mode === "copies" ? "Copy numbers" : draft.file?.name ?? "CSV"}
            back={() => show(entry)} save={() => void submit(step.plan)} />
        )}
        {step.kind === "receipt" && (
          <div className={s.receipt}>
            <CheckCircle2 size={24} aria-hidden="true" />
            <div role="status">
              <h4>{step.copies} {step.copies === 1 ? "copy" : "copies"} registered</h4>
              <p>{step.editions} new {step.editions === 1 ? "edition" : "editions"} · {step.skipped} unchanged</p>
            </div>
            <button type="button" className={s.secondary} onClick={() => show(entry)}>Add more copies</button>
          </div>
        )}
      </div>
    </details>
  );
}
