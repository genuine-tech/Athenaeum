'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { User } from '@supabase/supabase-js';

export interface Profile {
  id: string;
  full_name: string | null;
  role: 'student' | 'faculty' | 'admin';
  department: string | null;
  semester: number | null;
}

export type ProfileEdits = Partial<Pick<Profile, 'full_name' | 'department' | 'semester'>>;
export type ProfileRecoveryState = 'loading' | 'missing' | 'error' | 'timeout';
type ProfileState = 'checking' | 'signed-out' | 'ready' | ProfileRecoveryState;

const profileRequestTimeout = 12_000;

interface SignOutResult {
  error: string | null;
  signedOut: boolean;
}

interface AuthContextType {
  user: User | null;
  profile: Profile | null;
  profileState: ProfileState;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string, fullName: string, role: 'student' | 'faculty') => Promise<{ error: string | null; needsConfirmation?: boolean }>;
  signOut: () => Promise<SignOutResult>;
  signOutCurrentDevice: () => Promise<SignOutResult>;
  switchRole: (newRole: 'student' | 'faculty') => Promise<void>;
  updateProfile: (changes: ProfileEdits) => Promise<{ error: string | null }>;
  retryProfile: () => void;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  profile: null,
  profileState: 'checking',
  loading: true,
  signIn: async () => ({ error: null }),
  signUp: async () => ({ error: null }),
  signOut: async () => ({ error: 'Sign-out is unavailable.', signedOut: false }),
  signOutCurrentDevice: async () => ({ error: 'Sign-out is unavailable.', signedOut: false }),
  switchRole: async () => {},
  updateProfile: async () => ({ error: 'Sign in to update your profile.' }),
  retryProfile: () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileState, setProfileState] = useState<ProfileState>('checking');
  const activeUserId = useRef<string | null | undefined>(undefined);
  const profileRequest = useRef<AbortController | null>(null);
  const supabase = createClient();

  const loadProfile = useCallback(async (userId: string) => {
    if (activeUserId.current !== userId || profileRequest.current) return;
    const controller = new AbortController();
    profileRequest.current = controller;
    setProfileState('loading');

    const timeout = setTimeout(() => {
      if (profileRequest.current !== controller) return;
      profileRequest.current = null;
      controller.abort();
      setProfileState('timeout');
    }, profileRequestTimeout);

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .abortSignal(controller.signal)
        .maybeSingle();
      if (profileRequest.current !== controller) return;

      setProfile(error ? null : (data as Profile | null));
      setProfileState(error ? 'error' : data ? 'ready' : 'missing');
    } catch {
      if (profileRequest.current === controller) setProfileState('error');
    } finally {
      clearTimeout(timeout);
      if (profileRequest.current === controller) profileRequest.current = null;
    }
  }, [supabase]);

  useEffect(() => {
    let pendingLookup: ReturnType<typeof setTimeout> | undefined;

    function cancelLookup() {
      clearTimeout(pendingLookup);
      profileRequest.current?.abort();
      profileRequest.current = null;
    }

    // The subscription also emits the initial session on mount.
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        const nextUser = session?.user ?? null;
        const userId = nextUser?.id ?? null;
        setUser(nextUser);
        if (userId === activeUserId.current) return;

        activeUserId.current = userId;
        cancelLookup();
        setProfile(null);
        setProfileState(userId ? 'loading' : 'signed-out');
        if (!userId) return;

        // Start the profile lookup after Supabase's auth callback has returned.
        pendingLookup = setTimeout(() => void loadProfile(userId), 0);
      }
    );

    return () => {
      subscription.unsubscribe();
      activeUserId.current = undefined;
      cancelLookup();
    };
  }, [loadProfile, supabase]);

  function retryProfile() {
    const userId = activeUserId.current;
    if (userId) void loadProfile(userId);
  }

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error?.message ?? null };
  };

  const signUp = async (email: string, password: string, fullName: string, role: 'student' | 'faculty') => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
          role,
        },
      },
    });
    if (error) return { error: error.message };

    // Sync profile via server API with service role to guarantee RLS immunity and auto-confirm
    if (data.user) {
      try {
        await fetch('/api/auth/sync-profile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: data.user.id,
            full_name: fullName,
            role,
          }),
        });
      } catch (syncErr) {
        console.error('Profile sync error:', syncErr);
      }

      // If session wasn't auto-established, attempt immediate sign-in since account was auto-confirmed
      if (!data.session) {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
        if (signInError) {
          return { error: null, needsConfirmation: true };
        }
      }
    }

    return { error: null };
  };

  const endSession = async (scope: 'global' | 'local'): Promise<SignOutResult> => {
    const message = 'The server could not confirm sign-out.';
    try {
      const { error } = await supabase.auth.signOut({ scope });
      if (!error) return { error: null, signedOut: true };

      // Supabase may clear the device session even if the server request fails.
      const session = await supabase.auth.getSession();
      return { error: message, signedOut: !session.error && !session.data.session };
    } catch {
      return { error: message, signedOut: false };
    }
  };

  const switchRole = async (newRole: 'student' | 'faculty') => {
    if (!user) return;
    try {
      await fetch('/api/auth/sync-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: user.id,
          role: newRole,
        }),
      });
      setProfile(prev => prev ? { ...prev, role: newRole } : {
        id: user.id,
        full_name: user.user_metadata?.full_name || user.email?.split('@')[0] || 'User',
        role: newRole,
        department: 'Computer Engineering',
        semester: 4,
      });
    } catch (err) {
      console.error('Failed to switch role:', err);
    }
  };

  const updateProfile = async (changes: ProfileEdits) => {
    if (!user) return { error: 'Sign in to update your profile.' };

    try {
      const { data, error } = await supabase
        .from('profiles')
        .update(changes)
        .eq('id', user.id)
        .select('full_name, department, semester')
        .maybeSingle();

      if (!error && data) {
        setProfile((current) => current?.id === user.id ? { ...current, ...data } : current);
        return { error: null };
      }
    } catch {
      // The editor keeps the draft available for retry.
    }

    return { error: 'Your profile could not be saved. Try again.' };
  };

  return (
    <AuthContext.Provider value={{
      user, profile, profileState, signIn, signUp, switchRole, updateProfile, retryProfile,
      loading: profileState === 'checking' || profileState === 'loading',
      signOut: () => endSession('global'),
      signOutCurrentDevice: () => endSession('local'),
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
