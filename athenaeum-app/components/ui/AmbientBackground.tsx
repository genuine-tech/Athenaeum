'use client';

import React from 'react';

export default function AmbientBackground() {
  return (
    <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden" aria-hidden="true">
      {/* Orb 1: Orange/Terracotta — Top-Left */}
      <div
        className="absolute -top-32 -left-32 rounded-full"
        style={{
          width: '36rem',
          height: '36rem',
          background: 'var(--orb-orange, rgba(234, 88, 12, 0.07))',
          filter: 'blur(120px)',
        }}
      />
      {/* Orb 2: Purple — Top-Right */}
      <div
        className="absolute top-1/3 -right-32 rounded-full"
        style={{
          width: '36rem',
          height: '36rem',
          background: 'var(--orb-purple, rgba(124, 58, 237, 0.06))',
          filter: 'blur(120px)',
        }}
      />
      {/* Orb 3: Amber Gold — Bottom-Center */}
      <div
        className="absolute -bottom-32 left-1/3 rounded-full"
        style={{
          width: '36rem',
          height: '36rem',
          background: 'var(--orb-amber, rgba(217, 119, 6, 0.05))',
          filter: 'blur(120px)',
        }}
      />
      {/* Orb 4: Cyan — Center-Left */}
      <div
        className="absolute top-1/2 left-10 rounded-full"
        style={{
          width: '24rem',
          height: '24rem',
          background: 'var(--orb-cyan, rgba(14, 165, 233, 0.04))',
          filter: 'blur(110px)',
        }}
      />
    </div>
  );
}
