"use client";

import { useRef, useState } from "react";
import { Upload } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/components/providers/AuthProvider";
import FilePicker from "./FilePicker";
import ResourceDetails from "./ResourceDetails";
import {
  UploadFeedback,
  UploadReceipt,
  type SavedUpload,
  type UploadProblem,
} from "./UploadFeedback";
import feedbackStyles from "./feedback.module.css";
import styles from "./picker.module.css";

type Submission =
  | { state: "idle" }
  | { state: "uploading" }
  | { state: "error"; problem: UploadProblem }
  | { state: "saved"; upload: SavedUpload };

const signInProblem: UploadProblem = {
  kind: "sign-in",
  message: "Sign in to upload this resource.",
};

const unconfirmedProblem: UploadProblem = {
  kind: "unconfirmed",
  message:
    "We couldn't confirm the upload. Check the vault before trying again to avoid a duplicate.",
};

export default function UploadPage() {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [supersedesResourceId, setSupersedesResourceId] = useState("");
  const [editedTitle, setEditedTitle] = useState(false);
  const [submission, setSubmission] = useState<Submission>({ state: "idle" });
  const inFlight = useRef(false);
  const pageHeading = useRef<HTMLHeadingElement>(null);
  const { user } = useAuth();
  const uploading = submission.state === "uploading";

  function selectFile(next: File | null) {
    if (!editedTitle) setTitle(next?.name.replace(/\.[^/.]+$/, "") ?? "");
    setFile(next);
    setSubmission({ state: "idle" });
  }

  async function handleUpload() {
    const cleanTitle = title.trim();
    if (!file || !cleanTitle || inFlight.current) return;

    if (!user) {
      setSubmission({ state: "error", problem: signInProblem });
      return;
    }

    inFlight.current = true;
    setSubmission({ state: "uploading" });

    try {
      const {
        data: { session },
      } = await createClient().auth.getSession();
      if (!session) {
        setSubmission({ state: "error", problem: signInProblem });
        return;
      }

      const formData = new FormData();
      formData.append("file", file);
      formData.append("title", cleanTitle);
      if (subjectId) formData.append("subject_id", subjectId);
      if (supersedesResourceId)
        formData.append("supersedes_resource_id", supersedesResourceId);

      const response = await fetch("/api/resources/upload", {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}` },
        body: formData,
      });

      if (response.status === 401) {
        setSubmission({ state: "error", problem: signInProblem });
        return;
      }

      const data: {
        error?: unknown;
        resource?: {
          id?: unknown;
          title?: unknown;
          file_url?: unknown;
          status?: unknown;
        };
      } | null = await response.json().catch(() => null);

      if (!response.ok) {
        const rejectionMessage =
          typeof data?.error === "string"
            ? data.error
            : response.status === 413
              ? "The server rejected this file because it is too large."
              : "The server rejected this file. Check the file and its details before trying again.";

        setSubmission({
          state: "error",
          problem: [400, 413, 415].includes(response.status)
            ? { kind: "rejected", message: rejectionMessage }
            : unconfirmedProblem,
        });
        return;
      }

      const resource = data?.resource;
      if (typeof resource?.id !== "string" || !resource.id.trim()) {
        setSubmission({ state: "error", problem: unconfirmedProblem });
        return;
      }

      setSubmission({
        state: "saved",
        upload: {
          resourceId: resource.id,
          title:
            typeof resource.title === "string" && resource.title.trim()
              ? resource.title
              : cleanTitle,
          fileName: file.name,
          status:
            typeof resource.status === "string" ? resource.status : undefined,
          fileUrl:
            typeof resource.file_url === "string" &&
            /^https?:\/\//i.test(resource.file_url)
              ? resource.file_url
              : undefined,
        },
      });
      setFile(null);
      setTitle("");
      setEditedTitle(false);
      setSubjectId("");
      setSupersedesResourceId("");
    } catch {
      setSubmission({ state: "error", problem: unconfirmedProblem });
    } finally {
      inFlight.current = false;
    }
  }

  return (
    <div className="max-w-2xl mx-auto">
      <header className={styles.intro}>
        <span>Campus library</span>
        <h1 ref={pageHeading} tabIndex={-1}>
          Upload a <em>resource</em>
        </h1>
        <p>
          Share notes, slides or past papers. Athenaeum will suggest topics and
          tags.
        </p>
      </header>

      {submission.state === "saved" ? (
        <div className="glass-panel">
          <UploadReceipt
            upload={submission.upload}
            onUploadAnother={() => {
              setSubmission({ state: "idle" });
              pageHeading.current?.focus();
            }}
          />
        </div>
      ) : (
        <form
          className="glass-panel p-4 sm:p-8"
          onSubmit={(event) => {
            event.preventDefault();
            void handleUpload();
          }}
        >
          <FilePicker file={file} disabled={uploading} onChange={selectFile} />

          <ResourceDetails
            title={title}
            subjectId={subjectId}
            versionId={supersedesResourceId}
            disabled={uploading}
            onTitleChange={(value) => {
              setTitle(value);
              setEditedTitle(!!value.trim());
            }}
            onSubjectChange={(value) => {
              setSubjectId(value);
              setSupersedesResourceId("");
            }}
            onVersionChange={setSupersedesResourceId}
          />

          <UploadFeedback
            uploading={uploading}
            problem={submission.state === "error" ? submission.problem : null}
          />

          <button
            type="submit"
            disabled={!file || !title.trim()}
            aria-disabled={uploading || undefined}
            className={`btn-glass-primary w-full min-h-11 py-3 mt-6 text-sm flex items-center justify-center gap-2 ${feedbackStyles.submit}`}
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            {uploading ? "Uploading..." : "Upload & classify"}
          </button>
        </form>
      )}
    </div>
  );
}
