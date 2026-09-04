'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  MessageSquare, 
  Send, 
  Sparkles, 
  BookOpen, 
  ChevronDown, 
  ExternalLink, 
  RotateCcw,
  Bot,
  User as UserIcon,
  Loader2,
  AlertCircle,
  Mic,
  MicOff,
  Copy,
  Check,
  Download,
  Lightbulb,
  Cpu
} from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/components/providers/AuthProvider';

interface Subject {
  id: string;
  name: string;
  code: string | null;
}

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citedResourceIds?: string[];
  citedResources?: { id: string; title: string; resource_type: string }[];
  createdAt?: string;
}

const promptCategories = [
  {
    name: 'Algorithms & Data Structures',
    prompts: [
      'Explain QuickSort vs MergeSort time complexity and best use cases.',
      'What are the common B-tree exam questions and properties?',
      'How does Dijkstra algorithm differ from Bellman-Ford for negative cycles?',
    ]
  },
  {
    name: 'Database & Systems',
    prompts: [
      'Summarize the ACID properties in DBMS with real examples.',
      'What is deadlock in Operating Systems and the four Coffman conditions?',
      'Explain normal forms 1NF through BCNF with student database examples.',
    ]
  },
  {
    name: 'AI & Machine Learning',
    prompts: [
      'Explain backpropagation in neural networks simply.',
      'Compare Supervised vs Unsupervised learning models with metrics.',
      'How does attention mechanism work in modern Transformer architectures?',
    ]
  }
];

