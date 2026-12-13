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
import { ArrowRight, Pause, Play, RotateCcw } from "lucide-react";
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
  const warm = new THREE.Color("#ff994b"),
    cool = new THREE.Color("#809fff");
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
    const color = warm
      .clone()
      .lerp(cool, THREE.MathUtils.smoothstep(r + scatter(), 1.1, 4))
      .lerp(new THREE.Color("#fff6da"), random() ** 4);
    const x = r * Math.cos(theta) + scatter() * spread;
    const y = r * Math.sin(theta) + scatter() * spread;
    const z = scatter() * (0.28 + 0.65 * Math.exp(-r * 2));
    star(x, y, z, color, 0.014 + random() ** 5 * 0.095);
    // Diffuse dust traces the arms without a second render pass.
    if (i % 7 === 0) star(x, y, z, color.clone().multiplyScalar(0.09), 0.55);
  }
  for (let i = 0; i < 1300; i++)
    star(
      scatter() * 11,
      scatter() * 11,
      random() * 6 - 4,
      cool.clone().lerp(warm, random()),
      0.018 + random() ** 8 * 0.075,
    );
  // Broad, overlapping sprites form the luminous central bulge.
  star(0, 0, 0, warm, 3.6);
  star(0, 0, 0, warm, 1.6);
  star(0, 0, 0, new THREE.Color("#fff3cb"), 0.64);
  return [positions, colors, sizes].map((a) => new Float32Array(a));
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

function Spiral({ moving }: { moving: boolean }) {
  const stars = useMemo(() => starField(), []);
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

class SkyBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <p role="status">
        3D is unavailable here. Choose a subject below to explore the Vault.
      </p>
    ) : (
      this.props.children
    );
  }
}

export default function KnowledgeGalaxy() {
  const [supported] = useState(() => WebGL.isWebGL2Available());
  const [selected, select] = useState(0);
  const [playing, play] = useState(
    () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [visible, show] = useState(true);
  const panel = useRef<HTMLElement>(null);
  const controls = useRef<React.ComponentRef<typeof OrbitControls>>(null);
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
  return (
    <section ref={panel} className={s.panel} aria-label="Knowledge galaxy">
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
      {supported ? (
        <>
          <div className={s.sky}>
            <SkyBoundary>
              <Canvas
                dpr={[1, 1.75]}
                frameloop={moving ? "always" : "demand"}
                camera={{ position: [0, 0, 12], fov: 46 }}
                gl={{ alpha: true, antialias: false }}
              >
                <group rotation={[0.64, 0, 0.32, "ZXY"]}>
                  <Spiral moving={moving} />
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
          </div>
          <p className={s.hint}>Drag to rotate · Select a star to explore</p>
        </>
      ) : (
        <p className={s.hint} role="status">
          3D is unavailable here. Choose a subject below to search the Vault.
        </p>
      )}
      <div className={s.footer}>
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
        <Link href={"/browse?search=" + encodeURIComponent(subject)}>
          Search Vault <ArrowRight />
        </Link>
      </div>
    </section>
  );
}
