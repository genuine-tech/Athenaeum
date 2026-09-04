'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Upload, FileText, BookOpen, ChevronDown, X, Sparkles, Check, Loader2, History, Database, ExternalLink } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/components/providers/AuthProvider';

interface Subject {
  id: string;
  name: string;
  code: string | null;
}

interface UploadResultState {
  success: boolean;
  message: string;
  resourceId?: string;
  title?: string;
  fileUrl?: string;
}

export default function UploadPage() {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [supersedesResourceId, setSupersedesResourceId] = useState('');
  const [existingResources, setExistingResources] = useState<{ id: string; title: string; resource_type: string }[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadStage, setUploadStage] = useState<number>(0);
  const [uploadResult, setUploadResult] = useState<UploadResultState | null>(null);
  const { user } = useAuth();
  const supabase = createClient();

  const uploadStages = [
    { label: 'File Validation', desc: 'Checking file signature, MIME type, and size limits' },
    { label: 'Storage Ingestion', desc: 'Securely uploading binary asset to Supabase Storage' },
    { label: 'Gemini Multimodal Analysis', desc: 'Extracting key topics, syllabus mapping, and tags' },
    { label: 'pgvector Semantic Indexing', desc: 'Generating 768d text embeddings for AI search' },
  ];

  useEffect(() => {
    let interval: any;
    if (uploading) {
      setUploadStage(0);
      interval = setInterval(() => {
        setUploadStage(prev => (prev < 3 ? prev + 1 : prev));
      }, 1600);
    } else {
      setUploadStage(0);
    }
    return () => clearInterval(interval);
  }, [uploading]);

  useEffect(() => {
    const fetchSubjects = async () => {
      const { data } = await supabase.from('subjects').select('*').order('name');
      setSubjects(data || []);
    };
    fetchSubjects();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // F-16: Fetch existing resources when subject changes or initially to allow superseding
  useEffect(() => {
    const fetchExisting = async () => {
      let query = supabase.from('resources').select('id, title, resource_type').eq('status', 'ready');
      if (subjectId) {
        query = query.eq('subject_id', subjectId);
      }
      const { data } = await query.order('created_at', { ascending: false }).limit(25);
      setExistingResources(data || []);
    };
    fetchExisting();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subjectId]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile) {
      setFile(droppedFile);
      if (!title) setTitle(droppedFile.name.replace(/\.[^/.]+$/, ''));
    }
  }, [title]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      if (!title) setTitle(selectedFile.name.replace(/\.[^/.]+$/, ''));
    }
  };

  const handleUpload = async () => {
    if (!file || !title || !user) return;

    setUploading(true);
    setUploadResult(null);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        setUploadResult({ success: false, message: 'Please sign in to upload.' });
        setUploading(false);
        return;
      }

      const formData = new FormData();
      formData.append('file', file);
      formData.append('title', title);
      if (subjectId) formData.append('subject_id', subjectId);
      if (supersedesResourceId) formData.append('supersedes_resource_id', supersedesResourceId);

      const response = await fetch('/api/resources/upload', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: formData,
      });

      const data = await response.json();

      if (response.ok) {
        setUploadResult({ 
          success: true, 
          message: data.message || 'Upload successful! AI classification and indexing complete.',
          resourceId: data.resource?.id,
          title: data.resource?.title || title,
          fileUrl: data.resource?.file_url,
        });
        setFile(null);
        setTitle('');
        setSubjectId('');
        setSupersedesResourceId('');
      } else {
        setUploadResult({ success: false, message: data.error || 'Upload failed' });
      }
    } catch (error) {
      console.error('Upload error:', error);
      setUploadResult({ success: false, message: 'An error occurred during upload.' });
    }

    setUploading(false);
  };

  const fileSizeMB = file ? (file.size / 1024 / 1024).toFixed(1) : '0';
  const isValidSize = file ? file.size <= 25 * 1024 * 1024 : true;
  const allowedExtensions = ['pdf', 'docx', 'pptx', 'png', 'jpg', 'jpeg'];
  const fileExt = file?.name.split('.').pop()?.toLowerCase() || '';
  const isValidType = !file || allowedExtensions.includes(fileExt);

  return (
    <div className="max-w-2xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">Upload Resource</h1>
        <p className="text-sm text-slate-400">
          Upload academic resources and let AI classify and tag them automatically
        </p>
      </div>

      <div className="glass-panel p-6 sm:p-8">
        {/* Dropzone */}
        <div
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          className={`relative border-2 border-dashed rounded-3xl p-8 text-center cursor-pointer transition-all duration-300 ${
            dragOver
              ? 'border-orange-500/60 bg-orange-500/5'
              : file
                ? 'border-green-500/30 bg-green-500/5'
                : 'border-white/15 hover:border-white/30 hover:bg-white/2'
          }`}
          onClick={() => !file && document.getElementById('file-input')?.click()}
        >
          <input
            id="file-input"
            type="file"
            accept=".pdf,.docx,.pptx,.png,.jpg,.jpeg"
            onChange={handleFileSelect}
            className="hidden"
          />
          
          <AnimatePresence mode="wait">
            {file ? (
              <motion.div
                key="file-selected"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                className="flex items-center gap-4"
              >
                <div className="w-12 h-12 rounded-2xl bg-green-500/15 border border-green-500/30 flex items-center justify-center flex-shrink-0">
                  <FileText className="w-6 h-6 text-green-400" />
                </div>
                <div className="text-left flex-1 min-w-0">
                  <p className="font-bold text-sm truncate">{file.name}</p>
                  <p className="text-xs text-slate-400">{fileSizeMB} MB • {fileExt.toUpperCase()}</p>
                  {!isValidSize && <p className="text-xs text-red-400 mt-1">File too large! Max 25MB</p>}
                  {!isValidType && <p className="text-xs text-red-400 mt-1">Unsupported type! Use PDF, DOCX, PPTX, PNG, JPG</p>}
                </div>
                <button
                  onClick={(e) => { e.stopPropagation(); setFile(null); }}
                  className="w-8 h-8 rounded-full bg-white/5 hover:bg-red-500/15 flex items-center justify-center transition-colors"
                  aria-label="Remove file"
                >
                  <X className="w-4 h-4" />
                </button>
              </motion.div>
            ) : (
              <motion.div
                key="no-file"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <Upload className="w-10 h-10 text-slate-500 mx-auto mb-3" />
                <p className="font-semibold text-sm mb-1">Drop your file here or click to browse</p>
                <p className="text-xs text-slate-500">PDF, DOCX, PPTX, PNG, JPG — up to 25MB</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Fields */}
        <div className="mt-6 space-y-4">
          {/* Title */}
          <div>
            <label className="text-xs font-mono font-bold text-slate-400 uppercase tracking-wider mb-1.5 block">
              Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Data Structures Mid-Term 2024"
              className="glass-input"
            />
          </div>

          {/* Subject */}
          <div>
            <label className="text-xs font-mono font-bold text-slate-400 uppercase tracking-wider mb-1.5 block">
              Subject (optional — AI will classify if blank)
            </label>
            <div className="relative">
              <BookOpen className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="glass-select pl-9"
              >
                <option value="">Let AI detect...</option>
                {subjects.map(s => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
              <ChevronDown className="w-3 h-3 absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
            </div>
          </div>

          {/* F-16: Version Tracking / Superseding */}
          <div>
            <label className="text-xs font-mono font-bold text-slate-400 uppercase tracking-wider mb-1.5 flex items-center justify-between">
              <span>Supersede / Update Older Version (F-16)</span>
              <span className="text-[10px] text-orange-400 font-normal">Optional</span>
            </label>
            <div className="relative">
              <History className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
              <select
                value={supersedesResourceId}
                onChange={(e) => setSupersedesResourceId(e.target.value)}
                className="glass-select pl-9"
              >
                <option value="">None (New Independent Resource)</option>
                {existingResources.map(r => (
                  <option key={r.id} value={r.id}>
                    Replaces: {r.title} ({r.resource_type})
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3 h-3 absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
            </div>
            {supersedesResourceId && (
              <p className="text-[11px] text-amber-400/90 mt-1.5 flex items-center gap-1 font-mono">
                ⚠️ Version Update: The older resource will be marked as superseded, and its freshness score will automatically decay.
              </p>
            )}
          </div>
        </div>

        {/* AI Info */}
        <div className="mt-6 p-4 rounded-2xl border border-orange-500/20 bg-orange-500/5 flex items-start gap-3">
          <Sparkles className="w-5 h-5 text-orange-500 mt-0.5 flex-shrink-0" />
          <div className="text-xs text-slate-400 leading-relaxed">
            <span className="text-orange-400 font-semibold">AI Classification:</span> After upload, Gemini will read your file and automatically detect the subject, type (notes/question paper/syllabus/etc.), and generate a summary + topic tags. You can review and edit before publishing.
          </div>
        </div>

        {/* Upload Result */}
        <AnimatePresence>
          {uploadResult && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className={`mt-6 p-5 rounded-2xl ${
                uploadResult.success
                  ? 'border border-green-500/30 bg-green-500/10 text-slate-200'
                  : 'border border-red-500/30 bg-red-500/10 text-red-400'
              }`}
            >
              <div className="flex items-start gap-3">
                {uploadResult.success ? (
                  <Check className="w-5 h-5 text-green-400 mt-0.5 flex-shrink-0" />
                ) : (
                  <X className="w-5 h-5 text-red-400 mt-0.5 flex-shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm mb-1">{uploadResult.message}</p>

                  {uploadResult.success && (
                    <div className="mt-3 pt-3 border-t border-white/10 space-y-2.5 text-xs">
                      <div className="bg-black/40 rounded-xl p-3 space-y-1.5 font-mono text-[11px] text-slate-300">
                        <div className="flex items-center justify-between text-slate-400">
                          <span className="flex items-center gap-1.5"><Database className="w-3.5 h-3.5 text-emerald-400" /> Storage Bucket:</span>
                          <span className="text-emerald-400 font-bold">Supabase Storage (`resources`)</span>
                        </div>
                        <div className="flex items-center justify-between text-slate-400">
                          <span className="flex items-center gap-1.5"><FileText className="w-3.5 h-3.5 text-indigo-400" /> Database Table:</span>
                          <span className="text-indigo-300 font-bold">PostgreSQL `resources` Table</span>
                        </div>
                        {uploadResult.resourceId && (
                          <div className="flex items-center justify-between text-slate-400">
                            <span>🔑 Document ID:</span>
                            <span className="text-slate-300 truncate max-w-[200px]">{uploadResult.resourceId}</span>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <Link
                          href="/browse"
                          className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-semibold text-xs flex items-center gap-1.5 transition-all shadow-lg shadow-orange-500/25"
                        >
                          <BookOpen className="w-4 h-4" />
                          View in Knowledge Vault →
                        </Link>
                        {uploadResult.resourceId && (
                          <Link
                            href={`/resources/${uploadResult.resourceId}`}
                            className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-medium text-xs flex items-center gap-1.5 transition-colors border border-white/10"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            Open Resource Page
                          </Link>
                        )}
                        {uploadResult.fileUrl && (
                          <a
                            href={uploadResult.fileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 font-medium text-xs flex items-center gap-1.5 transition-colors"
                          >
                            View Stored PDF
                          </a>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Uploading Visual Stepper */}
        {uploading && (
          <div className="mt-6 p-4.5 rounded-2xl border border-orange-500/30 bg-orange-500/5 space-y-3">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-orange-400 font-bold flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 animate-spin" />
                AI Ingestion Pipeline Active
              </span>
              <span className="text-slate-400">Stage {uploadStage + 1} of {uploadStages.length}</span>
            </div>
            
            <div className="grid grid-cols-4 gap-1.5">
              {uploadStages.map((_, i) => (
                <div 
                  key={i} 
                  className={`h-1.5 rounded-full transition-all duration-500 ${
                    i < uploadStage 
                      ? 'bg-emerald-400 shadow-sm shadow-emerald-400/50' 
                      : i === uploadStage 
                      ? 'bg-orange-500 animate-pulse' 
                      : 'bg-white/10'
                  }`}
                />
              ))}
            </div>

            <div className="space-y-2 pt-1">
              {uploadStages.map((stage, i) => {
                const isComplete = i < uploadStage;
                const isCurrent = i === uploadStage;
                return (
                  <div key={i} className="flex items-center gap-2.5 text-xs">
                    <div className="w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0">
                      {isComplete ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : isCurrent ? (
                        <Loader2 className="w-3.5 h-3.5 text-orange-400 animate-spin" />
                      ) : (
                        <div className="w-1.5 h-1.5 rounded-full bg-slate-600" />
                      )}
                    </div>
                    <span className={`font-medium ${isComplete ? 'text-slate-300' : isCurrent ? 'text-orange-300 font-semibold' : 'text-slate-500'}`}>
                      {stage.label}
                    </span>
                    {isCurrent && (
                      <span className="text-[10px] text-slate-400 font-mono ml-auto hidden sm:inline truncate max-w-[220px]">
                        {stage.desc}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Submit */}
        <button
          onClick={handleUpload}
          disabled={!file || !title || uploading || !isValidSize || !isValidType}
          className="btn-glass-primary w-full py-3 mt-6 text-sm flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {uploading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Processing Pipeline (Stage {uploadStage + 1}/4)...
            </>
          ) : (
            <>
              <Upload className="w-4 h-4" />
              Upload & Classify
            </>
          )}
        </button>
      </div>
    </div>
  );
}
