'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { 
  Compass, 
  Home, 
  Search, 
  Upload, 
  MessageSquare, 
  ShieldCheck, 
  BarChart3, 
  Sparkles, 
  GraduationCap, 
  Briefcase, 
  Check, 
  Sun, 
  Moon, 
  LogOut, 
  Menu, 
  X,
  Cpu,
  CalendarCheck,
  LayoutDashboard,
  User
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '@/components/providers/AuthProvider';
import { useTheme } from '@/components/providers/ThemeProvider';

interface NavItem {
  path: string;
  name: string;
  badge?: string;
  icon: React.ComponentType<{ className?: string }>;
  facultyOnly?: boolean;
}

const navItems: NavItem[] = [
  { path: '/browse', name: 'Vault', icon: Search },
  { path: '/chat', name: 'Copilot', icon: MessageSquare },
  { path: '/attendance', name: 'Attendance', icon: CalendarCheck, badge: '75%' },
  { path: '/placement', name: 'Placements', icon: Briefcase },
  { path: '/erp', name: 'ERP Hub', icon: LayoutDashboard },
  { path: '/upload', name: 'Upload', icon: Upload },
  { path: '/moderation', name: 'Moderation', icon: ShieldCheck, facultyOnly: true, badge: 'Faculty' },
  { path: '/analytics', name: 'Analytics', icon: BarChart3, facultyOnly: true, badge: 'Radar' },
];

