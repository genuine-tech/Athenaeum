'use client';

import React from 'react';
import KineticGrid from '@/components/ui/KineticGrid';
import AmbientBackground from '@/components/ui/AmbientBackground';
import TopNavbar from '@/components/ui/TopNavbar';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-screen flex flex-col">
      <KineticGrid />
      <AmbientBackground />
      <TopNavbar />
      <main className="relative z-10 flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
        {children}
      </main>
    </div>
  );
}
