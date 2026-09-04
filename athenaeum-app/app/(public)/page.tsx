'use client';

import React from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { 
  Sparkles, 
  BookOpen, 
  Search, 
  MessageCircle, 
  ShieldCheck, 
  ArrowRight, 
  Compass, 
  Layers, 
  CheckCircle2, 
  Bot,
  CalendarCheck,
  Briefcase,
  LayoutDashboard,
  UserCheck,
  Ticket,
  Library
} from 'lucide-react';
import { motion } from 'framer-motion';
import KineticGrid from '@/components/ui/KineticGrid';
import AmbientBackground from '@/components/ui/AmbientBackground';
import { useAuth } from '@/components/providers/AuthProvider';

import TopNavbar from '@/components/ui/TopNavbar';

// Dynamic import of 3D Knowledge Galaxy with SSR disabled for optimal WebGL performance
const KnowledgeGalaxy = dynamic(() => import('@/components/3d/KnowledgeGalaxy'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex flex-col items-center justify-center">
      <div className="w-12 h-12 rounded-full border-2 border-orange-500/20 border-t-orange-500 animate-spin mb-3" />
      <span className="text-[11px] font-mono text-slate-400">Mounting 3D Knowledge Galaxy...</span>
    </div>
  ),
});

const demoQueries = [
  {
    id: 'ml',
    title: 'Supervised Learning',
    query: 'How does Confusion Matrix calculate Precision and Recall?',
    answer: 'Precision is calculated as TP / (TP + FP) to measure accuracy of positive predictions, while Recall (Sensitivity) is TP / (TP + FN) to measure coverage of actual positive cases.',
    citation: 'Module 3: Supervised Machine Learning (TCET CBCGS)',
    citationId: '26e22ea5-4b80-4e39-b469-e53bc5ff6f8e',
    tag: 'Machine Learning',
  },
  {
    id: 'dbms',
    title: 'B+ Tree Indexing',
    query: 'Why are B+ Trees preferred over B-Trees for database indexing?',
    answer: 'B+ Trees store all actual data pointers strictly in the leaf nodes, which are linked sequentially. This provides extremely fast range scans and higher branch fanout.',
    citation: 'DBMS Unit 4: Transaction Processing & Storage',
    citationId: '1487d6b4-c841-41e0-88a8-cde43b63826a',
    tag: 'Database Systems',
  },
  {
    id: 'os',
    title: 'Deadlock Conditions',
    query: 'What are Coffman\'s four necessary conditions for deadlock?',
    answer: 'Deadlock requires: 1) Mutual Exclusion, 2) Hold and Wait, 3) No Preemption, and 4) Circular Wait. Eliminating any one condition prevents system deadlock.',
    citation: 'Operating Systems: Process Synchronization & Deadlocks',
    citationId: 'ff2afce6-ed80-442c-86d9-44f5133f7319',
    tag: 'Operating Systems',
  },
];

const features = [
  {
    icon: Sparkles,
    title: 'AI Auto-Classification',
    description: 'Upload any PDF, scan, or PPT — Gemini reads, classifies, tags, and extracts key concepts automatically.',
  },
  {
    icon: Search,
    title: 'Semantic pgvector Search',
    description: 'Search by concept, not just filename. Matches conceptual meaning with 768-dimensional vector cosine distance.',
  },
  {
    icon: MessageCircle,
    title: 'Grounded Cited Q&A',
    description: 'Ask questions and get answers strictly grounded in your college\'s lecture notes with verifiable source citations.',
  },
  {
    icon: ShieldCheck,
    title: 'Freshness & Quality Guard',
    description: 'Stale syllabi and duplicate uploads are flagged automatically with institutional faculty moderation.',
  },
];

