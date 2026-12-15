"use client";

import {
  Component,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from "lucide-react";
import * as THREE from "three";
import WebGL from "three/examples/jsm/capabilities/WebGL.js";
import s from "./galaxy.module.css";

const topics = [
  { name: "Machine Learning", label: "ML", angle: 0.85 },
  { name: "Data Structures", label: "DS", angle: 1.95 },
  { name: "Computer Networks", label: "CN", angle: 3.05 },
  { name: "Database Systems", label: "DBMS", angle: 4.14 },
  { name: "Operating Systems", label: "OS", angle: 5.23 },
  { name: "Cyber Security", label: "CS", angle: 6.16 },
];

// Seeded positions keep the same sky when the viewer is reopened.
function starField() {
  let seed = 71;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const scatter = () => random() + random() + random() - 1.5;
  const positions: number[] = [],
    colors: number[] = [],
    sizes: number[] = [];
  const warm = new THREE.Color("#ffad60"),
    cool = new THREE.Color("#81baff"),
    ivory = new THREE.Color("#fff6da"),
    violet = new THREE.Color("#ac93ff"),
    color = new THREE.Color();
  function star(
    x: number,
    y: number,
    z: number,
    color: THREE.Color,
    size: number,
  ) {
    positions.push(x, y, z);
    colors.push(color.r, color.g, color.b);
    sizes.push(size);
  }
  for (let i = 0; i < 32000; i++) {
    const r = 4.65 * Math.pow(random(), 1.2);
    const theta =
      ((i % 3) * Math.PI * 2) / 3 +
      2.45 * Math.log(1 + r) +
      scatter() * (random() < 0.78 ? 0.42 : 1.6);
    const spread = 0.065 + r * 0.058;
    color.copy(warm)
      .lerp(cool, THREE.MathUtils.smoothstep(r + scatter(), 1.1, 4))
      .lerp(violet, 0.45 * THREE.MathUtils.smoothstep(r, 2.6, 4.6))
      .lerp(ivory, random() ** 4);
    const x = r * Math.cos(theta) + scatter() * spread;
    const y = r * Math.sin(theta) + scatter() * spread;
    const z = scatter() * (0.28 + 0.65 * Math.exp(-r * 2));
    // Leave space between the arms and taper the outer rim.
    const intensity = 1 - 0.92 * THREE.MathUtils.smoothstep(r, 3.55, 4.65);
    star(x, y, z, color.multiplyScalar(intensity), 0.014 + random() ** 5 * 0.095);
    // Diffuse dust traces the arms without a second render pass.
    if (i % 7 === 0) star(x, y, z, color.multiplyScalar(0.075), 0.55);
  }
  // Keep distant stars stationary while the disc rotates.
  star(0, 0, 0, warm, 3.6);
  star(0, 0, 0, warm, 1.6);
  star(0, 0, 0, ivory, 0.64);
  const disc = [positions, colors, sizes].map(a => new Float32Array(a));
  positions.length = colors.length = sizes.length = 0;
  for (let i = 0; i < 1300; i++)
    star(
      scatter() * 11,
      scatter() * 11,
      random() * 6 - 4,
      color.copy(cool).lerp(ivory, random()).multiplyScalar(0.65),
      0.018 + random() ** 8 * 0.075,
    );
  return { disc, sky: [positions, colors, sizes].map(a => new Float32Array(a)) };
}

const vertexShader = `
 attribute float diameter;
 attribute vec3 tint;
 uniform float pixels;
 varying vec3 light;
 void main(){
   vec4 eye=modelViewMatrix*vec4(position,1.);
   gl_Position=projectionMatrix*eye;
   gl_PointSize=max(1.3,diameter*pixels*projectionMatrix[1][1]/(-2.*eye.z));
   light=tint;
 }`;
const fragmentShader = `
 varying vec3 light;
 void main(){
   vec2 p=gl_PointCoord*2.-1.;
   float d=dot(p,p);
   float glow=exp(-5.*d)*.48+exp(-48.*d);
   gl_FragColor=vec4(light,glow * (1.-smoothstep(.75,1.,d)));
 }`;

function StarLayer({ stars, moving }: { stars: Float32Array[]; moving: boolean }) {
  const cloud = useRef<THREE.Points>(null);
  const pixels = useThree((state) => state.size.height * state.viewport.dpr);
  const uniforms = useMemo(() => ({ pixels: { value: pixels } }), [pixels]);
  useFrame((_, dt) => {
    if (moving && cloud.current)
      cloud.current.rotation.z += Math.min(dt, 0.05) * 0.065;
  });
  return (
    <points ref={cloud} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[stars[0], 3]} />
        <bufferAttribute attach="attributes-tint" args={[stars[1], 3]} />
        <bufferAttribute attach="attributes-diameter" args={[stars[2], 1]} />
      </bufferGeometry>
      <shaderMaterial
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        uniforms={uniforms}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
      />
    </points>
  );
}

