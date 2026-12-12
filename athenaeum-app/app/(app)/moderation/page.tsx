'use client';

import React, { useState, useEffect } from 'react';
import {
  ShieldCheck, CheckCircle2, XCircle, Clock, AlertTriangle,
  ExternalLink, Loader2, RefreshCw,
} from 'lucide-react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { hasStaffAccess } from '@/lib/campus-access';
import { useAuth } from '@/components/providers/AuthProvider';

interface ModerationResource {
  id: string;
  title: string;
  resource_type: string;
  status: string;
  ai_confidence: number | null;
  ai_tags: string[] | null;
  created_at: string;
  subjects: { id: string; name: string } | null;
  profiles: { id: string; full_name: string; role: string } | null;
}

export default function ModerationPage() {
  const [activeTab, setActiveTab] = useState<'pending' | 'review' | 'all'>('pending');
  const [attempt, refresh] = useState(0);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');
  const { user, loading: authLoading } = useAuth();
  const supabase = createClient();
  const canReview = hasStaffAccess(user);
  const key = JSON.stringify([activeTab, attempt, user?.id, canReview]);
  const [result, setResult] = useState<{ key: string; rows: ModerationResource[] | null }>();
  const loading = authLoading || result?.key !== key;
  const resources = result?.rows ?? [];

  useEffect(() => {
    if (authLoading || !canReview) return;
    const controller = new AbortController();
    const signal = controller.signal;
    async function fetchQueue() {
      let query = supabase
        .from('resources')
        .select(`
          id,
          title,
          resource_type,
          status,
          ai_confidence,
          ai_tags,
          created_at,
          subjects (id, name),
          profiles!uploader_id (id, full_name, role)
        `)
        .order('created_at', { ascending: false });

      if (activeTab === 'pending') {
        query = query.eq('status', 'pending_approval');
      } else if (activeTab === 'review') {
        query = query.eq('status', 'needs_review');
      }

      const { data, error } = await query.abortSignal(signal);
      if (!signal.aborted)
        setResult({ key, rows: error ? null : data as unknown as ModerationResource[] });
    }
    fetchQueue().catch(() => {
      if (!signal.aborted) setResult({ key, rows: null });
    });
    return () => controller.abort();
  }, [activeTab, authLoading, canReview, key, supabase]);

  const handleDecision = async (id: string, decision: 'approve' | 'reject' | 'archive') => {
    if (!user || !canReview || actionLoading) return;
    setActionError('');
    setActionLoading(id);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session || session.user.id !== user.id) throw Error();
      const res = await fetch(`/api/resources/${id}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session.access_token },
        body: JSON.stringify({
          decision,
        }),
      });

      if (res.status === 409) {
        setActionError('This submission has already changed. The queue has been refreshed.');
        refresh(n => n + 1);
        return;
      }
      if (!res.ok) throw Error();
      refresh(n => n + 1);
    } catch {
      setActionError('The decision could not be saved. Please try again.');
    } finally {
      setActionLoading(null);
    }
  };

  if (authLoading) return <p role="status">Checking access…</p>;
  if (!canReview) {
    return (
      <section className="mx-auto mt-12 max-w-lg rounded-3xl border border-[var(--line)] bg-[var(--panel)] p-6 sm:p-9">
        <ShieldCheck aria-hidden className="mb-5 size-8 text-[var(--action)]" />
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink)]">
          {user ? 'Faculty access required' : 'Sign in to review submissions'}
        </h1>
        <p className="mt-3 leading-relaxed text-[var(--muted)]">
          {user ? 'Your account can browse the Vault and submit resources. Only faculty and administrators can review submissions.'
            : 'The review queue is available to faculty and administrators with a campus account.'}
        </p>
        <Link href={user ? '/browse' : '/auth?next=moderation'}
          className="mt-6 inline-flex min-h-11 items-center rounded-xl bg-[var(--action)] px-5 font-semibold text-[var(--action-ink)]">
          {user ? 'Browse the Vault' : 'Sign in'}
        </Link>
      </section>
    );
  }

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
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--ink)]">
              Faculty moderation
            </h1>
            <p className="text-sm text-[var(--muted)]">
              Review submissions for the Resource Vault.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => refresh(n => n + 1)}
            className="btn-glass-secondary px-3 py-2 text-xs flex items-center gap-1.5"
            title="Refresh queue"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div role="group" aria-label="Filter moderation queue" className="flex items-center p-1 rounded-2xl bg-[var(--panel)] border border-[var(--line)] w-fit max-w-full flex-wrap">
        <button
          aria-pressed={activeTab === 'pending'}
          onClick={() => setActiveTab('pending')}
          className={`min-h-11 px-3 py-2 text-sm font-medium rounded-xl motion-safe:transition-colors flex items-center gap-1.5 ${
            activeTab === 'pending'
              ? 'bg-[var(--action)] text-[var(--action-ink)] font-bold'
              : 'text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span>Pending</span>
        </button>
        <button
          aria-pressed={activeTab === 'review'}
          onClick={() => setActiveTab('review')}
          className={`min-h-11 px-3 py-2 text-sm font-medium rounded-xl motion-safe:transition-colors flex items-center gap-1.5 ${
            activeTab === 'review'
              ? 'bg-[var(--action)] text-[var(--action-ink)] font-bold'
              : 'text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <AlertTriangle className="w-3.5 h-3.5" />
          <span>Needs review</span>
        </button>
        <button
          aria-pressed={activeTab === 'all'}
          onClick={() => setActiveTab('all')}
          className={`min-h-11 px-3 py-2 text-sm font-medium rounded-xl motion-safe:transition-colors ${
            activeTab === 'all'
              ? 'bg-[var(--action)] text-[var(--action-ink)] font-bold'
              : 'text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          All resources
        </button>
      </div>

      {actionError && <p role="alert">{actionError}</p>}
      {/* Queue Table */}
      <div className="glass-panel overflow-hidden">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <Loader2 className="w-8 h-8 text-orange-400 motion-safe:animate-spin mb-2" />
            <span className="text-xs font-mono text-slate-400">Loading moderation records...</span>
          </div>
        ) : !result?.rows ? (
          <p role="alert" className="p-6">The queue couldn’t load. Use Refresh to try again.</p>
        ) : resources.length === 0 ? (
          <div className="text-center py-20 px-6">
            <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto mb-3 opacity-80" />
            <h3 className="text-base font-bold text-[var(--ink)] mb-1">No resources in this view</h3>
            <p className="text-sm text-[var(--muted)] max-w-sm mx-auto">
              Choose another view or refresh to check for new submissions.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/10 bg-slate-900/50 text-slate-400 font-mono uppercase text-[11px]">
                  <th className="p-4 pl-6">Resource Title</th>
                  <th className="p-4">Subject</th>
                  <th className="p-4">Uploader</th>
                  <th className="p-4">AI Confidence</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 pr-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {resources.map((res) => (
                  <tr key={res.id} className="hover:bg-white/[0.02] transition-colors">
                    <td className="p-4 pl-6">
                      <div className="font-semibold text-[var(--ink)] max-w-xs truncate">
                        {res.title}
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-white/10 capitalize">
                          {res.resource_type.replace('_', ' ')}
                        </span>
                        {res.ai_tags && res.ai_tags.slice(0, 2).map((t, idx) => (
                          <span key={idx} className="text-[10px] text-slate-400 font-mono">
                            #{t}
                          </span>
                        ))}
                      </div>
                    </td>

                    <td className="p-4 text-slate-300">
                      {res.subjects?.name || 'General'}
                    </td>

                    <td className="p-4 text-slate-300">
                      <div>{res.profiles?.full_name || 'Student'}</div>
                      <span className="text-[10px] font-mono text-slate-500 capitalize">
                        {res.profiles?.role || 'student'}
                      </span>
                    </td>

                    <td className="p-4">
                      {res.ai_confidence !== null ? (
                        <div className="flex items-center gap-1.5 font-mono text-slate-300">
                          <div 
                            className="w-2 h-2 rounded-full"
                            style={{
                              backgroundColor: res.ai_confidence > 0.8 ? '#10B981' : res.ai_confidence > 0.5 ? '#F59E0B' : '#EF4444'
                            }}
                          />
                          <span>{Math.round(res.ai_confidence * 100)}%</span>
                        </div>
                      ) : (
                        <span className="text-slate-500 font-mono">—</span>
                      )}
                    </td>

                    <td className="p-4">
                      <span className={`text-[10px] font-mono px-2.5 py-1 rounded-full border ${
                        res.status === 'ready'
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                          : res.status === 'pending_approval'
                          ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                          : res.status === 'needs_review'
                          ? 'bg-orange-500/20 text-orange-300 border-orange-500/30'
                          : 'bg-slate-700/50 text-slate-300 border-slate-600'
                      }`}>
                        {res.status.replace('_', ' ')}
                      </span>
                    </td>

                    <td className="p-4 pr-6 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          href={`/resources/${res.id}`}
                          className="p-3 rounded-lg bg-slate-800 text-slate-300 hover:text-white border border-white/10 hover:border-orange-500/30 motion-safe:transition-colors"
                          aria-label={`Inspect ${res.title}`}
                          title="Inspect resource"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>

                        {(res.status === 'pending_approval' || res.status === 'needs_review') && <>
                          <button
                            disabled={!!actionLoading}
                            onClick={() => handleDecision(res.id, 'approve')}
                            className="min-h-11 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold flex items-center gap-1 motion-safe:transition-colors disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                          </button>

                          <button
                            disabled={!!actionLoading}
                            onClick={() => handleDecision(res.id, 'reject')}
                            className="min-h-11 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold flex items-center gap-1 motion-safe:transition-colors disabled:opacity-50"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Reject
                          </button>
                        </>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
