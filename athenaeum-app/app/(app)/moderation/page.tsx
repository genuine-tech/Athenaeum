'use client';

import s from './review.module.css';
import { useState, useEffect, useRef } from 'react';
import {
  ShieldCheck, CheckCircle2,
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
  const dialog = useRef<HTMLDialogElement>(null);
  const [review, setReview] = useState<{
    resource: ModerationResource;
    decision: 'approve' | 'reject';
    queue: string;
  } | null>(null);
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

  useEffect(() => {
    if (review?.queue === key) dialog.current?.showModal();
    else dialog.current?.close();
  }, [review, key]);

  const handleDecision = async (id: string, decision: 'approve' | 'reject') => {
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
    <div className={s.page}>
      <header className={s.heading}>
        <div>
          <h1>Faculty <em>moderation</em></h1>
          <p>Review submissions for the Resource Vault.</p>
        </div>
        <button className={s.control} disabled={loading || !!actionLoading} onClick={() => refresh(n => n + 1)}>
          <RefreshCw aria-hidden /> Refresh
        </button>
      </header>

      <div className={s.filters} role="group" aria-label="Filter moderation queue">
        {([['pending', 'Pending'], ['review', 'Needs review'], ['all', 'All resources']] as const).map(([key, label]) => (
          <button key={key} aria-pressed={activeTab === key} disabled={!!actionLoading}
            onClick={() => {
              if (activeTab !== key) {
                setActionError('');
                setActiveTab(key);
              }
            }}>
            {label}
          </button>
        ))}
      </div>

      {actionError && <p className={s.error} role="alert">{actionError}</p>}
      <div className={s.queue}>
        {loading ? (
          <div className={s.state} role="status">
            <Loader2 aria-hidden className="motion-safe:animate-spin" />
            Loading submissions…
          </div>
        ) : !result?.rows ? (
          <div className={s.state} role="alert">
            <h2>Couldn’t load submissions</h2>
            <p>Check your connection and try again.</p>
            <button className={s.control} onClick={() => refresh(n => n + 1)}>Try again</button>
          </div>
        ) : resources.length === 0 ? (
          <div className={s.state} role="status">
            <CheckCircle2 aria-hidden />
            <h2>No resources in this view</h2>
            <p>{activeTab === 'pending' ? 'No submissions are waiting for approval.'
              : activeTab === 'review' ? 'No resources have been flagged for review.'
              : 'Submissions will appear here when someone uploads a resource.'}</p>
            {activeTab !== 'all' && (
              <button className={s.control} onClick={() => { setActionError(''); setActiveTab('all'); }}>
                View all resources
              </button>
            )}
          </div>
        ) : (
          <ul className={s.list} aria-label="Resource submissions">
            {resources.map(res => (
              <li key={res.id} className={s.row}>
                <div>
                  <div className={s.meta}>
                    <span className={s.status} data-state={res.status}>{res.status.replaceAll('_', ' ')}</span>
                    <span>{res.resource_type.replaceAll('_', ' ')}</span>
                  </div>
                  <h2>{res.title}</h2>
                  <p>{res.subjects?.name || 'General'}</p>
                  {!!res.ai_tags?.length && (
                    <ul className={s.tags} aria-label="Suggested tags">
                      {res.ai_tags.slice(0, 2).map((tag, index) => <li key={index}>#{tag}</li>)}
                    </ul>
                  )}
                </div>
                <dl className={s.details}>
                  <div>
                    <dt>Uploaded by</dt>
                    <dd>{res.profiles?.full_name || 'Name unavailable'}{res.profiles?.role && <small> ({res.profiles.role})</small>}</dd>
                  </div>
                  <div>
                    <dt>AI confidence</dt>
                    <dd>{res.ai_confidence == null ? 'Unavailable' : Math.round(res.ai_confidence * 100) + '%'}</dd>
                  </div>
                </dl>
                <div className={s.actions} role="group" aria-label={res.title}>
                  <Link href={`/resources/${res.id}`} className={s.control} aria-label={`Inspect ${res.title}`}>
                    Inspect <ExternalLink aria-hidden />
                  </Link>
                  {(res.status === 'pending_approval' || res.status === 'needs_review') && <>
                    <button disabled={!!actionLoading} className={s.control} data-decision="reject"
                      onClick={() => setReview({ resource: res, decision: 'reject', queue: key })}>Reject</button>
                    <button disabled={!!actionLoading} className={s.control} data-decision="approve"
                      onClick={() => setReview({ resource: res, decision: 'approve', queue: key })}>Approve</button>
                  </>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      <dialog className={s.confirm} ref={dialog} aria-labelledby="decision-title"
        aria-describedby="decision-detail" onClose={() => setReview(null)}>
        {review?.queue === key && <>
          <h2 id="decision-title">{review.decision === 'approve' ? 'Approve' : 'Reject'} this resource?</h2>
          <p id="decision-detail">
            <strong>{review.resource.title}</strong>
            {review.decision === 'approve'
              ? 'Approval starts processing for publication in the Resource Vault.'
              : 'Rejection flags this resource and removes it from the review queue.'}
          </p>
          <div className={s.actions}>
            <button className={s.control} onClick={() => dialog.current?.close()}>Cancel</button>
            <button className={s.control} data-decision={review.decision} disabled={!!actionLoading}
              onClick={() => {
                dialog.current?.close();
                void handleDecision(review.resource.id, review.decision);
              }}>
              {review.decision === 'approve' ? 'Confirm approval' : 'Confirm rejection'}
            </button>
          </div>
        </>}
      </dialog>
    </div>
  );
}
