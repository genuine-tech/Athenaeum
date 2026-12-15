"use client";

import Link from "next/link";
import {
  ArrowDown,
  ArrowUpRight,
  BookOpen,
  CircleAlert,
  CircleCheck,
  Clock3,
  Loader2,
  RotateCw,
} from "lucide-react";
import {
  coverageTarget,
  type AnalyticsOverviewData,
} from "@/lib/analytics-overview";
import styles from "./overview.module.css";

const count = new Intl.NumberFormat("en-IN");
const loadedTime = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
  timeZoneName: "short",
});

export function AnalyticsOverview({
  canReview,
  data,
  loading,
  failed,
  onRefresh,
}: {
  canReview: boolean;
  data: AnalyticsOverviewData | null;
  loading: boolean;
  failed: boolean;
  onRefresh: () => void;
}) {
  const positiveShare = data?.totalResources
    ? Math.round((data.readyResources / data.totalResources) * 100)
    : null;

  return (
    <section
      className={styles.overview}
      aria-labelledby="analytics-overview-title"
    >
      <div className={styles.overviewHeader}>
        <div>
          <h2 id="analytics-overview-title">Resource overview</h2>
          {data && (
            <p>
              Resource Vault <span aria-hidden="true">·</span> Loaded{" "}
              <time dateTime={data.loadedAt}>
                {loadedTime.format(new Date(data.loadedAt))}
              </time>
            </p>
          )}
        </div>
        {(data || failed) && (
          <button
            className={styles.secondary}
            type="button"
            aria-disabled={loading}
            onClick={() => {
              if (!loading) onRefresh();
            }}
          >
            {loading ? (
              <Loader2
                className="animate-spin motion-reduce:animate-none"
                aria-hidden="true"
              />
            ) : (
              <RotateCw aria-hidden="true" />
            )}
            {loading
              ? "Refreshing…"
              : failed
                ? "Retry overview"
                : "Refresh overview"}
          </button>
        )}
      </div>

      <div role="status">
        {loading && !data && (
          <p className={styles.feedback}>
            <Loader2
              className="animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />{" "}
            Loading resource figures…
          </p>
        )}
        {loading && data && (
          <p className="sr-only">Refreshing resource figures.</p>
        )}
      </div>

      {failed && !loading && (
        <p role="alert" className={styles.feedback} data-error="true">
          <CircleAlert aria-hidden="true" />
          {data
            ? "The refresh failed. Showing the figures from the last successful load."
            : "Resource figures could not be loaded."}
        </p>
      )}

      {data && (
        <dl className={styles.metrics}>
          <div className={styles.metric}>
            <dt>
              <BookOpen aria-hidden="true" /> Total resources
            </dt>
            <dd className={styles.metricValue}>
              {count.format(data.totalResources)}
            </dd>
            <dd className={styles.metricNote}>
              {count.format(data.recentUploads)}{" "}
              {data.recentUploads === 1 ? "upload" : "uploads"} in the last 7
              days
            </dd>
          </div>
          <div className={styles.metric}>
            <dt>
              <CircleCheck aria-hidden="true" /> Ready to use
            </dt>
            <dd className={styles.metricValue}>
              {count.format(data.readyResources)}
            </dd>
            <dd className={styles.metricNote}>
              {positiveShare === null
                ? "No resources recorded"
                : `${positiveShare}% of all resources`}
            </dd>
          </div>
          <div className={styles.metric}>
            <dt>
              <Clock3 aria-hidden="true" /> Awaiting review
            </dt>
            <dd className={styles.metricValue}>
              {count.format(data.pendingModeration)}
            </dd>
            <dd className={styles.metricNote}>
              {canReview ? (
                <Link href="/moderation">
                  Moderation queue <ArrowUpRight aria-hidden="true" />
                </Link>
              ) : "Reviewed by faculty"}
            </dd>
          </div>
          <div className={styles.metric}>
            <dt>
              <CircleAlert aria-hidden="true" /> Coverage gaps
            </dt>
            <dd className={styles.metricValue}>
              {count.format(data.coverageGaps.length)}
            </dd>
            <dd className={styles.metricNote}>
              {data.totalSubjects === 0 ? (
                "No subjects recorded"
              ) : (
                <a href="#coverage-gaps">
                  {data.coverageGaps.length ? `Below ${coverageTarget} ready resources` : "View coverage"}{" "}
                  <ArrowDown aria-hidden="true" />
                </a>
              )}
            </dd>
          </div>
        </dl>
      )}
    </section>
  );
}