function ChatComponent() {
  const searchParams = useSearchParams();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [selectedSubject, setSelectedSubject] = useState<string>('all');
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);
  const initialQueryHandled = useRef(false);
  const { user } = useAuth();
  const supabase = createClient();

  // Handle URL query parameter `?q=...`
  useEffect(() => {
    const query = searchParams.get('q');
    if (query && !initialQueryHandled.current) {
      initialQueryHandled.current = true;
      setInputMessage(query);
      handleSendMessage(query);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // F-13: Voice Input
  const toggleListening = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const SpeechRecognition = typeof window !== 'undefined' && 
      ((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);

    if (!SpeechRecognition) {
      alert('Speech recognition is not supported in this browser. Please use Chrome or Edge.');
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = 'en-US';
      recognition.continuous = false;
      recognition.interimResults = true;

      recognition.onstart = () => setIsListening(true);
      recognition.onresult = (event: any) => {
        const transcript = Array.from(event.results)
          .map((result: any) => (result as any)[0].transcript)
          .join('');
        setInputMessage(transcript);
      };
      recognition.onerror = () => setIsListening(false);
      recognition.onend = () => setIsListening(false);

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      console.error('Speech recognition error:', err);
      setIsListening(false);
    }
  };

  // Scroll to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  // Fetch subjects
  useEffect(() => {
    const fetchSubjects = async () => {
      const { data } = await supabase.from('subjects').select('*').order('name');
      setSubjects(data || []);
    };
    fetchSubjects();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputMessage).trim();
    if (!text || loading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: text,
      createdAt: new Date().toISOString(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInputMessage('');
    setLoading(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          session_id: sessionId,
          subject_id: selectedSubject === 'all' ? null : selectedSubject,
          message: text,
          user_id: user?.id,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to get answer');
      }

      setSessionId(data.session_id);

      // Fetch citation resource metadata if citations exist
      let citedResources: { id: string; title: string; resource_type: string }[] = [];
      if (data.cited_resource_ids && data.cited_resource_ids.length > 0) {
        const { data: resData } = await supabase
          .from('resources')
          .select('id, title, resource_type')
          .in('id', data.cited_resource_ids);
        citedResources = resData || [];
      }

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: data.answer,
        citedResourceIds: data.cited_resource_ids,
        citedResources,
        createdAt: new Date().toISOString(),
      };

      setMessages(prev => [...prev, assistantMessage]);
    } catch (err: any) {
      console.error('Chat error:', err);
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: `⚠️ Could not complete AI retrieval: ${err.message || 'Please check your connection and try again.'}`,
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setLoading(false);
    }
  };

  const startNewChat = () => {
    setMessages([]);
    setSessionId(null);
  };

  const handleCopyMessage = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const exportChatAsMarkdown = () => {
    if (messages.length === 0) return;
    const content = messages.map(m => {
      const role = m.role === 'user' ? 'Student' : 'Athenaeum Copilot';
      let citations = '';
      if (m.citedResources && m.citedResources.length > 0) {
        citations = `\n\n**Sources Cited:**\n` + m.citedResources.map(c => `- ${c.title} (${c.resource_type})`).join('\n');
      }
      return `### ${role}\n${m.content}${citations}\n`;
    }).join('\n---\n\n');

    const blob = new Blob([`# Athenaeum Study Notes\nDate: ${new Date().toLocaleDateString()}\n\n` + content], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `athenaeum-study-notes-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-5xl mx-auto flex flex-col h-[calc(100vh-6.5rem)]">
      {/* Top Bar: Subject Scope Selector & Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-white/10 mb-3 flex-shrink-0">
        <div className="flex items-center gap-3">
          <div 
            className="w-10 h-10 rounded-2xl flex items-center justify-center text-white flex-shrink-0"
            style={{
              background: 'linear-gradient(135deg, #EA580C 0%, #D97706 100%)',
              boxShadow: '0 4px 16px rgba(234, 88, 12, 0.4)',
            }}
          >
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
              Academic Copilot
              <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-orange-500/20 text-orange-400 border border-orange-500/30">
                Grounded RAG
              </span>
            </h1>
            <p className="text-xs text-slate-400">
              Verified answers with direct citations from your college&apos;s curriculum vault
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          {/* Subject Filter Dropdown */}
          <div className="relative flex-1 sm:w-60">
            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="glass-input appearance-none pr-9 text-xs font-medium cursor-pointer"
            >
              <option value="all">🌐 All Subjects Knowledge Base</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  📚 {s.name} {s.code ? `(${s.code})` : ''}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          </div>

          {messages.length > 0 && (
            <>
              <button
                onClick={exportChatAsMarkdown}
                className="btn-glass-secondary px-2.5 py-2 text-xs flex items-center gap-1.5"
                title="Export conversation as Markdown"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Export</span>
              </button>
              <button
                onClick={startNewChat}
                className="btn-glass-secondary px-2.5 py-2 text-xs flex items-center gap-1.5"
                title="Start a new conversation"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Reset</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Messages Stream Container */}
      <div className="flex-1 overflow-y-auto pr-2 space-y-4 min-h-0 custom-scrollbar">
        {messages.length === 0 ? (
          /* Empty State with Categorized Starters */
          <div className="h-full flex flex-col items-center justify-center text-center p-4 max-w-2xl mx-auto">
            <div 
              className="w-16 h-16 rounded-3xl flex items-center justify-center text-white mb-3"
              style={{
                background: 'rgba(234, 88, 12, 0.15)',
                border: '1px solid rgba(234, 88, 12, 0.3)',
                boxShadow: '0 12px 32px rgba(234, 88, 12, 0.2)',
              }}
            >
              <Bot className="w-8 h-8 text-orange-400" />
            </div>

            <h2 className="text-xl font-bold text-white mb-1.5">
              What concept would you like to master?
            </h2>
            <p className="text-xs text-slate-400 mb-5 max-w-md">
              Ask questions about lecture notes, exam trends, or formula proofs. Answers cite verified university materials.
            </p>

            {/* Category Tabs */}
            <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-slate-900/60 border border-white/10 mb-3 overflow-x-auto max-w-full">
              {promptCategories.map((cat, idx) => (
                <button
                  key={cat.name}
                  onClick={() => setActiveCategory(idx)}
                  className={`text-xs px-3 py-1.5 rounded-xl font-medium transition-all whitespace-nowrap ${
                    activeCategory === idx
                      ? 'bg-orange-600 text-white shadow-md shadow-orange-600/30'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>

            {/* Starter Prompts */}
            <div className="w-full space-y-2">
              {promptCategories[activeCategory].prompts.map((prompt, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSendMessage(prompt)}
                  className="glass-luxury-card p-3 text-left text-xs text-slate-300 hover:text-white hover:border-orange-500/50 flex items-center justify-between group cursor-pointer transition-all w-full"
                >
                  <span className="flex items-center gap-2">
                    <Lightbulb className="w-3.5 h-3.5 text-orange-400 flex-shrink-0" />
                    {prompt}
                  </span>
                  <Sparkles className="w-3.5 h-3.5 text-orange-400 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0 ml-2" />
                </button>
              ))}
            </div>
          </div>
        ) : (
          /* Active Chat Stream */
          <div className="space-y-4 pb-4">
            {messages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.role === 'assistant' && (
                  <div 
                    className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 mt-1"
                    style={{
                      background: 'linear-gradient(135deg, #EA580C 0%, #D97706 100%)',
                      boxShadow: '0 4px 12px rgba(234, 88, 12, 0.3)',
                    }}
                  >
                    <Bot className="w-4 h-4 text-white" />
                  </div>
                )}

                <div 
                  className={`max-w-[88%] sm:max-w-[80%] rounded-2xl p-4.5 ${
                    msg.role === 'user' 
                      ? 'glass-panel text-white' 
                      : 'glass-luxury-card text-slate-200'
                  }`}
                  style={msg.role === 'user' ? {
                    background: 'rgba(234, 88, 12, 0.22)',
                    borderColor: 'rgba(234, 88, 12, 0.45)',
                  } : {}}
                >
                  {/* Assistant Header with Quick Actions */}
                  {msg.role === 'assistant' && (
                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10 text-[11px] text-slate-400">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-orange-400">Athenaeum Copilot</span>
                        <span className="font-mono text-[10px] text-slate-500">Gemini 2.5 Flash</span>
                      </div>
                      <button
                        onClick={() => handleCopyMessage(msg.id, msg.content)}
                        className="hover:text-white p-1 rounded hover:bg-white/10 transition-colors flex items-center gap-1"
                        title="Copy answer"
                      >
                        {copiedId === msg.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                            <span className="text-[10px] text-emerald-400">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span className="text-[10px]">Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}

                  {/* Message Content */}
                  <div className="text-sm leading-relaxed whitespace-pre-wrap font-sans">
                    {msg.content}
                  </div>

                  {/* Grounded Citation Chips */}
                  {msg.citedResources && msg.citedResources.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-white/10">
                      <div className="text-[11px] font-mono text-slate-400 mb-2 flex items-center gap-1.5">
                        <BookOpen className="w-3 h-3 text-orange-400" />
                        <span>Sources Cited ({msg.citedResources.length}):</span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {msg.citedResources.map((res) => (
                          <Link
                            key={res.id}
                            href={`/resources/${res.id}`}
                            className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-xl bg-slate-800/80 hover:bg-orange-500/20 border border-white/10 hover:border-orange-500/40 text-slate-200 hover:text-white transition-all group"
                          >
                            <span className="text-[10px] font-mono uppercase text-orange-400">[{res.resource_type}]</span>
                            <span className="truncate max-w-[200px]">{res.title}</span>
                            <ExternalLink className="w-3 h-3 text-slate-400 group-hover:text-orange-400 flex-shrink-0" />
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {msg.role === 'user' && (
                  <div className="w-8 h-8 rounded-xl bg-slate-800 border border-white/20 flex items-center justify-center flex-shrink-0 mt-1 text-slate-300">
                    <UserIcon className="w-4 h-4" />
                  </div>
                )}
              </motion.div>
            ))}

            {/* AI Generating Indicator */}
            {loading && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex gap-3 justify-start"
              >
                <div 
                  className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 mt-1"
                  style={{
                    background: 'linear-gradient(135deg, #EA580C 0%, #D97706 100%)',
                    boxShadow: '0 4px 12px rgba(234, 88, 12, 0.3)',
                  }}
                >
                  <Bot className="w-4 h-4 text-white" />
                </div>
                <div className="glass-luxury-card rounded-2xl p-4 text-slate-300 flex items-center gap-3">
                  <Loader2 className="w-4 h-4 text-orange-400 animate-spin" />
                  <span className="text-xs font-mono text-slate-300">
                    Computing cosine vector similarity & synthesizing grounded answer with citations...
                  </span>
                </div>
              </motion.div>
            )}

            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Message Input Box */}
      <div className="pt-2 flex-shrink-0">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage();
          }}
          className="relative flex items-center"
        >
          <input
            type="text"
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            placeholder={
              selectedSubject === 'all'
                ? 'Ask anything across all subjects in the curriculum vault...'
                : `Ask a question about ${subjects.find(s => s.id === selectedSubject)?.name || 'this subject'}...`
            }
            disabled={loading}
            className="glass-input pr-24 py-3 text-sm focus:border-orange-500/60"
          />
          <div className="absolute right-2 flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleListening}
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${
                isListening
                  ? 'bg-rose-500 text-white animate-pulse shadow-lg shadow-rose-500/50'
                  : 'text-slate-400 hover:text-white hover:bg-white/10'
              }`}
              title={isListening ? 'Listening... click to stop' : 'Ask with your voice (Web Speech API)'}
              aria-label="Voice input"
            >
              {isListening ? <MicOff className="w-4 h-4 text-white" /> : <Mic className="w-4 h-4" />}
            </button>

            <button
              type="submit"
              disabled={!inputMessage.trim() || loading}
              className="btn-glass-primary w-8 h-8 flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed disabled:transform-none"
              aria-label="Send message"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
            </button>
          </div>
        </form>
        <div className="flex items-center justify-between text-[10px] text-slate-500 mt-1.5 px-3">
          <span className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
            AI generated responses are strictly anchored to college notes with citations.
          </span>
          <span className="font-mono flex items-center gap-1">
            <Cpu className="w-3 h-3 text-orange-400" />
            Gemini 2.5 Flash + pgvector (768d)
          </span>
        </div>
      </div>
    </div>
  );
}

export default function ChatPage() {
  return (
    <Suspense fallback={
      <div className="max-w-5xl mx-auto flex items-center justify-center h-[calc(100vh-6.5rem)]">
        <Loader2 className="w-8 h-8 text-orange-400 animate-spin" />
      </div>
    }>
      <ChatComponent />
    </Suspense>
  );
}
