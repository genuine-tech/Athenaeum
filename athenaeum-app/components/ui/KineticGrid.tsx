'use client';

import React, { useEffect, useRef, useCallback } from 'react';
import { useTheme } from '@/components/providers/ThemeProvider';

const CELL_SIZE = 60;
const INFLUENCE_RADIUS = 150;
const MAX_WARP = 7;
const LERP_SPEED = 0.05;

function lerpN(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

interface ColorRGBA {
  r: number; g: number; b: number; a: number;
}

function lerpColor(base: ColorRGBA, active: ColorRGBA, t: number) {
  const r = Math.round(lerpN(base.r, active.r, t));
  const g = Math.round(lerpN(base.g, active.g, t));
  const b = Math.round(lerpN(base.b, active.b, t));
  const a = lerpN(base.a, active.a, t);
  return `rgba(${r},${g},${b},${a.toFixed(3)})`;
}

interface Ripple {
  x: number; y: number; radius: number; opacity: number; born: number;
}

interface ThemeConfig {
  lineBase: ColorRGBA;
  lineActive: ColorRGBA;
  nodeBase: ColorRGBA;
  nodeActive: ColorRGBA;
  baseLineWidth: number;
  activeLineWidth: number;
  baseNodeRadius: number;
  activeNodeRadius: number;
  glow: string;
  ripple: string;
}

const themes: Record<'light' | 'dark', ThemeConfig> = {
  light: {
    lineBase: { r: 100, g: 116, b: 139, a: 0.08 },
    lineActive: { r: 234, g: 88, b: 12, a: 0.25 },
    nodeBase: { r: 100, g: 116, b: 139, a: 0.12 },
    nodeActive: { r: 234, g: 88, b: 12, a: 0.35 },
    baseLineWidth: 0.6,
    activeLineWidth: 1.0,
    baseNodeRadius: 1.0,
    activeNodeRadius: 2.0,
    glow: '234,88,12',
    ripple: '217,119,6',
  },
  dark: {
    lineBase: { r: 148, g: 163, b: 184, a: 0.04 },
    lineActive: { r: 234, g: 88, b: 12, a: 0.18 },
    nodeBase: { r: 203, g: 213, b: 225, a: 0.10 },
    nodeActive: { r: 234, g: 88, b: 12, a: 0.28 },
    baseLineWidth: 0.5,
    activeLineWidth: 0.85,
    baseNodeRadius: 0.8,
    activeNodeRadius: 1.6,
    glow: '234,88,12',
    ripple: '217,119,6',
  },
};

export default function KineticGrid() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mouseRef = useRef({ x: -9999, y: -9999 });
  const targetMouseRef = useRef({ x: -9999, y: -9999 });
  const ripplesRef = useRef<Ripple[]>([]);
  const rafRef = useRef<number>(0);
  const sizeRef = useRef({ w: 0, h: 0 });
  const { isDark } = useTheme();
  const themeRef = useRef<'light' | 'dark'>(isDark ? 'dark' : 'light');

  useEffect(() => {
    themeRef.current = isDark ? 'dark' : 'light';
  }, [isDark]);

  const getWarpedPoint = useCallback(
    (gx: number, gy: number, col: number, row: number, mouse: { x: number; y: number }, ripples: Ripple[], cols: number, rows: number) => {
      const colPin = Math.min(col / 1.5, (cols - 1 - col) / 1.5, 1);
      const rowPin = Math.min(row / 1.5, (rows - 1 - row) / 1.5, 1);
      const pinFactor = colPin * colPin * rowPin * rowPin;

      const dx = gx - mouse.x;
      const dy = gy - mouse.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const proximity = Math.max(0, 1 - dist / INFLUENCE_RADIUS) * pinFactor;

      let rx = 0, ry = 0;
      for (const r of ripples) {
        const rdx = gx - r.x;
        const rdy = gy - r.y;
        const rdist = Math.sqrt(rdx * rdx + rdy * rdy);
        const waveWidth = 55;
        const diff = rdist - r.radius;
        if (Math.abs(diff) < waveWidth) {
          const strength = (1 - Math.abs(diff) / waveWidth) * r.opacity * 18 * pinFactor;
          const angle = Math.atan2(rdy, rdx);
          const sign = diff < 0 ? -1 : 1;
          rx += Math.cos(angle) * strength * sign * -1;
          ry += Math.sin(angle) * strength * sign * -1;
        }
      }

      if (dist < INFLUENCE_RADIUS && dist > 0 && pinFactor > 0) {
        const t = dist / INFLUENCE_RADIUS;
        const eased = t < 0.01 ? 0 : (1 - t) * (1 - t) * Math.min(1, dist / 60);
        const warpAmt = eased * MAX_WARP * pinFactor;
        const angle = Math.atan2(dy, dx);
        return {
          pt: { x: gx - Math.cos(angle) * warpAmt + rx, y: gy - Math.sin(angle) * warpAmt + ry },
          proximity,
        };
      }
      return { pt: { x: gx + rx, y: gy + ry }, proximity };
    },
    []
  );

  const draw = useCallback(
    (now: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const { w: W, h: H } = sizeRef.current;
      const mouse = mouseRef.current;
      const ripples = ripplesRef.current;
      const theme = themes[themeRef.current];

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      for (let i = ripples.length - 1; i >= 0; i--) {
        const r = ripples[i];
        const age = (now - r.born) / 1000;
        r.radius = Math.max(0, age * 400);
        r.opacity = Math.max(0, 1 - age * 1.2);
        if (r.opacity <= 0) ripples.splice(i, 1);
      }

      const cols = Math.max(2, Math.ceil(W / CELL_SIZE)) + 1;
      const rows = Math.max(2, Math.ceil(H / CELL_SIZE)) + 1;
      const cellW = W / (cols - 1);
      const cellH = H / (rows - 1);

      const pts: { x: number; y: number }[][] = [];
      const prox: number[][] = [];

      for (let row = 0; row < rows; row++) {
        pts[row] = [];
        prox[row] = [];
        for (let col = 0; col < cols; col++) {
          const { pt, proximity } = getWarpedPoint(col * cellW, row * cellH, col, row, mouse, ripples, cols, rows);
          pts[row][col] = pt;
          prox[row][col] = proximity;
        }
      }

      const drawSeg = (p1: { x: number; y: number }, p2: { x: number; y: number }, pr1: number, pr2: number) => {
        const avg = (pr1 + pr2) / 2;
        const t = avg * avg * (3 - 2 * avg);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.strokeStyle = lerpColor(theme.lineBase, theme.lineActive, t);
        ctx.lineWidth = lerpN(theme.baseLineWidth, theme.activeLineWidth, t);
        ctx.stroke();
      };

      ctx.lineCap = 'butt';
      for (let row = 0; row < rows; row++)
        for (let col = 0; col < cols - 1; col++)
          drawSeg(pts[row][col], pts[row][col + 1], prox[row][col], prox[row][col + 1]);

      for (let col = 0; col < cols; col++)
        for (let row = 0; row < rows - 1; row++)
          drawSeg(pts[row][col], pts[row + 1][col], prox[row][col], prox[row + 1][col]);

      const bNodeR = theme.baseNodeRadius;
      const aNodeR = theme.activeNodeRadius;
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const p = pts[row][col];
          const pr = prox[row][col];
          const t = pr * pr * (3 - 2 * pr);
          const r = lerpN(bNodeR, aNodeR, t);

          if (t > 0.4) {
            const glowR = r + lerpN(0, 3, (t - 0.4) / 0.6);
            const grd = ctx.createRadialGradient(p.x, p.y, r * 0.5, p.x, p.y, glowR);
            grd.addColorStop(0, `rgba(${theme.glow},${(t * 0.12).toFixed(3)})`);
            grd.addColorStop(1, `rgba(${theme.glow},0)`);
            ctx.beginPath();
            ctx.arc(p.x, p.y, glowR, 0, Math.PI * 2);
            ctx.fillStyle = grd;
            ctx.fill();
          }

          ctx.beginPath();
          ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
          ctx.fillStyle = lerpColor(theme.nodeBase, theme.nodeActive, t);
          ctx.fill();
        }
      }

      for (const r of ripples) {
        ctx.beginPath();
        ctx.arc(r.x, r.y, Math.max(0, r.radius), 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${theme.ripple},${(r.opacity * 0.12).toFixed(3)})`;
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
    },
    [getWarpedPoint]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    function animate(now: number) {
      const mouse = mouseRef.current;
      const target = targetMouseRef.current;
      mouse.x = lerpN(mouse.x, target.x, LERP_SPEED);
      mouse.y = lerpN(mouse.y, target.y, LERP_SPEED);
      draw(now);
      rafRef.current = requestAnimationFrame(animate);
    }
    function syncAnimation() {
      cancelAnimationFrame(rafRef.current);
      if (motion.matches || document.hidden) {
        ripplesRef.current = [];
        canvasRef.current?.getContext('2d')?.clearRect(0, 0, window.innerWidth, window.innerHeight);
      } else {
        rafRef.current = requestAnimationFrame(animate);
      }
    }

    const setSize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      sizeRef.current = { w, h };
    };

    setSize();
    window.addEventListener('resize', setSize);

    const onMouseMove = (e: MouseEvent) => {
      targetMouseRef.current = { x: e.clientX, y: e.clientY };
    };

    const onClick = (e: MouseEvent) => {
      if (motion.matches || document.hidden) return;
      ripplesRef.current.push({
        x: e.clientX,
        y: e.clientY,
        radius: 0,
        opacity: 1,
        born: performance.now(),
      });
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('click', onClick);
    document.addEventListener('visibilitychange', syncAnimation);
    motion.addEventListener('change', syncAnimation);
    syncAnimation();

    return () => {
      document.removeEventListener('visibilitychange', syncAnimation);
      motion.removeEventListener('change', syncAnimation);
      window.removeEventListener('resize', setSize);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('click', onClick);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [draw]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-full h-full z-0 pointer-events-none"
      aria-hidden="true"
    />
  );
}
