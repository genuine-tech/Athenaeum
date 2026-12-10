"use client";

import React, { useState, useEffect, useRef } from "react";
import { Loader2 } from "lucide-react";
import { CampusWorkspace, useCampusSection } from "./CampusNavigation";
import styles from "./campus.module.css";
import DigitalLibrary, {
  useLibrarySession,
  type LibraryRecords,
} from "./DigitalLibrary";
import Fees, { type FeeRecords } from "./Fees";
import Grades, { type GradeRecords } from "./Grades";
import HallTicket, { type HallTicketRecord } from "./HallTicket";
import Notices, { defaultNoticeFilters, type NoticeRecord } from "./Notices";
import Timetable, {
  type TimetableDay,
  type TimetableDayName,
} from "./Timetable";

interface ERPData {
  timetable: TimetableDay[];
  grades: GradeRecords;
  fees: FeeRecords;
  notices: NoticeRecord[];
  hallTicket?: HallTicketRecord | null;
  library?: LibraryRecords;
}

export default function ERPPage() {
  const [data, setData] = useState<ERPData | null>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const activeTab = useCampusSection();
  const sectionHeading = useRef<HTMLHeadingElement>(null);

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
        const response = await fetch("/api/erp", { signal: controller.signal });
        if (!response.ok) throw new Error("Campus records request failed");
        const records: ERPData = await response.json();
        if (
          !Array.isArray(records?.timetable) ||
          !Array.isArray(records.notices) ||
          !records.grades ||
          !records.fees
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
  }, [attempt]);

  return (
    <CampusWorkspace
      active={activeTab}
      noticeCount={data?.notices.length}
      headingRef={sectionHeading}
    >
      {loading ? (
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
      ) : activeTab === "timetable" ? (
        <Timetable
          timetable={data.timetable}
          selected={activeDay}
          onDayChange={setActiveDay}
        />
      ) : activeTab === "grades" ? (
        <Grades
          records={data.grades}
          target={targetCGPA}
          onTargetChange={setTargetCGPA}
        />
      ) : activeTab === "hall-ticket" ? (
        <HallTicket record={data.hallTicket} />
      ) : activeTab === "library" ? (
        <DigitalLibrary records={data.library} session={library} />
      ) : activeTab === "fees" ? (
        <Fees records={data.fees} />
      ) : (
        <Notices
          records={data.notices}
          filters={noticeFilters}
          onFiltersChange={setNoticeFilters}
        />
      )}
    </CampusWorkspace>
  );
}