export default function LandingPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [activeDemo, setActiveDemo] = React.useState(0);

  return (
    <div className="relative min-h-screen overflow-x-hidden">
      <KineticGrid />
      <AmbientBackground />
      <TopNavbar />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-24">
        {/* Hero Section with 3D Knowledge Galaxy Model */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center min-h-[580px] mb-16">
          {/* Left Hero Content (7 cols) */}
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, ease: [0.175, 0.885, 0.32, 1] }}
            className="lg:col-span-6 space-y-6 text-left"
          >
            {/* Live Hackathon Pill */}
            <div
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full"
              style={{
                background: 'rgba(234, 88, 12, 0.12)',
                border: '1px solid rgba(234, 88, 12, 0.3)',
              }}
            >
              <Sparkles className="w-3.5 h-3.5 text-orange-400 animate-pulse" />
              <span className="text-xs font-semibold text-orange-300">
                Centralized Academic Knowledge Brain
              </span>
            </div>

            {/* Main Headline */}
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-[1.1]">
              <span className="text-white">Your College&apos;s</span>
              <br />
              <span
                className="bg-clip-text text-transparent"
                style={{
                  backgroundImage:
                    'linear-gradient(135deg, #EA580C 0%, #D97706 40%, #F59E0B 75%, #FBBF24 100%)',
                }}
              >
                Collective Intelligence
              </span>
            </h1>

            {/* Subheading */}
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
              Athenaeum transforms scattered PDFs, lecture slides, and past year question papers into an authoritative, searchable brain that answers student questions with real, verifiable citations — not guesses.
            </p>

            {/* CTA Buttons */}
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                href="/browse"
                className="btn-glass-primary px-7 py-3 text-sm font-bold inline-flex items-center gap-2 shadow-[0_0_24px_rgba(234,88,12,0.4)]"
              >
                Launch Knowledge Vault <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/chat"
                className="btn-glass-secondary px-6 py-3 text-sm font-semibold inline-flex items-center gap-2"
              >
                <MessageCircle className="w-4 h-4 text-blue-400" /> Ask AI Tutor
              </Link>
            </div>

            {/* Quick Metrics Ticker */}
            <div className="grid grid-cols-3 gap-3 pt-4 border-t border-white/10 max-w-md">
              <div>
                <div className="text-xl font-extrabold text-white">100%</div>
                <div className="text-[11px] text-slate-400">Cited Answers</div>
              </div>
              <div>
                <div className="text-xl font-extrabold text-orange-400">768 Dim</div>
                <div className="text-[11px] text-slate-400">Vector Embeddings</div>
              </div>
              <div>
                <div className="text-xl font-extrabold text-emerald-400">Gemini 2.5</div>
                <div className="text-[11px] text-slate-400">AI Intelligence</div>
              </div>
            </div>
          </motion.div>

          {/* Right Hero: 3D Knowledge Galaxy Model (6 cols) */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1, ease: [0.175, 0.885, 0.32, 1] }}
            className="lg:col-span-6 relative w-full h-[460px] sm:h-[520px] rounded-3xl overflow-hidden glass-panel p-2 flex flex-col justify-between"
            style={{
              background: 'rgba(15, 23, 42, 0.35)',
              borderColor: 'rgba(234, 88, 12, 0.3)',
              boxShadow: '0 24px 60px -15px rgba(234, 88, 12, 0.25)',
            }}
          >
            {/* Top 3D Stage HUD Overlay */}
            <div className="flex items-center justify-between px-4 py-2 z-20 pointer-events-none">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                <span className="text-[10px] font-mono uppercase tracking-wider text-orange-300 font-bold">
                  3D Knowledge Galaxy Live
                </span>
              </div>
              <span className="text-[10px] font-mono text-slate-400 bg-slate-900/60 px-2 py-0.5 rounded-full border border-white/10">
                Move mouse to tilt · Click nodes
              </span>
            </div>

            {/* 3D WebGL Canvas */}
            <div className="w-full h-full absolute inset-0 z-10">
              <KnowledgeGalaxy />
            </div>

            {/* Bottom 3D Stage Hint */}
            <div className="px-4 py-2 z-20 pointer-events-none flex items-center justify-between text-[10px] text-slate-400 bg-slate-950/40 backdrop-blur-md rounded-2xl m-2 border border-white/10">
              <span className="flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-orange-400" />
                <span>Interactive Knowledge Graph &amp; Vector Clusters</span>
              </span>
              <span className="font-mono text-slate-400">Three.js / WebGL</span>
            </div>
          </motion.div>
        </div>

        {/* Interactive Grounded RAG Live Showcase */}
        <motion.div
          initial={{ opacity: 0, y: 25 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.8 }}
          className="mb-16 glass-panel p-6 sm:p-8"
        >
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-6">
            <div>
              <div className="flex items-center gap-2 text-xs font-mono font-bold text-orange-400 uppercase tracking-wider mb-1">
                <Sparkles className="w-3.5 h-3.5" />
                Live Grounded Intelligence Demo
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-white">
                Verifiable Answers Grounded in Real University Notes
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Every AI response is strictly cited against authentic courseware with exact resource IDs
              </p>
            </div>

            {/* Interactive Query Switcher Tabs */}
            <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-2xl bg-black/40 border border-white/10">
              {demoQueries.map((demo, idx) => (
                <button
                  key={demo.id}
                  onClick={() => setActiveDemo(idx)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    activeDemo === idx
                      ? 'bg-orange-600 text-white shadow-md shadow-orange-600/30'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {demo.title}
                </button>
              ))}
            </div>
          </div>

          {/* Interactive Card */}
          <div className="glass-luxury-card p-6 border-orange-500/30 bg-slate-900/60">
            <div className="flex items-center justify-between mb-3 text-xs">
              <span className="font-mono text-orange-400 font-bold flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-orange-500 animate-ping" />
                Prompt: {demoQueries[activeDemo].query}
              </span>
              <span className="text-[10px] font-mono px-2.5 py-0.5 rounded-full bg-blue-500/15 text-blue-300 border border-blue-500/30">
                {demoQueries[activeDemo].tag}
              </span>
            </div>

            <div className="p-4 rounded-xl bg-black/30 border border-white/5 text-sm text-slate-200 leading-relaxed mb-4 font-sans">
              {demoQueries[activeDemo].answer}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 text-xs pt-3 border-t border-white/10">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span className="text-slate-400 text-xs">Grounded In:</span>
                <span className="font-semibold text-emerald-300">
                  {demoQueries[activeDemo].citation}
                </span>
              </div>
              <Link
                href={`/resources/${demoQueries[activeDemo].citationId}`}
                className="text-orange-400 hover:text-orange-300 font-mono text-xs flex items-center gap-1 transition-colors"
              >
                Inspect Source Document →
              </Link>
            </div>
          </div>
        </motion.div>

        {/* Feature Highlights Grid */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4, duration: 0.8 }}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-8"
        >
          {features.map((feature, i) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 + i * 0.1 }}
              className="glass-luxury-card p-6 text-left hover:border-orange-500/40 transition-all duration-300"
            >
              <div
                className="w-10 h-10 rounded-2xl flex items-center justify-center mb-4 text-orange-400"
                style={{
                  background: 'rgba(234, 88, 12, 0.15)',
                  border: '1px solid rgba(234, 88, 12, 0.3)',
                }}
              >
                <feature.icon className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-sm text-white mb-2">{feature.title}</h3>
              <p className="text-xs text-slate-400 leading-relaxed">{feature.description}</p>
            </motion.div>
          ))}
        </motion.div>

        {/* Institutional Campus Operating System Suite */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6, duration: 0.8 }}
          className="mt-16 glass-panel p-8 sm:p-10 relative overflow-hidden"
          style={{
            background: 'linear-gradient(180deg, rgba(15, 23, 42, 0.7) 0%, rgba(30, 27, 75, 0.4) 100%)',
            borderColor: 'rgba(139, 92, 246, 0.3)',
            boxShadow: '0 20px 50px -10px rgba(139, 92, 246, 0.15)',
          }}
        >
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-8">
            <div>
              <div className="flex items-center gap-2 text-xs font-mono font-bold text-purple-400 uppercase tracking-wider mb-1">
                <LayoutDashboard className="w-3.5 h-3.5" />
                Institutional Campus OS & ERP
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-white">
                Everything A College Student & Faculty Needs
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-xl">
                Integrated attendance calculation, campus placements with Gemini AI interview coach, semester grade tracking, digital library, and verified student identity cards.
              </p>
            </div>

            <Link
              href="/erp"
              className="btn-glass-primary px-5 py-2.5 text-xs font-bold inline-flex items-center gap-2"
              style={{
                background: 'linear-gradient(135deg, #8B5CF6 0%, #6D28D9 100%)',
                boxShadow: '0 4px 16px rgba(139, 92, 246, 0.4)',
              }}
            >
              Enter ERP Portal <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Attendance Radar */}
            <Link
              href="/attendance"
              className="glass-luxury-card p-5 hover:border-emerald-500/40 transition-all duration-300 group block"
            >
              <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mb-4 group-hover:scale-105 transition-transform">
                <CalendarCheck className="w-5 h-5" />
              </div>
              <div className="flex items-center justify-between mb-1">
                <h4 className="text-sm font-bold text-white group-hover:text-emerald-300 transition-colors">
                  Attendance Radar
                </h4>
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">
                  75% Rule
                </span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed mb-3">
                Predictive Bunk Calculator, safe skips simulator, and faculty one-click roll-call attendance logs.
              </p>
              <span className="text-[11px] font-mono text-emerald-400 group-hover:underline flex items-center gap-1">
                Launch Radar →
              </span>
            </Link>

            {/* Placements & AI Prep */}
            <Link
              href="/placement"
              className="glass-luxury-card p-5 hover:border-blue-500/40 transition-all duration-300 group block"
            >
              <div className="w-10 h-10 rounded-2xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-400 mb-4 group-hover:scale-105 transition-transform">
                <Briefcase className="w-5 h-5" />
              </div>
              <div className="flex items-center justify-between mb-1">
                <h4 className="text-sm font-bold text-white group-hover:text-blue-300 transition-colors">
                  Placement Hub
                </h4>
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300">
                  AI Coach
                </span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed mb-3">
                Tier-1 placement drives, eligibility filtering, and company-specific Gemini AI technical interview coach.
              </p>
              <span className="text-[11px] font-mono text-blue-400 group-hover:underline flex items-center gap-1">
                Explore Drives →
              </span>
            </Link>

            {/* University ERP & Hall Tickets */}
            <Link
              href="/erp"
              className="glass-luxury-card p-5 hover:border-purple-500/40 transition-all duration-300 group block"
            >
              <div className="w-10 h-10 rounded-2xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-purple-400 mb-4 group-hover:scale-105 transition-transform">
                <Ticket className="w-5 h-5" />
              </div>
              <div className="flex items-center justify-between mb-1">
                <h4 className="text-sm font-bold text-white group-hover:text-purple-300 transition-colors">
                  ERP & Hall Ticket
                </h4>
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300">
                  Admit Pass
                </span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed mb-3">
                Class timetables, semester marksheet & CGPA tracker, print-ready exam hall tickets, and fee receipts.
              </p>
              <span className="text-[11px] font-mono text-purple-400 group-hover:underline flex items-center gap-1">
                Open ERP Hub →
              </span>
            </Link>

            {/* Digital Library & Student ID */}
            <Link
              href="/profile"
              className="glass-luxury-card p-5 hover:border-orange-500/40 transition-all duration-300 group block"
            >
              <div className="w-10 h-10 rounded-2xl bg-orange-500/15 border border-orange-500/30 flex items-center justify-center text-orange-400 mb-4 group-hover:scale-105 transition-transform">
                <UserCheck className="w-5 h-5" />
              </div>
              <div className="flex items-center justify-between mb-1">
                <h4 className="text-sm font-bold text-white group-hover:text-orange-300 transition-colors">
                  Smart Digital ID
                </h4>
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-orange-500/20 text-orange-300">
                  Identity Hub
                </span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed mb-3">
                Downloadable University Identity Card with barcode, blood group, emergency SOS, and academic credentials.
              </p>
              <span className="text-[11px] font-mono text-orange-400 group-hover:underline flex items-center gap-1">
                View Student ID →
              </span>
            </Link>
          </div>
        </motion.div>

        {/* Footer */}
        <footer className="mt-20 pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <div>
            © 2026 Athenaeum — Centralized Academic Resource Management System
          </div>
          <div className="flex items-center gap-4 font-mono text-[11px]">
            <span>Next.js App Router</span>
            <span>•</span>
            <span>Supabase pgvector</span>
            <span>•</span>
            <span>Gemini 2.5 Flash</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
