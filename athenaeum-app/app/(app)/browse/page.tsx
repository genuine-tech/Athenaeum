'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { 
  Search, 
  Filter, 
  BookOpen, 
  FileText, 
  GraduationCap, 
  Clock, 
  ThumbsUp, 
  ChevronDown, 
  LayoutGrid, 
  Table,
  Share2, 
  X, 
  Sparkles, 
  MessageSquare, 
  ExternalLink 
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/components/providers/AuthProvider';
import ResourceConstellation from '@/components/3d/ResourceConstellation';

interface Resource {
  id: string;
  title: string;
  resource_type: string;
  file_url?: string;
  ai_summary: string | null;
  ai_tags: string[] | null;
  freshness_score: number;
  upvotes: number;
  downvotes: number;
  status: string;
  created_at: string;
  subjects: { id: string; name: string; code: string } | null;
  profiles: { id: string; full_name: string; role: string } | null;
}

interface Subject {
  id: string;
  name: string;
  code: string | null;
}

const typeLabels: Record<string, { label: string; color: string }> = {
  notes: { label: 'Notes', color: '#3B82F6' },
  question_paper: { label: 'Question Paper', color: '#8B5CF6' },
  syllabus: { label: 'Syllabus', color: '#10B981' },
  ppt: { label: 'PPT', color: '#F59E0B' },
  assignment: { label: 'Assignment', color: '#EF4444' },
  reference: { label: 'Reference', color: '#06B6D4' },
  other: { label: 'Other', color: '#64748B' },
};

const quickChips = [
  { label: 'All Resources', type: '' },
  { label: 'Lecture Notes', type: 'notes' },
  { label: 'Exam PYQs', type: 'question_paper' },
  { label: 'Syllabus', type: 'syllabus' },
  { label: 'Presentations', type: 'ppt' },
  { label: 'Assignments', type: 'assignment' },
  { label: 'References', type: 'reference' },
];

