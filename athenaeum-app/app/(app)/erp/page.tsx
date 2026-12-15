"use client";

import RecordEditor from "./RecordEditor";
import { hasStaffAccess } from "@/lib/campus-access";
import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useAuth } from "@/components/providers/AuthProvider";
import { campusRequest } from "@/lib/campus-request";
import { Loader2 } from "lucide-react";
import { CampusWorkspace, useCampusSection } from "./CampusNavigation";
import styles from "./campus.module.css";
import { useLibraryCourse } from "./CourseShelf";
import LibraryAccount from "./LibraryAccount";
import DigitalLibrary, {
  useLibrarySession,
  type LibraryRecords,
} from "./DigitalLibrary";
import Fees, { type FeeRecords } from "./Fees";
import Grades, { PublishedResults, type GradeRecords } from "./Grades";
import { IssuedDocument } from "./IssuedDocument";
import HallTicket, { type HallTicketRecord } from "./HallTicket";
import Notices, { defaultNoticeFilters, type NoticeRecord } from "./Notices";
import Timetable, {
  type TimetableDay,
  type TimetableDayName,
} from "./Timetable";

interface ERPData {
  isDemo: boolean;
  hasCohort?: boolean;
  marksheets?: { semester: number; rows: GradeRecords["currentMarksheet"] }[];
  timetable: TimetableDay[];
  grades?: GradeRecords;
  fees?: FeeRecords;
  notices: NoticeRecord[];
  hallTicket?: HallTicketRecord | null;
  library?: LibraryRecords;
}

export default function ERPPage() {
  const { user, loading, profile } = useAuth();
  if (loading) return <p role="status">Loading campus records…</p>;
  return <Records key={JSON.stringify([user?.id, profile?.department, profile?.semester])} account={user?.id} />;
}

function Records({ account }: { account?: string }) {
  const { user } = useAuth();
  const [data, setData] = useState<ERPData | null>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const activeTab = useCampusSection();
  const documentKind = activeTab === "hall-ticket" ? "hall-ticket" : activeTab === "fees" ? "fee-statement" : null;
  const sectionHeading = useRef<HTMLHeadingElement>(null);
  const course = useLibraryCourse();
  const previousTab = useRef(activeTab);
  const previousCourse = useRef(course);
  useEffect(() => {
    if (!course && (activeTab !== previousTab.current || previousCourse.current)) {
      sectionHeading.current?.focus({ preventScroll: true });
      sectionHeading.current?.scrollIntoView({ block: "start" });
    }
    previousTab.current = activeTab;
    previousCourse.current = course;
  }, [activeTab, course]);

  // Timetable active day
  const [activeDay, setActiveDay] = useState<TimetableDayName>("Monday");

  // CGPA Target Simulator
  const [targetCGPA, setTargetCGPA] = useState<number>(9.0);

  const [noticeFilters, setNoticeFilters] = useState(defaultNoticeFilters);

  const library = useLibrarySession();

  useEffect(() => {
    const controller = new AbortController();

    async function loadCampusRecords() {
      try {
        const response = await campusRequest("/api/erp", account, { signal: controller.signal });
        if (!response.ok) throw new Error("Campus records request failed");
        const records: ERPData = await response.json();
        if (
          !Array.isArray(records?.timetable) ||
          !Array.isArray(records.notices) ||
          records.isDemo !== !account ||
          (records.isDemo ? !records.grades || !records.fees : !Array.isArray(records.marksheets))
        ) {
          throw new Error("Campus records are incomplete");
        }
        if (!controller.signal.aborted) setData(records);
      } catch {
        if (!controller.signal.aborted) setData(null);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadCampusRecords();
    return () => controller.abort();
  }, [attempt, account]);

  return (
    <CampusWorkspace
      active={activeTab}
      isDemo={!account}
      noticeCount={data?.notices.length}
      headingRef={sectionHeading}
    >
      {account && hasStaffAccess(user) &&
        (activeTab === "timetable" || activeTab === "notices" || activeTab === "grades") && (
        <RecordEditor key={activeTab} account={account} kind={activeTab}
          onSaved={() => setAttempt(previous => previous + 1)} />
      )}
      {activeTab === "library" && account ? (
        <LibraryAccount course={course} account={account} />
      ) : documentKind && account ? (
        <IssuedDocument key={documentKind} kind={documentKind} account={account} />
      ) : loading ? (
        <div className={`glass-panel ${styles.state}`} role="status">
          <Loader2 className="motion-safe:animate-spin" aria-hidden="true" />
          <strong>Loading campus records</strong>
        </div>
      ) : !data ? (
        <div className={`glass-panel ${styles.state}`}>
          <div role="status">
            <strong>Campus records couldn&apos;t load</strong>
            <p>Try again to open this section.</p>
          </div>
          <button
            type="button"
            onClick={() => {
              sectionHeading.current?.focus();
              setLoading(true);
              setAttempt((previous) => previous + 1);
            }}
          >
            Retry
          </button>
        </div>
      ) : activeTab === "timetable" && !data.isDemo && !data.hasCohort ? (
        <div className={styles.state}>
          <div>
            <strong>Set your department and semester</strong>
            <p>Your timetable follows the course details in your profile.</p>
          </div>
          <Link className="underline underline-offset-4" href="/profile">Open profile</Link>
        </div>
      ) : activeTab === "timetable" ? (
        <Timetable
          timetable={data.timetable}
          selected={activeDay}
          onDayChange={setActiveDay}
        />
      ) : activeTab === "grades" && !data.isDemo ? (
        <PublishedResults sheets={data.marksheets ?? []} />
      ) : activeTab === "grades" && data.grades ? (
        <Grades
          records={data.grades}
          target={targetCGPA}
          onTargetChange={setTargetCGPA}
        />
      ) : activeTab === "hall-ticket" ? (
        <HallTicket record={data.hallTicket} />
      ) : activeTab === "library" ? (
        <DigitalLibrary key={course} course={course} records={data.library} session={library} />
      ) : activeTab === "fees" && data.fees ? (
        <Fees records={data.fees} />
      ) : (
        <Notices
          isDemo={data.isDemo}
          records={data.notices}
          filters={noticeFilters}
          onFiltersChange={setNoticeFilters}
        />
      )}
    </CampusWorkspace>
  );
}
