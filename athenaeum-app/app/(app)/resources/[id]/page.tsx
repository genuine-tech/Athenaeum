'use client';

import React, { useState, useEffect, use } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  FileText, 
  BookOpen, 
  Calendar, 
  User as UserIcon, 
  Download, 
  ExternalLink, 
  ThumbsUp, 
  ThumbsDown, 
  Sparkles, 
  ShieldCheck, 
  Clock, 
  ArrowLeft, 
  MessageSquare, 
  HelpCircle, 
  CheckCircle2, 
  XCircle, 
  Archive, 
  Layers, 
  Loader2,
  ChevronRight,
  RotateCw,
  Trash2,
  Share2,
  Copy,
  Check
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/components/providers/AuthProvider';

interface ResourceDetail {
  id: string;
  title: string;
  resource_type: string;
  academic_year: string | null;
  file_url: string;
  file_type: string | null;
  ai_summary: string | null;
  ai_tags: string[] | null;
  ai_confidence: number | null;
  status: string;
  freshness_score: number;
  supersedes_resource_id: string | null;
  approved_by: string | null;
  approved_at: string | null;
  upvotes: number;
  downvotes: number;
  created_at: string;
  subjects: { id: string; name: string; code: string | null; department: string | null } | null;
  profiles: { id: string; full_name: string; role: string } | null;
}

