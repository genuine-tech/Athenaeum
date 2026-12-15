"use client";

import { useRef, useState, type FormEvent } from "react";
import { Check, ChevronDown, CircleAlert, Loader2, Save } from "lucide-react";
import {
  type Profile,
  type ProfileEdits,
} from "@/components/providers/AuthProvider";
import styles from "./profile.module.css";

const departments = [
  "Computer Engineering",
  "Information Technology",
  "Electronics & Telecommunication",
  "Artificial Intelligence & Data Science",
  "Mechanical Engineering",
];
const standardSemesters = [1, 2, 3, 4, 5, 6, 7, 8];

export function ProfileEditor({ profile, sample = false, onSave }: {
  profile: Profile;
  sample?: boolean;
  onSave: (changes: ProfileEdits) => Promise<{ error: string | null }>;
}) {
  const [draft, setDraft] = useState<
    Partial<Record<"name" | "department" | "semester", string>>
  >({});
  const [saving, setSaving] = useState(false);
  const [nameError, setNameError] = useState(false);
  const [message, setMessage] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);
  const nameField = useRef<HTMLInputElement>(null);
  const savedName = profile.full_name ?? "";
  const savedDepartment = profile.department ?? "";
  const savedSemester =
    profile.semester === null ? "" : String(profile.semester);
  const name = draft.name ?? savedName;
  const department = draft.department ?? savedDepartment;
  const semester = draft.semester ?? savedSemester;
  const changes: ProfileEdits = {};
  if (name !== savedName && name.trim() !== savedName)
    changes.full_name = name.trim();
  if (department !== savedDepartment && department.trim() !== savedDepartment)
    changes.department = department.trim() || null;
  if (semester !== savedSemester)
    changes.semester = semester ? Number(semester) : null;

  const pending = [
    { label: "Full name", field: "profile-name", before: savedName, after: changes.full_name },
    { label: "Department", field: "profile-department", before: savedDepartment, after: changes.department },
    { label: "Semester", field: "profile-semester", before: savedSemester, after: changes.semester },
  ].filter(item => item.after !== undefined);
  const hasChanges = pending.length > 0;
  const canDiscard = name !== savedName || department !== savedDepartment || semester !== savedSemester;
  const semesters =
    profile.semester !== null && !standardSemesters.includes(profile.semester)
      ? [...standardSemesters, profile.semester].sort((a, b) => a - b)
      : standardSemesters;

  function edit(field: keyof typeof draft, value: string) {
    setDraft((previous) => ({ ...previous, [field]: value }));
    setMessage(null);
    if (field === "name") setNameError(false);
  }

  function discard() {
    setDraft({});
    setNameError(false);
    setMessage(null);
    nameField.current?.focus();
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !hasChanges) return;

    const nextName = name.trim();
    if (!nextName) {
      setNameError(true);
      nameField.current?.focus();
      return;
    }

    setSaving(true);
    setMessage(null);
    try {
      const { error } = await onSave(changes);
      if (error) {
        setMessage({ type: "error", text: error });
      } else {
        setDraft({});
        setMessage({ type: "success", text: sample ? "Sample card updated." : "Profile saved." });
      }
    } catch {
      setMessage({ type: "error", text: "Couldn’t confirm your changes. Please try again." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className={styles.editor} aria-labelledby="profile-details-title">
      <div className={styles.sectionHeader}>
        <h2 id="profile-details-title">{sample ? "Edit sample profile" : "Profile details"}</h2>
        <p>{sample
          ? "Use fictional details. Changes stay on this page and reset on refresh."
          : "Your department and semester determine which timetable you see."}</p>
      </div>
      <form onSubmit={save} noValidate autoComplete={sample ? "off" : "on"}>
        <fieldset className={styles.fields} disabled={saving}>
          <legend className="sr-only">Editable profile details</legend>
          <div className={styles.fieldName}>
            <label htmlFor="profile-name">Full name</label>
            <input
              id="profile-name"
              maxLength={100}
              ref={nameField}
              autoComplete={sample ? "off" : "name"}
              value={name}
              onChange={(event) => edit("name", event.target.value)}
              required
              aria-invalid={nameError || undefined}
              aria-describedby={nameError ? "profile-name-error" : undefined}
            />
            {nameError && (
              <p id="profile-name-error" className={styles.error} role="alert">
                Enter your full name.
              </p>
            )}
          </div>
          <div>
            <label htmlFor="profile-department">Department</label>
            <input
              id="profile-department"
              maxLength={120}
              value={department}
              list="profile-departments"
              placeholder="Choose or enter a department"
              onChange={(event) => edit("department", event.target.value)}
            />
            <datalist id="profile-departments">
              {departments.map((option) => (
                <option key={option} value={option} />
              ))}
            </datalist>
          </div>
          <div>
            <label htmlFor="profile-semester">Semester</label>
            <div className={styles.select}>
              <select
                id="profile-semester"
                value={semester}
                onChange={(event) => edit("semester", event.target.value)}
              >
                <option value="">Not set</option>
                {semesters.map((option) => (
                  <option key={option} value={option}>
                    Semester {option}
                  </option>
                ))}
              </select>
              <ChevronDown aria-hidden="true" />
            </div>
          </div>
        </fieldset>

        {hasChanges && (
          <section className={styles.pending} aria-label="Pending changes">
            <h3>Review changes</h3>
            {pending.map(item => (
              <button key={item.field} type="button" disabled={saving}
                onClick={() => document.getElementById(item.field)?.focus()}>
                <strong>{item.label}</strong>
                <span>{item.before || "Not set"}</span>
                <span aria-hidden="true">→</span>
                <span className="sr-only">changes to</span>
                <span>{item.after || (item.field === "profile-name" ? "Name required" : "Not set")}</span>
              </button>
            ))}
          </section>
        )}
        <div className={styles.editorFooter}>
          <div className={styles.feedback}>
            <p
              role="status"
              className={
                message?.type === "success" ? styles.success : undefined
              }
            >
              {saving ? (
                "Saving profile…"
              ) : message?.type === "success" ? (
                <>
                  <Check aria-hidden="true" /> {message.text}
                </>
              ) : hasChanges && !message ? (
                `${pending.length} pending ${pending.length === 1 ? "change" : "changes"}`
              ) : null}
            </p>
            {message?.type === "error" && (
              <p role="alert" className={styles.error}>
                <CircleAlert aria-hidden="true" /> {message.text}
              </p>
            )}
          </div>
          <div className={styles.actions}>
            <button
              className={styles.secondary}
              type="button"
              disabled={saving || !canDiscard}
              onClick={discard}
            >
              Discard
            </button>
            <button
              className={styles.primary}
              type="submit"
              disabled={saving || !hasChanges}
            >
              {saving ? (
                <Loader2
                  className="animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
              ) : (
                <Save aria-hidden="true" />
              )}
              {sample ? "Update sample" : "Save changes"}
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}
