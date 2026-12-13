import { useEffect, useRef, useState } from "react";
import { campusRequest } from "@/lib/campus-request";
import { createClient } from "@/lib/supabase/client";
import { checkDocumentPdf, documents, type DocumentKind, documentLimit, isDocumentId, validDocumentDate, type DocumentStatus } from "@/lib/campus-document";

type State = DocumentStatus | { state: "loading" | "error" };
type Download = "idle" | "saving" | "requested" | "error" | "changed";

function readStatus(data: DocumentStatus): DocumentStatus {
  if (data.state === "empty" || data.state === "expired") return data;
  if (data.state !== "ready" || !validDocumentDate(data.expiry) ||
      !Number.isInteger(data.bytes) || data.bytes < 1 || data.bytes > documentLimit ||
      !isDocumentId(data.revision)) throw Error();
  return data;
}

function savePdf(blob: Blob, kind: DocumentKind) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = documents[kind].filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export function useIssuedDocument(account: string, kind: DocumentKind) {
  const [record, setRecord] = useState<State>({ state: "loading" });
  const [attempt, retry] = useState(0);
  const [download, setDownload] = useState<Download>("idle");
  const pending = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const timer = window.setTimeout(() => {
      controller.abort();
      setRecord({ state: "error" });
    }, 15000);
    async function load() {
      try {
        const response = await campusRequest(`/api/erp/${kind}`, account, { signal });
        if (!response.ok) throw Error();
        const result = readStatus(await response.json());
        if (!signal.aborted) setRecord(result);
      } catch {
        if (!signal.aborted) setRecord({ state: "error" });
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
  }, [account, attempt, kind]);

  function refresh() {
    if (pending.current || record.state === "loading") return;
    setRecord({ state: "loading" });
    setDownload("idle");
    retry(n => n + 1);
  }

  async function save() {
    if (record.state !== "ready" || pending.current || download === "changed") return;
    const controller = new AbortController();
    const { signal } = controller;
    pending.current = controller;
    setDownload("saving");
    const timer = window.setTimeout(() => controller.abort(), 30000);
    try {
      const response = await campusRequest(`/api/erp/${kind}?download=1`, account, {
        signal, headers: { "If-Match": '"' + record.revision + '"' },
      });
      if ([404, 410, 412].includes(response.status) ||
          (response.ok && response.headers.get("etag") !== '"' + record.revision + '"')) {
        setDownload("changed");
        return;
      }
      if (!response.ok || response.headers.get("content-type") !== "application/pdf") throw Error();
      const blob = await response.blob();
      if (blob.size !== record.bytes || !checkDocumentPdf(new Uint8Array(await blob.arrayBuffer()))) throw Error();
      const { data: { session } } = await createClient().auth.getSession();
      if (signal.aborted || session?.user.id !== account) throw Error();
      savePdf(blob, kind);
      setDownload("requested");
    } catch {
      setDownload("error");
    } finally {
      pending.current = null;
      window.clearTimeout(timer);
    }
  }

  return { record, refresh, save, download };
}
