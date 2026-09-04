'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  LayoutDashboard, 
  Calendar, 
  GraduationCap, 
  Receipt, 
  Bell, 
  Clock, 
  MapPin, 
  User, 
  BookOpen, 
  Award, 
  CheckCircle2, 
  AlertTriangle, 
  Download, 
  ChevronRight, 
  Loader2, 
  Sliders, 
  ExternalLink,
  DollarSign,
  TrendingUp,
  FileCheck,
  Ticket,
  Library,
  Printer,
  QrCode,
  Search,
  RefreshCw,
  BookmarkCheck,
  ShieldCheck,
  Sparkles
} from 'lucide-react';
import Link from 'next/link';
import { useAuth } from '@/components/providers/AuthProvider';

interface TimetableSlot {
  time: string;
  code: string;
  subject: string;
  room: string;
  faculty: string;
  type: string;
}

interface TimetableDay {
  day: string;
  slots: TimetableSlot[];
}

interface MarksheetRow {
  code: string;
  subject: string;
  internal: number;
  endTerm: number;
  total: number;
  grade: string;
  credits: number;
  status: string;
}

interface ExamScheduleSlot {
  code: string;
  subject: string;
  date: string;
  time: string;
  room: string;
  session: string;
  status: string;
}

interface HallTicket {
  examTitle: string;
  sessionName: string;
  rollNo: string;
  regNo: string;
  studentName: string;
  degree: string;
  department: string;
  semester: number;
  examCenter: string;
  seatNo: string;
  clearanceStatus: string;
  provostClearance: string;
  barcode: string;
  issueDate: string;
  schedule: ExamScheduleSlot[];
  rules: string[];
}

interface LibraryBook {
  id: string;
  title: string;
  authors: string;
  isbn: string;
  callNo: string;
  rack: string;
  availableCopies: number;
  totalCopies: number;
  category: string;
  courseCode: string;
}

interface IssuedBook {
  id: string;
  bookTitle: string;
  author: string;
  accessionNo: string;
  issueDate: string;
  dueDate: string;
  status: string;
  renewable: boolean;
}

interface LibraryData {
  stats: {
    borrowLimit: number;
    currentlyIssued: number;
    fineDue: number;
    readingHoursLogged: number;
  };
  issued: IssuedBook[];
  catalog: LibraryBook[];
}

interface ERPData {
  timetable: TimetableDay[];
  grades: {
    cgpa: number;
    totalCreditsEarned: number;
    totalSemesters: number;
    currentSemester: number;
    semesters: { semester: number; sgpa: number; credits: number }[];
    currentMarksheet: MarksheetRow[];
  };
  fees: {
    academicYear: string;
    totalDue: number;
    tuitionFee: { amount: number; status: string; receiptNo: string; paidOn: string };
    examFee: { amount: number; status: string; receiptNo: string; paidOn: string };
    libraryDues: { amount: number; status: string; clearDate: string };
    hostelFee: { amount: number; status: string; receiptNo: string; paidOn: string };
    transactions: { id: string; date: string; desc: string; amount: string; method: string; status: string }[];
  };
  notices: {
    id: string;
    title: string;
    category: string;
    urgent: boolean;
    date: string;
    department: string;
    summary: string;
  }[];
  hallTicket?: HallTicket;
  library?: LibraryData;
}

