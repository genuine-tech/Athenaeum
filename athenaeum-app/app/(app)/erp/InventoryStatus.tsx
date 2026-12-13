import { useEffect, useState } from "react";
import { CircleCheck, Clock3, RefreshCw, TriangleAlert } from "lucide-react";
import { campusRequest } from "@/lib/campus-request";
import { ageLabel, type InventoryFreshness } from "@/lib/inventory-freshness";
import { statusSummary, type InventoryStatus } from "@/lib/inventory-status";
import CatalogueComparison from "./CatalogueComparison";
import s from "./status.module.css";

const localTime = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric",
  hour: "numeric", minute: "2-digit", hour12: true,
});

export default function InventoryJobStatus({ account }: { account: string }) {
  const [attempt, setAttempt] = useState(0);
  const [response, setResponse] = useState<{
    attempt: number;
    latest: InventoryStatus | null;
    freshness?: InventoryFreshness;
    failed: boolean;
  }>();
  const pending = attempt !== response?.attempt;

  useEffect(() => {
    const controller = new AbortController();
    let running = false;
    async function load() {
      if (running || controller.signal.aborted) return;
      running = true;
      try {
        const res = await campusRequest("/api/library/inventory", account, {
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]),
        });
        if (!res.ok) throw new Error();
        const { latest, freshness } = await res.json();
        if (!controller.signal.aborted) setResponse({ attempt, latest, freshness, failed: false });
      } catch {
        if (!controller.signal.aborted) setResponse({ attempt, latest: null, failed: true });
      } finally {
        running = false;
      }
    }
    function updateIfVisible() {
      if (document.visibilityState === "visible") void load();
    }
    updateIfVisible();
    const timer = window.setInterval(updateIfVisible, 60000);
    document.addEventListener("visibilitychange", updateIfVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", updateIfVisible);
      controller.abort();
    };
  }, [account, attempt]);

  const latest = response?.latest;
  const summary = latest ? statusSummary(latest) : null;
  const timing = latest && response?.freshness;
  const warning = timing?.overdue || summary?.warning || response?.failed;
  const Icon = warning ? TriangleAlert : latest ? CircleCheck : Clock3;
  return (
    <section className={s.check} aria-label="Last scheduled check" data-warning={!!warning}>
      <div className={s.icon}><Icon size={19} aria-hidden="true" /></div>
      <div role="status" aria-atomic="true" aria-busy={pending}>
        <div className={s.meta}>
          <span>{timing?.overdue ? "Scheduled check overdue" : "Last scheduled check"}</span>
          {timing && <strong aria-live="off" className={s.age}>{ageLabel(timing.ageMinutes)}</strong>}
          {latest && <time dateTime={latest.finished}>{localTime.format(new Date(latest.finished))} IST</time>}
        </div>
        <h4>{summary?.title ?? (response?.failed ? "Couldn’t load the result" :
          pending ? "Checking for results…" : "No scheduled result on this server")}</h4>
        {summary && <p>{summary.note}</p>}
        {timing?.overdue && <p className={s.overdue}>
          No new result from the {timing.intervalMinutes}-minute schedule. Check the scheduler host.
        </p>}
      </div>
      <button type="button" aria-label="Refresh scheduled result" title="Refresh scheduled result"
        aria-disabled={pending} onClick={() => { if (!pending) setAttempt(value => value + 1); }}>
        <RefreshCw size={16} aria-hidden="true" />
      </button>
      <CatalogueComparison account={account} />
    </section>
  );
}
