import { useEffect, useState } from "react";
import { campusRequest } from "@/lib/campus-request";
import { attendanceReading } from "../attendance/attendance-math";
import styles from "./profile.module.css";

type Counts = {
  attended: number;
  total: number;
  applications: number;
  uploads: number;
  results: number;
};

export function AcademicActivity({ account }: { account: string }) {
  const [attempt, retry] = useState(0);
  const [counts, setCounts] = useState<Counts | null>();

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      try {
        const response = await campusRequest("/api/profile/activity", account, { signal });
        if (!response.ok) throw Error();
        const data = await response.json();
        if (!signal.aborted) setCounts(data);
      } catch {
        if (!signal.aborted) setCounts(null);
      }
    }
    void load();
    return () => controller.abort();
  }, [account, attempt]);

  return (
    <section className={styles.account} aria-labelledby="activity-heading">
      <h2 id="activity-heading">Your academic activity</h2>
      {counts === undefined ? <p role="status">Loading your records…</p> : counts === null ? (
        <div>
          <p role="status">Your activity couldn’t load.</p>
          <button type="button" className={styles.secondary} onClick={() => {
            setCounts(undefined);
            retry(value => value + 1);
          }}>Retry</button>
        </div>
      ) : (
        <dl className={styles.metrics}>
          <div><dt>Attendance</dt><dd>{attendanceReading(counts.attended, counts.total)?.label ?? "No marks"}</dd></div>
          <div><dt>Course results</dt><dd>{counts.results}</dd></div>
          <div><dt>Applications</dt><dd>{counts.applications}</dd></div>
          <div><dt>Vault uploads</dt><dd>{counts.uploads}</dd></div>
        </dl>
      )}
    </section>
  );
}
