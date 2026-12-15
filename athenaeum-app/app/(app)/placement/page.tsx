'use client';

import { Suspense, useEffect, useRef, useState } from "react";
import { CircleAlert, Loader2 } from "lucide-react";
import { campusRequest } from "@/lib/campus-request";
import { useAuth } from "@/components/providers/AuthProvider";
import { prepTargetKey, readPrepResponse, type PrepTarget } from "@/lib/placement-prep";
import { ApplicationTracker, type PlacementApplication } from "./ApplicationTracker";
import { DriveCatalog } from "./DriveCatalog";
import { InterviewCoach, type CoachSession } from "./InterviewCoach";
import { openPlacementView, PlacementNavigation, usePlacementView } from "./PlacementNavigation";
import { isDriveOpen, type PlacementDrive } from "./placement-drive";
import styles from "./placement.module.css";

export default function PlacementPage() {
  const { user, loading } = useAuth();
  if (loading) return <PlacementLoading />;
  return (
    <Suspense fallback={
      <div className={styles.page}>
        <PlacementMasthead />
        <PlacementLoading />
      </div>
    }>
      <PlacementWorkspace key={user?.id ?? "guest"} />
    </Suspense>
  );
}

function PlacementMasthead({ isDemo = false }: { isDemo?: boolean }) {
  return (
    <header className={styles.masthead}>
      <div>
        <h1>Placement <em>portal</em></h1>
        <p>Find campus recruitment drives and prepare for interviews.</p>
      </div>
      {isDemo && <p className={styles.demo}><CircleAlert aria-hidden="true" /> Sample recruitment data</p>}
    </header>
  );
}

function PlacementLoading() {
  return (
    <p className={styles.loading} role="status">
      <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" /> Loading placement data…
    </p>
  );
}

