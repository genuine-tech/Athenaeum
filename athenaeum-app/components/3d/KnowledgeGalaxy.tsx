'use client';

import React, { useRef, useMemo, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, Html, Sphere } from '@react-three/drei';
import * as THREE from 'three';
import { useRouter } from 'next/navigation';

// Knowledge Node Data
const knowledgeNodes = [
  { id: '1', title: 'Data Structures', type: 'Notes', color: '#3B82F6', position: [2.8, 1.2, 0.5] as [number, number, number], icon: '📚' },
  { id: '2', title: 'DBMS Transactions', type: 'PYQ', color: '#8B5CF6', position: [-2.6, -1.0, 1.2] as [number, number, number], icon: '🎯' },
  { id: '3', title: 'OS Deadlocks', type: 'Syllabus', color: '#10B981', position: [1.5, -2.2, -0.8] as [number, number, number], icon: '⚡' },
  { id: '4', title: 'Computer Networks', type: 'Flashcards', color: '#F59E0B', position: [-1.8, 2.0, -1.0] as [number, number, number], icon: '💡' },
  { id: '5', title: 'Machine Learning', type: 'Quiz', color: '#EC4899', position: [0.2, 2.8, 1.5] as [number, number, number], icon: '🧠' },
  { id: '6', title: 'Cyber Security', type: 'Reference', color: '#06B6D4', position: [-0.8, -2.5, 1.8] as [number, number, number], icon: '🔒' },
];

// 1. Central Quantum Core (Floating, rotating crystalline sphere with inner core)
function QuantumCore() {
  const meshRef = useRef<THREE.Mesh>(null);
  const innerRef = useRef<THREE.Mesh>(null);

  useFrame((state, delta) => {
    if (meshRef.current) {
      meshRef.current.rotation.x += delta * 0.25;
      meshRef.current.rotation.y += delta * 0.35;
    }
    if (innerRef.current) {
      innerRef.current.rotation.x -= delta * 0.4;
      innerRef.current.rotation.z += delta * 0.3;
    }
  });

  return (
    <group>
      {/* Outer Crystalline Facet */}
      <mesh ref={meshRef}>
        <icosahedronGeometry args={[1.4, 1]} />
        <meshStandardMaterial
          color="#EA580C"
          emissive="#EA580C"
          emissiveIntensity={0.25}
          roughness={0.15}
          metalness={0.8}
          wireframe
        />
      </mesh>

      {/* Inner Glowing Energy Sphere */}
      <mesh ref={innerRef}>
        <sphereGeometry args={[0.95, 32, 32]} />
        <meshStandardMaterial
          color="#D97706"
          emissive="#EA580C"
          emissiveIntensity={0.8}
          roughness={0.1}
          metalness={0.9}
        />
      </mesh>

      {/* Point Light inside the Core */}
      <pointLight color="#EA580C" intensity={4} distance={8} />
      <pointLight color="#38BDF8" intensity={2} distance={6} />
    </group>
  );
}

// 2. Orbital Rings
function OrbitalRings() {
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);
  const ring3Ref = useRef<THREE.Mesh>(null);

  useFrame((state, delta) => {
    if (ring1Ref.current) {
      ring1Ref.current.rotation.z += delta * 0.15;
      ring1Ref.current.rotation.x += delta * 0.08;
    }
    if (ring2Ref.current) {
      ring2Ref.current.rotation.y += delta * 0.2;
      ring2Ref.current.rotation.z -= delta * 0.1;
    }
    if (ring3Ref.current) {
      ring3Ref.current.rotation.x -= delta * 0.12;
      ring3Ref.current.rotation.y += delta * 0.16;
    }
  });

  return (
    <group>
      <mesh ref={ring1Ref} rotation={[Math.PI / 4, 0, 0]}>
        <torusGeometry args={[2.8, 0.018, 16, 100]} />
        <meshStandardMaterial color="#EA580C" emissive="#EA580C" emissiveIntensity={0.5} roughness={0.3} />
      </mesh>

      <mesh ref={ring2Ref} rotation={[-Math.PI / 3, Math.PI / 6, 0]}>
        <torusGeometry args={[3.4, 0.015, 16, 100]} />
        <meshStandardMaterial color="#8B5CF6" emissive="#8B5CF6" emissiveIntensity={0.4} roughness={0.3} />
      </mesh>

      <mesh ref={ring3Ref} rotation={[Math.PI / 6, -Math.PI / 4, 0]}>
        <torusGeometry args={[4.0, 0.012, 16, 100]} />
        <meshStandardMaterial color="#06B6D4" emissive="#06B6D4" emissiveIntensity={0.3} roughness={0.3} />
      </mesh>
    </group>
  );
}

