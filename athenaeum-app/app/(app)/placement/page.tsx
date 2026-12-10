'use client';

import { Suspense, useEffect, useRef, useState } from "react";
import { CircleAlert, Loader2 } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { prepTargetKey, readPrepResponse, type PrepTarget } from "@/lib/placement-prep";
import { ApplicationTracker, type PlacementApplication } from "./ApplicationTracker";
import { DriveCatalog } from "./DriveCatalog";
import { InterviewCoach, type CoachSession } from "./InterviewCoach";
import { openPlacementView, PlacementNavigation, usePlacementView } from "./PlacementNavigation";
import { isDriveOpen, type PlacementDrive } from "./placement-drive";
import styles from "./placement.module.css";

export default function PlacementPage() {
  return (
    <Suspense fallback={
      <div className={styles.page}>
        <PlacementMasthead />
        <PlacementLoading />
      </div>
    }>
      <PlacementWorkspace />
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
  const { activeView, search } = usePlacementView();
  const { user } = useAuth();
  const [drives, setDrives] = useState<PlacementDrive[]>([]);
  const [applications, setApplications] = useState<PlacementApplication[]>([]);
  const [isDemo, setIsDemo] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);

  // Apply Action State
  const [applyingDriveId, setApplyingDriveId] = useState<string | null>(null);
  const [applyFeedback, setApplyFeedback] = useState<{ message: string; error?: boolean } | null>(null);

  const [coachSession, setCoachSession] = useState<CoachSession | null>(null);
  const coachRequest = useRef<AbortController | null>(null);
  const drivesLink = useRef<HTMLAnchorElement>(null);
  const coachHeading = useRef<HTMLHeadingElement>(null);
  const focusCoachHeading = useRef(false);
  const prepTrigger = useRef<{ view: "drives" | "applications"; element: HTMLButtonElement } | null>(null);

  useEffect(() => () => coachRequest.current?.abort(), []);

  useEffect(() => {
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
        const res = await fetch("/api/placement", { signal: controller.signal });
        if (!res.ok) throw new Error("Placement request failed");
        const data = await res.json();
        if (controller.signal.aborted) return;
        setDrives(data.drives ?? []);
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
  }, [loadAttempt]);

  const handleApply = async (drive: PlacementDrive) => {
    if (applyingDriveId || applications.some((application) => application.drive_id === drive.id)) return;
    if (!isDriveOpen(drive, Date.now())) {
      setApplyFeedback({ message: "This drive has closed.", error: true });
      return;
    }

    setApplyingDriveId(drive.id);
    setApplyFeedback(null);
    try {
      const res = await fetch("/api/placement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "apply",
          drive_id: drive.id,
          company_name: drive.company_name,
          role: drive.role,
          student_id: user?.id,
        }),
      });

      if (!res.ok) throw new Error("Application request failed");
      setApplyFeedback({
        message: isDemo
          ? `Demo application recorded for ${drive.company_name}.`
          : `Application submitted to ${drive.company_name}.`,
      });
      setApplications((previous) => [
        {
          drive_id: drive.id,
          company_name: drive.company_name,
          role: drive.role,
          applied_at: new Date().toISOString(),
          status: "applied",
          status_label: isDemo ? "Demo application" : "Application submitted",
          next_step: isDemo ? "Sample application for this session" : "Awaiting recruiter review",
        },
        ...previous,
      ]);
    } catch {
      setApplyFeedback({ message: "Your application could not be submitted. Try again.", error: true });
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
      const res = await fetch("/api/placement", {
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
        setCoachSession({ target, state: "ready", ...result });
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
    setCoachSession({ target, state: "idle" });
  }

  function openInterviewPrep(company: string, role: string) {
    const trigger = document.activeElement;
    if (activeView !== "coach" && trigger instanceof HTMLButtonElement) {
      prepTrigger.current = { view: activeView, element: trigger };
    }
    focusCoachHeading.current = true;
    openPlacementView("coach");
    void generateInterviewPrep({ company, role });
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
        <p className={styles.feedback} role={applyFeedback.error ? "alert" : "status"}>
          {applyFeedback.message}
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
            onApply={handleApply}
            onPrepare={openInterviewPrep}
          />
        </div>
      )}

      {!loading && !loadError && (
        <div hidden={activeView !== "applications"}>
          <ApplicationTracker
            applications={applications}
            onBrowseDrives={browseDrives}
            onPrepare={openInterviewPrep}
          />
        </div>
      )}

      {!loading && !loadError && activeView === "coach" && (
        <InterviewCoach
          targets={[...prepTargets.values()]}
          session={coachSession}
          headingRef={coachHeading}
          onSelect={selectPrepTarget}
          onGenerate={generateInterviewPrep}
          onBrowseDrives={browseDrives}
        />
      )}
    </div>
  );
}
