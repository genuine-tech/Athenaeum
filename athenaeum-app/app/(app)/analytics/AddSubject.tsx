import { useRef, useState, type FormEvent } from "react";
import { CheckCircle2, Loader2, Plus, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import styles from "./subject.module.css";
import overview from "./overview.module.css";

export function AddSubject({ account, onCreated }: { account: string; onCreated: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name")).trim();
    const department = String(form.get("department")).trim();
    if (!name || !department) {
      setError("Enter a subject name and department.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const { data: { session } } = await createClient().auth.getSession();
      if (!session || session.user.id !== account) throw Error();
      const response = await fetch("/api/subjects", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token },
        body: JSON.stringify({
          name, department, code: String(form.get("code")).trim() || null,
          semester: Number(form.get("semester")),
        }),
      });
      if (response.status === 409) {
        setError("That code is already in use. Enter a different code.");
        return;
      }
      if (!response.ok) throw Error();
      setCreated(name);
      onCreated();
    } catch {
      setError("Couldn’t confirm the new subject. Check the subject list before retrying.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <button type="button" className={overview.primary} aria-haspopup="dialog" onClick={() => {
        dialog.current?.showModal();
        nameInput.current?.focus();
      }}>
        <Plus aria-hidden /> Add subject
      </button>
      <dialog ref={dialog} className={styles.dialog} aria-labelledby="subject-heading"
        onCancel={event => { if (saving) event.preventDefault(); }}
        onClose={() => {
          setCreated("");
          setError("");
          dialog.current?.querySelector("form")?.reset();
        }}>
        <header>
          <h2 id="subject-heading">{created ? "Subject added" : "Add subject"}</h2>
          <button type="button" className={overview.secondary} disabled={saving}
            aria-label="Close subject form" onClick={() => dialog.current?.close()}><X aria-hidden /></button>
        </header>
        {created ? (
          <div className={styles.receipt}>
            <CheckCircle2 aria-hidden />
            <p role="status"><strong>{created}</strong> is now available for uploads and attendance.</p>
            <button type="button" className={overview.primary} onClick={() => dialog.current?.close()}>Done</button>
          </div>
        ) : (
          <form onSubmit={submit}>
            <p>The department and semester determine the attendance roster.</p>
            <fieldset disabled={saving}>
              <label>Subject name
                <input name="name" ref={nameInput} required maxLength={120} placeholder="Computer networks" />
              </label>
              <div className={styles.pair}>
                <label>Code (optional)
                  <input name="code" maxLength={24} placeholder="CN301" />
                </label>
                <label>Semester
                  <select name="semester" required defaultValue="">
                    <option value="" disabled>Choose</option>
                    {[1,2,3,4,5,6,7,8].map(n => <option key={n} value={n}>{n}</option>)}
                  </select>
                </label>
              </div>
              <label>Department
                <input name="department" required maxLength={100} placeholder="Computer Engineering" />
              </label>
            </fieldset>
            {error && <p role="alert">{error}</p>}
            <footer>
              <button type="button" className={overview.secondary} disabled={saving}
                onClick={() => dialog.current?.close()}>Cancel</button>
              <button className={overview.primary} disabled={saving}>
                {saving && <Loader2 className="motion-safe:animate-spin" aria-hidden />}
                {saving ? "Creating…" : "Create subject"}
              </button>
            </footer>
          </form>
        )}
      </dialog>
    </>
  );
}