// 3. Swirling Particle Galaxy Field
function ParticleField({ count = 800 }: { count?: number }) {
  const pointsRef = useRef<THREE.Points>(null);

  const [positions, colors] = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const colorChoices = [
      new THREE.Color('#EA580C'),
      new THREE.Color('#D97706'),
      new THREE.Color('#8B5CF6'),
      new THREE.Color('#38BDF8'),
      new THREE.Color('#FFFFFF'),
    ];

    for (let i = 0; i < count; i++) {
      // Spiral galaxy distribution
      const r = Math.random() * 5 + 1.2;
      const theta = r * 2.5 + Math.random() * 0.8;
      const phi = (Math.random() - 0.5) * 1.5;

      pos[i * 3] = r * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.sin(phi);
      pos[i * 3 + 2] = r * Math.sin(theta);

      const color = colorChoices[Math.floor(Math.random() * colorChoices.length)];
      col[i * 3] = color.r;
      col[i * 3 + 1] = color.g;
      col[i * 3 + 2] = color.b;
    }
    return [pos, col];
  }, [count]);

  useFrame((state, delta) => {
    if (pointsRef.current) {
      pointsRef.current.rotation.y += delta * 0.05;
      pointsRef.current.rotation.x += delta * 0.02;
    }
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          args={[positions, 3]}
        />
        <bufferAttribute
          attach="attributes-color"
          args={[colors, 3]}
        />
      </bufferGeometry>
      <pointsMaterial
        size={0.045}
        vertexColors
        transparent
        opacity={0.8}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

// 4. Interactive Floating Knowledge Node
function KnowledgeNode({ node }: { node: typeof knowledgeNodes[0] }) {
  const [hovered, setHovered] = useState(false);
  const router = useRouter();

  return (
    <Float speed={2} rotationIntensity={1} floatIntensity={1.5}>
      <group position={node.position}>
        <mesh
          onPointerOver={() => setHovered(true)}
          onPointerOut={() => setHovered(false)}
          onClick={() => router.push('/browse')}
          scale={hovered ? 1.4 : 1}
        >
          <sphereGeometry args={[0.22, 24, 24]} />
          <meshStandardMaterial
            color={node.color}
            emissive={node.color}
            emissiveIntensity={hovered ? 1.2 : 0.6}
            roughness={0.2}
            metalness={0.8}
          />
        </mesh>

        {/* Outer Halo */}
        <mesh scale={hovered ? 1.8 : 1.3}>
          <sphereGeometry args={[0.22, 16, 16]} />
          <meshBasicMaterial
            color={node.color}
            transparent
            opacity={hovered ? 0.4 : 0.15}
            wireframe
          />
        </mesh>

        {/* Floating Hologram Tag */}
        <Html distanceFactor={10} position={[0, 0.45, 0]} center>
          <div
            onClick={() => router.push('/browse')}
            className={`cursor-pointer px-2.5 py-1 rounded-xl whitespace-nowrap transition-all duration-300 select-none ${
              hovered
                ? 'scale-110 shadow-lg shadow-orange-500/30'
                : 'opacity-85 hover:opacity-100'
            }`}
            style={{
              background: 'rgba(15, 23, 42, 0.85)',
              border: `1px solid ${hovered ? node.color : 'rgba(255, 255, 255, 0.2)'}`,
              backdropFilter: 'blur(8px)',
            }}
          >
            <div className="flex items-center gap-1.5">
              <span className="text-xs">{node.icon}</span>
              <span className="text-[11px] font-bold text-white tracking-tight">{node.title}</span>
              <span
                className="text-[9px] font-mono px-1 rounded uppercase"
                style={{ backgroundColor: `${node.color}33`, color: node.color }}
              >
                {node.type}
              </span>
            </div>
          </div>
        </Html>
      </group>
    </Float>
  );
}

// 5. Parallax Galaxy Scene Controller (responds to mouse pointer)
function GalaxyScene() {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (groupRef.current) {
      // Smooth lerp mouse parallax
      const targetX = state.pointer.x * 0.45;
      const targetY = state.pointer.y * 0.35;
      groupRef.current.rotation.y += (targetX - groupRef.current.rotation.y) * 0.05;
      groupRef.current.rotation.x += (-targetY - groupRef.current.rotation.x) * 0.05;
    }
  });

  return (
    <group ref={groupRef}>
      <QuantumCore />
      <OrbitalRings />
      <ParticleField count={900} />
      {knowledgeNodes.map((node) => (
        <KnowledgeNode key={node.id} node={node} />
      ))}
    </group>
  );
}

// 6. Master 3D Canvas Component
export default function KnowledgeGalaxy() {
  return (
    <div className="w-full h-full relative cursor-grab active:cursor-grabbing">
      <Canvas
        camera={{ position: [0, 0, 7.5], fov: 45 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      >
        <ambientLight intensity={0.6} />
        <directionalLight position={[10, 10, 5]} intensity={1.2} />
        <directionalLight position={[-10, -10, -5]} intensity={0.4} color="#8B5CF6" />
        <GalaxyScene />
      </Canvas>
    </div>
  );
}
