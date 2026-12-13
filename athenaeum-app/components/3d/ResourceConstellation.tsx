'use client';

import React, { useRef, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Orbit, ExternalLink } from 'lucide-react';
import { resourceHref } from '@/lib/vault-navigation';

interface ResourceNode {
  id: string;
  title: string;
  subjectName: string;
  resourceType: string;
  upvotes: number;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  radius: number;
  color: string;
}

interface ResourceConstellationProps {
  resources: Array<{
    id: string;
    title: string;
    resource_type: string;
    upvotes: number;
    subjects: { name: string } | null;
  }>;
  openResource?: (id: string) => string;
}

const typeColors: Record<string, string> = {
  notes: '#3B82F6',
  question_paper: '#8B5CF6',
  syllabus: '#10B981',
  ppt: '#F59E0B',
  assignment: '#EF4444',
  reference: '#06B6D4',
  other: '#64748B',
};

export default function ResourceConstellation({ resources, openResource = resourceHref }: ResourceConstellationProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hoveredNode, setHoveredNode] = useState<ResourceNode | null>(null);
  const [playing, setPlaying] = useState(
    () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const running = useRef(playing);
  const redraw = useRef<() => void>(() => {});
  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const pause = () => { if (motion.matches) setPlaying(false); };
    motion.addEventListener('change', pause);
    return () => motion.removeEventListener('change', pause);
  }, []);
  useEffect(() => {
    running.current = playing;
    redraw.current();
  }, [playing]);
  const [selection, select] = useState('');
  const selected = resources.find(resource => resource.id === selection) ?? resources[0];
  const router = useRouter();
  const nodesRef = useRef<ResourceNode[]>([]);
  const hover = useRef<ResourceNode | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId = 0;
    let visible = false;
    const edges: [ResourceNode, ResourceNode][] = [];
    let labelSpace = 0;
    let width = 0;
    let height = 0;
    // Use repeatable anchors so pointing at a resource never reshuffles its neighbors.
    const layout = () => {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      const columns = Math.max(1, Math.ceil(Math.sqrt(resources.length * width / Math.max(height, 1))));
      const rows = Math.ceil(resources.length / columns);
      labelSpace = width / columns - 14;
      nodesRef.current = resources.map((r, i) => {
        const row = Math.floor(i / columns);
        const count = Math.min(columns, resources.length - row * columns);
        const x = width * (i % columns + 0.5) / count;
        const y = (height - 30) * (row + 0.5) / rows;
        return {
          id: r.id, title: r.title, subjectName: r.subjects?.name || 'General',
          resourceType: r.resource_type, upvotes: r.upvotes || 0,
          homeX: x, homeY: y, x, y,
          radius: Math.min(21, Math.max(12, 10 + (r.upvotes || 0) * 1.5)),
          color: typeColors[r.resource_type] || '#EA580C',
        };
      });
      const previous = new Map<string, ResourceNode>();
      edges.length = 0;
      for (const node of nodesRef.current) {
        const start = previous.get(node.subjectName);
        if (start) edges.push([start, node]);
        previous.set(node.subjectName, node);
      }
    };

    const render = () => {
      animationFrameId = 0;
      if (!visible || document.hidden) return;
      ctx.clearRect(0, 0, width, height);

      const nodes = nodesRef.current;

      const time = performance.now() / 1500;
      nodes.forEach((node, i) => {
        if (running.current && hover.current?.id !== node.id) {
          node.x = node.homeX + 5 * Math.sin(time + i * 2.4);
          node.y = node.homeY + 5 * Math.cos(time + i * 2.4);
        }
      });
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(255, 152, 86, 0.32)';
      ctx.beginPath();
      for (const [start, end] of edges) {
        ctx.moveTo(start.x, start.y);
        ctx.lineTo(end.x, end.y);
      }
      ctx.stroke();

      nodes.forEach(node => {
        const isHovered = hover.current?.id === node.id;
        const gradient = ctx.createRadialGradient(node.x, node.y, 0, node.x, node.y, node.radius * 2.2);
        gradient.addColorStop(0, node.color);
        gradient.addColorStop(1, 'transparent');

        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(node.x, node.y, node.radius * 2.2, 0, Math.PI * 2);
        ctx.fill();

        // Draw solid node
        ctx.fillStyle = isHovered ? '#FFFFFF' : node.color;
        ctx.beginPath();
        ctx.arc(node.x, node.y, isHovered ? node.radius * 1.25 : node.radius, 0, Math.PI * 2);
        ctx.fill();

        // Node border
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Title label underneath
        ctx.fillStyle = 'rgba(241, 245, 249, 0.85)';
        ctx.font = '10px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        const limit = Math.max(3, Math.floor(labelSpace / 6));
        const label = node.title.length > limit ? node.title.slice(0, limit - 1) + '…' : node.title;
        ctx.fillText(label, node.x, node.y + node.radius + 14, Math.max(1, labelSpace));
      });

      if (running.current) animationFrameId = requestAnimationFrame(render);
    };

    const invalidate = () => {
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
      animationFrameId = 0;
      if (visible && !document.hidden) animationFrameId = requestAnimationFrame(render);
    };
    redraw.current = invalidate;
    const resize = new ResizeObserver(() => { layout(); invalidate(); });
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      invalidate();
    });
    layout();
    resize.observe(canvas);
    observer.observe(canvas);
    document.addEventListener('visibilitychange', invalidate);
    return () => {
      redraw.current = () => {};
      observer.disconnect();
      resize.disconnect();
      document.removeEventListener('visibilitychange', invalidate);
      cancelAnimationFrame(animationFrameId);
    };
  }, [resources]);

  const nodeAt = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // Check hit test
    const hit = nodesRef.current.find((n) => {
      const dx = n.x - x;
      const dy = n.y - y;
      return Math.sqrt(dx * dx + dy * dy) < n.radius + 6;
    });

    return hit ?? null;
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const hit = nodeAt(e);
    if (hover.current === hit) return;
    hover.current = hit;
    redraw.current();
    setHoveredNode(hit);
  };

  const handleMouseLeave = () => {
    hover.current = null;
    redraw.current();
    setHoveredNode(null);
  };

  const handleClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const target = nodeAt(event);
    if (target) router.push(openResource(target.id));
  };

  if (!selected) return null;
  return (
    <section aria-label="Resource constellation"
      className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-3 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-semibold text-[var(--ink)]">
          <Orbit aria-hidden className="size-5 text-[var(--accent)]" /> Resource constellation
        </h2>
        <button type="button" onClick={() => setPlaying(value => !value)}
          className="min-h-11 rounded-lg border border-[var(--line)] px-3 text-sm font-semibold text-[var(--ink)]">
          {playing ? 'Pause motion' : 'Play motion'}
        </button>
      </div>
      <p className="my-3 text-sm text-[var(--muted)]" id="constellation-help">
        Lines connect resources in the same subject. Choose a title below or tap a point to open it.
      </p>
      <div className="flex flex-wrap gap-2">
        <select aria-label="Choose a resource" aria-describedby="constellation-help"
          value={selected.id} onChange={event => select(event.target.value)}
          className="min-h-11 min-w-0 max-w-full flex-1 basis-56 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 text-[var(--ink)]">
          {resources.map(resource => (
            <option key={resource.id} value={resource.id}>
              {resource.subjects?.name || 'General'} — {resource.title}
            </option>
          ))}
        </select>
        <Link href={openResource(selected.id)} prefetch={false}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[var(--action)] px-4 text-sm font-semibold text-[var(--action-ink)]">
          Open resource <ExternalLink aria-hidden className="size-4" />
        </Link>
      </div>
      <div className="relative mt-4 rounded-xl bg-[#0b101b]">
        <canvas ref={canvasRef} aria-hidden="true"
          onMouseMove={handleMouseMove} onMouseLeave={handleMouseLeave} onClick={handleClick}
          className="block h-[480px] w-full cursor-pointer select-none" />
        {hoveredNode && (
          <div aria-hidden="true"
            className="pointer-events-none absolute right-2 bottom-2 left-2 rounded-xl border border-slate-600 bg-slate-900 p-3 text-sm wrap-anywhere text-white sm:left-auto sm:max-w-xs">
            <p className="text-xs text-slate-300">{hoveredNode.subjectName} · {hoveredNode.resourceType.replaceAll('_', ' ')}</p>
            <p className="mt-1 font-semibold">{hoveredNode.title}</p>
          </div>
        )}
      </div>
    </section>
  );
}
