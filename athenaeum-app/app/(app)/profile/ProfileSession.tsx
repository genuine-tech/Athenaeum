"use client";

import { useRef, useState } from "react";
import { Loader2, LogOut } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import styles from "./profile.module.css";

export function ProfileSession({
  onResult,
}: {
  onResult: (error: string | null) => void;
}) {
  const { signOutCurrentDevice } = useAuth();
  const dialog = useRef<HTMLDialogElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function openConfirmation() {
    setError(null);
    dialog.current?.showModal();
    cancelButton.current?.focus();
  }

  async function confirmSignOut() {
    if (pending) return;
    setPending(true);
    setError(null);
    const result = await signOutCurrentDevice();
    setPending(false);
    if (result.signedOut) {
      dialog.current?.close();
      onResult(result.error);
    } else {
      setError(result.error);
    }
  }

  return (
    <section className={styles.session} aria-labelledby="profile-session-title">
      <div className={styles.sessionInfo}>
        <h2 id="profile-session-title">Current session</h2>
        <p>Sign out of Athenaeum on this device.</p>
      </div>
      <button
        type="button"
        className={styles.secondary}
        onClick={openConfirmation}
      >
        <LogOut aria-hidden="true" /> Sign out
      </button>

      <dialog
        ref={dialog}
        className={styles.sessionDialog}
        aria-labelledby="profile-sign-out-title"
        aria-describedby="profile-sign-out-description"
        onCancel={(event) => {
          if (pending) event.preventDefault();
        }}
      >
        <h2 id="profile-sign-out-title">Sign out on this device?</h2>
        <p id="profile-sign-out-description">
          Save any profile edits you want to keep before signing out.
        </p>
        {error && (
          <p role="alert" className={styles.error}>
            {error} Try again.
          </p>
        )}
        <div className={styles.sessionActions}>
          <button
            ref={cancelButton}
            type="button"
            className={styles.secondary}
            disabled={pending}
            onClick={() => dialog.current?.close()}
          >
            Cancel
          </button>
          <button
            type="button"
            className={styles.primary}
            aria-disabled={pending}
            onClick={confirmSignOut}
          >
            {pending && (
              <Loader2
                className="animate-spin motion-reduce:animate-none"
                aria-hidden="true"
              />
            )}
            {pending ? "Signing out…" : "Sign out"}
          </button>
        </div>
        <span className="sr-only" role="status">
          {pending ? "Signing out on this device." : ""}
        </span>
      </dialog>
    </section>
  );
}
