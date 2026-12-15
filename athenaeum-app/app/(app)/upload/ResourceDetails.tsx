import { useAuth } from "@/components/providers/AuthProvider";
import { hasStaffAccess } from "@/lib/campus-access";
import { useEffect, useState } from "react";
import { BookOpen, ChevronDown, History, Link2, Type } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { UploadSubjects } from "./useUploadSubjects";
import styles from "./details.module.css";

type OlderResource = {
  id: string;
  title: string;
  resource_type: string | null;
};

type Options<T> =
  { state: "loading" } | { state: "error" } | { state: "ready"; items: T[] };

type Props = {
  restoreTitle?: () => void;
  title: string;
  subjectId: string;
  linkedSubject: string;
  subjects: UploadSubjects;
  versionId: string;
  disabled: boolean;
  onRetrySubjects: () => void;
  onTitleChange: (title: string) => void;
  onSubjectChange: (subjectId: string) => void;
  onVersionChange: (versionId: string) => void;
};

export default function ResourceDetails({
  restoreTitle,
  title,
  subjectId,
  linkedSubject,
  subjects,
  versionId,
  disabled,
  onRetrySubjects,
  onTitleChange,
  onSubjectChange,
  onVersionChange,
}: Props) {
  const { user } = useAuth();
  const account = user?.id;
  const staff = hasStaffAccess(user);
  const [versionsRequested, setVersionsRequested] = useState(false);
  const [versionRetry, setVersionRetry] = useState(0);
  const [versionResult, setVersionResult] = useState<{
    subjectId: string;
    options: Options<OlderResource>;
  } | null>(null);

  useEffect(() => {
    if (!versionsRequested || !subjectId || !account) return;
    const controller = new AbortController();

    async function loadVersions() {
      let query = createClient()
        .from("resources")
        .select("id, title, resource_type")
        .eq("status", "ready")
        .eq("subject_id", subjectId);
      if (!staff) query = query.eq("uploader_id", account!);
      const { data, error } = await query
        .order("created_at", { ascending: false })
        .limit(25)
        .abortSignal(controller.signal);

      if (!controller.signal.aborted) {
        setVersionResult({
          subjectId,
          options: error
            ? { state: "error" }
            : { state: "ready", items: data ?? [] },
        });
      }
    }
    void loadVersions();
    return () => controller.abort();
  }, [account, staff, subjectId, versionRetry, versionsRequested]);

  const versions =
    versionResult?.subjectId === subjectId ? versionResult.options : null;
  const versionChoices = versions?.state === "ready" ? versions.items : [];
  const selectedVersion = versionChoices.find(
    (resource) => resource.id === versionId,
  );
  const subjectChoices = subjects.state === "ready" ? subjects.items : [];
  const linkedFailed = subjects.state === "ready" && subjects.linkedSubjectFailed && !!linkedSubject;
  const subjectHelp =
    subjects.state === "loading"
      ? linkedSubject
        ? "Checking the subject from your link…"
        : "Loading subjects. Automatic detection is available."
      : subjects.state === "error"
        ? "Subjects couldn't load. Automatic detection is available."
        : linkedSubject
          ? linkedFailed
            ? "The linked subject couldn't be checked. Choose one or use automatic detection."
            : subjectId
              ? "Subject selected from your link. You can change it."
              : "The linked subject is no longer listed. Choose one or use automatic detection."
          : subjectChoices.length
            ? "Choose a course or let Athenaeum identify it."
            : "No subjects are listed yet. Athenaeum will try to detect the subject.";
  const versionHelp =
    !account ? "Sign in to choose a previous upload."
    : !subjectId
      ? "Choose a subject to find older resources."
      : !versions || versions.state === "loading"
      ? "Loading recent resources..."
      : versions.state === "error"
        ? "Older resources couldn't load."
        : versionChoices.length
          ? staff ? "Showing up to 25 published resources." : "Showing up to 25 of your published uploads."
          : "No eligible previous uploads for this subject.";

  return (
    <section
      className={styles.details}
      aria-labelledby="resource-details-heading"
    >
      <h2 id="resource-details-heading"><span>02</span>Resource details</h2>
      <div className={styles.fields}>
        <div className={styles.field}>
          <div className={styles.titleRow}>
            <label htmlFor="resource-title">Title</label>
            {restoreTitle && (
              <button type="button" disabled={disabled} onClick={restoreTitle}>Use file name</button>
            )}
          </div>
          <div className={styles.control}>
            <Type aria-hidden="true" />
            <input
              id="resource-title"
              type="text"
              required
              value={title}
              disabled={disabled}
              placeholder="e.g. Thermodynamics lecture notes"
              onChange={(event) => onTitleChange(event.target.value)}
            />
          </div>
        </div>
        <div className={styles.field}>
          <label htmlFor="resource-subject">Subject</label>
          <div className={styles.control}>
            <BookOpen aria-hidden="true" />
            <select
              id="resource-subject"
              aria-describedby="resource-subject-help"
              value={subjectId}
              disabled={disabled}
              onChange={(event) => {
                setVersionResult(null);
                onSubjectChange(event.target.value);
              }}
            >
              <option value="">Detect automatically</option>
              {subjectChoices.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.code
                    ? `${subject.name} (${subject.code})`
                    : subject.name}
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden="true" className={styles.arrow} />
          </div>
          <div className={styles.help}>
            <p id="resource-subject-help" role="status">
              {subjectHelp}
            </p>
            {(subjects.state === "error" || linkedFailed) && (
              <button
                type="button"
                disabled={disabled}
                onClick={onRetrySubjects}
              >
                Retry subjects
              </button>
            )}
          </div>
        </div>
      </div>
      <details
        className={styles.version}
        onToggle={(event) => {
          if (event.currentTarget.open) setVersionsRequested(true);
        }}
      >
        <summary>
          <span className={styles.versionIcon}>
            <History aria-hidden="true" />
          </span>
          <span className={styles.versionLabel}>
            <strong>Replace an older version</strong>
            <span>{selectedVersion ? selectedVersion.title : "Optional"}</span>
          </span>
          <ChevronDown aria-hidden="true" className={styles.disclosure} />
        </summary>
        <div className={styles.versionBody}>
          <div className={styles.field}>
            <label htmlFor="resource-version">Older resource</label>
            <div className={styles.control}>
              <Link2 aria-hidden="true" />
              <select
                id="resource-version"
                aria-describedby="resource-version-help"
                disabled={disabled || !versionChoices.length}
                value={versionId}
                onChange={(event) => onVersionChange(event.target.value)}
              >
                <option value="">Keep as a new resource</option>
                {versionChoices.map((resource) => (
                  <option key={resource.id} value={resource.id}>
                    {resource.resource_type
                      ? `${resource.title} (${resource.resource_type.replaceAll("_", " ")})`
                      : resource.title}
                  </option>
                ))}
              </select>
              <ChevronDown aria-hidden="true" className={styles.arrow} />
            </div>
            <div className={styles.help}>
              <p id="resource-version-help" role="status">
                {selectedVersion
                  ? "When the new version is published, the older version stays available with a lower freshness score."
                  : versionHelp}
              </p>
              {versions?.state === "error" && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    setVersionResult(null);
                    setVersionRetry((attempt) => attempt + 1);
                  }}
                >
                  Retry older resources
                </button>
              )}
            </div>
          </div>
        </div>
      </details>
    </section>
  );
}
