"use client";

import { useState } from "react";
import {
  CircleAlert,
  Clock3,
  Loader2,
  RotateCw,
  UserRound,
} from "lucide-react";
import type { ProfileRecoveryState } from "@/components/providers/AuthProvider";
import styles from "./profile.module.css";

const messages = {
  loading: {
    title: "Loading profile details",
    detail: "Retrieving your saved name, department, and semester.",
    icon: Loader2,
  },
  missing: {
    title: "Profile details aren’t available yet",
    detail:
      "Your name, department, and semester will appear when a profile record is available.",
    icon: UserRound,
  },
  error: {
    title: "Profile details couldn’t load",
    detail: "Try loading your saved details again.",
    icon: CircleAlert,
  },
  timeout: {
    title: "Profile request timed out",
    detail: "The profile service is taking longer than expected.",
    icon: Clock3,
  },
};

export function ProfileRecovery({
  state,
  email,
  onRetry,
}: {
  state: ProfileRecoveryState;
  email: string | undefined;
  onRetry: () => void;
}) {
  const [hasRetried, setHasRetried] = useState(false);
  const pending = state === "loading";
  const { title, detail, icon: Icon } = messages[state];

  return (
    <section
      className={`${styles.state} ${styles.recovery}`}
      aria-labelledby="profile-recovery-title"
      data-state={state}
    >
      <span className={styles.stateIcon}>
        <Icon
          className={
            pending ? "animate-spin motion-reduce:animate-none" : undefined
          }
          aria-hidden="true"
        />
      </span>
      <div>
        {email && <p className={styles.recoveryEmail}>Signed in as {email}</p>}
        <h2 id="profile-recovery-title">{title}</h2>
        <p role="status">{detail}</p>
      </div>
      {(!pending || hasRetried) && (
        <button
          className={`${styles.primary} ${styles.retryProfile}`}
          type="button"
          aria-disabled={pending}
          onClick={() => {
            if (pending) return;
            setHasRetried(true);
            onRetry();
          }}
        >
          <RotateCw aria-hidden="true" />{" "}
          {pending ? "Retrying…" : "Retry profile"}
        </button>
      )}
    </section>
  );
}
