import { useCallback, useEffect, useRef, useState } from "react";
import { campusRequest } from "@/lib/campus-request";
import type { LibraryAction, LibrarySnapshot } from "@/lib/library";
import LibraryCatalog from "./LibraryCatalog";
import LibraryDesk from "./LibraryDesk";
import ReaderShelf from "./ReaderShelf";
import s from "./library.module.css";

const messages = new Map([
  ["held", "Hold placed. Collect your copy within 24 hours."],
  ["renewed", "Loan renewed. Your shelf shows the new due date."],
  ["cancelled", "Hold cancelled. The copy is available again."],
  ["issued", "Book issued for 14 days."],
  ["returned", "Return recorded."],
]);

export default function LibraryAccount({ account }: { account: string }) {
  const [data, setData] = useState<LibrarySnapshot | null>(null);
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);
  const [busy, setBusy] = useState(true);
  const active = useRef<AbortController | null>(null);
  const feedback = useRef<HTMLDivElement>(null);

  const sync = useCallback(async (action?: LibraryAction) => {
    if (active.current) return false;
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    setBusy(true);
    setNotice(null);
    let text = "";
    let confirmed = false;
    try {
      if (action) {
        try {
          const response = await campusRequest("/api/library", account, {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify(action), signal,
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
      const response = await campusRequest("/api/library", account, { signal });
      if (!response.ok) throw new Error();
      const result: LibrarySnapshot = await response.json();
      if (!signal.aborted) setData(result);
    } catch {
      if (!signal.aborted) {
        setData(null);
        text = [text, "Couldn’t load the library. Check your connection and try again."].filter(Boolean).join(" ");
      }
    } finally {
      if (!signal.aborted) {
        active.current = null;
        setBusy(false);
        setNotice(text ? { text, error: !confirmed } : null);
        if (action) feedback.current?.focus();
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

  return (
    <div className={s.library}>
      <div ref={feedback} tabIndex={-1} role="status" className={notice?.error ? s.error : s.feedback}>
        {busy ? "Updating library…" : notice?.text}
      </div>
      {!data && !busy && <button className={s.action} onClick={() => void sync()}>Retry library</button>}
      {data && (
        <>
          <ReaderShelf data={data} busy={busy} perform={sync} refresh={() => void sync()} />
          {data.staff && <LibraryDesk busy={busy} perform={sync} />}
          <LibraryCatalog data={data} busy={busy} perform={sync} />
        </>
      )}
    </div>
  );
}
