import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { campusRequest } from "@/lib/campus-request";
import type { LibraryAction, LibrarySnapshot } from "@/lib/library";
import LibraryCatalog from "./LibraryCatalog";
import LibraryDesk from "./LibraryDesk";
import ReaderShelf from "./ReaderShelf";
import s from "./library.module.css";

const LibraryInventory = dynamic(() => import("./LibraryInventory"));

const messages = new Map([
  ["held", "Hold placed. Collect your copy within 24 hours."],
  ["renewed", "Loan renewed. Your shelf shows the new due date."],
  ["cancelled", "Hold cancelled. The copy is available again."],
  ["issued", "Book issued for 14 days."],
  ["returned", "Return recorded."],
]);

export default function LibraryAccount({ account, course }: { account: string; course: string }) {
  const [data, setData] = useState<LibrarySnapshot | null>(null);
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);
  const [busy, setBusy] = useState(true);
  const active = useRef<AbortController | null>(null);
  const feedback = useRef<HTMLDivElement>(null);

  const [watchStock, setWatchStock] = useState(false);
  const [stockDelayed, setStockDelayed] = useState(false);
  const poll = useRef<AbortController | null>(null);
  const inventoryRefresh = useRef(false);
  const sync = useCallback(async function synchronize(action?: LibraryAction, afterImport = false) {
    if (active.current) return false;
    // Writes and explicit refreshes take priority over a passive catalogue read.
    poll.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    setBusy(true);
    setNotice(null);
    let text = "";
    let confirmed = false;
    let loaded = false;
    let keepReceipt = afterImport;
    try {
      if (action) {
        try {
          const response = await campusRequest("/api/library", account, {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify(action), signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]),
          });
          const body = await response.json();
          confirmed = response.ok && messages.has(body.result);
          text = confirmed ? messages.get(body.result)! : body.error;
        } catch {
          text = "Couldn’t confirm the transaction. Check your shelf before trying again.";
        }
      }
      // Read again even after a conflict or lost response. Never infer stock locally.
      if (signal.aborted) return false;
      const response = await campusRequest("/api/library", account, {
        signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]),
      });
      if (response.status === 401 || response.status === 403) keepReceipt = false;
      if (!response.ok) throw new Error();
      const result: LibrarySnapshot = await response.json();
      if (!signal.aborted) {
        setData(result);
        setStockDelayed(false);
      }
      loaded = true;
    } catch {
      if (!signal.aborted) {
        if (keepReceipt) {
          text = "Stock totals may be out of date. Refresh your shelf to check the catalogue.";
        } else {
          setData(null);
          text = [text, "Couldn’t load the library. Check your connection and try again."].filter(Boolean).join(" ");
        }
      }
    } finally {
      if (!signal.aborted) {
        active.current = null;
        setBusy(false);
        setNotice(text ? { text, error: !confirmed || !loaded } : null);
        if (action) feedback.current?.focus();
        // A save can finish while a visibility change is refreshing older data.
        if (inventoryRefresh.current) {
          inventoryRefresh.current = false;
          void synchronize(undefined, true);
        }
      }
    }
    return confirmed;
  }, [account]);

  useEffect(() => {
    const refresh = () => { if (!document.hidden) void sync(); };
    const initial = window.setTimeout(refresh, 0);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(initial);
      document.removeEventListener("visibilitychange", refresh);
      active.current?.abort();
      active.current = null;
    };
  }, [sync]);

  const canWatch = watchStock && !!data;
  useEffect(() => {
    if (!canWatch) return;
    async function checkStock() {
      if (document.hidden || active.current || poll.current) return;
      const controller = new AbortController();
      poll.current = controller;
      try {
        const response = await campusRequest("/api/library", account, {
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]),
        });
        if (controller.signal.aborted) return;
        if (response.status === 401 || response.status === 403) {
          setData(null);
          setNotice({ text: "Sign in again to check your shelf.", error: true });
          return;
        }
        if (!response.ok) throw new Error();
        const snapshot: LibrarySnapshot = await response.json();
        if (!controller.signal.aborted) {
          setData(snapshot);
          setStockDelayed(false);
        }
      } catch {
        if (!controller.signal.aborted) setStockDelayed(true);
      } finally {
        if (poll.current === controller) poll.current = null;
      }
    }
    const timer = window.setInterval(checkStock, 60000);
    return () => {
      clearInterval(timer);
      poll.current?.abort();
      poll.current = null;
    };
  }, [account, canWatch]);

  // Reconcile an open shelf when a pickup expires or a due date changes in India.
  // The server remains authoritative even if this device has a skewed clock.
  useEffect(() => {
    if (!data?.items.length) return;
    const tomorrow = Date.parse(data.today + "T00:00:00+05:30") + 86400000;
    const deadline = Math.min(tomorrow, ...data.items.map(item =>
      item.pickup ? Date.parse(item.pickup) : tomorrow));
    const timer = window.setTimeout(() => {
      if (!document.hidden) void sync();
    }, Math.max(30000, deadline - Date.now() + 1000));
    return () => clearTimeout(timer);
  }, [data, sync]);

  return (
    <div className={s.library}>
      <div ref={feedback} tabIndex={-1} role="status" className={notice?.error ? s.error : s.feedback}>
        {busy ? "Updating library…" : notice?.text}
      </div>
      {!data && !busy && <button className={s.action} onClick={() => void sync()}>Retry library</button>}
      {data && (
        <>
          <ReaderShelf data={data} busy={busy} perform={sync} refresh={() => void sync()}
            watching={watchStock} delayed={stockDelayed}
            onWatch={value => { setWatchStock(value); setStockDelayed(false); }} />
          {data.staff && <LibraryDesk busy={busy} perform={sync} />}
          {data.canImport && (
            <LibraryInventory account={account} catalog={data.catalog} refresh={() => {
              if (active.current) inventoryRefresh.current = true;
              else void sync(undefined, true);
            }} />
          )}
          <LibraryCatalog key={course} course={course} data={data} busy={busy} perform={sync} />
        </>
      )}
    </div>
  );
}