export default function BrowsePage() {
  const [resources, setResources] = useState<Resource[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubject, setSelectedSubject] = useState<string>('');
  const [selectedType, setSelectedType] = useState<string>('');
  const [isSemanticSearch, setIsSemanticSearch] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'table' | 'constellation'>('grid');
  const { user } = useAuth();
  const supabase = createClient();

  // Fetch subjects
  useEffect(() => {
    const fetchSubjects = async () => {
      const { data } = await supabase.from('subjects').select('*').order('name');
      setSubjects(data || []);
    };
    fetchSubjects();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fetch resources
  const fetchResources = useCallback(async () => {
    setLoading(true);
    try {
      if (searchQuery.trim().length >= 3 && isSemanticSearch) {
        // F-05: Semantic search
        const response = await fetch('/api/search/semantic', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: searchQuery,
            subject_id: selectedSubject || undefined,
          }),
        });
        const data = await response.json();
        setResources(data.results || []);
      } else {
        // F-04: Regular browse/filter
        const params = new URLSearchParams();
        if (selectedSubject) params.set('subject_id', selectedSubject);
        if (selectedType) params.set('resource_type', selectedType);
        if (searchQuery) params.set('search', searchQuery);
        
        const response = await fetch(`/api/resources?${params.toString()}`);
        const data = await response.json();
        setResources(data.resources || []);
      }
    } catch (error) {
      console.error('Fetch error:', error);
    }
    setLoading(false);
  }, [searchQuery, selectedSubject, selectedType, isSemanticSearch]);

  useEffect(() => {
    fetchResources();
  }, [fetchResources]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSemanticSearch(true);
    fetchResources();
  };

  return (
    <div className="max-w-7xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">Browse Resources</h1>
        <p className="text-sm text-slate-400">Discover, search, and explore your college&apos;s knowledge base</p>
      </div>

      {/* Search + Filters */}
      <div className="glass-panel p-4 mb-6">
        <form onSubmit={handleSearch} className="flex gap-3 flex-wrap">
          {/* Search bar */}
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setIsSemanticSearch(false); }}
              placeholder="Search by meaning, not just keywords..."
              className="glass-input pl-10 pr-9"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => { setSearchQuery(''); setIsSemanticSearch(false); }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1 rounded-full hover:bg-white/10"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Subject filter */}
          <div className="relative min-w-[160px]">
            <BookOpen className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="glass-select pl-9 pr-8"
            >
              <option value="">All Subjects</option>
              {subjects.map(s => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <ChevronDown className="w-3 h-3 absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
          </div>

          {/* Type filter */}
          <div className="relative min-w-[140px]">
            <Filter className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="glass-select pl-9 pr-8"
            >
              <option value="">All Types</option>
              {Object.entries(typeLabels).map(([key, val]) => (
                <option key={key} value={key}>{val.label}</option>
              ))}
            </select>
            <ChevronDown className="w-3 h-3 absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
          </div>

          {/* Semantic search button */}
          <button type="submit" className="btn-glass-primary px-6 py-2.5 text-sm flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-orange-200 animate-pulse" />
            AI Search
          </button>

          {/* View Mode Switcher (Grid vs Table vs F-12 Constellation Graph) */}
          <div className="flex items-center p-1 rounded-2xl bg-slate-900/80 border border-white/10 ml-auto gap-1">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`p-2 rounded-xl transition-all ${
                viewMode === 'grid'
                  ? 'bg-orange-600 text-white shadow-md shadow-orange-600/30'
                  : 'text-slate-400 hover:text-white'
              }`}
              title="Card Grid View"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`p-2 rounded-xl transition-all ${
                viewMode === 'table'
                  ? 'bg-orange-600 text-white shadow-md shadow-orange-600/30'
                  : 'text-slate-400 hover:text-white'
              }`}
              title="High-Density Table View"
            >
              <Table className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('constellation')}
              className={`p-2 rounded-xl transition-all ${
                viewMode === 'constellation'
                  ? 'bg-orange-600 text-white shadow-md shadow-orange-600/30'
                  : 'text-slate-400 hover:text-white'
              }`}
              title="F-12 Interactive Constellation Graph"
            >
              <Share2 className="w-4 h-4" />
            </button>
          </div>
        </form>

        {/* Quick Filter Chips */}
        <div className="flex items-center gap-2 mt-4 pt-3 border-t border-white/5 overflow-x-auto pb-1 scrollbar-none">
          <span className="text-[11px] font-mono uppercase tracking-wider text-slate-500 whitespace-nowrap pl-1">
            Quick Filter:
          </span>
          {quickChips.map(chip => {
            const isActive = selectedType === chip.type;
            return (
              <button
                key={chip.label}
                type="button"
                onClick={() => setSelectedType(isActive ? '' : chip.type)}
                className={`chip-filter ${isActive ? 'active' : ''}`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Render Constellation, Table, or Grid View */}
      {viewMode === 'constellation' ? (
        <div className="mb-10">
          <ResourceConstellation resources={resources} />
        </div>
      ) : loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <div key={i} className="skeleton h-48 rounded-3xl" />
          ))}
        </div>
      ) : resources.length === 0 ? (
        <div className="glass-panel p-12 text-center">
          <GraduationCap className="w-12 h-12 text-slate-500 mx-auto mb-4" />
          <h3 className="text-lg font-bold mb-2">No resources yet</h3>
          <p className="text-sm text-slate-400 mb-4">
            {selectedSubject ? 'No resources found for this subject — be the first to upload.' : 'Start by uploading some academic resources.'}
          </p>
          <Link href="/upload" className="btn-glass-primary px-6 py-2.5 text-sm inline-flex items-center gap-2">
            Upload Resource
          </Link>
        </div>
      ) : viewMode === 'table' ? (
        /* High-Density Academic Table */
        <div className="glass-panel overflow-hidden">
          <div className="overflow-x-auto">
            <table className="academic-table">
              <thead>
                <tr>
                  <th>Resource Title</th>
                  <th>Subject</th>
                  <th>Category</th>
                  <th>Freshness</th>
                  <th>Upvotes</th>
                  <th>Date Added</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {resources.map((resource) => (
                  <tr key={resource.id} className="group">
                    <td>
                      <Link href={`/resources/${resource.id}`} className="font-semibold text-slate-200 group-hover:text-orange-400 transition-colors flex flex-col">
                        <span>{resource.title}</span>
                        {resource.ai_summary && (
                          <span className="text-[11px] text-slate-400 line-clamp-1 font-normal">
                            {resource.ai_summary}
                          </span>
                        )}
                      </Link>
                    </td>
                    <td>
                      <span className="text-xs text-slate-300">
                        {resource.subjects?.name || 'Uncategorized'}
                      </span>
                    </td>
                    <td>
                      <span
                        className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full uppercase tracking-wider whitespace-nowrap"
                        style={{
                          background: `${typeLabels[resource.resource_type]?.color || '#64748B'}20`,
                          color: typeLabels[resource.resource_type]?.color || '#64748B',
                          border: `1px solid ${typeLabels[resource.resource_type]?.color || '#64748B'}40`,
                        }}
                      >
                        {typeLabels[resource.resource_type]?.label || 'Other'}
                      </span>
                    </td>
                    <td>
                      <div className="flex items-center gap-2">
                        <div className="w-16 bg-white/10 rounded-full h-1.5 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              resource.freshness_score >= 0.8
                                ? 'bg-emerald-500'
                                : resource.freshness_score >= 0.5
                                ? 'bg-amber-500'
                                : 'bg-red-500'
                            }`}
                            style={{ width: `${Math.round(resource.freshness_score * 100)}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-mono text-slate-400">
                          {Math.round(resource.freshness_score * 100)}%
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className="text-xs font-mono text-slate-300 flex items-center gap-1">
                        <ThumbsUp className="w-3 h-3 text-slate-500" />
                        {resource.upvotes}
                      </span>
                    </td>
                    <td>
                      <span className="text-xs text-slate-400 whitespace-nowrap">
                        {new Date(resource.created_at).toLocaleDateString()}
                      </span>
                    </td>
                    <td className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          href={`/chat?q=${encodeURIComponent(`Explain key concepts from "${resource.title}"`)}`}
                          className="p-1.5 rounded-lg bg-white/5 hover:bg-orange-500/20 text-slate-400 hover:text-orange-400 border border-white/5 transition-colors"
                          title="Ask Copilot about this"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                        </Link>
                        <Link
                          href={`/resources/${resource.id}`}
                          className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-slate-300 hover:text-white border border-white/5 transition-colors"
                          title="Open Resource Details"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <AnimatePresence mode="popLayout">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {resources.map((resource, i) => (
              <motion.div
                key={resource.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ delay: i * 0.05 }}
              >
                <div className="glass-luxury-card p-5 h-full flex flex-col group relative">
                  {/* Type Badge + Freshness */}
                  <div className="flex items-center justify-between mb-3">
                    <span
                      className="text-[10px] font-mono font-bold px-2.5 py-1 rounded-full uppercase tracking-wider"
                      style={{
                        background: `${typeLabels[resource.resource_type]?.color || '#64748B'}20`,
                        color: typeLabels[resource.resource_type]?.color || '#64748B',
                        border: `1px solid ${typeLabels[resource.resource_type]?.color || '#64748B'}40`,
                      }}
                    >
                      {typeLabels[resource.resource_type]?.label || 'Other'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {resource.freshness_score < 0.5 ? (
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30">
                          ⚠ Outdated
                        </span>
                      ) : (
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          {Math.round(resource.freshness_score * 100)}% Fresh
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Title */}
                  <Link href={`/resources/${resource.id}`}>
                    <h3 className="font-bold text-sm mb-2 line-clamp-2 group-hover:text-orange-400 transition-colors">
                      {resource.title}
                    </h3>
                  </Link>

                  {/* Summary */}
                  {resource.ai_summary && (
                    <p className="text-xs text-slate-400 line-clamp-2 mb-3 flex-1">
                      {resource.ai_summary}
                    </p>
                  )}

                  {/* Tags */}
                  {resource.ai_tags && resource.ai_tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 mb-3">
                      {resource.ai_tags.slice(0, 3).map((tag, j) => (
                        <span key={j} className="text-[10px] px-2 py-0.5 rounded-full bg-white/5 text-slate-400 border border-white/10">
                          {tag}
                        </span>
                      ))}
                      {resource.ai_tags.length > 3 && (
                        <span className="text-[10px] px-2 py-0.5 text-slate-500">+{resource.ai_tags.length - 3}</span>
                      )}
                    </div>
                  )}

                  {/* Quick Card Action Buttons */}
                  <div className="flex items-center gap-2 mb-3 pt-2">
                    <Link
                      href={`/chat?q=${encodeURIComponent(`Explain key concepts from "${resource.title}"`)}`}
                      className="flex-1 text-[11px] py-1.5 px-2.5 rounded-xl bg-orange-600/15 hover:bg-orange-600/30 text-orange-300 border border-orange-500/30 flex items-center justify-center gap-1.5 font-medium transition-all"
                    >
                      <MessageSquare className="w-3 h-3" />
                      Ask AI
                    </Link>
                    <Link
                      href={`/resources/${resource.id}`}
                      className="flex-1 text-[11px] py-1.5 px-2.5 rounded-xl bg-white/5 hover:bg-white/15 text-slate-300 hover:text-white border border-white/10 flex items-center justify-center gap-1.5 font-medium transition-all"
                    >
                      <ExternalLink className="w-3 h-3" />
                      View
                    </Link>
                  </div>

                  {/* Footer */}
                  <div className="flex items-center justify-between text-[11px] text-slate-500 mt-auto pt-3 border-t border-white/5">
                    <div className="flex items-center gap-1">
                      <FileText className="w-3 h-3" />
                      {resource.subjects?.name || 'Uncategorized'}
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="flex items-center gap-1">
                        <ThumbsUp className="w-3 h-3" />
                        {resource.upvotes}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(resource.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </AnimatePresence>
      )}
    </div>
  );
}
