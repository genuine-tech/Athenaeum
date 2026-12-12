"use client";

import { Suspense, useRef, useState, type RefObject } from "react";
import { Upload } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { uploadSubjectId } from "@/lib/upload-subject";
import { uploadTitleFromFile } from "@/lib/upload-file";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/components/providers/AuthProvider";
import FilePicker from "./FilePicker";
import { postUpload, type UploadProgress } from "./postUpload";
import ResourceDetails from "./ResourceDetails";
import { useUploadSubjects } from "./useUploadSubjects";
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
  | { state: "uploading"; progress: UploadProgress }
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
  const pageHeading = useRef<HTMLHeadingElement>(null);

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

      <Suspense fallback={<p role="status">Opening upload form…</p>}>
        <UploadFromLink pageHeading={pageHeading} />
      </Suspense>
    </div>
  );
}

function UploadFromLink({ pageHeading }: { pageHeading: RefObject<HTMLHeadingElement | null> }) {
  const linkedSubject = uploadSubjectId(useSearchParams().get("subject"));
  const { user, loading } = useAuth();
  if (loading) return <p role="status">Opening upload form…</p>;
  return <UploadForm key={linkedSubject + ":" + (user?.id ?? "guest")} linkedSubject={linkedSubject} pageHeading={pageHeading} />;
}

function UploadForm({ linkedSubject, pageHeading }: {
  linkedSubject: string;
  pageHeading: RefObject<HTMLHeadingElement | null>;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [titleOverride, setTitleOverride] = useState<string | null>(null);
  const [chosenSubject, setChosenSubject] = useState<string | null>(null);
  const [supersedesResourceId, setSupersedesResourceId] = useState("");
  const [submission, setSubmission] = useState<Submission>({ state: "idle" });
  const inFlight = useRef(false);
  const { user } = useAuth();
  const title = titleOverride ?? uploadTitleFromFile(file?.name ?? "");
  const { subjects, retrySubjects } = useUploadSubjects(linkedSubject);
  const suggestedSubject = chosenSubject === null ? linkedSubject : "";
  const subjectLoading = Boolean(suggestedSubject && subjects.state === "loading");
  const subjectId = chosenSubject ?? (
    subjects.state === "ready" && subjects.items.some(({ id }) => id === suggestedSubject)
      ? suggestedSubject
      : ""
  );
  const uploading = submission.state === "uploading";

  function selectFile(next: File | null) {
    setFile(next);
    setSubmission({ state: "idle" });
  }

  async function handleUpload() {
    const cleanTitle = title.trim();
    if (!file || !cleanTitle || subjectLoading || inFlight.current) return;

    if (!user) {
      setSubmission({ state: "error", problem: signInProblem });
      return;
    }

    inFlight.current = true;
    setSubmission({ state: "uploading", progress: { phase: "preparing" } });

    try {
      const {
        data: { session },
      } = await createClient().auth.getSession();
      if (!session || session.user.id !== user.id) {
        setSubmission({ state: "error", problem: signInProblem });
        return;
      }

      const formData = new FormData();
      formData.append("file", file);
      formData.append("title", cleanTitle);
      if (subjectId) formData.append("subject_id", subjectId);
      if (supersedesResourceId)
        formData.append("supersedes_resource_id", supersedesResourceId);

      const response = await postUpload(formData, session.access_token, (progress) =>
        setSubmission({ state: "uploading", progress }),
      );

      if (response.status === 401) {
        setSubmission({ state: "error", problem: signInProblem });
        return;
      }

      const data = response.data as {
        error?: unknown;
        replacementSkipped?: unknown;
        resource?: {
          id?: unknown;
          title?: unknown;
          file_url?: unknown;
          status?: unknown;
        };
      } | null;

      if (response.status < 200 || response.status >= 300) {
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
          replacementSkipped: data?.replacementSkipped === true,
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
      setTitleOverride(null);
      setChosenSubject(null);
      setSupersedesResourceId("");
    } catch {
      setSubmission({ state: "error", problem: unconfirmedProblem });
    } finally {
      inFlight.current = false;
    }
  }

  return (
    <>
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
            linkedSubject={suggestedSubject}
            subjects={subjects}
            versionId={supersedesResourceId}
            disabled={uploading}
            onRetrySubjects={retrySubjects}
            onTitleChange={setTitleOverride}
            onSubjectChange={(value) => {
              setChosenSubject(value);
              setSupersedesResourceId("");
            }}
            onVersionChange={setSupersedesResourceId}
          />

          <UploadFeedback
            progress={submission.state === "uploading" ? submission.progress : null}
            problem={submission.state === "error" ? submission.problem : null}
            signInSubject={chosenSubject ?? linkedSubject}
          />

          <button
            type="submit"
            disabled={!file || !title.trim() || subjectLoading}
            aria-disabled={uploading || undefined}
            className={`btn-glass-primary w-full min-h-11 py-3 mt-6 text-sm flex items-center justify-center gap-2 ${feedbackStyles.submit}`}
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            {uploading ? "Uploading..." : "Upload & classify"}
          </button>
        </form>
      )}
    </>
  );
}
