import { useEffect, useRef, useState } from "react";
import { campusRequest } from "@/lib/campus-request";
import { createClient } from "@/lib/supabase/client";
import { checkDocumentPdf, documentLimit, validDocumentDate, type DocumentStatus } from "@/lib/campus-document";

type State = DocumentStatus | { state: "loading" | "error" };
type Download = "idle" | "saving" | "requested" | "error" | "changed";

function readStatus(data: DocumentStatus): DocumentStatus {
  if (data.state === "empty" || data.state === "expired") return data;
  if (data.state !== "ready" || !validDocumentDate(data.expiry) ||
      !Number.isInteger(data.bytes) || data.bytes < 1 || data.bytes > documentLimit ||
      !/^[a-f0-9-]{36}$/.test(data.revision)) throw Error();
  return data;
}

function savePdf(blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "hall-ticket.pdf";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export function useIssuedTicket(account: string) {
  const [ticket, setTicket] = useState<State>({ state: "loading" });
  const [attempt, retry] = useState(0);
  const [download, setDownload] = useState<Download>("idle");
  const pending = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const timer = window.setTimeout(() => {
      controller.abort();
      setTicket({ state: "error" });
    }, 15000);
    async function load() {
      try {
        const response = await campusRequest("/api/erp/hall-ticket", account, { signal });
        if (!response.ok) throw Error();
        const result = readStatus(await response.json());
        if (!signal.aborted) setTicket(result);
      } catch {
        if (!signal.aborted) setTicket({ state: "error" });
      } finally {
        window.clearTimeout(timer);
      }
    }
    void load();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      pending.current?.abort();
    };
  }, [account, attempt]);

  function refresh() {
    if (pending.current || ticket.state === "loading") return;
    setTicket({ state: "loading" });
    setDownload("idle");
    retry(n => n + 1);
  }

  async function save() {
    if (ticket.state !== "ready" || pending.current || download === "changed") return;
    const controller = new AbortController();
    const { signal } = controller;
    pending.current = controller;
    setDownload("saving");
    const timer = window.setTimeout(() => controller.abort(), 30000);
    try {
      const response = await campusRequest("/api/erp/hall-ticket?download=1", account, {
        signal, headers: { "If-Match": '"' + ticket.revision + '"' },
      });
      if ([404, 410, 412].includes(response.status)) {
        setDownload("changed");
        return;
      }
      if (!response.ok || response.headers.get("content-type") !== "application/pdf") throw Error();
      const blob = await response.blob();
      if (blob.size !== ticket.bytes || !checkDocumentPdf(new Uint8Array(await blob.arrayBuffer()))) throw Error();
      const { data: { session } } = await createClient().auth.getSession();
      if (signal.aborted || session?.user.id !== account) throw Error();
      savePdf(blob);
      setDownload("requested");
    } catch {
      setDownload("error");
    } finally {
      pending.current = null;
      window.clearTimeout(timer);
    }
  }

  return { ticket, refresh, save, download };
}
