"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type Ref } from "react";
import {
  ArrowUpRight,
  BriefcaseBusiness,
  CalendarCheck,
  Landmark,
  RotateCcw,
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

const example: Profile = {
  id: "sample",
  full_name: "Sample Student",
  role: "student",
  department: "Computer Engineering",
  semester: 5,
};

function SampleProfile() {
  const [card, setCard] = useState(example);
  const [revision, reset] = useState(0);
  const [notice, setNotice] = useState("");
  const preview = useRef<HTMLHeadingElement>(null);
  const showUpdate = useRef(false);

  useEffect(() => {
    if (!showUpdate.current) return;
    showUpdate.current = false;
    preview.current?.focus({ preventScroll: true });
    preview.current?.closest("section")?.scrollIntoView({ block: "nearest" });
  }, [card]);

  function download() {
    downloadText("athenaeum-sample-id.txt", [
      "Athenaeum sample ID",
      "For demonstration only. Not an official ID.",
      "",
      `Name  ${card.full_name}`,
      "Roll number  21CS042",
      `Department  ${card.department || "Not set"}`,
      `Semester  ${card.semester ?? "Not set"}`,
    ]);
    setNotice("Download started for the displayed sample card.");
  }

  return (
    <div className={styles.workspace}>
      <section className={styles.cardPanel} aria-label="Sample student card">
        <div className={styles.card}>
          <div className={styles.cardBrand}>
            <Landmark aria-hidden="true" /> Athenaeum
            <span>Sample ID</span>
          </div>
          <svg className={styles.campus} aria-hidden="true" viewBox="0 0 260 150" fill="none" stroke="currentColor">
            <circle cx="135" cy="87" r="74" />
            <circle cx="135" cy="87" r="69" />
            <path d="M8 144H258M20 137H250M26 130H244M33 123H237M34 60H236L135 19Z M49 55H221L135 25Z M34 64H236V71H34Z" />
            <circle cx="135" cy="43" r="7" />
            {[44, 77, 110, 143, 176, 209].map(x => (
              <path key={x} transform={`translate(${x} 72)`}
                d="M0 0H17V4H0Z M3 4V46H14V4M7 4V46M10 4V46M0 46H17V51H0Z" />
            ))}
          </svg>
          <h2 ref={preview} tabIndex={-1}>
            <span className="sr-only">Sample ID for </span>{card.full_name}
          </h2>
          <p>{card.department || "Department not set"}</p>
          <dl>
            <div><dt>Roll number</dt><dd>21CS042</dd></div>
            <div><dt>Semester</dt><dd>{card.semester ?? "Not set"}</dd></div>
          </dl>
        </div>
        <div className={styles.cardActions}>
          <button className={styles.secondary} type="button" onClick={download}>
            <Download aria-hidden="true" /> Download sample ID
          </button>
          <button className={styles.secondary} type="button" onClick={() => {
            setCard(example);
            reset(n => n + 1);
            setNotice("Original sample restored.");
          }}>
            <RotateCcw aria-hidden="true" /> Reset sample
          </button>
        </div>
        <p role="status" className={styles.feedback}>{notice}</p>
      </section>
      <ProfileEditor key={revision} profile={card} sample onSave={async changes => {
        showUpdate.current = true;
        setCard(previous => ({ ...previous, ...changes }));
        setNotice("");
        return { error: null };
      }} />
    </div>
  );
}

export default function ProfilePage() {
  const { user, profile, profileState, retryProfile, updateProfile } = useAuth();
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
          <ProfileEditor profile={accountProfile} onSave={updateProfile} />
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
                "Try the sample below, or sign in to edit your own details."}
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

      {!user && profileState === "signed-out" && <SampleProfile />}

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
        <section className={styles.sample} aria-label="Sample campus records">
          <h2>Sample campus records</h2>
          <dl className={styles.metrics}>
            {sampleMetrics.map(({ label, value }) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </div>
  );
}
