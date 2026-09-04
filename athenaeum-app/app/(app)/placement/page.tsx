'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Briefcase, 
  Building2, 
  Sparkles, 
  Clock, 
  CheckCircle2, 
  ArrowRight, 
  ExternalLink, 
  FileText, 
  GraduationCap, 
  Award, 
  TrendingUp, 
  Loader2, 
  X, 
  Search, 
  Filter, 
  Send,
  HelpCircle,
  Check,
  ChevronRight,
  Layers
} from 'lucide-react';
import Link from 'next/link';
import { useAuth } from '@/components/providers/AuthProvider';

interface PlacementDrive {
  id: string;
  company_name: string;
  company_logo: string;
  role: string;
  employment_type: string;
  ctc: string;
  location: string;
  deadline: string;
  min_cgpa: number;
  eligible_branches: string[];
  status: string;
  applied_count: number;
  job_description: string;
  rounds: string[];
}

interface Application {
  drive_id: string;
  company_name: string;
  role: string;
  applied_at: string;
  status: string;
  status_label: string;
  next_step: string;
}

interface AIPrepData {
  company: string;
  role: string;
  interviewFocus: string;
  technicalQuestions: {
    topic: string;
    question: string;
    hint: string;
  }[];
  behavioralTip: string;
  dosAndDonts: string[];
}

