'use client';

import React, { useRef, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Sparkles, ExternalLink } from 'lucide-react';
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
    };

    const render = () => {
      animationFrameId = 0;
      if (!visible || document.hidden) return;
      ctx.clearRect(0, 0, width, height);

      const nodes = nodesRef.current;

      // Draw connection lines between nodes that share the same subject
      ctx.lineWidth = 0.8;
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const dx = nodes[i].x - nodes[j].x;
          const dy = nodes[i].y - nodes[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);

          const sameSubject = nodes[i].subjectName === nodes[j].subjectName;
          const maxDist = sameSubject ? 220 : 130;

          if (dist < maxDist) {
            const alpha = (1 - dist / maxDist) * (sameSubject ? 0.35 : 0.12);
            ctx.strokeStyle = sameSubject ? 'rgba(234, 88, 12, ' + alpha + ')' : 'rgba(255, 255, 255, ' + alpha + ')';
            ctx.beginPath();
            ctx.moveTo(nodes[i].x, nodes[i].y);
            ctx.lineTo(nodes[j].x, nodes[j].y);
            ctx.stroke();
          }
        }
      }

      const time = performance.now() / 1500;
      nodes.forEach((node, i) => {
        const isHovered = hover.current?.id === node.id;
        if (running.current && !isHovered) {
          node.x = node.homeX + 5 * Math.sin(time + i * 2.4);
          node.y = node.homeY + 5 * Math.cos(time + i * 2.4);
        }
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
        const label = node.title.length > 18 ? node.title.slice(0, 16) + '...' : node.title;
        ctx.fillText(label, node.x, node.y + node.radius + 14);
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

  return (
    <div className="relative w-full h-[480px] rounded-3xl overflow-hidden glass-panel border border-white/10 p-2">
      <button type="button" onClick={() => setPlaying(value => !value)}
        className="absolute top-3 right-3 z-20 min-h-11 rounded-lg bg-[var(--panel)] px-3 text-[var(--ink)]">
        {playing ? 'Pause motion' : 'Play motion'}
      </button>
      <div className="absolute top-4 left-6 z-10 pointer-events-none">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-orange-400" />
          <span className="text-xs font-mono uppercase tracking-wider text-white font-bold">
            F-12 Resource Constellation Graph
          </span>
        </div>
        <p className="text-[11px] text-slate-400 mt-0.5">
          Interactive knowledge topology · Lines connect resources sharing curriculum topics
        </p>
      </div>

      {/* Interactive Canvas */}
      <canvas
        ref={canvasRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onClick={handleClick}
        className="w-full h-full cursor-pointer select-none"
      />

      {/* Floating Hover Card */}
      {hoveredNode && (
        <div 
          className="absolute bottom-4 right-6 z-20 glass-luxury-card p-4 max-w-xs pointer-events-none animate-in fade-in"
          style={{ borderColor: hoveredNode.color }}
        >
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span 
              className="text-[9px] font-mono px-2 py-0.5 rounded-full uppercase"
              style={{ backgroundColor: `${hoveredNode.color}22`, color: hoveredNode.color }}
            >
              {hoveredNode.resourceType.replace('_', ' ')}
            </span>
            <span className="text-[10px] font-mono text-slate-400">
              📚 {hoveredNode.subjectName}
            </span>
          </div>
          <h4 className="text-xs font-bold text-white mb-1">{hoveredNode.title}</h4>
          <p className="text-[10px] text-orange-300 flex items-center gap-1 font-mono">
            <span>Click node to view full document &amp; study aids</span>
            <ExternalLink className="w-3 h-3" />
          </p>
        </div>
      )}
    </div>
  );
}
