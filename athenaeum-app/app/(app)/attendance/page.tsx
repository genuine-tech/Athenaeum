'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  CalendarCheck, 
  AlertTriangle, 
  CheckCircle2, 
  Clock, 
  HelpCircle, 
  Sparkles, 
  ArrowRight, 
  UserCheck, 
  UserX, 
  RotateCcw, 
  Loader2, 
  Sliders, 
  ChevronRight,
  BookOpen,
  Calendar,
  Save,
  Check
} from 'lucide-react';
import Link from 'next/link';
import { useAuth } from '@/components/providers/AuthProvider';

interface SubjectAttendance {
  id: string;
  name: string;
  code: string;
  attended: number;
  total: number;
  percentage: number;
  safeBunks: number;
  requiredClasses: number;
  status: 'safe' | 'warning' | 'critical';
}

interface AttendanceData {
  overallPercentage: number;
  totalAttended: number;
  totalConducted: number;
  totalAbsent: number;
  subjects: SubjectAttendance[];
  recentLogs: {
    id: string;
    date: string;
    slot: string;
    subject: string;
    status: string;
    room: string;
  }[];
  enrolledStudents: {
    id: string;
    roll_no: string;
    name: string;
    attendance: string;
  }[];
}

export default function AttendancePage() {
  const { user, profile, switchRole } = useAuth();
  const [data, setData] = useState<AttendanceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'student' | 'faculty'>('student');
  
  // Simulator State
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');
  const [simulatedMissed, setSimulatedMissed] = useState<number>(1);
  
  // Faculty Roll-call State
  const [facultySubject, setFacultySubject] = useState<string>('Design & Analysis of Algorithms');
  const [facultyDate, setFacultyDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [facultySlot, setFacultySlot] = useState<string>('09:00 - 10:00');
  const [rollCall, setRollCall] = useState<Record<string, 'present' | 'absent' | 'late'>>({});
  const [submittingRollCall, setSubmittingRollCall] = useState(false);
  const [rollCallSuccess, setRollCallSuccess] = useState(false);

  useEffect(() => {
    fetchAttendance();
  }, []);

  const fetchAttendance = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/attendance');
      const json = await res.json();
      if (res.ok) {
        setData(json);
        if (json.subjects && json.subjects.length > 0) {
          setSelectedSubjectId(json.subjects[0].id);
        }
        // Initialize faculty roll-call
        const initialRoll: Record<string, 'present' | 'absent' | 'late'> = {};
        (json.enrolledStudents || []).forEach((s: any) => {
          initialRoll[s.id] = 'present';
        });
        setRollCall(initialRoll);
      }
    } catch (err) {
      console.error('Attendance fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const selectedSubject = data?.subjects.find(s => s.id === selectedSubjectId) || data?.subjects[0];

  // Simulator math
  const simAttended = selectedSubject?.attended || 0;
  const simTotal = (selectedSubject?.total || 0) + simulatedMissed;
  const simulatedPercentage = Math.round((simAttended / simTotal) * 1000) / 10;
  const willDropBelow = simulatedPercentage < 75;

  const handleRollCallChange = (studentId: string, status: 'present' | 'absent' | 'late') => {
    setRollCall(prev => ({ ...prev, [studentId]: status }));
  };

  const handleMarkAll = (status: 'present' | 'absent') => {
    if (!data?.enrolledStudents) return;
    const updated: Record<string, 'present' | 'absent' | 'late'> = {};
    data.enrolledStudents.forEach(s => {
      updated[s.id] = status;
    });
    setRollCall(updated);
  };

  const submitFacultyAttendance = async () => {
    setSubmittingRollCall(true);
    setRollCallSuccess(false);
    try {
      const records = Object.entries(rollCall).map(([studentId, status]) => ({
        student_id: studentId,
        status,
      }));

      const res = await fetch('/api/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject_name: facultySubject,
          lecture_date: facultyDate,
          slot_time: facultySlot,
          records,
          marked_by: user?.id,
        }),
      });

      if (res.ok) {
        setRollCallSuccess(true);
        setTimeout(() => setRollCallSuccess(false), 3000);
      }
    } catch (err) {
      console.error('Rollcall submission error:', err);
    } finally {
      setSubmittingRollCall(false);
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
              background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
              boxShadow: '0 4px 16px rgba(16, 185, 129, 0.4)',
            }}
          >
            <CalendarCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
              Academic Attendance Intelligence
              <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                75% Statutory Tracker
              </span>
            </h1>
            <p className="text-xs text-slate-400">
              Real-time attendance radar, predictive bunk calculator, and automated roll-call register
            </p>
          </div>
        </div>

        {/* Perspective Mode Switcher */}
        <div className="flex items-center p-1 rounded-2xl bg-slate-900/80 border border-white/10">
          <button
            onClick={() => setActiveTab('student')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-xl transition-all ${
              activeTab === 'student'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Student Radar
          </button>
          <button
            onClick={() => {
              setActiveTab('faculty');
              if (profile?.role !== 'faculty') {
                switchRole('faculty');
              }
            }}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-xl transition-all ${
              activeTab === 'faculty'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Faculty Roll-Call
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-emerald-400 animate-spin mb-2" />
          <span className="text-xs font-mono text-slate-400">Analyzing semester attendance records...</span>
        </div>
      ) : activeTab === 'student' ? (
        <>
          {/* Top KPI Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Overall Percentage Card */}
            <div className="glass-luxury-card p-5 relative overflow-hidden">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-mono uppercase tracking-wider">Overall Attendance</span>
                <CalendarCheck className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="flex items-baseline gap-2">
                <span className={`text-3xl font-extrabold ${
                  (data?.overallPercentage || 0) >= 75 ? 'text-emerald-400' : 'text-rose-400'
                }`}>
                  {data?.overallPercentage}%
                </span>
                <span className="text-xs font-mono text-slate-400">
                  / 75% min
                </span>
              </div>
              <div className="mt-2 text-[11px] text-slate-400 flex items-center gap-1.5">
                {(data?.overallPercentage || 0) >= 75 ? (
                  <span className="text-emerald-400 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Exam Criteria Cleared
                  </span>
                ) : (
                  <span className="text-rose-400 font-semibold flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" /> Shortage Warning
                  </span>
                )}
              </div>
            </div>

            {/* Total Lectures Attended */}
            <div className="glass-luxury-card p-5">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-mono uppercase tracking-wider">Lectures Attended</span>
                <UserCheck className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="text-3xl font-extrabold text-white mb-1">
                {data?.totalAttended}
              </div>
              <div className="text-[11px] text-slate-400">
                Verified class attendance slots
              </div>
            </div>

            {/* Total Classes Missed */}
            <div className="glass-luxury-card p-5">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-mono uppercase tracking-wider">Leaves / Missed</span>
                <UserX className="w-4 h-4 text-amber-400" />
              </div>
              <div className="text-3xl font-extrabold text-amber-400 mb-1">
                {data?.totalAbsent}
              </div>
              <div className="text-[11px] text-slate-400">
                Absences recorded across all courses
              </div>
            </div>

            {/* Total Lectures Conducted */}
            <div className="glass-luxury-card p-5">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-mono uppercase tracking-wider">Total Conducted</span>
                <Clock className="w-4 h-4 text-blue-400" />
              </div>
              <div className="text-3xl font-extrabold text-white mb-1">
                {data?.totalConducted}
              </div>
              <div className="text-[11px] text-slate-400">
                Academic hours held this semester
              </div>
            </div>
          </div>

          {/* Interactive Safe Leaves & Bunk Calculator */}
          <div className="glass-panel p-6 sm:p-7 border border-emerald-500/20 bg-gradient-to-r from-emerald-950/20 via-slate-900/40 to-slate-900/60">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
              <div>
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <Sliders className="w-5 h-5 text-emerald-400" />
                  Predictive Bunk Calculator & Leaves Simulator
                </h2>
                <p className="text-xs text-slate-400">
                  Calculate how many lectures you can safely skip without dipping below the mandatory 75% university policy.
                </p>
              </div>

              {/* Subject Selector */}
              <div className="relative min-w-[240px]">
                <select
                  value={selectedSubjectId}
                  onChange={(e) => setSelectedSubjectId(e.target.value)}
                  className="glass-select text-xs pr-8"
                >
                  {data?.subjects.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.code}: {s.name} ({s.percentage}%)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {selectedSubject && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-center">
                {/* Current Status Box */}
                <div className="p-4 rounded-2xl bg-black/40 border border-white/10 space-y-2">
                  <div className="text-xs font-mono text-slate-400 uppercase">Selected Subject Status</div>
                  <div className="text-sm font-bold text-white">{selectedSubject.name}</div>
                  <div className="flex items-center justify-between text-xs text-slate-300 pt-1">
                    <span>Present: <strong>{selectedSubject.attended}/{selectedSubject.total}</strong></span>
                    <span className={`font-mono font-bold ${
                      selectedSubject.percentage >= 75 ? 'text-emerald-400' : 'text-rose-400'
                    }`}>
                      {selectedSubject.percentage}%
                    </span>
                  </div>

                  <div className="pt-2 border-t border-white/10">
                    {selectedSubject.percentage >= 75 ? (
                      <div className="text-xs text-emerald-300 font-semibold flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        You can safely bunk <strong>{selectedSubject.safeBunks}</strong> lecture(s).
                      </div>
                    ) : (
                      <div className="text-xs text-rose-300 font-semibold flex items-center gap-1.5">
                        <AlertTriangle className="w-4 h-4 text-rose-400" />
                        Shortage! Attend next <strong>{selectedSubject.requiredClasses}</strong> consecutive classes.
                      </div>
                    )}
                  </div>
                </div>

                {/* Simulator Slider */}
                <div className="p-4 rounded-2xl bg-black/40 border border-white/10 space-y-3">
                  <div className="flex items-center justify-between text-xs font-mono text-slate-400">
                    <span>Simulate Skipping Next Lectures:</span>
                    <span className="font-bold text-white text-sm">+{simulatedMissed} Class(es)</span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="10"
                    value={simulatedMissed}
                    onChange={(e) => setSimulatedMissed(Number(e.target.value))}
                    className="w-full accent-emerald-500 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] font-mono text-slate-500">
                    <span>1 class</span>
                    <span>5 classes</span>
                    <span>10 classes</span>
                  </div>
                </div>

                {/* Outcome Prediction */}
                <div className={`p-4 rounded-2xl border ${
                  willDropBelow 
                    ? 'bg-rose-500/10 border-rose-500/30' 
                    : 'bg-emerald-500/10 border-emerald-500/30'
                } space-y-2`}>
                  <div className="text-xs font-mono uppercase text-slate-400">Predicted Outcome</div>
                  <div className="flex items-baseline gap-2">
                    <span className={`text-2xl font-extrabold ${
                      willDropBelow ? 'text-rose-400' : 'text-emerald-400'
                    }`}>
                      {simulatedPercentage}%
                    </span>
                    <span className="text-xs text-slate-400">after {simulatedMissed} absence(s)</span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {willDropBelow ? (
                      <span className="text-rose-300">
                        ⚠️ <strong>DANGER:</strong> Skipping {simulatedMissed} class(es) will drop your attendance below 75% and risk exam detention.
                      </span>
                    ) : (
                      <span className="text-emerald-300">
                        ✅ <strong>SAFE:</strong> You will remain above the statutory 75% threshold even after missing {simulatedMissed} class(es).
                      </span>
                    )}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Subject-Wise Attendance Breakdown Cards */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Calendar className="w-4 h-4 text-emerald-400" />
                Course-by-Course Attendance Status
              </h3>
              <span className="text-xs text-slate-400 font-mono">Current Semester 5</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {data?.subjects.map((sub) => (
                <div key={sub.id} className="glass-luxury-card p-5 flex flex-col justify-between group">
                  <div>
                    {/* Header */}
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div>
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-white/10 uppercase">
                          {sub.code}
                        </span>
                        <h4 className="font-bold text-sm text-white mt-1.5 group-hover:text-emerald-400 transition-colors">
                          {sub.name}
                        </h4>
                      </div>
                      <span className={`text-xs font-mono font-extrabold px-2.5 py-1 rounded-full border ${
                        sub.percentage >= 75 
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' 
                          : sub.percentage >= 65 
                          ? 'bg-amber-500/20 text-amber-300 border-amber-500/30' 
                          : 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                      }`}>
                        {sub.percentage}%
                      </span>
                    </div>

                    {/* Progress Bar with 75% Indicator */}
                    <div className="relative pt-3 pb-1">
                      <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                        <div 
                          className={`h-full rounded-full transition-all ${
                            sub.percentage >= 75 
                              ? 'bg-emerald-500' 
                              : sub.percentage >= 65 
                              ? 'bg-amber-500' 
                              : 'bg-rose-500'
                          }`}
                          style={{ width: `${Math.min(100, sub.percentage)}%` }}
                        />
                      </div>
                      {/* 75% tick marker */}
                      <div className="absolute top-2 left-[75%] h-4 w-0.5 bg-white/40 -translate-x-1/2" title="75% Statutory Limit" />
                    </div>

                    {/* Attended vs Total */}
                    <div className="flex items-center justify-between text-xs text-slate-400 mt-2">
                      <span>Attended: <strong className="text-white">{sub.attended}</strong> / {sub.total} classes</span>
                      <span className="text-[10px] font-mono text-slate-500">75% Target</span>
                    </div>
                  </div>

                  {/* Footer Action Chips */}
                  <div className="pt-4 mt-3 border-t border-white/5 flex items-center justify-between">
                    {sub.percentage >= 75 ? (
                      <span className="text-[11px] font-mono text-emerald-400 font-semibold flex items-center gap-1">
                        ✓ {sub.safeBunks} safe bunk(s)
                      </span>
                    ) : (
                      <span className="text-[11px] font-mono text-rose-400 font-semibold flex items-center gap-1">
                        ⚠ +{sub.requiredClasses} classes needed
                      </span>
                    )}

                    <Link
                      href={`/browse?search=${encodeURIComponent(sub.name)}`}
                      className="text-[11px] text-slate-400 hover:text-emerald-400 transition-colors flex items-center gap-1"
                    >
                      <BookOpen className="w-3 h-3" />
                      Notes
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Daily Roll-Call Activity Log */}
          <div className="glass-panel p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Clock className="w-4 h-4 text-emerald-400" />
                Recent Lecture Attendance Logs
              </h3>
              <span className="text-xs text-slate-400 font-mono">Real-Time Ingestion</span>
            </div>

            <div className="overflow-x-auto">
              <table className="academic-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Lecture Slot</th>
                    <th>Course</th>
                    <th>Classroom</th>
                    <th className="text-right">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data?.recentLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="font-mono text-slate-300">
                        {log.date}
                      </td>
                      <td className="font-mono text-xs text-slate-400">
                        {log.slot}
                      </td>
                      <td className="font-semibold text-white">
                        {log.subject}
                      </td>
                      <td className="text-slate-400 font-mono text-xs">
                        {log.room}
                      </td>
                      <td className="text-right">
                        <span className={`text-[10px] font-mono font-bold px-2.5 py-1 rounded-full uppercase tracking-wider ${
                          log.status === 'present'
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                        }`}>
                          {log.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        /* Faculty Roll-Call Register Mode */
        <div className="glass-panel p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-emerald-400" />
                Faculty Lecture Roll-Call Register
              </h2>
              <p className="text-xs text-slate-400">
                Mark student attendance for current lecture. Automatically updates student percentages and statutory warnings.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleMarkAll('present')}
                className="btn-glass-secondary px-3 py-1.5 text-xs font-semibold text-emerald-400"
              >
                Mark All Present
              </button>
              <button
                type="button"
                onClick={() => handleMarkAll('absent')}
                className="btn-glass-secondary px-3 py-1.5 text-xs font-semibold text-rose-400"
              >
                Mark All Absent
              </button>
            </div>
          </div>

          {/* Session Parameters */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="text-xs font-mono uppercase text-slate-400 block mb-1.5">
                Course / Subject
              </label>
              <select
                value={facultySubject}
                onChange={(e) => setFacultySubject(e.target.value)}
                className="glass-select text-xs"
              >
                <option>Design & Analysis of Algorithms (CS501)</option>
                <option>Database Management Systems (CS502)</option>
                <option>Operating Systems & Architecture (CS503)</option>
                <option>Computer Networks & Security (CS504)</option>
                <option>Theory of Computation (CS505)</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-mono uppercase text-slate-400 block mb-1.5">
                Lecture Date
              </label>
              <input
                type="date"
                value={facultyDate}
                onChange={(e) => setFacultyDate(e.target.value)}
                className="glass-input text-xs"
              />
            </div>

            <div>
              <label className="text-xs font-mono uppercase text-slate-400 block mb-1.5">
                Slot Time
              </label>
              <select
                value={facultySlot}
                onChange={(e) => setFacultySlot(e.target.value)}
                className="glass-select text-xs"
              >
                <option>09:00 - 10:00 (Period 1)</option>
                <option>10:15 - 11:15 (Period 2)</option>
                <option>11:30 - 12:30 (Period 3)</option>
                <option>14:00 - 16:00 (Lab Session)</option>
              </select>
            </div>
          </div>

          {/* Student Roll Table */}
          <div className="overflow-x-auto">
            <table className="academic-table">
              <thead>
                <tr>
                  <th>Roll No</th>
                  <th>Student Name</th>
                  <th>Current Attendance</th>
                  <th className="text-right">Attendance Action</th>
                </tr>
              </thead>
              <tbody>
                {data?.enrolledStudents.map((std) => {
                  const currentStatus = rollCall[std.id] || 'present';
                  return (
                    <tr key={std.id}>
                      <td className="font-mono text-xs text-slate-300">
                        {std.roll_no}
                      </td>
                      <td className="font-semibold text-white">
                        {std.name}
                      </td>
                      <td>
                        <span className="font-mono text-xs text-slate-300">
                          {std.attendance}
                        </span>
                      </td>
                      <td className="text-right">
                        <div className="inline-flex items-center p-1 rounded-xl bg-black/40 border border-white/10 gap-1">
                          <button
                            type="button"
                            onClick={() => handleRollCallChange(std.id, 'present')}
                            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                              currentStatus === 'present'
                                ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/40'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            P
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRollCallChange(std.id, 'absent')}
                            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                              currentStatus === 'absent'
                                ? 'bg-rose-600 text-white shadow-sm shadow-rose-600/40'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            A
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRollCallChange(std.id, 'late')}
                            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                              currentStatus === 'late'
                                ? 'bg-amber-600 text-white shadow-sm shadow-amber-600/40'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            L
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Submission Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-white/10">
            {rollCallSuccess ? (
              <div className="text-xs text-emerald-400 font-semibold flex items-center gap-1.5">
                <Check className="w-4 h-4" /> Attendance saved and synchronised with university database!
              </div>
            ) : (
              <span className="text-xs text-slate-400">
                Total {data?.enrolledStudents.length || 0} students recorded for this session.
              </span>
            )}

            <button
              onClick={submitFacultyAttendance}
              disabled={submittingRollCall}
              className="btn-glass-primary px-6 py-2.5 text-xs font-bold flex items-center gap-2 disabled:opacity-50"
            >
              {submittingRollCall ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              Submit Attendance Register
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
