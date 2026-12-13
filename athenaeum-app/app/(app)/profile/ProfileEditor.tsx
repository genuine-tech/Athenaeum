"use client";

import { useRef, useState, type FormEvent } from "react";
import { Check, ChevronDown, CircleAlert, Loader2, Save } from "lucide-react";
import {
  useAuth,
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

export function ProfileEditor({ profile }: { profile: Profile }) {
  const { updateProfile } = useAuth();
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
  const hasChanges =
    name !== savedName ||
    department !== savedDepartment ||
    semester !== savedSemester;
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

    const changes: ProfileEdits = {};
    if (name !== savedName && nextName !== savedName)
      changes.full_name = nextName;
    const nextDepartment = department.trim();
    if (department !== savedDepartment && nextDepartment !== savedDepartment)
      changes.department = nextDepartment || null;
    if (semester !== savedSemester)
      changes.semester = semester ? Number(semester) : null;
    if (Object.keys(changes).length === 0) {
      discard();
      return;
    }

    setSaving(true);
    setMessage(null);
    const { error } = await updateProfile(changes);
    setSaving(false);
    if (error) {
      setMessage({ type: "error", text: error });
    } else {
      setDraft({});
      setMessage({ type: "success", text: "Profile saved." });
    }
  }

  return (
    <section className={styles.editor} aria-labelledby="profile-details-title">
      <div className={styles.sectionHeader}>
        <h2 id="profile-details-title">Profile details</h2>
        <p>Update your name, department, and semester.</p>
      </div>
      <form onSubmit={save}>
        <fieldset className={styles.fields} disabled={saving}>
          <legend className="sr-only">Editable profile details</legend>
          <div className={styles.fieldName}>
            <label htmlFor="profile-name">Full name</label>
            <input
              id="profile-name"
              maxLength={100}
              ref={nameField}
              autoComplete="name"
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
                "Unsaved changes"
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
              disabled={saving || !hasChanges}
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
              Save changes
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}
