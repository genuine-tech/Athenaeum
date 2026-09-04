'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Boxes, Mail, Lock, User, GraduationCap, BookOpen, Eye, EyeOff } from 'lucide-react';
import KineticGrid from '@/components/ui/KineticGrid';
import AmbientBackground from '@/components/ui/AmbientBackground';
import { useAuth } from '@/components/providers/AuthProvider';

export default function AuthPage() {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<'student' | 'faculty'>('student');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const { signIn, signUp } = useAuth();
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);
    setLoading(true);

    try {
      if (isSignUp) {
        if (!fullName.trim()) {
          setError('Please enter your full name');
          setLoading(false);
          return;
        }
        const result = await signUp(email, password, fullName, role);
        if (result.error) {
          setError(result.error);
        } else if ((result as any).needsConfirmation) {
          setSuccessMessage('🎉 Account registered! You can now sign in with your credentials.');
          setIsSignUp(false);
        } else {
          router.push('/browse');
        }
      } else {
        const result = await signIn(email, password);
        if (result.error) {
          setError(result.error);
        } else {
          router.push('/browse');
        }
      }
    } catch {
      setError('An unexpected error occurred');
    }
    
    setLoading(false);
  };

  return (
    <div className="relative min-h-screen overflow-hidden">
      <KineticGrid />
      <AmbientBackground />
      
      <div className="relative z-10 flex items-center justify-center min-h-screen px-6">
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="glass-panel p-8 sm:p-10 w-full max-w-md"
        >
          {/* Logo + Title */}
          <div className="text-center mb-8">
            <div
              className="w-14 h-14 rounded-2xl mx-auto mb-4 flex items-center justify-center"
              style={{
                background: 'linear-gradient(135deg, #EA580C 0%, #D97706 100%)',
                boxShadow: '0 8px 24px rgba(234,88,12,0.4)',
              }}
            >
              <Boxes className="w-7 h-7 text-white" />
            </div>
            <h1 className="text-2xl font-bold mb-1">
              {isSignUp ? 'Create Account' : 'Welcome Back'}
            </h1>
            <p className="text-sm text-slate-400">
              {isSignUp ? 'Join your college\'s knowledge brain' : 'Sign in to Athenaeum'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Full Name (sign up only) */}
            {isSignUp && (
              <div>
                <label className="text-xs font-mono font-bold text-slate-400 uppercase tracking-wider mb-1.5 block">
                  Full Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your full name"
                    className="glass-input pl-10"
                    required
                  />
                </div>
              </div>
            )}

            {/* Email */}
            <div>
              <label className="text-xs font-mono font-bold text-slate-400 uppercase tracking-wider mb-1.5 block">
                Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@college.edu"
                  className="glass-input pl-10"
                  required
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="text-xs font-mono font-bold text-slate-400 uppercase tracking-wider mb-1.5 block">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="glass-input pl-10 pr-10"
                  required
                  minLength={6}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Role Selection (sign up only) */}
            {isSignUp && (
              <div>
                <label className="text-xs font-mono font-bold text-slate-400 uppercase tracking-wider mb-1.5 block">
                  I am a
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setRole('student')}
                    className={`flex items-center gap-2 px-4 py-3 rounded-2xl border transition-all text-sm font-semibold ${
                      role === 'student'
                        ? 'border-orange-500/50 bg-orange-500/10 text-orange-400'
                        : 'border-white/10 bg-white/5 text-slate-400 hover:border-white/20'
                    }`}
                  >
                    <GraduationCap className="w-4 h-4" />
                    Student
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('faculty')}
                    className={`flex items-center gap-2 px-4 py-3 rounded-2xl border transition-all text-sm font-semibold ${
                      role === 'faculty'
                        ? 'border-orange-500/50 bg-orange-500/10 text-orange-400'
                        : 'border-white/10 bg-white/5 text-slate-400 hover:border-white/20'
                    }`}
                  >
                    <BookOpen className="w-4 h-4" />
                    Faculty
                  </button>
                </div>
              </div>
            )}

            {/* Success Message */}
            {successMessage && (
              <div className="px-4 py-3 rounded-2xl text-sm text-emerald-400 bg-emerald-500/10 border border-emerald-500/20">
                {successMessage}
              </div>
            )}

            {/* Error Message */}
            {error && (
              <div className="px-4 py-3 rounded-2xl text-sm text-red-400 bg-red-500/10 border border-red-500/20">
                {error}
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="btn-glass-primary w-full py-3 text-sm flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                isSignUp ? 'Create Account' : 'Sign In'
              )}
            </button>
          </form>

          {/* Toggle Sign In / Sign Up */}
          <div className="mt-6 text-center">
            <button
              onClick={() => { setIsSignUp(!isSignUp); setError(null); }}
              className="text-sm text-slate-400 hover:text-orange-400 transition-colors"
            >
              {isSignUp ? 'Already have an account? Sign In' : 'Don\'t have an account? Sign Up'}
            </button>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
