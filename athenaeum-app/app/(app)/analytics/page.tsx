'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  BarChart3, 
  BookOpen, 
  FileText, 
  AlertTriangle, 
  CheckCircle2, 
  Clock, 
  Plus, 
  Sparkles, 
  Layers, 
  TrendingUp,
  Loader2,
  X,
  GraduationCap
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/providers/AuthProvider';

interface AnalyticsData {
  totalResources: number;
  statusCounts: Record<string, number>;
  subjectCounts: Record<string, { name: string; count: number }>;
  coverageGaps: { id: string; name: string; code: string; department?: string; resource_count: number }[];
  typeDistribution: Record<string, number>;
}

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedDept, setSelectedDept] = useState<string>('All');
  const [showAddSubject, setShowAddSubject] = useState(false);
  const [newSubjectName, setNewSubjectName] = useState('');
  const [newSubjectCode, setNewSubjectCode] = useState('');
  const [newSubjectDept, setNewSubjectDept] = useState('Computer Engineering');
  const [newSubjectSem, setNewSubjectSem] = useState<number>(3);
  const [addSubjectLoading, setAddSubjectLoading] = useState(false);
  const [subjectError, setSubjectError] = useState<string | null>(null);
  const [subjectSuccess, setSubjectSuccess] = useState(false);

  const { user, profile, loading: authLoading, switchRole } = useAuth();
  const router = useRouter();

  // Do not redirect away — allow exploring institutional radar with helpful role switch banner

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const fetchAnalytics = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/analytics/overview');
      const json = await res.json();
      if (res.ok) {
        setData(json);
      }
    } catch (err) {
      console.error('Analytics error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubjectName.trim() || !user) return;
    setAddSubjectLoading(true);
    setSubjectError(null);
    setSubjectSuccess(false);

    try {
      const res = await fetch('/api/subjects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newSubjectName.trim(),
          code: newSubjectCode.trim() || null,
          department: newSubjectDept,
          semester: Number(newSubjectSem),
          user_id: user.id,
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
        fetchAnalytics();
      }, 1200);
    } catch (err: any) {
      setSubjectError(err.message);
    } finally {
      setAddSubjectLoading(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-20">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div 
            className="w-11 h-11 rounded-2xl flex items-center justify-center text-white flex-shrink-0"
            style={{
              background: 'linear-gradient(135deg, #EA580C 0%, #D97706 100%)',
              boxShadow: '0 4px 16px rgba(234, 88, 12, 0.4)',
            }}
          >
            <BarChart3 className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
              Faculty Intelligence & Coverage
              <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-orange-500/20 text-orange-300 border border-orange-500/30">
                F-10 Dashboard
              </span>
            </h1>
            <p className="text-xs text-slate-400">
              Real-time curriculum coverage analytics, resource distribution, and curriculum gap detection
            </p>
          </div>
        </div>

        <button
          onClick={() => setShowAddSubject(true)}
          className="btn-glass-primary px-4 py-2.5 text-xs inline-flex items-center gap-2"
        >
          <Plus className="w-4 h-4" /> Add New Subject
        </button>
      </div>

      {/* Role Alert Banner if viewing as Student */}
      {profile?.role === 'student' && (
        <div className="p-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-lg">
          <div className="flex items-center gap-2.5">
            <BarChart3 className="w-5 h-5 text-amber-400 flex-shrink-0" />
            <div>
              <p className="text-xs font-bold text-amber-200">Faculty Role Required for Subject Administration (F-15)</p>
              <p className="text-[11px] text-slate-300">You are currently in Student Perspective. Switch to Faculty Perspective to create accredited subjects and manage syllabus coverage.</p>
            </div>
          </div>
          <button
            onClick={() => switchRole('faculty')}
            className="btn-glass-primary px-4 py-1.5 text-xs font-bold whitespace-nowrap"
          >
            Switch to Faculty Perspective
          </button>
        </div>
      )}

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-orange-400 animate-spin mb-2" />
          <span className="text-xs font-mono text-slate-400">Aggregating institutional data...</span>
        </div>
      ) : data ? (
        <>
          {/* KPI Metrics Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="glass-luxury-card p-5">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-mono uppercase tracking-wider">Total Resources</span>
                <BookOpen className="w-4 h-4 text-orange-400" />
              </div>
              <div className="text-3xl font-extrabold text-white mb-1">
                {data.totalResources}
              </div>
              <div className="text-[11px] text-slate-400">
                Uploaded across all college subjects
              </div>
            </div>

            <div className="glass-luxury-card p-5">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-mono uppercase tracking-wider">Ready & Published</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="text-3xl font-extrabold text-emerald-400 mb-1">
                {data.statusCounts?.ready || 0}
              </div>
              <div className="text-[11px] text-slate-400">
                Active in vector retrieval index
              </div>
            </div>

            <div className="glass-luxury-card p-5">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-mono uppercase tracking-wider">Pending Review</span>
                <Clock className="w-4 h-4 text-amber-400" />
              </div>
              <div className="text-3xl font-extrabold text-amber-400 mb-1">
                {data.statusCounts?.pending_approval || 0}
              </div>
              <div className="text-[11px] text-slate-400">
                <Link href="/moderation" className="text-orange-400 hover:underline">
                  View moderation queue →
                </Link>
              </div>
            </div>

            <div className="glass-luxury-card p-5">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-mono uppercase tracking-wider">Coverage Alerts</span>
                <AlertTriangle className="w-4 h-4 text-rose-400" />
              </div>
              <div className="text-3xl font-extrabold text-rose-400 mb-1">
                {data.coverageGaps?.length || 0}
              </div>
              <div className="text-[11px] text-slate-400">
                Subjects with fewer than 3 resources
              </div>
            </div>
          </div>

          {/* Curriculum Coverage Gap Table (F-10) */}
          <div className="glass-panel p-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-400" />
                  Curriculum Coverage Gaps & Blind Spots
                </h3>
                <p className="text-xs text-slate-400">
                  Identifies subjects lacking adequate study material (&lt; 3 published documents)
                </p>
              </div>

              {/* Department Filter Chips */}
              {(() => {
                const depts = Array.from(new Set(['All', ...(data.coverageGaps || []).map(g => g.department).filter((d): d is string => Boolean(d))]));
                if (depts.length <= 1) return null;
                return (
                  <div className="flex items-center gap-1.5 overflow-x-auto max-w-full pb-1">
                    {depts.map((dept) => (
                      <button
                        key={dept}
                        onClick={() => setSelectedDept(dept)}
                        className={`chip-filter text-xs ${selectedDept === dept ? 'active' : ''}`}
                      >
                        {dept}
                      </button>
                    ))}
                  </div>
                );
              })()}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-slate-400 font-mono uppercase text-[11px]">
                    <th className="pb-3 pl-2">Subject Name</th>
                    <th className="pb-3">Code</th>
                    <th className="pb-3">Department</th>
                    <th className="pb-3">Resources Available</th>
                    <th className="pb-3">Coverage Status</th>
                    <th className="pb-3 pr-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {(() => {
                    const filtered = (data.coverageGaps || []).filter(
                      g => selectedDept === 'All' || g.department === selectedDept
                    );

                    if (filtered.length === 0) {
                      return (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-slate-400">
                            🎉 Great job! No critical coverage gaps found for this department.
                          </td>
                        </tr>
                      );
                    }

                    return filtered.map((subj) => (
                      <tr key={subj.id} className="hover:bg-white/[0.02] group">
                        <td className="py-3 pl-2 font-semibold text-white">
                          {subj.name}
                        </td>
                        <td className="py-3 font-mono text-slate-400">
                          {subj.code || '—'}
                        </td>
                        <td className="py-3 text-slate-400 text-xs">
                          {subj.department || 'General'}
                        </td>
                        <td className="py-3 text-slate-300">
                          <div className="flex items-center gap-2">
                            <div className="w-24 bg-slate-800 rounded-full h-2 overflow-hidden">
                              <div 
                                className="h-full rounded-full transition-all"
                                style={{
                                  width: `${Math.min(100, (subj.resource_count / 5) * 100)}%`,
                                  backgroundColor: subj.resource_count === 0 ? '#EF4444' : '#F59E0B'
                                }}
                              />
                            </div>
                            <span className="font-mono">{subj.resource_count} docs</span>
                          </div>
                        </td>
                        <td className="py-3">
                          <span className={`text-[10px] font-mono px-2.5 py-1 rounded-full border ${
                            subj.resource_count === 0 
                              ? 'bg-rose-500/20 text-rose-300 border-rose-500/30' 
                              : 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                          }`}>
                            {subj.resource_count === 0 ? 'CRITICAL GAP' : 'NEEDS CONTENT'}
                          </span>
                        </td>
                        <td className="py-3 pr-2 text-right">
                          <Link
                            href="/upload"
                            className="text-[11px] px-2.5 py-1 rounded-lg bg-orange-600/20 hover:bg-orange-600/35 text-orange-300 border border-orange-500/30 transition-all inline-flex items-center gap-1 font-medium"
                          >
                            <Plus className="w-3 h-3" />
                            Upload Notes
                          </Link>
                        </td>
                      </tr>
                    ));
                  })()}
                </tbody>
              </table>
            </div>
          </div>

          {/* Resource Distribution by Format */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="glass-luxury-card p-6">
              <h3 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
                <Layers className="w-4 h-4 text-orange-400" />
                Distribution by Resource Format
              </h3>
              <div className="space-y-3">
                {Object.entries(data.typeDistribution || {}).map(([type, count]) => {
                  const percentage = data.totalResources > 0 
                    ? Math.round((count / data.totalResources) * 100) 
                    : 0;

                  return (
                    <div key={type} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="capitalize text-slate-300">{type.replace('_', ' ')}</span>
                        <span className="font-mono text-slate-400">{count} ({percentage}%)</span>
                      </div>
                      <div className="w-full bg-slate-800/80 rounded-full h-2 overflow-hidden">
                        <div 
                          className="bg-orange-500 h-full rounded-full transition-all"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="glass-luxury-card p-6 flex flex-col justify-between">
              <div>
                <h3 className="text-sm font-bold text-white mb-2 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-orange-400" />
                  Autonomous AI Ingestion Metrics
                </h3>
                <p className="text-xs text-slate-400 mb-4">
                  Every uploaded file is passed through Gemini 2.5 Flash for multi-label classification and 768-dim vector embeddings.
                </p>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between py-2 border-b border-white/5">
                    <span className="text-slate-400">Embedding Dimension:</span>
                    <span className="font-mono text-white">768 (pgvector)</span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-white/5">
                    <span className="text-slate-400">Vector Index Engine:</span>
                    <span className="font-mono text-white">HNSW Cosine Ops</span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-white/5">
                    <span className="text-slate-400">Classifier Model:</span>
                    <span className="font-mono text-white">gemini-2.5-flash</span>
                  </div>
                </div>
              </div>

              <div className="pt-4 mt-4 border-t border-white/10">
                <Link
                  href="/upload"
                  className="btn-glass-secondary w-full py-2.5 text-xs flex items-center justify-center gap-2 text-white"
                >
                  <Plus className="w-3.5 h-3.5" /> Upload Departmental Material
                </Link>
              </div>
            </div>
          </div>
        </>
      ) : null}

      {/* Add Subject Modal (F-15) */}
      <AnimatePresence>
        {showAddSubject && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="glass-panel p-6 sm:p-8 max-w-md w-full relative"
            >
              <button
                onClick={() => setShowAddSubject(false)}
                className="absolute top-4 right-4 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>

              <h2 className="text-lg font-bold text-white mb-1">Add New Subject</h2>
              <p className="text-xs text-slate-400 mb-5">
                Expand your department's taxonomy to organize notes and PYQs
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
