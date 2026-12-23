"use client";
import { useEffect, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer, RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import { calendarState, type TileKind } from "@/lib/motion/calendarState";

/* The signature object: a desk calendar block, three weeks of day keys. The keys follow Sam's sample plan (the made-up patient):
   violet = chemo day, blue = usual low-count day, orange = extra care day, which stands up and glows.
   Plain days stay plain cream on purpose: no colour here may say a day is safe. Decorative (aria-hidden), no text on it. */
const COLS = 7;
const STEP = 0.78;
const KEY = 0.68;
const LOOK: Record<TileKind, { color: string; lift: number; glow: number }> = {
  plain: { color: "#fff6e8", lift: 0, glow: 0 },
  chemo: { color: "#8463b4", lift: 0.12, glow: 0.05 },
  low: { color: "#6f9fce", lift: 0.1, glow: 0.05 },
  extra: { color: "#e4571f", lift: 0.36, glow: 0.55 },
};
const REST = { x: 0.92, y: -0.5, z: 0.16 };
const FACING = { x: 1.42, y: 0.04, z: 0 };
const smooth = (t: number) => t * t * (3 - 2 * t);

function Key({ kind, index, rows }: { kind: TileKind; index: number; rows: number }) {
  const ref = useRef<THREE.Group>(null);
  const mat = useRef<THREE.MeshPhysicalMaterial>(null);
  const look = LOOK[kind];
  const x = ((index % COLS) - (COLS - 1) / 2) * STEP;
  const z = (Math.floor(index / COLS) - (rows - 1) / 2) * STEP + 0.2;
  useFrame(({ clock }) => {
    if (!ref.current || !mat.current) return;
    // a slow wave runs through the extra care days, one after another, like a finger along the row
    const wave = kind === "extra" ? Math.max(0, Math.sin(clock.elapsedTime * 1.3 - index * 0.55)) : 0;
    ref.current.position.y = 0.36 + look.lift + wave * 0.12 + (kind === "extra" ? calendarState.turn * 0.25 : 0);
    mat.current.emissiveIntensity = look.glow + wave * 0.5;
  });
  return (
    <group ref={ref} position={[x, 0.36 + look.lift, z]}>
      <RoundedBox args={[KEY, 0.42, KEY]} radius={0.12} smoothness={6}>
        <meshPhysicalMaterial ref={mat} color={look.color} emissive={look.color} emissiveIntensity={look.glow} roughness={0.36} clearcoat={1} clearcoatRoughness={0.14} envMapIntensity={0.9} />
      </RoundedBox>
    </group>
  );
}

function Block({ tiles, onReady }: { tiles: readonly TileKind[]; onReady: () => void }) {
  const root = useRef<THREE.Group>(null);
  const pointer = useRef({ x: 0, y: 0 });
  const told = useRef(false);
  const rows = Math.ceil(tiles.length / COLS);
  const w = COLS * STEP + 0.5;
  const d = rows * STEP + 1.25;
  useEffect(() => {
    const move = (e: PointerEvent) => { pointer.current = { x: (e.clientX / window.innerWidth) * 2 - 1, y: (e.clientY / window.innerHeight) * 2 - 1 }; };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, []);
  useFrame(({ clock }, dt) => {
    if (!told.current) { told.current = true; onReady(); }
    const r = root.current;
    if (!r) return;
    const t = smooth(calendarState.turn);
    const k = 1 - Math.pow(0.003, dt);
    const mix = THREE.MathUtils.lerp;
    r.rotation.x += (mix(REST.x, FACING.x, t) + pointer.current.y * 0.1 - r.rotation.x) * k;
    r.rotation.y += (mix(REST.y, FACING.y, t) + pointer.current.x * 0.22 - r.rotation.y) * k;
    r.rotation.z += (mix(REST.z, FACING.z, t) - r.rotation.z) * k;
    r.position.y = Math.sin(clock.elapsedTime * 0.8) * 0.05;
  });
  return (
    <group ref={root} rotation={[REST.x, REST.y, REST.z]}>
      <RoundedBox args={[w, 0.5, d]} radius={0.2} smoothness={6} position={[0, 0, -0.18]}>
        <meshPhysicalMaterial color="#f3dcc4" roughness={0.42} clearcoat={0.9} clearcoatRoughness={0.2} />
      </RoundedBox>
      {/* the binding along the top edge */}
      <RoundedBox args={[w - 0.3, 0.26, 0.56]} radius={0.12} smoothness={6} position={[0, 0.3, -d / 2 + 0.2]}>
        <meshPhysicalMaterial color="#6b240a" roughness={0.35} clearcoat={1} clearcoatRoughness={0.12} />
      </RoundedBox>
      {[-1.9, -0.65, 0.65, 1.9].map((x) => (
        <mesh key={x} position={[x, 0.34, -d / 2 + 0.05]} rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[0.32, 0.055, 20, 48]} />
          <meshStandardMaterial color="#e8ddd0" metalness={1} roughness={0.18} envMapIntensity={1.4} />
        </mesh>
      ))}
      {tiles.map((kind, i) => <Key key={i} kind={kind} index={i} rows={rows} />)}
    </group>
  );
}

export default function CalendarScene({ tiles, onReady }: { tiles: readonly TileKind[]; onReady: () => void }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    if (wrap.current) io.observe(wrap.current);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={wrap} style={{ position: "absolute", inset: 0 }}>
      <Canvas frameloop={visible ? "always" : "never"} dpr={[1.5, 2]} camera={{ position: [0, 0, 11.5], fov: 32 }} gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}>
        <Environment resolution={256} frames={1}>
          <color attach="background" args={["#7a5a45"]} />
          <Lightformer form="rect" intensity={4.5} color="#fff4e4" position={[-4, 6, 5]} scale={[8, 5, 1]} target={[0, 0, 0]} />
          <Lightformer form="rect" intensity={3} color="#ffbc95" position={[6, 1, 2]} scale={[3, 8, 1]} target={[0, 0, 0]} />
          <Lightformer form="rect" intensity={2} color="#ffffff" position={[0, 3, 8]} scale={[10, 1.4, 1]} target={[0, 0, 0]} />
        </Environment>
        <directionalLight position={[-3, 6, 6]} intensity={1.7} color="#fff1df" />
        <group position={[0, 0.2, 0]}><Block tiles={tiles} onReady={onReady} /></group>
      </Canvas>
    </div>
  );
}