function PlacementWorkspace() {
  const [applicationSearch, setApplicationSearch] = useState("");
  const receiptTarget = useRef<string | null>(null);
  const { activeView, search } = usePlacementView();
  const { user } = useAuth();
  const [drives, setDrives] = useState<PlacementDrive[]>([]);
  const [applications, setApplications] = useState<PlacementApplication[]>([]);
  const [canApply, setCanApply] = useState(false);
  const [isDemo, setIsDemo] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);

  // Apply Action State
  const [applyingDriveId, setApplyingDriveId] = useState<string | null>(null);
  const feedback = useRef<HTMLParagraphElement>(null);
  const [applyFeedback, setApplyFeedback] = useState<{ message: string; error?: boolean; driveId?: string } | null>(null);

  const [coachSession, setCoachSession] = useState<CoachSession | null>(null);
  const guides = useRef(new Map<string, CoachSession>());
  const coachRequest = useRef<AbortController | null>(null);
  const drivesLink = useRef<HTMLAnchorElement>(null);
  const coachHeading = useRef<HTMLHeadingElement>(null);
  const focusCoachHeading = useRef(false);
  const prepTrigger = useRef<{ view: "drives" | "applications"; element: HTMLButtonElement } | null>(null);

  useEffect(() => () => coachRequest.current?.abort(), []);

  useEffect(() => {
    if (activeView === "applications" && receiptTarget.current) {
      const target = document.getElementById(`application-${receiptTarget.current}`);
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: "center" });
      receiptTarget.current = null;
    }
    if (activeView === "coach" && focusCoachHeading.current) {
      coachHeading.current?.focus();
      focusCoachHeading.current = false;
    }
    if (prepTrigger.current?.view === activeView) {
      const { element } = prepTrigger.current;
      if (document.activeElement === document.body && element.isConnected) {
        element.focus({ preventScroll: true });
      }
      prepTrigger.current = null;
    }
  }, [activeView]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadPlacement() {
      try {
        const res = await campusRequest("/api/placement", user?.id, { signal: controller.signal });
        if (!res.ok) throw new Error("Placement request failed");
        const data = await res.json();
        if (controller.signal.aborted) return;
        if (data.isDemo !== !user?.id || !Array.isArray(data.drives) || !Array.isArray(data.applications)) throw Error();
        setCanApply(data.isDemo || data.canApply === true);
        setDrives(data.drives);
        setApplications(data.applications ?? []);
        setIsDemo(data.isDemo === true);
      } catch {
        if (!controller.signal.aborted) setLoadError(true);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadPlacement();
    return () => controller.abort();
  }, [loadAttempt, user?.id]);

  function trackApplication(id: string) {
    setApplicationSearch("");
    receiptTarget.current = id;
    openPlacementView("applications");
  }

  useEffect(() => {
    if (applyFeedback && feedback.current && !feedback.current.hidden) {
      feedback.current.focus({ preventScroll: true });
      feedback.current.scrollIntoView({ block: "center" });
    }
  }, [applyFeedback]);

  const handleApply = async (drive: PlacementDrive) => {
    if (!canApply || applyingDriveId || applications.some((application) => application.drive_id === drive.id)) return;
    if (!isDriveOpen(drive, Date.now())) {
      setApplyFeedback({ message: "This drive has closed.", error: true });
      return;
    }

    setApplyingDriveId(drive.id);
    setApplyFeedback(null);
    try {
      const res = await campusRequest("/api/placement", user?.id, {
        method: "POST",
        signal: AbortSignal.timeout(30000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "apply",
          drive_id: drive.id,
          company_name: drive.company_name,
          role: drive.role,
          demo: isDemo,
        }),
      });

      if (res.status === 401 || res.status === 403) {
        setApplyFeedback({ message: "Sign in with a student account before applying.", error: true });
        return;
      }
      if (res.status === 409) {
        setApplyFeedback({ message: "This drive is no longer open.", error: true });
        setDrives(previous => previous.map(row => row.id === drive.id ? { ...row, status: "closed" } : row));
        return;
      }
      if (!res.ok) throw Error();
      const receipt = await res.json();
      if (receipt.isDemo !== isDemo || (!isDemo && (
          receipt.application?.drive_id !== drive.id || !receipt.application.id ||
          typeof receipt.created !== "boolean" || !Number.isFinite(Date.parse(receipt.application.applied_at))
        ))) throw Error();
      const application: PlacementApplication = isDemo ? {
        drive_id: drive.id,
        company_name: drive.company_name,
        role: drive.role,
        applied_at: new Date().toISOString(),
        status: "applied",
        status_label: "Demo application",
        next_step: "Sample application for this session",
      } : receipt.application;
      setApplyFeedback({
        driveId: application.drive_id,
        message: isDemo
          ? `Demo application recorded for ${drive.company_name}.`
          : receipt.created
            ? `Application for ${application.company_name} saved for campus review.`
            : `Your existing application for ${application.company_name} is in My applications.`,
      });
      setApplications(previous => [application, ...previous.filter(row => row.drive_id !== drive.id)]);
    } catch {
      setApplyFeedback({ message: "Submission could not be confirmed. Refresh My applications before retrying.", error: true });
    } finally {
      setApplyingDriveId(null);
    }
  };

  async function generateInterviewPrep(target: PrepTarget) {
    coachRequest.current?.abort();
    const controller = new AbortController();
    coachRequest.current = controller;
    setCoachSession({ target, state: "loading" });

    const timeout = window.setTimeout(() => {
      if (coachRequest.current !== controller) return;
      coachRequest.current = null;
      controller.abort();
      setCoachSession({ target, state: "error" });
    }, 25_000);

    try {
      const res = await campusRequest("/api/placement", user?.id, {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "ai-prep",
          company_name: target.company,
          role: target.role,
        }),
      });

      if (!res.ok) throw new Error("Interview prep request failed");
      const result = readPrepResponse(await res.json());
      if (!result) throw new Error("Interview prep response was incomplete");
      if (coachRequest.current === controller && !controller.signal.aborted) {
        const ready: CoachSession = { target, state: "ready", ...result };
        guides.current.set(prepTargetKey(target), ready);
        setCoachSession(ready);
      }
    } catch {
      if (coachRequest.current === controller && !controller.signal.aborted) {
        setCoachSession({ target, state: "error" });
      }
    } finally {
      window.clearTimeout(timeout);
      if (coachRequest.current === controller) coachRequest.current = null;
    }
  }

  function selectPrepTarget(target: PrepTarget) {
    coachRequest.current?.abort();
    coachRequest.current = null;
    setCoachSession(guides.current.get(prepTargetKey(target)) ?? { target, state: "idle" });
  }

  function openInterviewPrep(company: string, role: string) {
    const trigger = document.activeElement;
    if (activeView !== "coach" && trigger instanceof HTMLButtonElement) {
      prepTrigger.current = { view: activeView, element: trigger };
    }
    focusCoachHeading.current = true;
    openPlacementView("coach");
    const target = { company, role };
    if (guides.current.has(prepTargetKey(target))) selectPrepTarget(target);
    else void generateInterviewPrep(target);
  }

  function browseDrives() {
    openPlacementView("drives");
    drivesLink.current?.focus();
  }

  const prepTargets = new Map<string, PrepTarget>();
  for (const record of [...drives, ...applications]) {
    const target = { company: record.company_name, role: record.role };
    prepTargets.set(prepTargetKey(target), target);
  }

  return (
    <div className={styles.page}>
      <PlacementMasthead isDemo={isDemo} />
      <PlacementNavigation activeView={activeView} search={search} drivesRef={drivesLink} />

      {applyFeedback && (
        <p ref={feedback} hidden={activeView !== "drives"} tabIndex={-1} className={styles.feedback} role={applyFeedback.error ? "alert" : "status"}>
          {applyFeedback.message}
          {applyFeedback.driveId && (
            <button type="button" onClick={() => {
              if (applyFeedback.driveId) trackApplication(applyFeedback.driveId);
            }}>
              View application
            </button>
          )}
        </p>
      )}

      {loading && <PlacementLoading />}

      {loadError && (
        <div className={styles.empty}>
          <CircleAlert aria-hidden="true" />
          <p role="alert">Placement data could not be loaded.</p>
          <button
            type="button"
            className={styles.secondary}
            onClick={() => {
              setLoadError(false);
              setLoading(true);
              setLoadAttempt((attempt) => attempt + 1);
            }}
          >
            Try again
          </button>
        </div>
      )}

      {!loading && !loadError && (
        <div hidden={activeView !== "drives"}>
          <DriveCatalog
            drives={drives}
            appliedDriveIds={new Set(applications.map((application) => application.drive_id))}
            applyingDriveId={applyingDriveId}
            isDemo={isDemo}
            canApply={canApply}
            onTrack={trackApplication}
            onApply={handleApply}
            onPrepare={openInterviewPrep}
          />
        </div>
      )}

      {!loading && !loadError && (
        <div hidden={activeView !== "applications"}>
          <ApplicationTracker
            search={applicationSearch}
            setSearch={setApplicationSearch}
            applications={applications}
            onBrowseDrives={browseDrives}
            onPrepare={openInterviewPrep}
          />
        </div>
      )}

      {!loading && !loadError && (
        <div hidden={activeView !== "coach"}>
          <InterviewCoach
            targets={[...prepTargets.values()]}
            session={coachSession}
            headingRef={coachHeading}
            onSelect={selectPrepTarget}
            onGenerate={generateInterviewPrep}
            onBrowseDrives={browseDrives}
          />
        </div>
      )}
    </div>
  );
}