export default function ERPPage() {
  const { user, profile } = useAuth();
  const [data, setData] = useState<ERPData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'timetable' | 'grades' | 'admitCard' | 'library' | 'fees' | 'notices'>('timetable');
  
  // Timetable active day
  const [activeDay, setActiveDay] = useState<string>('Monday');
  
  // CGPA Target Simulator
  const [targetCGPA, setTargetCGPA] = useState<number>(9.0);
  
  // Notices category filter
  const [noticeFilter, setNoticeFilter] = useState<string>('all');

  // Library state
  const [libraryQuery, setLibraryQuery] = useState('');
  const [libraryCategory, setLibraryCategory] = useState('all');
  const [reservingBookId, setReservingBookId] = useState<string | null>(null);
  const [reservationNotice, setReservationNotice] = useState<string | null>(null);
  const [renewingId, setRenewingId] = useState<string | null>(null);

  useEffect(() => {
    fetchERPData();
  }, []);

  const fetchERPData = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/erp');
      const json = await res.json();
      if (res.ok) {
        setData(json);
      }
    } catch (err) {
      console.error('ERP fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const currentDaySlots = data?.timetable.find(d => d.day === activeDay)?.slots || [];

  const handleDownloadReceipt = (receiptNo: string, title: string, amount: string) => {
    const content = `========================================
UNIVERSITY ERP - OFFICIAL RECEIPT
========================================
Receipt No: ${receiptNo}
Date: ${new Date().toLocaleDateString()}
Student: ${profile?.full_name || 'Enrolled Student'}
Academic Year: 2026 - 2027
Fee Head: ${title}
Amount Paid: ${amount}
Transaction Status: SUCCESS (Verified by University Finance Portal)
========================================`;

    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${receiptNo}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadHallTicket = () => {
    if (!data?.hallTicket) return;
    const ht = data.hallTicket;
    const content = `========================================================================
ATHENAEUM UNIVERSITY - OFFICIAL EXAMINATION ADMIT CARD / HALL TICKET
========================================================================
Exam: ${ht.examTitle}
Session: ${ht.sessionName}
Student Name: ${profile?.full_name || ht.studentName}
Roll Number: ${ht.rollNo}
Registration No: ${ht.regNo}
Program: ${ht.degree} - ${ht.department} (Semester ${ht.semester})
Examination Center: ${ht.examCenter}
Allotted Desk / Seat: ${ht.seatNo}
Attendance Clearance: ${ht.clearanceStatus}
Provost Clearance: ${ht.provostClearance}
Barcode / Verification Token: ${ht.barcode}
Issue Date: ${ht.issueDate}

------------------------------------------------------------------------
EXAMINATION SCHEDULE & SUBJECT ALLOTMENTS:
------------------------------------------------------------------------
${ht.schedule.map((s, idx) => `${idx + 1}. [${s.code}] ${s.subject}
   Date: ${s.date} | Time: ${s.time} | Room: ${s.room}`).join('\n\n')}

------------------------------------------------------------------------
INSTRUCTIONS TO CANDIDATES:
------------------------------------------------------------------------
${ht.rules.map((r, i) => `${i + 1}. ${r}`).join('\n')}

========================================================================
VERIFIED & DIGITALLY ENDORSED BY CONTROLLER OF EXAMINATIONS
========================================================================`;

    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `HALL-TICKET-${ht.rollNo}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleReserveBook = async (book: LibraryBook) => {
    setReservingBookId(book.id);
    try {
      const res = await fetch('/api/erp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reserve-book', bookId: book.id }),
      });
      const resJson = await res.json();
      if (res.ok) {
        setReservationNotice(`Hold placed on "${book.title}". Reference: ${resJson.reservationId}. Collect from library desk within 24h.`);
        setTimeout(() => setReservationNotice(null), 6000);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setReservingBookId(null);
    }
  };

  const handleRenewBook = async (issuedId: string) => {
    setRenewingId(issuedId);
    try {
      const res = await fetch('/api/erp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'renew-book', issueId: issuedId }),
      });
      const resJson = await res.json();
      if (res.ok && data?.library) {
        setData({
          ...data,
          library: {
            ...data.library,
            issued: data.library.issued.map(b => b.id === issuedId ? { ...b, dueDate: resJson.newDueDate } : b)
          }
        });
        setReservationNotice(`Book loan successfully extended to ${resJson.newDueDate}!`);
        setTimeout(() => setReservationNotice(null), 5000);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setRenewingId(null);
    }
  };

  const filteredBooks = data?.library?.catalog.filter(book => {
    const matchesSearch = 
      book.title.toLowerCase().includes(libraryQuery.toLowerCase()) ||
      book.authors.toLowerCase().includes(libraryQuery.toLowerCase()) ||
      book.courseCode.toLowerCase().includes(libraryQuery.toLowerCase());
    const matchesCategory = libraryCategory === 'all' || book.category.toLowerCase().includes(libraryCategory.toLowerCase());
    return matchesSearch && matchesCategory;
  }) || [];

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-20">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div 
            className="w-11 h-11 rounded-2xl flex items-center justify-center text-white flex-shrink-0"
            style={{
              background: 'linear-gradient(135deg, #8B5CF6 0%, #6D28D9 100%)',
              boxShadow: '0 4px 16px rgba(139, 92, 246, 0.4)',
            }}
          >
            <LayoutDashboard className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
              University ERP & Academic Life
              <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30">
                Institutional Hub
              </span>
            </h1>
            <p className="text-xs text-slate-400">
              Class timetables, semester marksheet & CGPA tracker, exam hall tickets, digital library, fees, and notices
            </p>
          </div>
        </div>

        {/* Sub-Module Navigation Tabs */}
        <div className="flex items-center p-1 rounded-2xl bg-slate-900/80 border border-white/10 overflow-x-auto max-w-full">
          <button
            onClick={() => setActiveTab('timetable')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-all whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'timetable'
                ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Timetable</span>
          </button>
          <button
            onClick={() => setActiveTab('grades')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-all whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'grades'
                ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5" />
            <span>Grades & CGPA</span>
          </button>
          <button
            onClick={() => setActiveTab('admitCard')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-all whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'admitCard'
                ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Ticket className="w-3.5 h-3.5" />
            <span>Hall Ticket</span>
          </button>
          <button
            onClick={() => setActiveTab('library')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-all whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'library'
                ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Library className="w-3.5 h-3.5" />
            <span>Digital Library</span>
          </button>
          <button
            onClick={() => setActiveTab('fees')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-all whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'fees'
                ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>Fees & Dues</span>
          </button>
          <button
            onClick={() => setActiveTab('notices')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-all whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'notices'
                ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            <span>Notices ({data?.notices.length || 0})</span>
          </button>
        </div>
      </div>

      {/* Global Alert / Toast */}
      {reservationNotice && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 text-xs font-mono flex items-center justify-between gap-3 shadow-lg"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
            <span>{reservationNotice}</span>
          </div>
          <button 
            onClick={() => setReservationNotice(null)}
            className="text-emerald-400 hover:text-white font-bold text-xs"
          >
            ✕
          </button>
        </motion.div>
      )}

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-purple-400 animate-spin mb-2" />
          <span className="text-xs font-mono text-slate-400">Loading university ERP modules...</span>
        </div>
      ) : activeTab === 'timetable' ? (
        /* MODULE 1: WEEKLY TIMETABLE */
        <div className="space-y-6">
          {/* Day of the Week Selector */}
          <div className="flex items-center gap-2 p-1 rounded-2xl bg-slate-900/80 border border-white/10 overflow-x-auto">
            {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((day) => (
              <button
                key={day}
                onClick={() => setActiveDay(day)}
                className={`flex-1 min-w-[100px] py-2 px-3 text-xs font-semibold rounded-xl transition-all ${
                  activeDay === day
                    ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {day}
              </button>
            ))}
          </div>

          {/* Slots List */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {currentDaySlots.map((slot, idx) => (
              <div key={idx} className="glass-luxury-card p-5 flex flex-col justify-between group">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-full bg-purple-500/15 text-purple-300 border border-purple-500/30 flex items-center gap-1.5">
                      <Clock className="w-3 h-3" />
                      {slot.time}
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-400 border border-white/10 uppercase">
                      {slot.type}
                    </span>
                  </div>

                  <span className="text-[11px] font-mono text-slate-400 block mb-1">
                    {slot.code}
                  </span>
                  <h3 className="text-base font-bold text-white group-hover:text-purple-300 transition-colors mb-3">
                    {slot.subject}
                  </h3>

                  <div className="space-y-1.5 text-xs text-slate-300">
                    <div className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-purple-400" />
                      <span>Classroom: <strong className="text-white">{slot.room}</strong></span>
                    </div>
                    <div className="flex items-center gap-2">
                      <User className="w-3.5 h-3.5 text-slate-400" />
                      <span>Faculty: {slot.faculty}</span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 mt-4 border-t border-white/5 flex items-center justify-between">
                  <span className="text-[11px] text-emerald-400 font-mono flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                    Lecture Scheduled
                  </span>

                  <Link
                    href={`/browse?search=${encodeURIComponent(slot.subject)}`}
                    className="text-[11px] text-slate-400 hover:text-purple-300 flex items-center gap-1 font-medium transition-colors"
                  >
                    <BookOpen className="w-3 h-3" />
                    Subject Notes →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : activeTab === 'grades' ? (
        /* MODULE 2: GRADES & CGPA PORTAL */
        <div className="space-y-6">
          {/* Top CGPA & Credit Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="glass-luxury-card p-5">
              <span className="text-xs font-mono text-slate-400 block mb-1">Cumulative Grade Point</span>
              <div className="flex items-baseline gap-2">
                <span className="text-4xl font-extrabold text-white">{data?.grades.cgpa}</span>
                <span className="text-xs font-mono text-emerald-400 font-semibold flex items-center">
                  <TrendingUp className="w-3 h-3 mr-0.5" /> First Class Distinction
                </span>
              </div>
              <span className="text-[11px] text-slate-400 block mt-1">Scale of 10.0 · Updated Sem 5</span>
            </div>

            <div className="glass-luxury-card p-5">
              <span className="text-xs font-mono text-slate-400 block mb-1">Degree Credits Earned</span>
              <div className="flex items-baseline gap-2">
                <span className="text-4xl font-extrabold text-purple-400">{data?.grades.totalCreditsEarned}</span>
                <span className="text-xs font-mono text-slate-400">/ 160 Required</span>
              </div>
              <div className="w-full bg-slate-800 h-1.5 rounded-full mt-2 overflow-hidden">
                <div 
                  className="bg-purple-500 h-full rounded-full"
                  style={{ width: `${((data?.grades.totalCreditsEarned || 104) / 160) * 100}%` }}
                />
              </div>
            </div>

            <div className="glass-luxury-card p-5">
              <span className="text-xs font-mono text-slate-400 block mb-1">Academic Progression</span>
              <div className="flex items-baseline gap-2">
                <span className="text-4xl font-extrabold text-blue-400">Sem {data?.grades.currentSemester}</span>
                <span className="text-xs font-mono text-slate-300">Third Year</span>
              </div>
              <span className="text-[11px] text-slate-400 block mt-1">Zero active backlogs / KT</span>
            </div>
          </div>

          {/* SGPA Progression Breakdown */}
          <div className="glass-panel p-6">
            <h3 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
              <Award className="w-4 h-4 text-purple-400" />
              Semester-wise SGPA Progression
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {data?.grades.semesters.map((sem) => (
                <div key={sem.semester} className="p-3.5 rounded-xl bg-white/[0.03] border border-white/5 text-center">
                  <span className="text-[11px] font-mono text-slate-400 block mb-1">Semester {sem.semester}</span>
                  <span className="text-xl font-black text-white">{sem.sgpa.toFixed(2)}</span>
                  <span className="text-[10px] font-mono text-purple-300 block mt-1">{sem.credits} Credits</span>
                </div>
              ))}
            </div>
          </div>

          {/* Current Semester Official Marksheet Table */}
          <div className="glass-panel p-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <FileCheck className="w-4 h-4 text-emerald-400" />
                  Semester 5 Official Grade Marksheet
                </h3>
                <span className="text-xs text-slate-400">Internal assessment (30) + End-Term evaluation (70)</span>
              </div>

              <span className="text-xs font-mono text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20">
                Status: All Passed (0 Backlogs)
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm data-table">
                <thead>
                  <tr>
                    <th>Course Code</th>
                    <th>Subject Title</th>
                    <th>Internal (30)</th>
                    <th>End-Term (70)</th>
                    <th>Total (100)</th>
                    <th>Grade</th>
                    <th>Credits</th>
                    <th className="text-right">Result</th>
                  </tr>
                </thead>
                <tbody>
                  {data?.grades.currentMarksheet.map((row) => (
                    <tr key={row.code}>
                      <td className="font-mono text-xs text-slate-400">{row.code}</td>
                      <td className="font-semibold text-white">{row.subject}</td>
                      <td className="font-mono text-slate-300">{row.internal}</td>
                      <td className="font-mono text-slate-300">{row.endTerm}</td>
                      <td className="font-mono font-bold text-white">{row.total}</td>
                      <td>
                        <span className={`font-mono font-bold px-2 py-0.5 rounded text-xs ${
                          row.grade === 'O' 
                            ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30' 
                            : 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                        }`}>
                          {row.grade}
                        </span>
                      </td>
                      <td className="font-mono text-slate-400">{row.credits}</td>
                      <td className="text-right">
                        <span className="text-[10px] font-mono font-bold px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                          {row.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* CGPA Target Predictor Simulator */}
          <div className="glass-luxury-card p-6 border-purple-500/30">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-4">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-purple-400" />
                  CGPA Target Simulator & Final Honours Predictor
                </h3>
                <p className="text-xs text-slate-400">
                  Slide your target graduation CGPA to calculate the average SGPA required across Semesters 6, 7 & 8
                </p>
              </div>

              <div className="text-right">
                <span className="text-[11px] font-mono text-slate-400 block">Target CGPA</span>
                <span className="text-2xl font-black text-purple-300">{targetCGPA.toFixed(1)}</span>
              </div>
            </div>

            <input
              type="range"
              min="8.0"
              max="9.8"
              step="0.1"
              value={targetCGPA}
              onChange={(e) => setTargetCGPA(parseFloat(e.target.value))}
              className="w-full accent-purple-500 cursor-pointer mb-4"
            />

            <div className="p-4 rounded-xl bg-purple-500/10 border border-purple-500/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
              <span className="text-purple-200">
                To achieve a final graduation CGPA of <strong>{targetCGPA.toFixed(1)}</strong>, you must maintain an average SGPA of <strong>{((targetCGPA * 8 - (data?.grades.cgpa || 8.74) * 5) / 3).toFixed(2)}</strong> in the remaining 3 semesters.
              </span>
              <span className="font-mono px-3 py-1 rounded-full bg-purple-500/30 text-purple-200 font-bold whitespace-nowrap">
                {((targetCGPA * 8 - (data?.grades.cgpa || 8.74) * 5) / 3) <= 10.0 ? 'Achievable Goal' : 'Statistically Unattainable'}
              </span>
            </div>
          </div>
        </div>
      ) : activeTab === 'admitCard' ? (
        /* MODULE 3: EXAM HALL TICKET / ADMIT CARD PORTAL */
        <div className="space-y-6">
          {/* Top Actions & Clearance Status */}
          <div className="glass-panel p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Statutory 75% Attendance Cleared
                </span>
                <span className="text-xs font-mono text-slate-400">
                  Verified by Office of Provost & COE
                </span>
              </div>
              <h2 className="text-lg font-bold text-white">
                {data?.hallTicket?.examTitle || 'Fall 2026 Mid-Semester Regular Examination'}
              </h2>
              <p className="text-xs text-slate-400">
                Official Hall Ticket for regular examination entry, seat allotment, and invigilator verification
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleDownloadHallTicket}
                className="btn-glass-primary px-4 py-2.5 text-xs font-bold flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                Download Admit Card (.txt)
              </button>
              <button
                onClick={() => window.print()}
                className="btn-glass-secondary px-3.5 py-2.5 text-xs font-semibold flex items-center gap-1.5"
                title="Print Official Admit Card"
              >
                <Printer className="w-4 h-4 text-purple-400" />
                <span>Print</span>
              </button>
            </div>
          </div>

          {/* Official Admit Card Pass (Print-Ready Card) */}
          <div className="glass-luxury-card p-6 sm:p-8 rounded-3xl border-purple-500/40 relative overflow-hidden bg-gradient-to-br from-slate-900/90 via-purple-950/20 to-slate-900/90 shadow-2xl">
            {/* Watermark Logo Accent */}
            <div className="absolute right-4 -bottom-6 text-purple-500/5 select-none pointer-events-none font-black text-9xl">
              EXAM
            </div>

            {/* University Admit Card Header */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-white/10">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-purple-600/30 border border-purple-500/40 flex items-center justify-center text-purple-300">
                  <Ticket className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-[10px] font-mono tracking-widest uppercase text-purple-400 font-bold block">
                    ATHENAEUM UNIVERSITY · CONTROLLER OF EXAMINATIONS
                  </span>
                  <h3 className="text-lg font-black text-white">
                    Official Mid-Term Examination Admit Pass
                  </h3>
                  <span className="text-xs font-mono text-slate-400">
                    Academic Year 2026 - 2027 · {data?.hallTicket?.sessionName}
                  </span>
                </div>
              </div>

              {/* Barcode & Security Hologram */}
              <div className="flex flex-col items-end">
                <div className="flex items-center gap-2 bg-black/40 px-3 py-1.5 rounded-xl border border-white/10">
                  <QrCode className="w-5 h-5 text-purple-400" />
                  <div className="text-right">
                    <span className="text-[9px] font-mono text-slate-400 block leading-none">Security Token</span>
                    <span className="text-xs font-mono font-bold text-white">{data?.hallTicket?.barcode}</span>
                  </div>
                </div>
                <span className="text-[10px] font-mono text-emerald-400 mt-1">✓ Tamper-Evident Digital Pass</span>
              </div>
            </div>

            {/* Student & Allotment Metadata Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-6 border-b border-white/10 text-xs">
              <div>
                <span className="text-slate-400 block mb-0.5 font-mono text-[11px]">Candidate Name</span>
                <strong className="text-white text-sm block">{profile?.full_name || data?.hallTicket?.studentName}</strong>
                <span className="text-[10px] text-slate-400">Roll: {data?.hallTicket?.rollNo}</span>
              </div>

              <div>
                <span className="text-slate-400 block mb-0.5 font-mono text-[11px]">Registration No</span>
                <strong className="text-white text-sm block">{data?.hallTicket?.regNo}</strong>
                <span className="text-[10px] text-purple-300">Sem {data?.hallTicket?.semester} · CSE</span>
              </div>

              <div>
                <span className="text-slate-400 block mb-0.5 font-mono text-[11px]">Exam Center Wing</span>
                <strong className="text-white text-xs block">{data?.hallTicket?.examCenter}</strong>
              </div>

              <div>
                <span className="text-slate-400 block mb-0.5 font-mono text-[11px]">Allotted Desk / Seat</span>
                <strong className="text-purple-300 font-mono text-sm block">{data?.hallTicket?.seatNo}</strong>
                <span className="text-[10px] text-emerald-400">Hall B-204</span>
              </div>
            </div>

            {/* Subject Examination Schedule */}
            <div className="py-6">
              <h4 className="text-xs font-mono font-bold uppercase text-slate-400 tracking-wider mb-3">
                Subject Allotments & Timings:
              </h4>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs data-table">
                  <thead>
                    <tr>
                      <th>Code</th>
                      <th>Course Name</th>
                      <th>Date</th>
                      <th>Time Window</th>
                      <th>Classroom</th>
                      <th>Session</th>
                      <th className="text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data?.hallTicket?.schedule.map((exam) => (
                      <tr key={exam.code}>
                        <td className="font-mono font-bold text-purple-300">{exam.code}</td>
                        <td className="font-semibold text-white">{exam.subject}</td>
                        <td className="font-mono text-slate-300">{exam.date}</td>
                        <td className="font-mono text-slate-300">{exam.time}</td>
                        <td className="font-mono text-white font-bold">{exam.room}</td>
                        <td className="text-slate-400">{exam.session}</td>
                        <td className="text-right">
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                            {exam.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Statutory Regulations */}
            <div className="p-4 rounded-2xl bg-black/40 border border-white/5 text-[11px] text-slate-300 space-y-1.5">
              <span className="font-bold text-white block mb-1 font-mono uppercase text-xs">
                Mandatory Candidate Instructions:
              </span>
              {data?.hallTicket?.rules.map((rule, idx) => (
                <div key={idx} className="flex items-start gap-2">
                  <span className="text-purple-400 font-bold">{idx + 1}.</span>
                  <span>{rule}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : activeTab === 'library' ? (
        /* MODULE 4: CENTRAL DIGITAL LIBRARY CATALOG & LOANS */
        <div className="space-y-6">
          {/* Library Summary Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="glass-luxury-card p-5">
              <span className="text-xs font-mono text-slate-400 block mb-1">Max Borrow Limit</span>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-white">{data?.library?.stats.borrowLimit || 6}</span>
                <span className="text-xs text-slate-400">Books Allowed</span>
              </div>
              <span className="text-[11px] text-purple-300 mt-1 block">B.Tech Engineering Quota</span>
            </div>

            <div className="glass-luxury-card p-5">
              <span className="text-xs font-mono text-slate-400 block mb-1">Currently Borrowed</span>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-purple-400">{data?.library?.stats.currentlyIssued || 2}</span>
                <span className="text-xs text-slate-400">Active Books</span>
              </div>
              <span className="text-[11px] text-emerald-400 mt-1 block">4 slots remaining</span>
            </div>

            <div className="glass-luxury-card p-5">
              <span className="text-xs font-mono text-slate-400 block mb-1">Overdue Fines</span>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-emerald-400">₹{data?.library?.stats.fineDue || 0}</span>
                <span className="text-xs text-emerald-400">No Fines</span>
              </div>
              <span className="text-[11px] text-slate-400 mt-1 block">Clear account status</span>
            </div>

            <div className="glass-luxury-card p-5">
              <span className="text-xs font-mono text-slate-400 block mb-1">Study Hours Logged</span>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-blue-400">{data?.library?.stats.readingHoursLogged || 48}h</span>
                <span className="text-xs text-slate-400">This Month</span>
              </div>
              <span className="text-[11px] text-blue-300 mt-1 block">24x7 Digital Hub Access</span>
            </div>
          </div>

          {/* Active Borrowed Books */}
          <div className="glass-panel p-6">
            <h3 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-purple-400" />
              My Currently Issued Physical Books
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {data?.library?.issued.map((book) => (
                <div key={book.id} className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30">
                        {book.accessionNo}
                      </span>
                      <span className="text-xs font-mono text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {book.status}
                      </span>
                    </div>

                    <h4 className="text-sm font-bold text-white mb-1">{book.bookTitle}</h4>
                    <p className="text-xs text-slate-400 mb-3">{book.author}</p>
                  </div>

                  <div className="pt-3 border-t border-white/5 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-mono text-slate-400 block">Due Date</span>
                      <span className="text-xs font-mono font-bold text-orange-400">{book.dueDate}</span>
                    </div>

                    <button
                      onClick={() => handleRenewBook(book.id)}
                      disabled={renewingId === book.id}
                      className="btn-glass-secondary px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5"
                    >
                      {renewingId === book.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="w-3.5 h-3.5 text-purple-400" />
                      )}
                      <span>Renew 14 Days</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Central Catalog Search & Shelf Locator */}
          <div className="glass-panel p-6 space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Search className="w-4 h-4 text-purple-400" />
                  Central University Library Catalog
                </h3>
                <p className="text-xs text-slate-400">
                  Search textbooks, research reference volumes, and inspect real-time physical stack & shelf coordinates
                </p>
              </div>

              {/* Search Bar */}
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search title, author, or code..."
                  value={libraryQuery}
                  onChange={(e) => setLibraryQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl bg-black/40 border border-white/10 text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
                />
              </div>
            </div>

            {/* Category Filter Chips */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {['all', 'Computer Science', 'Systems', 'Networks', 'Databases', 'Theoretical CS', 'AI'].map((cat) => (
                <button
                  key={cat}
                  onClick={() => setLibraryCategory(cat)}
                  className={`chip-filter text-xs ${libraryCategory === cat ? 'active' : ''}`}
                >
                  {cat === 'all' ? 'All Subjects' : cat}
                </button>
              ))}
            </div>

            {/* Catalog Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              {filteredBooks.map((book) => (
                <div key={book.id} className="glass-luxury-card p-5 flex flex-col justify-between group">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-400 border border-white/10">
                        {book.courseCode} · {book.category}
                      </span>
                      <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full ${
                        book.availableCopies > 0 
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30' 
                          : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                      }`}>
                        {book.availableCopies > 0 ? `${book.availableCopies} Available` : 'All Issued'}
                      </span>
                    </div>

                    <h4 className="text-sm font-bold text-white group-hover:text-purple-300 transition-colors mb-1">
                      {book.title}
                    </h4>
                    <p className="text-xs text-slate-400 mb-3">{book.authors}</p>

                    <div className="space-y-1.5 text-xs text-slate-300 p-3 rounded-xl bg-black/30 border border-white/5">
                      <div className="flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5 text-purple-400 flex-shrink-0" />
                        <span>Shelf Location: <strong className="text-white">{book.rack}</strong></span>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400">
                        <span>Call No: {book.callNo}</span>
                        <span>·</span>
                        <span>ISBN: {book.isbn}</span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 mt-4 border-t border-white/5 flex items-center justify-between">
                    <span className="text-[11px] font-mono text-slate-400">
                      Total Copies: {book.totalCopies}
                    </span>

                    <button
                      onClick={() => handleReserveBook(book)}
                      disabled={reservingBookId === book.id || book.availableCopies === 0}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-all ${
                        book.availableCopies > 0 
                          ? 'bg-purple-600 hover:bg-purple-500 text-white shadow-md shadow-purple-600/20' 
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {reservingBookId === book.id ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <BookmarkCheck className="w-3 h-3" />
                      )}
                      <span>{book.availableCopies > 0 ? 'Place Hold / Reserve' : 'Waitlist'}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : activeTab === 'fees' ? (
        /* MODULE 5: FEES & DUES CLEARANCE */
        <div className="space-y-6">
          {/* Outstanding Balance Banner */}
          <div className="glass-luxury-card p-6 border-emerald-500/30 bg-emerald-950/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span className="text-xs font-mono font-bold text-emerald-300 uppercase tracking-wider">
                  Official Clearance Certificate Issued
                </span>
              </div>
              <h2 className="text-xl font-bold text-white">No Outstanding University Dues</h2>
              <p className="text-xs text-slate-400">
                Tuition, examination, hostel & laboratory infrastructure fees for Academic Year {data?.fees.academicYear} are fully settled.
              </p>
            </div>

            <div className="text-right">
              <span className="text-xs font-mono text-slate-400 block">Total Due Amount</span>
              <span className="text-3xl font-black text-emerald-400 font-mono">₹0.00</span>
            </div>
          </div>

          {/* Fee Heads Breakdown Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="glass-luxury-card p-5">
              <span className="text-xs font-mono text-slate-400 block mb-1">Semester 5 Tuition</span>
              <div className="text-2xl font-bold text-white font-mono mb-2">₹{data?.fees.tuitionFee.amount.toLocaleString()}</div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-emerald-400 font-mono font-semibold">✓ Paid Online</span>
                <button
                  onClick={() => handleDownloadReceipt(data!.fees.tuitionFee.receiptNo, 'Semester 5 Tuition', `₹${data!.fees.tuitionFee.amount}`)}
                  className="text-purple-400 hover:text-purple-300 flex items-center gap-1 font-mono transition-colors"
                >
                  <Download className="w-3 h-3" /> Receipt
                </button>
              </div>
            </div>

            <div className="glass-luxury-card p-5">
              <span className="text-xs font-mono text-slate-400 block mb-1">Exam & Degree Card Fee</span>
              <div className="text-2xl font-bold text-white font-mono mb-2">₹{data?.fees.examFee.amount.toLocaleString()}</div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-emerald-400 font-mono font-semibold">✓ Paid Online</span>
                <button
                  onClick={() => handleDownloadReceipt(data!.fees.examFee.receiptNo, 'Exam Fee', `₹${data!.fees.examFee.amount}`)}
                  className="text-purple-400 hover:text-purple-300 flex items-center gap-1 font-mono transition-colors"
                >
                  <Download className="w-3 h-3" /> Receipt
                </button>
              </div>
            </div>

            <div className="glass-luxury-card p-5">
              <span className="text-xs font-mono text-slate-400 block mb-1">Hostel & Mess Dues</span>
              <div className="text-2xl font-bold text-white font-mono mb-2">₹{data?.fees.hostelFee.amount.toLocaleString()}</div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-emerald-400 font-mono font-semibold">✓ Paid Online</span>
                <button
                  onClick={() => handleDownloadReceipt(data!.fees.hostelFee.receiptNo, 'Hostel Fee', `₹${data!.fees.hostelFee.amount}`)}
                  className="text-purple-400 hover:text-purple-300 flex items-center gap-1 font-mono transition-colors"
                >
                  <Download className="w-3 h-3" /> Receipt
                </button>
              </div>
            </div>

            <div className="glass-luxury-card p-5">
              <span className="text-xs font-mono text-slate-400 block mb-1">Library Clearance</span>
              <div className="text-2xl font-bold text-emerald-400 font-mono mb-2">₹0.00</div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-emerald-400 font-mono font-semibold">✓ Zero Overdues</span>
                <span className="text-slate-400 font-mono text-[10px]">No Dues Verified</span>
              </div>
            </div>
          </div>

          {/* Payment History Table */}
          <div className="glass-panel p-6">
            <h3 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
              <Receipt className="w-4 h-4 text-purple-400" />
              University Transaction Audit Ledger
            </h3>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Fee Description</th>
                    <th>Amount</th>
                    <th>Payment Method</th>
                    <th className="text-right">Transaction Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data?.fees.transactions.map((tx) => (
                    <tr key={tx.id}>
                      <td className="font-mono text-xs text-slate-400">{tx.date}</td>
                      <td className="font-semibold text-white">{tx.desc}</td>
                      <td className="font-mono font-bold text-white">{tx.amount}</td>
                      <td className="text-xs text-slate-400 font-mono">{tx.method}</td>
                      <td className="text-right">
                        <span className="text-[10px] font-mono font-bold px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                          {tx.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        /* MODULE 6: NOTICES & CIRCULARS */
        <div className="space-y-4">
          {/* Category Filter Chips */}
          <div className="glass-panel p-4 flex items-center gap-2 overflow-x-auto">
            <span className="text-xs font-mono text-slate-400 mr-2 uppercase">Filter By:</span>
            {['all', 'urgent', 'exam', 'placement', 'academic', 'holiday'].map((cat) => (
              <button
                key={cat}
                onClick={() => setNoticeFilter(cat)}
                className={`chip-filter text-xs capitalize ${noticeFilter === cat ? 'active' : ''}`}
              >
                {cat === 'all' ? 'All Notices' : cat}
              </button>
            ))}
          </div>

          {/* Notices Stream */}
          <div className="space-y-3">
            {data?.notices
              .filter(n => {
                if (noticeFilter === 'all') return true;
                if (noticeFilter === 'urgent') return n.urgent;
                return n.category === noticeFilter;
              })
              .map((notice) => (
                <div key={notice.id} className="glass-luxury-card p-5 rounded-2xl relative">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      {notice.urgent && (
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/40 uppercase animate-pulse">
                          Urgent Notice
                        </span>
                      )}
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-white/10 uppercase">
                        {notice.category}
                      </span>
                      <span className="text-xs font-mono text-slate-400">
                        {notice.date}
                      </span>
                    </div>

                    <span className="text-[11px] font-mono text-purple-300">
                      🏛️ {notice.department}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-white mb-2 leading-snug">
                    {notice.title}
                  </h3>

                  <p className="text-xs text-slate-300 leading-relaxed">
                    {notice.summary}
                  </p>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
