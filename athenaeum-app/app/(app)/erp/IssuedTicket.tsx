import { Download, Landmark, Loader2, LockKeyhole, RefreshCw } from "lucide-react";
import { recordDate } from "./recordUtils";
import { useIssuedTicket } from "./useIssuedTicket";
import styles from "./issued-ticket.module.css";

const messages = {
  loading: ["Checking for a ticket…", "Looking for a PDF assigned to your account."],
  empty: ["No ticket available yet", "When your exam office shares a hall ticket with this account, you’ll find it here."],
  expired: ["Download period ended", "Contact your exam office if you need another copy."],
  error: ["Ticket check failed", "We couldn’t reach your document. Try again in a moment."],
  ready: ["Your ticket is ready", "Check the name, exam centre and schedule on the PDF before you travel."],
  changed: ["Check for an updated ticket", "The previous PDF is no longer available. Refresh to check the latest copy."],
};

export function IssuedTicket({ account }: { account: string }) {
  const { ticket, refresh, save, download } = useIssuedTicket(account);
  const state = download === "changed" ? "changed" : ticket.state;
  const [title, detail] = messages[state];
  const busy = download === "saving" || state === "loading";
  const ready = ticket.state === "ready" && state === "ready";

  return (
    <div className={styles.wrap}>
      <article className={styles.paper} aria-labelledby="ticket-title">
        <div className={styles.body}>
          <div className={styles.seal} aria-hidden><Landmark strokeWidth={1.5} /></div>
          <div>
            <div className={styles.private}><LockKeyhole aria-hidden /> Private document</div>
            <div role="status" aria-atomic="true">
              <h3 id="ticket-title">{title}</h3>
              <p>{detail}</p>
            </div>
            {ready && (
              <dl className={styles.meta}>
                <div>
                  <dt>Available through</dt>
                  <dd><time dateTime={ticket.expiry}>{recordDate(ticket.expiry)?.full}</time> (IST)</dd>
                </div>
                <div>
                  <dt>Document</dt>
                  <dd>PDF · {Math.ceil(ticket.bytes / 1024).toLocaleString("en-IN")} KB</dd>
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
        {download === "error" ? "The download failed. Try downloading again or refresh the ticket."
          : download === "requested" ? "Download requested. Look for hall-ticket.pdf in your browser’s downloads." : ""}
      </p>
    </div>
  );
}