export default function ResourceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const resourceId = resolvedParams.id;

  const [resource, setResource] = useState<ResourceDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [userVote, setUserVote] = useState<'up' | 'down' | null>(null);
  const [voteCounts, setVoteCounts] = useState<{ up: number; down: number }>({ up: 0, down: 0 });
  const [activeAidTab, setActiveAidTab] = useState<'summary' | 'quiz' | 'flashcards'>('summary');
  const [aidLoading, setAidLoading] = useState(false);
  const [aidData, setAidData] = useState<any>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, string>>({});
  const [showQuizResults, setShowQuizResults] = useState(false);
  const [currentCardIndex, setCurrentCardIndex] = useState(0);
  const [isCardFlipped, setIsCardFlipped] = useState(false);
  const [moderationLoading, setModerationLoading] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const { user, profile } = useAuth();
  const router = useRouter();
  const supabase = createClient();

  // Keyboard navigation for flashcards
  useEffect(() => {
    if (activeAidTab !== 'flashcards' || !aidData?.cards?.length) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setIsCardFlipped(prev => !prev);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        setCurrentCardIndex(prev => Math.min(aidData.cards.length - 1, prev + 1));
        setIsCardFlipped(false);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        setCurrentCardIndex(prev => Math.max(0, prev - 1));
        setIsCardFlipped(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeAidTab, aidData]);

  useEffect(() => {
    fetchResource();
    loadStudyAid('summary');
    if (user) {
      fetchUserVote();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resourceId, user]);

  const fetchResource = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('resources')
        .select(`
          *,
          subjects (id, name, code, department),
          profiles!uploader_id (id, full_name, role)
        `)
        .eq('id', resourceId)
        .single();

      if (error) throw error;
      setResource(data);
      setVoteCounts({ up: data.upvotes || 0, down: data.downvotes || 0 });
    } catch (err) {
      console.error('Error fetching resource:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchUserVote = async () => {
    if (!user) return;
    const { data } = await supabase
      .from('resource_feedback')
      .select('vote')
      .eq('resource_id', resourceId)
      .eq('user_id', user.id)
      .single();

    if (data) {
      setUserVote(data.vote as 'up' | 'down');
    }
  };

  const handleVote = async (voteType: 'up' | 'down') => {
    if (!user) {
      router.push('/auth');
      return;
    }

    try {
      const response = await fetch(`/api/resources/${resourceId}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vote: voteType,
          user_id: user.id,
        }),
      });

      const data = await response.json();
      if (response.ok) {
        setUserVote(data.user_vote);
        setVoteCounts({ up: data.upvotes, down: data.downvotes });
      }
    } catch (err) {
      console.error('Vote error:', err);
    }
  };

  const loadStudyAid = async (type: 'summary' | 'quiz' | 'flashcards') => {
    setActiveAidTab(type);
    setAidLoading(true);
    setAidData(null);
    setShowQuizResults(false);
    setQuizAnswers({});
    setCurrentCardIndex(0);
    setIsCardFlipped(false);

    try {
      const res = await fetch(`/api/resources/${resourceId}/generate-aid`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ aid_type: type }),
      });

      const data = await res.json();
      if (res.ok) {
        setAidData(data.aid?.content || data.aid);
      }
    } catch (err) {
      console.error('Study aid error:', err);
    } finally {
      setAidLoading(false);
    }
  };

  const handleModeration = async (decision: 'approve' | 'reject' | 'archive') => {
    if (!user) return;
    setModerationLoading(true);
    try {
      const res = await fetch(`/api/resources/${resourceId}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          decision,
          reviewer_id: user.id,
        }),
      });

      if (res.ok) {
        await fetchResource();
      }
    } catch (err) {
      console.error('Moderation error:', err);
    } finally {
      setModerationLoading(false);
    }
  };

  const handleDeleteResource = async () => {
    if (!confirm('Are you sure you want to permanently delete this resource from the vault and storage?')) return;
    setModerationLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(`/api/resources/${resourceId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${session?.access_token || ''}`,
        },
      });
      if (res.ok) {
        router.push('/browse');
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to delete resource');
      }
    } catch (err) {
      console.error('Delete error:', err);
      alert('Error deleting resource');
    } finally {
      setModerationLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 text-orange-500 animate-spin" />
          <span className="text-xs font-mono text-slate-400">Loading resource details...</span>
        </div>
      </div>
    );
  }

  if (!resource) {
    return (
      <div className="max-w-2xl mx-auto text-center py-20">
        <h2 className="text-xl font-bold text-white mb-2">Resource Not Found</h2>
        <p className="text-sm text-slate-400 mb-6">This resource might have been removed or archived.</p>
        <Link href="/browse" className="btn-glass-primary px-6 py-2.5 text-sm inline-flex items-center gap-2">
          <ArrowLeft className="w-4 h-4" /> Back to Browse
        </Link>
      </div>
    );
  }

  const isFacultyOrAdmin = profile?.role === 'faculty' || profile?.role === 'admin';
  const isUploader = user?.id === resource.profiles?.id;

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-20">
      {/* Back Button */}
      <Link 
        href="/browse" 
        className="inline-flex items-center gap-2 text-xs font-mono text-slate-400 hover:text-white transition-colors"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Resources
      </Link>

      {/* Main Glass Header Panel */}
      <div className="glass-panel p-6 sm:p-8 relative overflow-hidden">
        {/* Badges Bar */}
        <div className="flex flex-wrap items-center gap-2 mb-4">
          {/* Subject Badge */}
          <span className="text-xs font-mono px-3 py-1 rounded-full bg-slate-800 border border-white/10 text-orange-400">
            📚 {resource.subjects?.name || 'General'}
          </span>

          {/* Resource Type */}
          <span className="text-xs font-mono px-3 py-1 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/30 capitalize">
            {resource.resource_type.replace('_', ' ')}
          </span>

          {/* Status Badge */}
          {resource.status === 'ready' && (
            <span className="text-xs font-mono px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" /> Published
            </span>
          )}
          {resource.status === 'pending_approval' && (
            <span className="text-xs font-mono px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" /> Pending Faculty Approval
            </span>
          )}
          {resource.status === 'archived' && (
            <span className="text-xs font-mono px-3 py-1 rounded-full bg-slate-700/50 text-slate-300 border border-slate-600 flex items-center gap-1.5">
              <Archive className="w-3.5 h-3.5" /> Archived
            </span>
          )}

          {/* Verified by Faculty Badge */}
          {resource.approved_by && (
            <span className="text-xs font-mono px-3 py-1 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-purple-400" /> Verified by Faculty
            </span>
          )}

          {/* Freshness Score */}
          <span className="text-xs font-mono px-3 py-1 rounded-full bg-slate-800/80 border border-white/10 text-slate-300 ml-auto flex items-center gap-1.5">
            <Sparkles className="w-3 h-3 text-orange-400" />
            {Math.round((resource.freshness_score || 1) * 100)}% Freshness
          </span>
        </div>

        {/* Title */}
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight mb-4">
          {resource.title}
        </h1>

        {/* Metadata Row */}
        <div className="flex flex-wrap items-center gap-y-2 gap-x-6 text-xs text-slate-400 mb-6 pb-6 border-b border-white/10">
          <div className="flex items-center gap-2">
            <UserIcon className="w-4 h-4 text-slate-400" />
            <span>Uploaded by <strong className="text-slate-200">{resource.profiles?.full_name || 'Anonymous'}</strong> ({resource.profiles?.role || 'student'})</span>
          </div>

          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-slate-400" />
            <span>{new Date(resource.created_at).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}</span>
          </div>

          {resource.academic_year && (
            <div className="flex items-center gap-2">
              <span className="font-mono">Year: {resource.academic_year}</span>
            </div>
          )}

          {resource.file_type && (
            <div className="flex items-center gap-2">
              <span className="font-mono uppercase">{resource.file_type.split('/').pop() || 'DOCUMENT'}</span>
            </div>
          )}
        </div>

        {/* Actions Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {/* Download / Open File */}
            <a
              href={resource.file_url}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-glass-primary px-5 py-2.5 text-xs inline-flex items-center gap-2"
            >
              <Download className="w-4 h-4" /> Download / View File
            </a>

            {/* Quick Ask in Chat */}
            <Link
              href={`/chat?query=${encodeURIComponent(`Explain key concepts from: ${resource.title}`)}`}
              className="btn-glass-secondary px-4 py-2.5 text-xs inline-flex items-center gap-2"
            >
              <MessageSquare className="w-4 h-4 text-orange-400" /> Ask AI About This
            </Link>

            {/* Share Link Button */}
            <button
              onClick={() => {
                if (typeof window !== 'undefined') {
                  navigator.clipboard.writeText(window.location.href);
                  setCopiedLink(true);
                  setTimeout(() => setCopiedLink(false), 2000);
                }
              }}
              className="btn-glass-secondary px-3.5 py-2.5 text-xs inline-flex items-center gap-1.5"
              title="Copy shareable link"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5" />}
              <span>{copiedLink ? 'Link Copied' : 'Share'}</span>
            </button>
          </div>

          {/* Upvote / Downvote Buttons */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => handleVote('up')}
              className={`px-3 py-2 rounded-2xl border text-xs flex items-center gap-1.5 transition-all cursor-pointer ${
                userVote === 'up'
                  ? 'bg-orange-500/30 border-orange-500 text-orange-300 font-bold shadow-lg shadow-orange-500/20'
                  : 'bg-slate-800/60 border-white/10 text-slate-300 hover:border-orange-500/40'
              }`}
            >
              <ThumbsUp className="w-3.5 h-3.5" />
              <span>{voteCounts.up}</span>
            </button>

            <button
              onClick={() => handleVote('down')}
              className={`px-3 py-2 rounded-2xl border text-xs flex items-center gap-1.5 transition-all cursor-pointer ${
                userVote === 'down'
                  ? 'bg-rose-500/30 border-rose-500 text-rose-300 font-bold shadow-lg shadow-rose-500/20'
                  : 'bg-slate-800/60 border-white/10 text-slate-300 hover:border-rose-500/40'
              }`}
            >
              <ThumbsDown className="w-3.5 h-3.5" />
              <span>{voteCounts.down}</span>
            </button>
          </div>
        </div>

        {/* Faculty Moderation Controls */}
        {(isFacultyOrAdmin || isUploader) && (
          <div className="mt-6 pt-5 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 bg-slate-950/40 -mx-6 -mb-6 p-4 sm:px-8">
            <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
              <ShieldCheck className="w-4 h-4 text-orange-400" />
              <span>Faculty Management Controls</span>
            </div>

            <div className="flex items-center gap-2">
              {resource.status === 'pending_approval' && isFacultyOrAdmin && (
                <>
                  <button
                    onClick={() => handleModeration('approve')}
                    disabled={moderationLoading}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1 transition-all"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Approve & Publish
                  </button>
                  <button
                    onClick={() => handleModeration('reject')}
                    disabled={moderationLoading}
                    className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-1 transition-all"
                  >
                    <XCircle className="w-3.5 h-3.5" /> Reject
                  </button>
                </>
              )}

              {resource.status === 'ready' && (
                <button
                  onClick={() => handleModeration('archive')}
                  disabled={moderationLoading}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-white/10 text-xs font-medium flex items-center gap-1 transition-all"
                >
                  <Archive className="w-3.5 h-3.5" /> Archive Resource
                </button>
              )}

              {/* Permanent Delete for Uploader or Staff */}
              <button
                onClick={handleDeleteResource}
                disabled={moderationLoading}
                className="px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 border border-rose-500/30 text-xs font-medium flex items-center gap-1 transition-all"
                title="Permanently remove from vault and storage"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete Resource
              </button>
            </div>
          </div>
        )}
      </div>

      {/* AI Summary & Semantic Tags Card */}
      <div className="glass-luxury-card p-6 sm:p-7">
        <div className="flex items-center gap-2 text-xs font-mono text-orange-400 font-bold uppercase tracking-wider mb-3">
          <Sparkles className="w-4 h-4" />
          <span>Gemini AI Knowledge Summary</span>
        </div>

        <p className="text-sm text-slate-200 leading-relaxed mb-5">
          {resource.ai_summary || 'No AI summary generated for this document yet.'}
        </p>

        {resource.ai_tags && resource.ai_tags.length > 0 && (
          <div>
            <div className="text-[11px] font-mono text-slate-400 uppercase mb-2">Key Concepts & Tags:</div>
            <div className="flex flex-wrap gap-2">
              {resource.ai_tags.map((tag, idx) => (
                <span
                  key={idx}
                  className="text-xs px-2.5 py-1 rounded-xl bg-slate-800/80 border border-white/10 text-slate-300 font-mono"
                >
                  #{tag}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Interactive AI Study Aids Hub (F-09) */}
      <div className="glass-panel p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-orange-400" />
              AI Study Aids Hub
            </h2>
            <p className="text-xs text-slate-400">
              Instantly transform this resource into high-yield summaries, exam quizzes, or flashcards
            </p>
          </div>

          {/* Aid Type Tabs */}
          <div className="flex items-center p-1 rounded-2xl bg-slate-900/80 border border-white/10">
            <button
              onClick={() => loadStudyAid('summary')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-xl transition-all ${
                activeAidTab === 'summary'
                  ? 'bg-orange-600 text-white font-bold shadow-md shadow-orange-600/30'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Summary
            </button>
            <button
              onClick={() => loadStudyAid('quiz')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-xl transition-all ${
                activeAidTab === 'quiz'
                  ? 'bg-orange-600 text-white font-bold shadow-md shadow-orange-600/30'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Practice Quiz
            </button>
            <button
              onClick={() => loadStudyAid('flashcards')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-xl transition-all ${
                activeAidTab === 'flashcards'
                  ? 'bg-orange-600 text-white font-bold shadow-md shadow-orange-600/30'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Flashcards
            </button>
          </div>
        </div>

        {/* Aid Content Display Area */}
        <div className="min-h-[220px]">
          {aidLoading ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <Loader2 className="w-8 h-8 text-orange-400 animate-spin mb-3" />
              <div className="text-sm font-semibold text-white">Synthesizing {activeAidTab}...</div>
              <p className="text-xs text-slate-400 mt-1">Analyzing vector chunks and crafting structured study aid</p>
            </div>
          ) : !aidData ? (
            <div className="text-center py-12 border border-dashed border-white/10 rounded-2xl p-6">
              <Sparkles className="w-8 h-8 text-orange-400/60 mx-auto mb-2" />
              <h3 className="text-sm font-semibold text-white mb-1">
                Ready to generate {activeAidTab}?
              </h3>
              <p className="text-xs text-slate-400 max-w-sm mx-auto mb-4">
                Click below to use Gemini 2.5 to analyze the contents and generate a custom {activeAidTab}.
              </p>
              <button
                onClick={() => loadStudyAid(activeAidTab)}
                className="btn-glass-primary px-5 py-2 text-xs inline-flex items-center gap-2"
              >
                <Sparkles className="w-3.5 h-3.5" /> Generate {activeAidTab.toUpperCase()}
              </button>
            </div>
          ) : (
            <div>
              {/* Summary View */}
              {activeAidTab === 'summary' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs text-slate-400 px-1">
                    <span className="flex items-center gap-1.5 font-mono">
                      <Clock className="w-3.5 h-3.5 text-orange-400" />
                      Estimated Reading Time: ~2 min read
                    </span>
                    <button
                      onClick={() => {
                        const cleanText = (val: any): string => {
                          if (!val) return '';
                          if (typeof val === 'string') {
                            try {
                              const parsed = JSON.parse(val);
                              return cleanText(parsed);
                            } catch {
                              return val;
                            }
                          }
                          if (val.summary) return cleanText(val.summary);
                          return typeof val === 'object' ? JSON.stringify(val, null, 2) : String(val);
                        };
                        const text = cleanText(aidData);
                        navigator.clipboard.writeText(text);
                        setCopiedSummary(true);
                        setTimeout(() => setCopiedSummary(false), 2000);
                      }}
                      className="hover:text-white px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 transition-colors flex items-center gap-1.5 font-medium border border-white/5 text-[11px]"
                    >
                      {copiedSummary ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span className="text-emerald-400">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-slate-400" />
                          <span>Copy Markdown</span>
                        </>
                      )}
                    </button>
                  </div>
                  <div className="prose prose-invert max-w-none text-sm leading-relaxed text-slate-200 whitespace-pre-wrap bg-slate-900/40 p-6 rounded-2xl border border-white/5">
                    {(() => {
                      const cleanText = (val: any): string => {
                        if (!val) return '';
                        if (typeof val === 'string') {
                          try {
                            const parsed = JSON.parse(val);
                            return cleanText(parsed);
                          } catch {
                            return val;
                          }
                        }
                        if (val.summary) return cleanText(val.summary);
                        return typeof val === 'object' ? JSON.stringify(val, null, 2) : String(val);
                      };
                      return cleanText(aidData);
                    })()}
                  </div>
                </div>
              )}

              {/* Quiz View */}
              {activeAidTab === 'quiz' && aidData.questions && (
                <div className="space-y-6">
                  {showQuizResults && (
                    <div className="p-4 rounded-2xl bg-orange-500/10 border border-orange-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                      <div>
                        <div className="text-xs font-mono uppercase text-orange-400 font-bold">
                          Practice Quiz Performance
                        </div>
                        <div className="text-sm font-semibold text-white mt-0.5">
                          You answered {
                            aidData.questions.filter((q: any, i: number) => quizAnswers[i] === q.correct).length
                          } of {aidData.questions.length} questions correctly (
                          {Math.round(
                            (aidData.questions.filter((q: any, i: number) => quizAnswers[i] === q.correct).length /
                              aidData.questions.length) *
                              100
                          )}%)
                        </div>
                      </div>
                      <div>
                        <span className={`text-xs font-mono px-3 py-1 rounded-full ${
                          (aidData.questions.filter((q: any, i: number) => quizAnswers[i] === q.correct).length / aidData.questions.length) >= 0.7
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                        }`}>
                          {(aidData.questions.filter((q: any, i: number) => quizAnswers[i] === q.correct).length / aidData.questions.length) >= 0.7
                            ? 'High Exam Mastery'
                            : 'Concept Review Recommended'}
                        </span>
                      </div>
                    </div>
                  )}

                  {aidData.questions.map((q: any, qIdx: number) => {
                    const selected = quizAnswers[qIdx];
                    const isCorrect = selected === q.correct;

                    return (
                      <div key={qIdx} className="glass-luxury-card p-5 rounded-2xl">
                        <div className="text-xs font-mono text-orange-400 font-bold mb-2">
                          QUESTION {qIdx + 1}
                        </div>
                        <h4 className="text-sm font-semibold text-white mb-3">{q.question}</h4>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3">
                          {q.options?.map((opt: string, optIdx: number) => {
                            const optLetter = opt.slice(0, 1).toUpperCase();
                            const isSelectedOpt = selected === optLetter;

                            let optClass = 'bg-slate-800/60 border-white/10 text-slate-300 hover:border-orange-500/40';
                            if (showQuizResults) {
                              if (optLetter === q.correct) {
                                optClass = 'bg-emerald-500/20 border-emerald-500 text-emerald-300 font-bold';
                              } else if (isSelectedOpt && !isCorrect) {
                                optClass = 'bg-rose-500/20 border-rose-500 text-rose-300';
                              }
                            } else if (isSelectedOpt) {
                              optClass = 'bg-orange-500/30 border-orange-500 text-orange-200 font-semibold';
                            }

                            return (
                              <button
                                key={optIdx}
                                disabled={showQuizResults}
                                onClick={() => setQuizAnswers(prev => ({ ...prev, [qIdx]: optLetter }))}
                                className={`p-3 text-left rounded-xl border text-xs transition-all cursor-pointer ${optClass}`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>

                        {showQuizResults && q.explanation && (
                          <div className="p-3 rounded-xl bg-slate-900/70 border border-white/10 text-xs text-slate-300">
                            <strong>Explanation:</strong> {q.explanation}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  <div className="flex items-center justify-between pt-2">
                    <button
                      onClick={() => setShowQuizResults(!showQuizResults)}
                      className="btn-glass-primary px-5 py-2.5 text-xs font-bold"
                    >
                      {showQuizResults ? 'Hide Results & Retry' : 'Check Answers'}
                    </button>
                    {showQuizResults && (
                      <span className="text-xs font-mono text-orange-400">
                        Score: {
                          aidData.questions.filter((q: any, i: number) => quizAnswers[i] === q.correct).length
                        } / {aidData.questions.length} Correct
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* Flashcards View */}
              {activeAidTab === 'flashcards' && aidData.cards && aidData.cards.length > 0 && (
                <div className="max-w-md mx-auto flex flex-col items-center">
                  <div className="text-xs font-mono text-slate-400 mb-3">
                    Card {currentCardIndex + 1} of {aidData.cards.length}
                  </div>

                  {/* Interactive Flip Card */}
                  <div
                    onClick={() => setIsCardFlipped(!isCardFlipped)}
                    className="w-full h-56 rounded-3xl p-6 glass-luxury-card border-orange-500/30 flex flex-col items-center justify-center text-center cursor-pointer transition-all hover:scale-[1.02] shadow-2xl relative select-none"
                    style={{
                      background: isCardFlipped ? 'rgba(234, 88, 12, 0.15)' : 'rgba(15, 23, 42, 0.7)',
                    }}
                  >
                    <span className="text-[10px] font-mono text-orange-400 uppercase tracking-wider mb-2">
                      {isCardFlipped ? 'Answer / Concept' : 'Question / Term (Click to flip)'}
                    </span>
                    <p className="text-sm font-semibold text-white leading-relaxed">
                      {isCardFlipped 
                        ? aidData.cards[currentCardIndex]?.back 
                        : aidData.cards[currentCardIndex]?.front}
                    </p>
                    <RotateCw className="w-4 h-4 text-slate-400 absolute bottom-4 right-4" />
                  </div>

                  {/* Flashcard Controls */}
                  <div className="flex items-center gap-4 mt-6">
                    <button
                      disabled={currentCardIndex === 0}
                      onClick={() => {
                        setCurrentCardIndex(prev => Math.max(0, prev - 1));
                        setIsCardFlipped(false);
                      }}
                      className="btn-glass-secondary px-4 py-2 text-xs disabled:opacity-30"
                    >
                      Previous
                    </button>
                    <button
                      disabled={currentCardIndex === aidData.cards.length - 1}
                      onClick={() => {
                        setCurrentCardIndex(prev => Math.min(aidData.cards.length - 1, prev + 1));
                        setIsCardFlipped(false);
                      }}
                      className="btn-glass-primary px-5 py-2 text-xs disabled:opacity-30"
                    >
                      Next Card
                    </button>
                  </div>

                  {/* Keyboard Navigation Shortcuts Hint */}
                  <div className="text-[11px] font-mono text-slate-400 mt-4 px-3.5 py-1.5 rounded-full bg-white/5 border border-white/10 flex items-center gap-2">
                    <span className="text-slate-500">⌨ Shortcuts:</span>
                    <kbd className="px-1.5 py-0.5 rounded bg-black/40 text-slate-300 border border-white/10 text-[10px]">Space</kbd>
                    <span>flip</span>
                    <span className="text-slate-600">•</span>
                    <kbd className="px-1.5 py-0.5 rounded bg-black/40 text-slate-300 border border-white/10 text-[10px]">← / →</kbd>
                    <span>cards</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
