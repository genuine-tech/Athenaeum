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
  vx: number;
  vy: number;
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
  const router = useRouter();
  const nodesRef = useRef<ResourceNode[]>([]);
  const mouseRef = useRef<{ x: number; y: number; isDown: boolean }>({ x: -1000, y: -1000, isDown: false });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    const width = canvas.parentElement?.clientWidth || 800;
    const height = 480;

    canvas.width = width * window.devicePixelRatio;
    canvas.height = height * window.devicePixelRatio;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.scale(window.devicePixelRatio, window.devicePixelRatio);

    // Initialize nodes with positions around center
    nodesRef.current = resources.map((r, i) => {
      const angle = (i / Math.max(1, resources.length)) * Math.PI * 2;
      const distance = 100 + Math.random() * 120;
      return {
        id: r.id,
        title: r.title,
        subjectName: r.subjects?.name || 'General',
        resourceType: r.resource_type,
        upvotes: r.upvotes || 0,
        x: width / 2 + Math.cos(angle) * distance,
        y: height / 2 + Math.sin(angle) * distance,
        vx: (Math.random() - 0.5) * 0.4,
        vy: (Math.random() - 0.5) * 0.4,
        radius: Math.min(24, Math.max(12, 10 + (r.upvotes || 0) * 1.5)),
        color: typeColors[r.resource_type] || '#EA580C',
      };
    });

    const render = () => {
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

      // Update node physics
      nodes.forEach((node) => {
        // Slight drift towards center
        const cx = width / 2;
        const cy = height / 2;
        node.vx += (cx - node.x) * 0.0002;
        node.vy += (cy - node.y) * 0.0002;

        // Mouse repulsion
        const mdx = node.x - mouseRef.current.x;
        const mdy = node.y - mouseRef.current.y;
        const mdist = Math.sqrt(mdx * mdx + mdy * mdy);
        if (mdist < 140 && mdist > 0) {
          const force = (1 - mdist / 140) * 1.5;
          node.vx += (mdx / mdist) * force;
          node.vy += (mdy / mdist) * force;
        }

        // Apply velocity with damping
        node.x += node.vx;
        node.y += node.vy;
        node.vx *= 0.94;
        node.vy *= 0.94;

        // Screen boundaries
        if (node.x < node.radius) { node.x = node.radius; node.vx *= -1; }
        if (node.x > width - node.radius) { node.x = width - node.radius; node.vx *= -1; }
        if (node.y < node.radius) { node.y = node.radius; node.vy *= -1; }
        if (node.y > height - node.radius) { node.y = height - node.radius; node.vy *= -1; }

        // Draw node glow
        const isHovered = hoveredNode?.id === node.id;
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

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => cancelAnimationFrame(animationFrameId);
  }, [resources, hoveredNode]);

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    mouseRef.current.x = x;
    mouseRef.current.y = y;

    // Check hit test
    const hit = nodesRef.current.find((n) => {
      const dx = n.x - x;
      const dy = n.y - y;
      return Math.sqrt(dx * dx + dy * dy) < n.radius + 6;
    });

    setHoveredNode(hit || null);
  };

  const handleMouseLeave = () => {
    mouseRef.current.x = -1000;
    mouseRef.current.y = -1000;
    setHoveredNode(null);
  };

  const handleClick = () => {
    if (hoveredNode) {
      router.push(openResource(hoveredNode.id));
    }
  };

  return (
    <div className="relative w-full h-[480px] rounded-3xl overflow-hidden glass-panel border border-white/10 p-2">
      {/* HUD Header */}
      <div className="absolute top-4 left-6 z-10 pointer-events-none">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-orange-400 animate-pulse" />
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