export default function TopNavbar() {
  const pathname = usePathname();
  const { user, profile, signOut, switchRole } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [switching, setSwitching] = useState(false);

  const currentRole = profile?.role || 'student';

  const handleRoleToggle = async (targetRole: 'student' | 'faculty') => {
    if (targetRole === currentRole || switching) return;
    setSwitching(true);
    await switchRole(targetRole);
    setSwitching(false);
  };

  return (
    <header 
      className="sticky top-0 z-50 w-full backdrop-blur-2xl transition-all duration-300"
      style={{
        background: isDark 
          ? 'rgba(10, 15, 29, 0.82)' 
          : 'rgba(255, 255, 255, 0.86)',
        borderBottom: isDark 
          ? '1px solid rgba(255, 255, 255, 0.1)' 
          : '1px solid rgba(203, 213, 225, 0.6)',
        boxShadow: isDark
          ? '0 8px 32px -4px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.08)'
          : '0 8px 24px -4px rgba(15, 23, 42, 0.06), inset 0 1px 0 rgba(255, 255, 255, 0.9)',
      }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3 sm:gap-4">
        
        {/* Brand & Home Link */}
        <div className="flex items-center gap-3 flex-shrink-0">
          <Link 
            href="/" 
            className="flex items-center gap-2.5 group transition-transform active:scale-95"
            title="Athenaeum Home"
          >
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center text-white transition-all duration-300 group-hover:scale-105 shadow-lg group-hover:shadow-orange-500/30"
              style={{
                background: 'linear-gradient(135deg, #EA580C 0%, #D97706 100%)',
                boxShadow: '0 4px 14px rgba(234, 88, 12, 0.4)',
              }}
            >
              <Compass className="w-5 h-5 text-white animate-pulse" />
            </div>
            <div className="flex flex-col">
              <div className="flex items-center gap-1.5">
                <span className="text-base font-black tracking-tight text-white group-hover:text-orange-400 transition-colors">
                  ATHENAEUM
                </span>
                <span className="text-[9px] font-mono font-bold px-1.5 py-0.2 rounded-full bg-orange-500/20 text-orange-300 border border-orange-500/30 hidden sm:inline-block">
                  v1.0
                </span>
              </div>
              <span className="text-[10px] font-mono text-slate-400 -mt-1 hidden sm:block">
                Academic Knowledge Network
              </span>
            </div>
          </Link>
        </div>

        {/* Center: Feature Navigation Tabs (Desktop) */}
        <nav className="hidden lg:flex items-center gap-1 p-1 rounded-2xl bg-white/[0.04] border border-white/10 shadow-inner">
          {navItems.map((item) => {
            const isActive = item.path === '/' 
              ? pathname === '/' 
              : pathname === item.path || pathname?.startsWith(item.path + '/');

            return (
              <Link
                key={item.path}
                href={item.path}
                className={`relative px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors duration-150 ${
                  isActive
                    ? 'text-white font-bold'
                    : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="active-nav-pill"
                    className="absolute inset-0 rounded-xl bg-gradient-to-r from-orange-500/25 to-amber-500/20 border border-orange-500/50 shadow-[0_0_16px_rgba(234,88,12,0.35)]"
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                  />
                )}
                <item.icon className={`relative z-10 w-3.5 h-3.5 ${isActive ? 'text-orange-400' : 'text-slate-400'}`} />
                <span className="relative z-10">{item.name}</span>
                {item.badge && (
                  <span className="relative z-10 text-[8px] font-mono uppercase px-1 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Right: Controls & Dual-Perspective Role Switcher */}
        <div className="flex items-center gap-2 sm:gap-3">

          {/* F-01 Segmented Dual-Perspective Switcher */}
          <div 
            className="relative flex items-center p-1 rounded-xl border shadow-inner overflow-hidden"
            style={{
              background: isDark ? 'rgba(15, 23, 42, 0.7)' : 'rgba(241, 245, 249, 0.8)',
              borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(203, 213, 225, 0.8)',
            }}
            title="F-01 Dual Perspective: Switch between Student and Faculty capabilities"
          >
            {/* Student Pill */}
            <button
              onClick={() => handleRoleToggle('student')}
              disabled={switching}
              className={`relative z-10 px-2.5 sm:px-3 py-1 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer ${
                currentRole === 'student'
                  ? 'text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {currentRole === 'student' && (
                <motion.div
                  layoutId="role-indicator"
                  className="absolute inset-0 rounded-lg bg-blue-600 shadow-md shadow-blue-600/40"
                  transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                />
              )}
              <GraduationCap className="relative z-10 w-3.5 h-3.5" />
              <span className="relative z-10 hidden sm:inline">Student</span>
            </button>

            {/* Faculty Pill */}
            <button
              onClick={() => handleRoleToggle('faculty')}
              disabled={switching}
              className={`relative z-10 px-2.5 sm:px-3 py-1 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer ${
                currentRole === 'faculty'
                  ? 'text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {currentRole === 'faculty' && (
                <motion.div
                  layoutId="role-indicator"
                  className="absolute inset-0 rounded-lg bg-gradient-to-r from-orange-600 to-amber-600 shadow-md shadow-orange-600/40"
                  transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                />
              )}
              <Briefcase className="relative z-10 w-3.5 h-3.5" />
              <span className="relative z-10 hidden sm:inline">Faculty</span>
            </button>
          </div>

          {/* Engine Status Indicator (XL Screen) */}
          <div 
            className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-[10px] font-mono text-slate-300"
            style={{
              background: 'rgba(15, 23, 42, 0.6)',
              borderColor: 'rgba(255, 255, 255, 0.1)',
            }}
            title="Google Gemini 2.5 Flash + Supabase pgvector 768"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Gemini 2.5</span>
            <span className="text-slate-500">•</span>
            <span className="text-orange-400 font-bold">768d</span>
          </div>

          {/* Theme Toggle Button */}
          <button
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="w-8 h-8 rounded-xl border flex items-center justify-center transition-all cursor-pointer overflow-hidden flex-shrink-0"
            style={{
              background: isDark ? 'rgba(30, 41, 59, 0.8)' : 'rgba(255, 255, 255, 0.9)',
              borderColor: isDark ? 'rgba(255, 255, 255, 0.15)' : 'rgba(203, 213, 225, 0.8)',
            }}
          >
            {isDark ? <Moon className="w-3.5 h-3.5 text-slate-300" /> : <Sun className="w-3.5 h-3.5 text-amber-500" />}
          </button>

          {/* User Profile & Signout or Auth CTA */}
          {user ? (
            <div className="flex items-center gap-1.5">
              <Link
                href="/profile"
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 transition-colors"
                title="Digital Student ID & Academic Profile"
              >
                <div className="w-5 h-5 rounded-full bg-blue-600 flex items-center justify-center text-[10px] font-bold text-white flex-shrink-0">
                  {(profile?.full_name || user.email || 'U').slice(0, 1).toUpperCase()}
                </div>
                <span className="hidden md:inline max-w-[100px] truncate">{profile?.full_name || 'Profile'}</span>
              </Link>
              <button
                onClick={() => signOut()}
                className="w-8 h-8 rounded-xl bg-white/5 hover:bg-red-500/20 border border-white/10 flex items-center justify-center text-slate-400 hover:text-red-400 transition-colors"
                title="Sign Out"
                aria-label="Sign Out"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <Link
              href="/auth"
              className="btn-glass-primary px-3 py-1.5 text-xs font-bold whitespace-nowrap"
            >
              Sign In
            </Link>
          )}

          {/* Mobile Hamburger Toggle */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden w-8 h-8 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-slate-300 hover:text-white"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>

        </div>
      </div>

      {/* Mobile Drawer Menu */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="lg:hidden border-t border-white/10 backdrop-blur-3xl overflow-hidden px-4 py-4 space-y-2"
            style={{ background: 'rgba(10, 15, 29, 0.95)' }}
          >
            <div className="grid grid-cols-2 gap-2 pb-2 border-b border-white/10">
              {navItems.map((item) => (
                <Link
                  key={item.path}
                  href={item.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-2 p-2.5 rounded-xl text-xs font-semibold ${
                    pathname === item.path
                      ? 'bg-orange-500/20 text-orange-300 border border-orange-500/40'
                      : 'bg-white/[0.03] text-slate-300 hover:bg-white/[0.08]'
                  }`}
                >
                  <item.icon className="w-4 h-4 text-orange-400" />
                  <span>{item.name}</span>
                </Link>
              ))}
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-slate-400 font-mono">Role:</span>
              <div className="flex items-center gap-1.5 p-1 rounded-xl bg-white/5 border border-white/10">
                <button
                  onClick={() => handleRoleToggle('student')}
                  disabled={switching}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                    currentRole === 'student'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-400'
                  }`}
                >
                  Student
                </button>
                <button
                  onClick={() => handleRoleToggle('faculty')}
                  disabled={switching}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                    currentRole === 'faculty'
                      ? 'bg-gradient-to-r from-orange-600 to-amber-600 text-white shadow-sm'
                      : 'text-slate-400'
                  }`}
                >
                  Faculty
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1 border-t border-white/5 text-[11px] font-mono text-slate-400">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                Gemini 2.5 Flash
              </span>
              <span className="text-orange-400">pgvector 768d</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
