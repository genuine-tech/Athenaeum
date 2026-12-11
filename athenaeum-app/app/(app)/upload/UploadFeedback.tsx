import Link from "next/link";
import {
  ExternalLink,
  ArrowRight,
  BookOpen,
  Check,
  FileText,
  Plus,
  TriangleAlert,
} from "lucide-react";
import { useEffect, useRef } from "react";
import { uploadSignInHref } from "@/lib/auth-navigation";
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
  uploading,
  problem,
  signInSubject,
}: {
  uploading: boolean;
  problem: UploadProblem | null;
  signInSubject: string;
}) {
  return (
    <>
      <div role="status">
        {uploading && (
          <div className={styles.waiting}>
            <p>Keep this tab open while Athenaeum saves your resource.</p>
            <div className={styles.track} aria-hidden="true">
              <span />
            </div>
          </div>
        )}
      </div>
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

  useEffect(() => {
    heading.current?.focus();
  }, []);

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
          href={`/resources/${encodeURIComponent(upload.resourceId)}`}
        >
          Open resource <ArrowRight aria-hidden="true" />
        </Link>
        <button
          className={styles.secondary}
          type="button"
          onClick={onUploadAnother}
        >
          <Plus aria-hidden="true" /> Upload another
        </button>
      </div>
      <Link className={styles.vault} href="/browse">
        <BookOpen aria-hidden="true" /> Browse the Resource Vault
      </Link>
    </section>
  );
}
