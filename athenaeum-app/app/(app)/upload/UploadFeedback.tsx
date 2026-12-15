import Link from "next/link";
import {
  ExternalLink,
  ArrowRight,
  BookOpen,
  Check,
  Copy,
  FileText,
  Plus,
  TriangleAlert,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { uploadSignInHref } from "@/lib/auth-navigation";
import type { UploadProgress } from "./postUpload";
import ReceiptStatus from "./ReceiptStatus";
import styles from "./feedback.module.css";

export type UploadProblem = {
  kind: "sign-in" | "rejected" | "unconfirmed";
  message: string;
};

export type SavedUpload = {
  resourceId: string;
  title: string;
  fileName: string;
  replacementSkipped?: boolean;
  status?: string;
  fileUrl?: string;
};

export function UploadFeedback({
  progress,
  problem,
  signInSubject,
}: {
  progress: UploadProgress | null;
  problem: UploadProblem | null;
  signInSubject: string;
}) {
  const percent = progress?.phase === "sending" ? progress.percent : undefined;
  return (
    <>
      {progress && (
        <div className={styles.waiting}>
          <p role="status" className={styles.progressLabel}>
            {progress.phase === "preparing"
              ? "Preparing your upload…"
              : progress.phase === "sending"
                ? "Sending your file…"
                : "File sent. Saving your resource…"}
            {percent !== undefined && <span>{percent}%</span>}
          </p>
          {percent !== undefined ? (
            <progress className={styles.transferProgress} aria-label="File transfer progress" max={100} value={percent} />
          ) : (
            <div className={styles.track} aria-hidden="true">
              <span />
            </div>
          )}
        </div>
      )}
      {problem && (
        <div className={styles.problem}>
          <TriangleAlert aria-hidden="true" />
          <div>
            <p role="alert">{problem.message}</p>
            {problem.kind === "sign-in" && (
              <Link href={uploadSignInHref(signInSubject)}>Go to sign in</Link>
            )}
            {problem.kind === "unconfirmed" && (
              <Link href="/browse">Check the Resource Vault</Link>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export function UploadReceipt({
  upload,
  onUploadAnother,
}: {
  upload: SavedUpload;
  onUploadAnother: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const manualField = useRef<HTMLInputElement>(null);
  const [copy, setCopy] = useState<
    { state: "idle" | "copied" } | { state: "manual"; url: string }
  >({ state: "idle" });
  const resourceHref = `/resources/${encodeURIComponent(upload.resourceId)}`;

  useEffect(() => {
    heading.current?.focus();
  }, []);

  useEffect(() => {
    if (copy.state !== "manual") return;
    manualField.current?.focus();
    manualField.current?.select();
  }, [copy]);

  async function copyResourceLink() {
    const url = new URL(resourceHref, window.location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setCopy({ state: "copied" });
    } catch {
      setCopy({ state: "manual", url });
    }
  }

  return (
    <section
      className={styles.receipt}
      aria-labelledby="upload-receipt-heading"
    >
      <div className={styles.receiptTop}>
        <div className={styles.receiptIcon}>
          <Check aria-hidden="true" />
        </div>
        <h2 id="upload-receipt-heading" ref={heading} tabIndex={-1}>
          Upload received
        </h2>
      </div>

      <div className={styles.fileRow}>
        <FileText aria-hidden="true" />
        <div>
          <strong>{upload.title}</strong>
          {upload.fileName !== upload.title && <span>{upload.fileName}</span>}
        </div>
        {upload.fileUrl && (
          <a href={upload.fileUrl} target="_blank" rel="noopener noreferrer">
            <ExternalLink aria-hidden="true" /> Original file
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        )}
      </div>

      {upload.replacementSkipped && (
        <p className={styles.replacementNote}>
          Saved as a new resource because the older version was unavailable for this subject.
        </p>
      )}

      <ReceiptStatus
        key={upload.resourceId}
        resourceId={upload.resourceId}
        initialStatus={upload.status}
      />

      <div className={styles.actions}>
        <Link
          className={styles.primary}
          href={resourceHref}
        >
          Open in Study Desk <ArrowRight aria-hidden="true" />
        </Link>
        <button
          className={styles.secondary}
          type="button"
          onClick={onUploadAnother}
        >
          <Plus aria-hidden="true" /> Upload another
        </button>
      </div>
      <div className={styles.share}>
        <button type="button" onClick={() => void copyResourceLink()}>
          <Copy aria-hidden="true" /> Copy resource link
        </button>
        <p role="status">
          {copy.state === "copied" && "Link copied."}
          {copy.state === "manual" && "Copy the selected link using your device’s copy command."}
        </p>
        {copy.state === "manual" && (
          <input
            ref={manualField}
            aria-label="Resource link"
            readOnly
            value={copy.url}
            onFocus={(event) => event.currentTarget.select()}
          />
        )}
      </div>
      <Link className={styles.vault} href="/browse">
        <BookOpen aria-hidden="true" /> Browse the Resource Vault
      </Link>
    </section>
  );
}
