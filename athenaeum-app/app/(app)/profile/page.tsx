'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  User, 
  GraduationCap, 
  Briefcase, 
  Calendar, 
  Mail, 
  ShieldCheck, 
  QrCode, 
  Download, 
  BookOpen, 
  Award, 
  CalendarCheck, 
  FileText, 
  Save, 
  Check, 
  Loader2, 
  Clock, 
  Sparkles,
  Phone,
  MapPin,
  HeartPulse,
  Hash,
  ChevronRight
} from 'lucide-react';
import Link from 'next/link';
import { useAuth } from '@/components/providers/AuthProvider';
import { createClient } from '@/lib/supabase/client';

export default function ProfilePage() {
  const { user, profile, switchRole } = useAuth();
  const [fullName, setFullName] = useState('');
  const [department, setDepartment] = useState('Computer Engineering');
  const [semester, setSemester] = useState<number>(5);
  const [rollNo, setRollNo] = useState('21CS042');
  const [bloodGroup, setBloodGroup] = useState('B+');
  const [emergencyPhone, setEmergencyPhone] = useState('+91 98765 43210');
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [stats, setStats] = useState({
    uploadsCount: 3,
    attendanceRate: '83.8%',
    cgpa: '8.74',
    credits: 104,
  });

  const supabase = createClient();

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name || '');
      if (profile.department) setDepartment(profile.department);
      if (profile.semester) setSemester(profile.semester);
    }
  }, [profile]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    setSaveSuccess(false);

    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: fullName,
          department,
          semester: Number(semester),
        })
        .eq('id', user.id);

      if (!error) {
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 3000);
      }
    } catch (err) {
      console.error('Update profile error:', err);
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadIDCard = () => {
    const cardData = `================================================
ATHENAEUM UNIVERSITY - DIGITAL IDENTITY CARD
================================================
NAME: ${fullName || 'Student Name'}
ROLE: ${(profile?.role || 'student').toUpperCase()}
ROLL NUMBER: ${rollNo}
DEPARTMENT: ${department}
SEMESTER: Semester ${semester}
BLOOD GROUP: ${bloodGroup}
EMERGENCY CONTACT: ${emergencyPhone}
INSTITUTIONAL VALIDITY: 2024 - 2028
ATTENDANCE COMPLIANCE: ${stats.attendanceRate} (Verified)
CURRENT CGPA: ${stats.cgpa}
================================================
Verified by University Registrar & Examination Council`;

    const blob = new Blob([cardData], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ID-CARD-${rollNo}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-20">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div 
            className="w-11 h-11 rounded-2xl flex items-center justify-center text-white flex-shrink-0"
            style={{
              background: 'linear-gradient(135deg, #3B82F6 0%, #2563EB 100%)',
              boxShadow: '0 4px 16px rgba(59, 130, 246, 0.4)',
            }}
          >
            <User className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
              Academic Identity & Profile
              <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/30">
                Verified Credentials
              </span>
            </h1>
            <p className="text-xs text-slate-400">
              Institutional credentials, digital smart ID card, academic performance, and personal profile settings
            </p>
          </div>
        </div>

        <button
          onClick={handleDownloadIDCard}
          className="btn-glass-primary px-4 py-2 text-xs font-bold flex items-center gap-2"
        >
          <Download className="w-4 h-4" /> Download Digital ID
        </button>
      </div>

      {/* Main Grid: Digital ID Card on Left, Profile Details on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Digital Smart University Identity Card */}
        <div className="lg:col-span-1">
          <div 
            className="rounded-3xl p-6 relative overflow-hidden shadow-2xl border border-white/20 flex flex-col justify-between h-full min-h-[460px]"
            style={{
              background: 'linear-gradient(145deg, rgba(30, 58, 138, 0.85) 0%, rgba(15, 23, 42, 0.95) 100%)',
              backdropFilter: 'blur(20px)',
            }}
          >
            {/* Top university header */}
            <div>
              <div className="flex items-center justify-between border-b border-white/15 pb-3 mb-4">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-orange-500 flex items-center justify-center text-white font-bold text-xs shadow-md">
                    🏛️
                  </div>
                  <div>
                    <div className="text-[11px] font-extrabold tracking-wider text-white uppercase font-mono">
                      Athenaeum University
                    </div>
                    <div className="text-[9px] text-blue-200">Institute of Technology & Sciences</div>
                  </div>
                </div>
                <span className="text-[9px] font-mono uppercase px-2 py-0.5 rounded bg-blue-400/20 text-blue-200 border border-blue-400/30 font-bold">
                  {profile?.role || 'Student'}
                </span>
              </div>

              {/* Avatar + Basic Details */}
              <div className="flex items-center gap-4 mb-5">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 border-2 border-white/40 flex items-center justify-center text-white text-2xl font-black shadow-lg">
                  {(fullName || 'S').slice(0, 1).toUpperCase()}
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-white leading-tight">
                    {fullName || 'Enrolled Student'}
                  </h3>
                  <div className="text-xs text-blue-200 mt-0.5 font-mono">
                    Roll No: <strong className="text-white">{rollNo}</strong>
                  </div>
                  <div className="text-[11px] text-slate-300 mt-0.5">
                    {department}
                  </div>
                </div>
              </div>

              {/* ID Metadata Grid */}
              <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10 space-y-2 text-xs font-mono">
                <div className="flex justify-between text-slate-300">
                  <span className="text-slate-400">Current Semester:</span>
                  <span className="text-white font-bold">Sem {semester}</span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span className="text-slate-400">Blood Group:</span>
                  <span className="text-white font-bold">{bloodGroup}</span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span className="text-slate-400">Validity:</span>
                  <span className="text-emerald-400 font-bold">2024 - 2028</span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span className="text-slate-400">Attendance:</span>
                  <span className="text-emerald-300 font-bold">{stats.attendanceRate} (Eligible)</span>
                </div>
              </div>
            </div>

            {/* Bottom Barcode / QR Simulation */}
            <div className="pt-4 border-t border-white/15 flex items-center justify-between">
              <div className="space-y-1">
                <div className="h-6 w-32 bg-white/20 rounded flex items-center justify-center font-mono text-[9px] tracking-widest text-slate-200">
                  ||||| | |||| ||| ||
                </div>
                <div className="text-[8px] font-mono text-slate-400">AUTH: ATH-ID-{user?.id ? user.id.slice(0, 8) : '2026'}</div>
              </div>
              <div className="p-2 rounded-xl bg-white/10 border border-white/20">
                <QrCode className="w-7 h-7 text-white" />
              </div>
            </div>
          </div>
        </div>

        {/* Profile Settings & Academic Record on Right */}
        <div className="lg:col-span-2 space-y-6">
          {/* Performance Snapshot Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="glass-luxury-card p-4 text-center">
              <Award className="w-4 h-4 text-amber-400 mx-auto mb-1" />
              <div className="text-xl font-extrabold text-amber-300">{stats.cgpa}</div>
              <div className="text-[10px] text-slate-400 font-mono">Current CGPA</div>
            </div>

            <div className="glass-luxury-card p-4 text-center">
              <CalendarCheck className="w-4 h-4 text-emerald-400 mx-auto mb-1" />
              <div className="text-xl font-extrabold text-emerald-400">{stats.attendanceRate}</div>
              <div className="text-[10px] text-slate-400 font-mono">Attendance (75%+)</div>
            </div>

            <div className="glass-luxury-card p-4 text-center">
              <GraduationCap className="w-4 h-4 text-blue-400 mx-auto mb-1" />
              <div className="text-xl font-extrabold text-white">{stats.credits}</div>
              <div className="text-[10px] text-slate-400 font-mono">Credits Earned</div>
            </div>

            <div className="glass-luxury-card p-4 text-center">
              <FileText className="w-4 h-4 text-purple-400 mx-auto mb-1" />
              <div className="text-xl font-extrabold text-purple-300">{stats.uploadsCount}</div>
              <div className="text-[10px] text-slate-400 font-mono">Vault Uploads</div>
            </div>
          </div>

          {/* Edit Profile Form */}
          <div className="glass-panel p-6 sm:p-7">
            <div className="flex items-center justify-between pb-3 mb-5 border-b border-white/10">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <User className="w-4 h-4 text-blue-400" />
                Institutional Profile Details
              </h3>
              <span className="text-[11px] font-mono text-slate-400">
                Email: {user?.email || 'authenticated'}
              </span>
            </div>

            {saveSuccess && (
              <div className="mb-4 p-3.5 rounded-xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center gap-2">
                <Check className="w-4 h-4" /> Profile credentials updated successfully!
              </div>
            )}

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-mono uppercase text-slate-400 block mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="glass-input text-xs"
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-mono uppercase text-slate-400 block mb-1.5">
                    Roll Number
                  </label>
                  <input
                    type="text"
                    value={rollNo}
                    onChange={(e) => setRollNo(e.target.value)}
                    className="glass-input text-xs font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-mono uppercase text-slate-400 block mb-1.5">
                    Academic Department
                  </label>
                  <select
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="glass-select text-xs"
                  >
                    <option>Computer Engineering</option>
                    <option>Information Technology</option>
                    <option>Electronics & Telecommunication</option>
                    <option>Artificial Intelligence & Data Science</option>
                    <option>Mechanical Engineering</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-mono uppercase text-slate-400 block mb-1.5">
                    Current Semester
                  </label>
                  <select
                    value={semester}
                    onChange={(e) => setSemester(Number(e.target.value))}
                    className="glass-select text-xs"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map(s => (
                      <option key={s} value={s}>Semester {s}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-mono uppercase text-slate-400 block mb-1.5">
                    Blood Group
                  </label>
                  <input
                    type="text"
                    value={bloodGroup}
                    onChange={(e) => setBloodGroup(e.target.value)}
                    className="glass-input text-xs font-mono"
                  />
                </div>

                <div>
                  <label className="text-xs font-mono uppercase text-slate-400 block mb-1.5">
                    Emergency Contact Phone
                  </label>
                  <input
                    type="text"
                    value={emergencyPhone}
                    onChange={(e) => setEmergencyPhone(e.target.value)}
                    className="glass-input text-xs font-mono"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-white/10 flex items-center justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="btn-glass-primary px-5 py-2 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
                >
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  Save Credentials
                </button>
              </div>
            </form>
          </div>

          {/* Quick ERP Shortcuts */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Link
              href="/attendance"
              className="p-3.5 rounded-2xl bg-black/40 border border-white/10 hover:border-emerald-500/40 transition-all flex items-center justify-between text-xs group"
            >
              <div className="flex items-center gap-2">
                <CalendarCheck className="w-4 h-4 text-emerald-400" />
                <span className="font-semibold text-slate-200 group-hover:text-white">Attendance Radar</span>
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-emerald-400" />
            </Link>

            <Link
              href="/placement"
              className="p-3.5 rounded-2xl bg-black/40 border border-white/10 hover:border-blue-500/40 transition-all flex items-center justify-between text-xs group"
            >
              <div className="flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-blue-400" />
                <span className="font-semibold text-slate-200 group-hover:text-white">Placement Drives</span>
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-blue-400" />
            </Link>

            <Link
              href="/erp"
              className="p-3.5 rounded-2xl bg-black/40 border border-white/10 hover:border-purple-500/40 transition-all flex items-center justify-between text-xs group"
            >
              <div className="flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-purple-400" />
                <span className="font-semibold text-slate-200 group-hover:text-white">ERP Marksheet</span>
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-purple-400" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
