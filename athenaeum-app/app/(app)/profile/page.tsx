"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type Ref } from "react";
import {
  ArrowUpRight,
  BriefcaseBusiness,
  CalendarCheck,
  ChevronDown,
  Download,
  GraduationCap,
  Loader2,
  UserRound,
} from "lucide-react";
import { useAuth, type Profile } from "@/components/providers/AuthProvider";
import { profileSignInHref } from "@/lib/auth-navigation";
import { downloadText } from "@/lib/download-text";
import { AcademicActivity } from "./AcademicActivity";
import { ProfileEditor } from "./ProfileEditor";
import { ProfileRecovery } from "./ProfileRecovery";
import { ProfileSession } from "./ProfileSession";
import styles from "./profile.module.css";

function AccountSummary({
  profile,
  email,
  headingRef,
}: {
  profile: Profile;
  email: string | undefined;
  headingRef: Ref<HTMLHeadingElement>;
}) {
  const name = profile.full_name?.trim();
  const initials = name
    ?.split(/\s+/)
    .slice(0, 2)
    .map((part) => Array.from(part)[0])
    .join("")
    .toUpperCase();

  return (
    <section className={styles.account} aria-labelledby="account-title">
      <div className={styles.accountHeader}>
        <span className={styles.avatar} aria-hidden="true">
          {initials || <UserRound />}
        </span>
        <div>
          <p className={styles.accountLabel}>Your account</p>
          <h2 id="account-title" ref={headingRef} tabIndex={-1}>
            {name || "Unnamed profile"}
          </h2>
        </div>
      </div>
      <dl className={styles.accountDetails}>
        <div>
          <dt>Sign-in email</dt>
          <dd>{email || "Unavailable"}</dd>
        </div>
        <div>
          <dt>Account role</dt>
          <dd className={styles.role}>{profile.role || "Unavailable"}</dd>
        </div>
        <div>
          <dt>Department</dt>
          <dd>{profile.department || "Not set"}</dd>
        </div>
        <div>
          <dt>Semester</dt>
          <dd>
            {profile.semester === null
              ? "Not set"
              : `Semester ${profile.semester}`}
          </dd>
        </div>
      </dl>
    </section>
  );
}

const sampleMetrics = [
  { label: "CGPA", value: "8.74" },
  { label: "Attendance", value: "83.8%" },
  { label: "Credits", value: "104" },
  { label: "Vault uploads", value: "3" },
];

function downloadSampleId() {
  downloadText("athenaeum-sample-id.txt", [
    "Athenaeum sample ID",
    "Example card for demonstration",
    "",
    "Name  Sample Student",
    "Roll number  21CS042",
    "Department  Computer Engineering",
    "Semester  5",
  ]);
}

export default function ProfilePage() {
  const { user, profile, profileState, retryProfile } = useAuth();
  const [signOutResult, setSignOutResult] = useState<{
    error: string | null;
  } | null>(null);
  const signedOut = useRef<HTMLHeadingElement>(null);
  const accountHeading = useRef<HTMLHeadingElement>(null);
  const focusAfterRetry = useRef(false);
  const accountProfile =
    profileState === "ready" && user && profile?.id === user.id
      ? profile
      : null;
  const recoveryState =
    profileState === "missing" ||
    profileState === "timeout" ||
    profileState === "error"
      ? profileState
      : profileState === "ready"
        ? "error"
        : "loading";

  useEffect(() => {
    if (profileState === "signed-out") {
      focusAfterRetry.current = false;
      if (signOutResult) signedOut.current?.focus();
    } else if (accountProfile && focusAfterRetry.current) {
      focusAfterRetry.current = false;
      if (document.activeElement === document.body)
        accountHeading.current?.focus();
    }
  }, [accountProfile, profileState, signOutResult]);

  return (
    <div className={styles.page}>
      <header className={styles.masthead}>
        <h1>
          My <em>profile</em>
        </h1>
        <p>Manage your account and academic details.</p>
      </header>

      {profileState === "checking" ? (
        <p role="status" className={styles.loading}>
          <Loader2
            className="animate-spin motion-reduce:animate-none"
            aria-hidden="true"
          />{" "}
          Checking your session…
        </p>
      ) : accountProfile ? (
        <div className={styles.workspace} key={`profile-${accountProfile.id}`}>
          <AccountSummary
            profile={accountProfile}
            email={user?.email}
            headingRef={accountHeading}
          />
          <ProfileEditor profile={accountProfile} />
        </div>
      ) : user ? (
        <ProfileRecovery
          key={`recovery-${user.id}`}
          state={recoveryState}
          email={user.email}
          onRetry={() => {
            focusAfterRetry.current = true;
            retryProfile();
          }}
        />
      ) : (
        <section
          className={styles.state}
          aria-labelledby="profile-sign-in-title"
        >
          <span className={styles.stateIcon}>
            <UserRound aria-hidden="true" />
          </span>
          <div>
            <h2 id="profile-sign-in-title" ref={signedOut} tabIndex={-1}>
              {signOutResult
                ? "Signed out on this device"
                : "Sign in to view your profile"}
            </h2>
            <p>
              {signOutResult?.error ??
                "Sign in to access your saved profile details."}
            </p>
          </div>
          <Link href={profileSignInHref} className={styles.primary}>
            Sign in <ArrowUpRight aria-hidden="true" />
          </Link>
        </section>
      )}

      {user && (
        <ProfileSession
          key={`session-${user.id}`}
          onResult={(error) => setSignOutResult({ error })}
        />
      )}

      <nav aria-label="Campus shortcuts" className={styles.shortcuts}>
        <Link href="/attendance">
          <CalendarCheck aria-hidden="true" /> Attendance{" "}
          <ArrowUpRight aria-hidden="true" />
        </Link>
        <Link href="/placement">
          <BriefcaseBusiness aria-hidden="true" /> Placement drives{" "}
          <ArrowUpRight aria-hidden="true" />
        </Link>
        <Link href="/erp#grades">
          <GraduationCap aria-hidden="true" /> {user ? "Course results" : "Grades & CGPA"}{" "}
          <ArrowUpRight aria-hidden="true" />
        </Link>
      </nav>

      {user ? (
        <AcademicActivity key={user.id} account={user.id} />
      ) : (
        <details className={styles.sample}>
          <summary>
            Sample campus records <ChevronDown aria-hidden="true" />
          </summary>
          <div className={styles.sampleBody}>
            <p>Example academic figures and a sample ID card.</p>
            <dl className={styles.metrics}>
              {sampleMetrics.map(({ label, value }) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <button
              className={styles.secondary}
              type="button"
              onClick={downloadSampleId}
            >
              <Download aria-hidden="true" /> Download sample ID
            </button>
          </div>
        </details>
      )}
    </div>
  );
}
