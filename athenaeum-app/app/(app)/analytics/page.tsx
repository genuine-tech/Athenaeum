'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  BarChart3, 
  CheckCircle2, 
  Plus, 
  Loader2,
  Upload,
  ArrowDown,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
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
  const [showAddSubject, setShowAddSubject] = useState(false);
  const [newSubjectName, setNewSubjectName] = useState('');
  const [newSubjectCode, setNewSubjectCode] = useState('');
  const [newSubjectDept, setNewSubjectDept] = useState('Computer Engineering');
  const [newSubjectSem, setNewSubjectSem] = useState<number>(3);
  const [addSubjectLoading, setAddSubjectLoading] = useState(false);
  const [subjectError, setSubjectError] = useState<string | null>(null);
  const [subjectSuccess, setSubjectSuccess] = useState(false);

  const { user, profile, switchRole } = useAuth();
  const canAddSubject = Boolean(user && (profile?.role === "faculty" || profile?.role === "admin"));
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

  const handleCreateSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubjectName.trim() || !user) return;
    setAddSubjectLoading(true);
    setSubjectError(null);
    setSubjectSuccess(false);

    try {
      const { data: { session } } = await createClient().auth.getSession();
      if (!session || session.user.id !== user.id) throw Error('Please sign in again.');
      const res = await fetch('/api/subjects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session.access_token },
        body: JSON.stringify({
          name: newSubjectName.trim(),
          code: newSubjectCode.trim() || null,
          department: newSubjectDept,
          semester: Number(newSubjectSem),
        }),
      });

      const resData = await res.json();
      if (!res.ok) {
        throw new Error(resData.error || 'Failed to create subject');
      }

      setSubjectSuccess(true);
      setNewSubjectName('');
      setNewSubjectCode('');
      setTimeout(() => {
        setShowAddSubject(false);
        setSubjectSuccess(false);
        refreshAnalytics();
      }, 1200);
    } catch (error) {
      setSubjectError(error instanceof Error ? error.message : "Failed to create subject");
    } finally {
      setAddSubjectLoading(false);
    }
  };

  return (
    <div className={styles.page}>
      <header className={styles.masthead}>
        <div>
          <h1>Campus <em>analytics</em></h1>
          <p>Resource Vault activity and subject coverage.</p>
        </div>
        {(hasResources || canAddSubject) && (
          <div className={styles.mastheadActions}>
            {hasResources && (
              <Link className={styles.secondary} href="/upload">
                <Upload aria-hidden="true" /> Upload a resource
              </Link>
            )}
            {canAddSubject && (
              <button type="button" className={styles.primary} onClick={() => setShowAddSubject(true)}>
                <Plus aria-hidden="true" /> Add subject
              </button>
            )}
          </div>
        )}
      </header>

      {profile?.role === 'student' && (
        <div className={styles.roleNotice}>
          <BarChart3 aria-hidden="true" />
          <div><strong>Faculty tools</strong><p>Switch to faculty view to add subjects.</p></div>
          <button
            type="button"
            onClick={() => switchRole('faculty')}
            className={styles.secondary}
          >
            Switch to faculty view
          </button>
        </div>
      )}

      <AnalyticsOverview data={data} loading={loading} failed={loadFailed} onRefresh={refreshAnalytics} />

      {data && (
        <>
          <div className={formatStyles.layout} data-empty={data.totalResources === 0}>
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
            <ResourceFormats readyResources={data.readyResources} distribution={data.typeDistribution} />
          </div>
          <CoverageGaps gaps={data.coverageGaps} totalSubjects={data.totalSubjects} />
        </>
      )}

      {/* Add Subject Modal (F-15) */}
      <AnimatePresence>
        {canAddSubject && showAddSubject && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="glass-panel p-6 sm:p-8 max-w-md w-full relative"
            >
              <button
                onClick={() => setShowAddSubject(false)}
                className="absolute top-4 right-4 text-slate-400 hover:text-[var(--ink)]"
              >
                <X className="w-5 h-5" />
              </button>

              <h2 className="text-lg font-bold mb-1">Add New Subject</h2>
              <p className="text-xs text-slate-400 mb-5">
                Organize your department&apos;s notes and past question papers.
              </p>

              {subjectError && (
                <div className="p-3 mb-4 rounded-xl bg-rose-500/20 border border-rose-500/30 text-rose-300 text-xs">
                  {subjectError}
                </div>
              )}

              {subjectSuccess && (
                <div className="p-3 mb-4 rounded-xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" /> Subject created successfully!
                </div>
              )}

              <form onSubmit={handleCreateSubject} className="space-y-4">
                <div>
                  <label className="text-xs font-mono uppercase text-slate-400 block mb-1.5">
                    Subject Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={newSubjectName}
                    onChange={(e) => setNewSubjectName(e.target.value)}
                    placeholder="e.g. Artificial Intelligence"
                    className="glass-input text-xs"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-mono uppercase text-slate-400 block mb-1.5">
                      Subject Code
                    </label>
                    <input
                      type="text"
                      value={newSubjectCode}
                      onChange={(e) => setNewSubjectCode(e.target.value)}
                      placeholder="e.g. AI501"
                      className="glass-input text-xs font-mono"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-mono uppercase text-slate-400 block mb-1.5">
                      Semester
                    </label>
                    <select
                      value={newSubjectSem}
                      onChange={(e) => setNewSubjectSem(Number(e.target.value))}
                      className="glass-input text-xs"
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                        <option key={s} value={s}>Semester {s}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-mono uppercase text-slate-400 block mb-1.5">
                    Department
                  </label>
                  <input
                    type="text"
                    value={newSubjectDept}
                    onChange={(e) => setNewSubjectDept(e.target.value)}
                    className="glass-input text-xs"
                  />
                </div>

                <div className="pt-2 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setShowAddSubject(false)}
                    className="btn-glass-secondary px-4 py-2 text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={addSubjectLoading}
                    className="btn-glass-primary px-5 py-2 text-xs font-bold flex items-center gap-1.5"
                  >
                    {addSubjectLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Create Subject
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
