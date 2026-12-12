import { Download, Landmark, ReceiptText, Loader2, LockKeyhole, RefreshCw } from "lucide-react";
import { recordDate } from "./recordUtils";
import { useIssuedDocument } from "./useIssuedDocument";
import { documents, type DocumentKind } from "@/lib/campus-document";
import styles from "./issued-document.module.css";

const ticketMessages = {
  loading: ["Checking for a ticket…", "Looking for a PDF assigned to your account."],
  empty: ["No ticket available yet", "When your exam office shares a hall ticket with this account, you’ll find it here."],
  expired: ["Download period ended", "Contact your exam office if you need another copy."],
  error: ["Ticket check failed", "We couldn’t reach your document. Try again in a moment."],
  ready: ["Your ticket is ready", "Check the name, exam centre and schedule on the PDF before you travel."],
  changed: ["Check for an updated ticket", "The previous PDF is no longer available. Refresh to check the latest copy."],
};

const feeMessages = {
  loading: ["Checking for a statement…", "Looking for your latest fee statement."],
  empty: ["No statement available yet", "When your accounts office shares a statement, it will appear here. Check your university portal for current dues."],
  expired: ["Download period ended", "Contact your accounts office for a current fee statement."],
  error: ["Statement check failed", "We couldn’t reach your document. Try again in a moment."],
  ready: ["Statement ready", "For payments made after the statement date, check your university portal."],
  changed: ["Check for an updated statement", "The previous PDF is no longer available. Refresh to check the latest copy."],
};

export function IssuedDocument({ account, kind }: { account: string; kind: DocumentKind }) {
  const { record, refresh, save, download } = useIssuedDocument(account, kind);
  const messages = kind === "hall-ticket" ? ticketMessages : feeMessages;
  const Icon = kind === "hall-ticket" ? Landmark : ReceiptText;
  const state = download === "changed" ? "changed" : record.state;
  const [title, detail] = messages[state];
  const busy = download === "saving" || state === "loading";
  const ready = record.state === "ready" && state === "ready";

  return (
    <div className={styles.wrap}>
      <article className={styles.paper} aria-labelledby="document-title">
        <div className={styles.body}>
          <div className={styles.seal} aria-hidden><Icon strokeWidth={1.5} /></div>
          <div>
            <div className={styles.private}><LockKeyhole aria-hidden /> Private document</div>
            <div role="status" aria-atomic="true">
              <h3 id="document-title">{title}</h3>
              <p>{detail}</p>
            </div>
            {ready && (
              <dl className={styles.meta}>
                <div>
                  <dt>Available through</dt>
                  <dd><time dateTime={record.expiry}>{recordDate(record.expiry)?.full}</time> (IST)</dd>
                </div>
                <div>
                  <dt>Document</dt>
                  <dd>PDF · {Math.ceil(record.bytes / 1024).toLocaleString("en-IN")} KB</dd>
                </div>
              </dl>
            )}
          </div>
        </div>
        <div className={styles.stub}>
          {ready && (
            <button className={styles.primary} type="button" onClick={save} aria-disabled={busy}>
              {busy ? <Loader2 aria-hidden className={styles.spin} /> : <Download aria-hidden />}
              {busy ? "Downloading…" : "Download PDF"}
            </button>
          )}
          <button type="button" onClick={refresh} className={styles.secondary} aria-disabled={busy}>
            <RefreshCw className={state === "loading" ? styles.spin : undefined} aria-hidden />
            {state === "error" ? "Try again" : "Refresh"}
          </button>
        </div>
      </article>
      <p role="status" className={styles.feedback} data-error={download === "error"}>
        {download === "error" ? "The download failed. Try downloading again or refresh the document."
          : download === "requested" ? `Download requested. Look for ${documents[kind].filename} in your browser’s downloads.` : ""}
      </p>
    </div>
  );
}
