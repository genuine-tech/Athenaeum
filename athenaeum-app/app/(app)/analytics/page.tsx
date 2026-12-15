'use client';

import React, { useState, useEffect } from 'react';
import { ArrowDown, Upload } from 'lucide-react';
import { AddSubject } from './AddSubject';
import Link from 'next/link';
import { hasStaffAccess } from "@/lib/campus-access";
import { useAuth } from '@/components/providers/AuthProvider';

import { isAnalyticsOverview, type AnalyticsOverviewData } from "@/lib/analytics-overview";
import { AnalyticsOverview } from "./AnalyticsOverview";
import { CoverageGaps } from "./CoverageGaps";
import { ResourceFormats } from "./ResourceFormats";
import formatStyles from "./formats.module.css";
import styles from "./overview.module.css";

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [loadFailed, setLoadFailed] = useState(false);
  const { user } = useAuth();
  const isStaff = hasStaffAccess(user);
  const hasResources = Boolean(data && data.totalResources > 0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const timeout = window.setTimeout(() => {
      controller.abort();
      setLoadFailed(true);
      setLoading(false);
    }, 15_000);

    async function loadAnalytics() {
      try {
        const response = await fetch("/api/analytics/overview", { signal, cache: "no-store" });
        if (!response.ok) throw new Error("Analytics request failed");
        const overview: unknown = await response.json();
        if (!isAnalyticsOverview(overview)) throw new Error("Analytics response was incomplete");
        if (!signal.aborted) {
          setData(overview);
          setLoadFailed(false);
        }
      } catch {
        if (!signal.aborted) setLoadFailed(true);
      } finally {
        window.clearTimeout(timeout);
        if (!signal.aborted) setLoading(false);
      }
    }
    void loadAnalytics();
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [loadAttempt]);

  function refreshAnalytics() {
    setLoading(true);
    setLoadAttempt((attempt) => attempt + 1);
  }

  return (
    <div className={styles.page}>
      <header className={styles.masthead}>
        <div>
          <h1>Campus <em>analytics</em></h1>
          <p>Explore published materials and find subjects that need more resources.</p>
        </div>
        {(hasResources || isStaff) && (
          <div className={styles.mastheadActions}>
            {hasResources && (
              <Link className={styles.primary} href="/upload">
                <Upload aria-hidden="true" /> Upload a resource
              </Link>
            )}
            {isStaff && user && <AddSubject key={user.id} account={user.id} onCreated={refreshAnalytics} />}
          </div>
        )}
      </header>

      <AnalyticsOverview canReview={isStaff} data={data} loading={loading} failed={loadFailed} onRefresh={refreshAnalytics} />

      {data && (
        <>
          <div className={formatStyles.layout} data-empty={data.totalResources === 0}
            data-paired={data.readyResources > 0 && !!data.subjectBreakdown?.length}>
            {data.totalResources === 0 && (
              <section className={styles.starter} aria-labelledby="analytics-first-upload">
                <div className={styles.starterIcon} aria-hidden="true"><Upload /></div>
                <h2 id="analytics-first-upload">Add your first resource</h2>
                <p>Upload notes, slides, or a past paper. Once ready, it will count toward its subject’s coverage.</p>
                <div className={styles.starterActions}>
                  <Link className={styles.primary} href="/upload">Upload a resource</Link>
                  {data.coverageGaps.length > 0 && (
                    <a href="#coverage-gaps">
                      Find a subject <ArrowDown aria-hidden="true" />
                    </a>
                  )}
                </div>
              </section>
            )}
            <ResourceFormats readyResources={data.readyResources} distribution={data.typeDistribution} subjects={data.subjectBreakdown} />
          </div>
          <CoverageGaps gaps={data.coverageGaps} totalSubjects={data.totalSubjects} />
        </>
      )}
    </div>
  );
}