export default function PlacementPage() {
  const { user, profile } = useAuth();
  const [drives, setDrives] = useState<PlacementDrive[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'drives' | 'applications' | 'coach'>('drives');
  const [filterType, setFilterType] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Apply Action State
  const [applyingDriveId, setApplyingDriveId] = useState<string | null>(null);
  const [applySuccessMsg, setApplySuccessMsg] = useState<string | null>(null);

  // AI Interview Coach State
  const [selectedCompany, setSelectedCompany] = useState<string>('Google');
  const [selectedRole, setSelectedRole] = useState<string>('Software Development Engineer');
  const [aiCoachLoading, setAiCoachLoading] = useState(false);
  const [aiPrepResult, setAiPrepResult] = useState<AIPrepData | null>(null);

  useEffect(() => {
    fetchPlacementData();
  }, []);

  const fetchPlacementData = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/placement');
      const json = await res.json();
      if (res.ok) {
        setDrives(json.drives || []);
        setApplications(json.applications || []);
        setStats(json.stats || null);
      }
    } catch (err) {
      console.error('Placement fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleApply = async (drive: PlacementDrive) => {
    setApplyingDriveId(drive.id);
    setApplySuccessMsg(null);
    try {
      const res = await fetch('/api/placement', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'apply',
          drive_id: drive.id,
          company_name: drive.company_name,
          role: drive.role,
          student_id: user?.id,
        }),
      });

      const json = await res.json();
      if (res.ok) {
        setApplySuccessMsg(`Application confirmed for ${drive.company_name} — ${drive.role}!`);
        // Add to applications state
        setApplications(prev => [
          {
            drive_id: drive.id,
            company_name: drive.company_name,
            role: drive.role,
            applied_at: new Date().toISOString(),
            status: 'applied',
            status_label: 'Application Dispatched',
            next_step: 'Profile shortlisting by campus recruiting coordinator',
          },
          ...prev,
        ]);
        setTimeout(() => setApplySuccessMsg(null), 4000);
      }
    } catch (err) {
      console.error('Apply error:', err);
    } finally {
      setApplyingDriveId(null);
    }
  };

  const generateAIPrep = async (company: string, role: string) => {
    setSelectedCompany(company);
    setSelectedRole(role);
    setActiveTab('coach');
    setAiCoachLoading(true);
    setAiPrepResult(null);

    try {
      const res = await fetch('/api/placement', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'ai-prep',
          company_name: company,
          role,
        }),
      });

      const json = await res.json();
      if (res.ok) {
        setAiPrepResult(json.prepData);
      }
    } catch (err) {
      console.error('AI prep error:', err);
    } finally {
      setAiCoachLoading(false);
    }
  };

  const filteredDrives = drives.filter(d => {
    const matchesSearch = d.company_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.role.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesType = filterType === 'all' ? true : d.employment_type === filterType;
    return matchesSearch && matchesType;
  });

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-20">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div 
            className="w-11 h-11 rounded-2xl flex items-center justify-center text-white flex-shrink-0"
            style={{
              background: 'linear-gradient(135deg, #3B82F6 0%, #1D4ED8 100%)',
              boxShadow: '0 4px 16px rgba(59, 130, 246, 0.4)',
            }}
          >
            <Briefcase className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
              Placement & Career Intelligence
              <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/30">
                Corporate Gateway
              </span>
            </h1>
            <p className="text-xs text-slate-400">
              Campus recruitment drives, ATS screening preparation, and Gemini-powered technical interview coaching
            </p>
          </div>
        </div>

        {/* Tab Navigation Switcher */}
        <div className="flex items-center p-1 rounded-2xl bg-slate-900/80 border border-white/10">
          <button
            onClick={() => setActiveTab('drives')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-xl transition-all ${
              activeTab === 'drives'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Active Drives ({drives.length})
          </button>
          <button
            onClick={() => setActiveTab('applications')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-xl transition-all ${
              activeTab === 'applications'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            My Applications ({applications.length})
          </button>
          <button
            onClick={() => {
              setActiveTab('coach');
              if (!aiPrepResult && !aiCoachLoading) {
                generateAIPrep(selectedCompany, selectedRole);
              }
            }}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-xl transition-all flex items-center gap-1.5 ${
              activeTab === 'coach'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            AI Interview Coach
          </button>
        </div>
      </div>

      {/* Success Banner */}
      <AnimatePresence>
        {applySuccessMsg && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            {applySuccessMsg}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Institutional Placement Statistics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="glass-luxury-card p-4.5">
          <div className="text-[11px] font-mono text-slate-400 uppercase mb-1 flex items-center justify-between">
            <span>Placement Rate</span>
            <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <div className="text-2xl font-extrabold text-emerald-400">
            {stats?.placementRate || '94.6%'}
          </div>
          <div className="text-[10px] text-slate-500 mt-1">Class of 2026 eligible cohort</div>
        </div>

        <div className="glass-luxury-card p-4.5">
          <div className="text-[11px] font-mono text-slate-400 uppercase mb-1 flex items-center justify-between">
            <span>Average Package</span>
            <Award className="w-3.5 h-3.5 text-blue-400" />
          </div>
          <div className="text-2xl font-extrabold text-white">
            {stats?.avgPackage || '18.4 LPA'}
          </div>
          <div className="text-[10px] text-slate-500 mt-1">Computer Science & IT stream</div>
        </div>

        <div className="glass-luxury-card p-4.5">
          <div className="text-[11px] font-mono text-slate-400 uppercase mb-1 flex items-center justify-between">
            <span>Highest Offer</span>
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
          </div>
          <div className="text-2xl font-extrabold text-amber-300">
            {stats?.highestPackage || '54.0 LPA'}
          </div>
          <div className="text-[10px] text-slate-500 mt-1">International Software Engineer</div>
        </div>

        <div className="glass-luxury-card p-4.5">
          <div className="text-[11px] font-mono text-slate-400 uppercase mb-1 flex items-center justify-between">
            <span>Partner Companies</span>
            <Building2 className="w-3.5 h-3.5 text-purple-400" />
          </div>
          <div className="text-2xl font-extrabold text-white">
            {stats?.companiesVisited || '72+'}
          </div>
          <div className="text-[10px] text-slate-500 mt-1">Tier-1 recruiters active on campus</div>
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-blue-400 animate-spin mb-2" />
          <span className="text-xs font-mono text-slate-400">Loading campus placement opportunities...</span>
        </div>
      ) : activeTab === 'drives' ? (
        <>
          {/* Search & Filter Bar */}
          <div className="glass-panel p-4 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by company or role (e.g. Google, SDE, Cloud)..."
                className="glass-input pl-9 text-xs"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto">
              <button
                onClick={() => setFilterType('all')}
                className={`chip-filter text-xs ${filterType === 'all' ? 'active' : ''}`}
              >
                All Opportunities
              </button>
              <button
                onClick={() => setFilterType('full_time')}
                className={`chip-filter text-xs ${filterType === 'full_time' ? 'active' : ''}`}
              >
                Full-Time Roles
              </button>
              <button
                onClick={() => setFilterType('internship')}
                className={`chip-filter text-xs ${filterType === 'internship' ? 'active' : ''}`}
              >
                Internships & PPOs
              </button>
            </div>
          </div>

          {/* Drives Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filteredDrives.map((drive) => {
              const isApplied = applications.some(a => a.drive_id === drive.id);
              return (
                <div key={drive.id} className="glass-luxury-card p-6 flex flex-col justify-between group relative">
                  <div>
                    {/* Top Row: Company Name + Package Tag */}
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-2xl bg-slate-800/90 border border-white/10 flex items-center justify-center font-extrabold text-white text-base shadow-md">
                          {drive.company_name.slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <h3 className="text-base font-extrabold text-white group-hover:text-blue-400 transition-colors">
                            {drive.company_name}
                          </h3>
                          <span className="text-xs text-slate-400 font-medium">
                            {drive.role}
                          </span>
                        </div>
                      </div>

                      <span className="text-xs font-mono font-bold px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 whitespace-nowrap">
                        {drive.ctc}
                      </span>
                    </div>

                    {/* Job Details & Rounds */}
                    <p className="text-xs text-slate-300 leading-relaxed mb-4 line-clamp-2">
                      {drive.job_description}
                    </p>

                    {/* Criteria Badges */}
                    <div className="flex flex-wrap gap-2 mb-4 text-[11px] font-mono">
                      <span className="px-2.5 py-0.5 rounded-lg bg-white/5 border border-white/10 text-slate-300">
                        📍 {drive.location}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-lg bg-white/5 border border-white/10 text-slate-300">
                        🎓 Min CGPA: {drive.min_cgpa}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-300 capitalize">
                        💼 {drive.employment_type.replace('_', ' ')}
                      </span>
                    </div>

                    {/* Selection Rounds Steps */}
                    <div className="p-3 rounded-xl bg-black/40 border border-white/5 mb-4">
                      <div className="text-[10px] font-mono text-slate-400 uppercase mb-1.5">
                        Interview Pipeline ({drive.rounds.length} Rounds)
                      </div>
                      <div className="flex items-center gap-1.5 overflow-x-auto text-[11px] text-slate-300">
                        {drive.rounds.map((round, idx) => (
                          <React.Fragment key={idx}>
                            <span className="whitespace-nowrap px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                              {round}
                            </span>
                            {idx < drive.rounds.length - 1 && (
                              <ChevronRight className="w-3 h-3 text-slate-600 flex-shrink-0" />
                            )}
                          </React.Fragment>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Actions Bar */}
                  <div className="flex items-center justify-between gap-3 pt-3 border-t border-white/10">
                    <div className="text-[11px] text-slate-400 flex items-center gap-1">
                      <Clock className="w-3 h-3 text-amber-400" />
                      <span>Deadline: {new Date(drive.deadline).toLocaleDateString()}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => generateAIPrep(drive.company_name, drive.role)}
                        className="btn-glass-secondary px-3 py-1.5 text-xs flex items-center gap-1 text-amber-300 hover:text-amber-200"
                        title="Generate interview preparation questions with Gemini"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                        <span>AI Prep</span>
                      </button>

                      {isApplied ? (
                        <span className="px-3.5 py-1.5 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-semibold flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" /> Applied
                        </span>
                      ) : (
                        <button
                          disabled={applyingDriveId === drive.id}
                          onClick={() => handleApply(drive)}
                          className="btn-glass-primary px-4 py-1.5 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
                        >
                          {applyingDriveId === drive.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                          Apply Now
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : activeTab === 'applications' ? (
        /* My Applications View */
        <div className="glass-panel p-6 space-y-4">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h2 className="text-base font-bold text-white">Active Placement Applications</h2>
              <p className="text-xs text-slate-400">Track your interview progress and recruitment status</p>
            </div>
            <span className="text-xs font-mono text-slate-400">{applications.length} active applications</span>
          </div>

          <div className="space-y-3">
            {applications.map((app, idx) => (
              <div key={idx} className="p-4 rounded-2xl bg-black/40 border border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-white text-sm">{app.company_name}</span>
                    <span className="text-xs text-slate-400">• {app.role}</span>
                  </div>
                  <div className="text-xs text-slate-400 mt-1 flex items-center gap-2">
                    <span>Applied: {new Date(app.applied_at).toLocaleDateString()}</span>
                    <span>•</span>
                    <span className="text-blue-300">{app.next_step}</span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="px-3 py-1 rounded-full text-xs font-mono font-semibold bg-blue-500/20 text-blue-300 border border-blue-500/30">
                    {app.status_label}
                  </span>
                  <button
                    onClick={() => generateAIPrep(app.company_name, app.role)}
                    className="btn-glass-secondary px-3 py-1.5 text-xs flex items-center gap-1 text-amber-300"
                  >
                    <Sparkles className="w-3.5 h-3.5" /> Practice
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* AI Interview Coach View */
        <div className="glass-panel p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-400" />
                Gemini AI Technical Interview Coach
              </h2>
              <p className="text-xs text-slate-400">
                Company-specific interview intelligence, expected technical questions, and behavioral frameworks
              </p>
            </div>

            {/* Quick Company Selector */}
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <select
                value={selectedCompany}
                onChange={(e) => {
                  setSelectedCompany(e.target.value);
                  generateAIPrep(e.target.value, selectedRole);
                }}
                className="glass-select text-xs min-w-[160px]"
              >
                <option value="Google">Google (SWE)</option>
                <option value="Microsoft">Microsoft (Cloud)</option>
                <option value="NVIDIA">NVIDIA (Systems)</option>
                <option value="Oracle">Oracle (Database)</option>
                <option value="Atlassian">Atlassian (Platform)</option>
              </select>
            </div>
          </div>

          {aiCoachLoading ? (
            <div className="flex flex-col items-center justify-center py-16">
              <Loader2 className="w-8 h-8 text-amber-400 animate-spin mb-2" />
              <span className="text-xs font-mono text-slate-300">
                Synthesizing company interview intelligence for {selectedCompany}...
              </span>
            </div>
          ) : aiPrepResult ? (
            <div className="space-y-6">
              {/* Focus Banner */}
              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30">
                <div className="text-xs font-mono uppercase text-amber-400 font-bold mb-1">
                  Primary Interview Focus for {aiPrepResult.company}
                </div>
                <p className="text-sm font-semibold text-white">
                  {aiPrepResult.interviewFocus}
                </p>
              </div>

              {/* Technical Questions */}
              <div>
                <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-blue-400" />
                  High-Frequency Technical & Architecture Questions
                </h3>

                <div className="space-y-3">
                  {aiPrepResult.technicalQuestions.map((q, idx) => (
                    <div key={idx} className="glass-luxury-card p-4.5 rounded-2xl">
                      <div className="text-[10px] font-mono text-blue-400 uppercase font-bold mb-1">
                        Topic: {q.topic}
                      </div>
                      <h4 className="text-sm font-semibold text-white mb-2 leading-relaxed">
                        {q.question}
                      </h4>
                      <div className="text-xs text-slate-400 p-2.5 rounded-xl bg-black/40 border border-white/5 font-mono">
                        <span className="text-amber-400 font-bold">Key Hint:</span> {q.hint}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Behavioral & Culture Principles */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-5 rounded-2xl bg-slate-900/60 border border-white/10">
                  <h4 className="text-xs font-mono text-purple-400 uppercase font-bold mb-2">
                    Behavioral & Leadership Strategy
                  </h4>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {aiPrepResult.behavioralTip}
                  </p>
                </div>

                <div className="p-5 rounded-2xl bg-slate-900/60 border border-white/10">
                  <h4 className="text-xs font-mono text-emerald-400 uppercase font-bold mb-2">
                    Interview Do&apos;s &amp; Don&apos;ts
                  </h4>
                  <ul className="space-y-1.5 text-xs text-slate-300">
                    {aiPrepResult.dosAndDonts.map((item, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="text-emerald-400">•</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