function SubjectOrbit({ angle, moving }: { angle: number; moving: boolean }) {
  const orbit = useRef<THREE.Group>(null);
  const [start] = useState(angle);
  useFrame((_, delta) => {
    if (!orbit.current) return;
    const rotation = orbit.current.rotation;
    // Take the shorter arc, including the wrap between the last and first stars.
    const difference = angle - rotation.z;
    const turn = Math.atan2(Math.sin(difference), Math.cos(difference));
    rotation.z = moving && Math.abs(turn) > 0.001
      ? THREE.MathUtils.damp(rotation.z, rotation.z + turn, 18, Math.min(delta, 0.05))
      : angle;
  });
  return (
    <group ref={orbit} rotation={[0, 0, start]}>
      <mesh>
        <ringGeometry args={[3.31, 3.33, 192]} />
        <meshBasicMaterial color="#ffdbac" opacity={0.32} transparent depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh rotation={[0, 0, -0.48]}>
        <ringGeometry args={[3.294, 3.346, 40, 1, 0, 0.48]} />
        <meshBasicMaterial color="#ffb56d" opacity={0.9} transparent depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

class SkyBoundary extends Component<{ children: ReactNode; fallback: ReactNode; onFail: () => void }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFail();
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export default function KnowledgeGalaxy({ selected, onSelect: select }: {
  selected: number;
  onSelect: (index: number) => void;
}) {
  const [supported, setSupported] = useState(() => WebGL.isWebGL2Available());
  const stars = useMemo(() => supported ? starField() : null, [supported]);
  const [playing, play] = useState(
    () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [visible, show] = useState(true);
  const panel = useRef<HTMLElement>(null);
  const controls = useRef<React.ComponentRef<typeof OrbitControls>>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    // A delayed module load shouldn't interrupt someone who moved on to search.
    if (!document.activeElement?.matches('[aria-controls="sky"]')) return;
    panel.current?.focus({ preventScroll: true });
    panel.current?.scrollIntoView({ block: "nearest" });
  }, []);
  useEffect(() => {
    const element = canvas.current;
    const useFlatMap = () => setSupported(false);
    element?.addEventListener("webglcontextlost", useFlatMap);
    return () => element?.removeEventListener("webglcontextlost", useFlatMap);
  }, [supported]);
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const pauseIfReduced = () => {
      if (motion.matches) play(false);
    };
    let inView = true;
    const updateVisibility = () => show(inView && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      updateVisibility();
    });
    motion.addEventListener("change", pauseIfReduced);
    document.addEventListener("visibilitychange", updateVisibility);
    updateVisibility();
    if (panel.current) observer.observe(panel.current);
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", pauseIfReduced);
      document.removeEventListener("visibilitychange", updateVisibility);
    };
  }, []);
  const subject = topics[selected].name;
  const moving = playing && visible;
  const flatMap = (
    <div className={s.flatMap} role="group" aria-label="Subject map">
      {topics.map(({ name, angle, label }, index) => (
        <button key={name} type="button" className={s.star}
          style={{ left: 50 + 35 * Math.cos(angle) + "%", top: 50 - 34 * Math.sin(angle) + "%" }}
          aria-label={name} title={name} aria-pressed={selected === index}
          onClick={() => select(index)}>
          {label}
        </button>
      ))}
    </div>
  );
  return (
    <section ref={panel} className={s.panel} aria-label="Knowledge galaxy"
      tabIndex={-1}>
      <div className={s.toolbar}>
        <strong>Knowledge galaxy</strong>
        {supported && (
          <>
            <button
              aria-label={playing ? "Pause galaxy" : "Play galaxy"}
              title={playing ? "Pause" : "Play"}
              onClick={() => play(!playing)}
            >
              {playing ? <Pause /> : <Play />}
            </button>
            <button
              aria-label="Reset galaxy view"
              title="Reset view"
              onClick={() => controls.current?.reset()}
            >
              <RotateCcw />
            </button>
          </>
        )}
      </div>
      <div className={s.sky}>
        {stars ? (
            <SkyBoundary fallback={flatMap} onFail={() => setSupported(false)}>
              <Canvas
                ref={canvas}
                fallback={flatMap}
                dpr={[1, 1.75]}
                frameloop={moving ? "always" : "demand"}
                camera={{ position: [0, 0, 12], fov: 46 }}
                gl={{ alpha: true, antialias: false }}
              >
                <StarLayer stars={stars.sky} moving={false} />
                <group rotation={[0.64, 0, 0.32, "ZXY"]}>
                  <StarLayer stars={stars.disc} moving={moving} />
                  <SubjectOrbit angle={topics[selected].angle} moving={moving} />
                  {topics.map(({ name, label, angle }, i) => (
                    <Html
                      key={name}
                      center
                      zIndexRange={[3, 1]}
                      position={[
                        3.32 * Math.cos(angle),
                        3.32 * Math.sin(angle),
                        0,
                      ]}
                    >
                      <button
                        className={s.star}
                        aria-label={name}
                        title={name}
                        aria-pressed={selected === i}
                        onClick={() => select(i)}
                      >
                        {label}
                      </button>
                    </Html>
                  ))}
                </group>
                <OrbitControls
                  ref={controls}
                  enablePan={false}
                  enableZoom={false}
                  enableDamping={false}
                  minPolarAngle={1.1}
                  maxPolarAngle={1.94}
                  minAzimuthAngle={-0.7}
                  maxAzimuthAngle={0.7}
                />
              </Canvas>
            </SkyBoundary>
        ) : flatMap}
      </div>
      <p className={s.current} role="status">
        <span>{String(selected + 1).padStart(2, "0")} / {String(topics.length).padStart(2, "0")}</span>
        {subject}
      </p>
      <p className={s.hint}>
        {supported ? "Drag to rotate · Select a star to explore" : "2D view · Select a star to explore"}
      </p>
      <div className={s.footer}>
        <div className={s.picker}>
        <button type="button" aria-label="Previous subject"
          onClick={() => select((selected + topics.length - 1) % topics.length)}>
          <ChevronLeft aria-hidden="true" />
        </button>
        <select
          aria-label="Galaxy subject"
          value={selected}
          onChange={(e) => select(Number(e.target.value))}
        >
          {topics.map(({ name }, i) => (
            <option key={name} value={i}>
              {name}
            </option>
          ))}
        </select>
        <button type="button" aria-label="Next subject"
          onClick={() => select((selected + 1) % topics.length)}>
          <ChevronRight aria-hidden="true" />
        </button>
        </div>
        <Link href={"/browse?search=" + encodeURIComponent(subject)} aria-label={`Search Vault for ${subject}`}>
          Search Vault <ArrowRight aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
