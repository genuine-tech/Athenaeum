"use client";

import React, { useState, useEffect, useRef } from "react";
import { Loader2 } from "lucide-react";
import { hasStaffAccess } from "@/lib/campus-access";
import { campusRequest } from "@/lib/campus-request";
import { useAuth } from "@/components/providers/AuthProvider";
import AttendanceOverview from "./AttendanceOverview";
import AttendancePlanner from "./AttendancePlanner";
import AttendanceHistory, { type AttendanceLog } from "./AttendanceHistory";
import RecordEditor from "../erp/RecordEditor";
import FacultyRollCall, { type RosterStudent } from "./FacultyRollCall";
import AttendanceJumpLink, { historyId, plannerId } from "./AttendanceJumpLink";
import type { CourseRecord } from "./attendance-math";
import styles from "./attendance.module.css";

interface AttendanceData {
  isDemo: boolean;
  courses?: (CourseRecord & { department: string | null; semester: number | null })[];
  totalAttended: number;
  totalConducted: number;
  subjects: CourseRecord[];
  recentLogs: AttendanceLog[];
  enrolledStudents: RosterStudent[];
}

export default function AttendancePage() {
  const { user, loading } = useAuth();
  if (loading) return <p role="status">Loading attendance records…</p>;
  return <AttendanceWorkspace key={user?.id ?? "guest"} />;
}

function AttendanceWorkspace() {
  const { user } = useAuth();
  const canMarkAttendance = hasStaffAccess(user);
  const [data, setData] = useState<AttendanceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const [activeTab, setActiveTab] = useState<"student" | "faculty">("student");
  const [plan, setPlan] = useState({ id: "", attend: "0", revision: 0 });

  function openPlan(id: string, attend = "0") {
    const hash = `#${plannerId}`;
    if (window.location.hash !== hash) window.history.pushState(null, "", hash);
    setPlan(previous => ({ id, attend, revision: previous.revision + 1 }));
  }

  const viewingFaculty = canMarkAttendance && activeTab === "faculty";

  useEffect(() => {
    const controller = new AbortController();

    async function loadAttendance() {
      try {
        const response = await campusRequest("/api/attendance", user?.id, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Attendance request failed");

        const records: AttendanceData = await response.json();
        if (
          records?.isDemo !== !user?.id || !Array.isArray(records.subjects) ||
          !Array.isArray(records.recentLogs) ||
          !Array.isArray(records.enrolledStudents)
        ) {
          throw new Error("Invalid attendance data");
        }
        if (controller.signal.aborted) return;

        setData(records);
      } catch {
        if (!controller.signal.aborted) setData(null);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadAttendance();
    return () => controller.abort();
  }, [loadAttempt, user?.id]);

  return (
    <div className={styles.page}>
      <header className={styles.masthead}>
        <div>
          <h1 ref={heading} tabIndex={-1}>
            Class <em>attendance</em>
          </h1>
          {!viewingFaculty && (
            <p>{user ? "Late arrivals count as attended. Excused classes don’t affect your percentage." : "Track overall and course attendance using sample records."}</p>
          )}
        </div>
        {!viewingFaculty && data && (
          <div className={styles.jumpLinks}>
            {data.subjects.length > 0 && (
              <AttendanceJumpLink id={plannerId}>
                Plan attendance
              </AttendanceJumpLink>
            )}
            <AttendanceJumpLink id={historyId}>View history</AttendanceJumpLink>
          </div>
        )}
        {canMarkAttendance && (
          <div
            className={styles.views}
            role="group"
            aria-label="Attendance view"
          >
            <button
              type="button"
              aria-pressed={!viewingFaculty}
              onClick={() => setActiveTab("student")}
            >
              Student overview
            </button>
            <button
              type="button"
              aria-pressed={viewingFaculty}
              onClick={() => setActiveTab("faculty")}
            >
              Faculty roll call
            </button>
          </div>
        )}
      </header>

      {loading ? (
        <div className={`glass-panel ${styles.retry}`} role="status">
          <Loader2
            className="w-5 h-5 motion-safe:animate-spin"
            aria-hidden="true"
          />
          <strong>Loading attendance records</strong>
        </div>
      ) : !data ? (
        <div className={`glass-panel ${styles.retry}`}>
          <p role="status">Attendance records couldn’t load.</p>
          <button
            type="button"
            onClick={() => {
              heading.current?.focus();
              setLoading(true);
              setLoadAttempt((attempt) => attempt + 1);
            }}
          >
            Retry
          </button>
        </div>
      ) : !viewingFaculty ? (
        <>
          <AttendanceOverview
            onPlan={openPlan}
            attended={data.totalAttended}
            total={data.totalConducted}
            subjects={data.subjects}
          />

          <AttendancePlanner
            key={plan.revision}
            courses={data.subjects}
            initialCourse={plan.id}
            initialAttend={plan.attend}
          />

          <AttendanceHistory
            isDemo={data.isDemo}
            records={data.recentLogs}
            courses={data.subjects}
          />
        </>
      ) : null}
      {data && viewingFaculty && user && (
        <RecordEditor key={"edit-" + user.id} account={user.id} kind="attendance" />
      )}
      {data && canMarkAttendance && user && (
        <FacultyRollCall
          key={user.id}
          account={user.id}
          courses={data.courses ?? []}
          students={data.enrolledStudents}
          hidden={!viewingFaculty}
        />
      )}
    </div>
  );
}
