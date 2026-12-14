"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { ribbonVertex, silkFragment } from "./silk-shader";
import { bodyTexture, borderTexture, palluTexture } from "./zari";
import { useOnScreen } from "@/lib/hooks";
import { Precompile } from "./Precompile";

export type Dye = { silk: string; shot: string; edge: string };
/** p: scroll progress. yaw / pitch: turned by hand. near: stepping in until single threads show. */
export type Live = { p: number; yaw: number; pitch: number; near: boolean };

/* camera stations along the saree: the whole length, then the pallu, the body, and the border in close-up */
const STOPS = [
  { pos: [0.2, 0.7, 7.8], look: [0.2, 0.62, 0] },
  { pos: [-5.9, 0.35, 5.0], look: [-5.5, 0.22, 0.2] },
  { pos: [0.9, 1.15, 4.4], look: [1.35, 0.78, 0.2] },
  { pos: [-2.2, 0.95, 2.9], look: [-2.0, 0.74, 0.1] }
] as const;

function Ribbon({ live, dye, still, stage, turn }: { live: React.RefObject<Live>; dye: Dye; still: boolean; stage: number; turn: string }) {
  const { size, camera, invalidate, gl, frameloop } = useThree();
  const segments = useMemo<[number, number]>(() => (size.width < 800 ? [320, 80] : [620, 130]), [size.width]);
  const uniforms = useMemo(
    () => ({
      uTime: { value: 9 }, uTimeF: { value: 0 }, uSpread: { value: 0 }, uStir: { value: 0 }, uKey: { value: new THREE.Vector2() }, uFade: { value: 1 }, uTouch: { value: new THREE.Vector3(99, 0, 0) },
      uSilk: { value: new THREE.Color(dye.silk) }, uShot: { value: new THREE.Color(dye.shot) }, uEdge: { value: new THREE.Color(dye.edge) }, uGold: { value: new THREE.Color("#d3ac66") },
      uBorderTex: { value: borderTexture() }, uBodyTex: { value: bodyTexture() }, uPalluTex: { value: palluTexture() }
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  const cloth = useMemo(() => new THREE.ShaderMaterial({ vertexShader: ribbonVertex, fragmentShader: silkFragment(1), uniforms, side: THREE.DoubleSide }), [uniforms]);

  const want = useMemo(() => ({ silk: new THREE.Color(dye.silk), shot: new THREE.Color(dye.shot), edge: new THREE.Color(dye.edge) }), [dye]);
  useEffect(() => invalidate(), [want, size, stage, turn, invalidate, frameloop]);

  const touch = useRef({ world: new THREE.Vector3(99, 0, 0), on: 0 });
  useEffect(() => {
    if (still) return;
    const el = gl.domElement, ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.2), v = new THREE.Vector2();
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      v.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(v, camera);
      if (ray.ray.intersectPlane(plane, touch.current.world)) touch.current.on = 1;
    };
    const leave = () => (touch.current.on = 0);
    const host = el.closest("section") ?? el;
    host.addEventListener("pointermove", move as EventListener, { passive: true });
    host.addEventListener("pointerleave", leave);
    return () => {
      host.removeEventListener("pointermove", move as EventListener);
      host.removeEventListener("pointerleave", leave);
    };
  }, [gl, camera, still]);

  const at = useRef({ pos: new THREE.Vector3(...STOPS[0].pos), look: new THREE.Vector3(...STOPS[0].look), yaw: 0, pitch: 0, near: 0 });
  const arm = useMemo(() => new THREE.Vector3(), []), ball = useMemo(() => new THREE.Spherical(), []);
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05), u = uniforms, k = still ? 1 : 1 - Math.exp(-3.2 * dt);
    if (!still) u.uTime.value += dt;
    /* with reduced motion the camera cuts straight to each chapter instead of travelling */
    const x = Math.min(0.9999, Math.max(0, still ? stage / (STOPS.length - 1) : (live.current?.p ?? 0))) * (STOPS.length - 1), i = Math.floor(x), f = THREE.MathUtils.smootherstep(x - i, 0.12, 0.88);
    const A = STOPS[i], B = STOPS[i + 1], tall = size.width / size.height < 0.9, back = tall ? 1.5 : 1, lift = tall ? 0.34 : 0;
    const mix = (a: readonly number[], b: readonly number[], n: number) => a[n] + (b[n] - a[n]) * f;
    at.current.pos.lerp(new THREE.Vector3(mix(A.pos, B.pos, 0), mix(A.pos, B.pos, 1) + lift, mix(A.pos, B.pos, 2) * back), k);
    at.current.look.lerp(new THREE.Vector3(mix(A.look, B.look, 0), mix(A.look, B.look, 1) + lift, mix(A.look, B.look, 2)), k);
    const h = at.current, l = live.current!, ease = still ? 1 : 1 - Math.exp(-6 * dt);
    h.yaw += (l.yaw - h.yaw) * ease;
    h.pitch += (l.pitch - h.pitch) * ease;
    h.near += ((l.near ? 1 : 0) - h.near) * (still ? 1 : 1 - Math.exp(-2.6 * dt));
    ball.setFromVector3(arm.copy(h.pos).sub(h.look));
    ball.theta -= h.yaw;
    ball.phi = THREE.MathUtils.clamp(ball.phi - h.pitch, 0.5, 2.5);
    ball.radius = THREE.MathUtils.lerp(ball.radius, 1.1, h.near);
    camera.position.setFromSpherical(ball).add(h.look);
    u.uKey.value.set(h.yaw * -0.5, h.pitch * 0.4);
    camera.lookAt(at.current.look);
    u.uSpread.value = x / (STOPS.length - 1);
    u.uSilk.value.lerp(want.silk, k);
    u.uShot.value.lerp(want.shot, k);
    u.uEdge.value.lerp(want.edge, k);
    u.uStir.value = THREE.MathUtils.damp(u.uStir.value, touch.current.on, 3, dt);
    if (touch.current.on) u.uTouch.value.x > 50 ? u.uTouch.value.copy(touch.current.world) : u.uTouch.value.lerp(touch.current.world, 1 - Math.exp(-5 * dt));
  });

  return (
    <mesh frustumCulled={false} material={cloth}>
      <planeGeometry args={[1, 1, ...segments]} />
    </mesh>
  );
}

export default function SilkInstallation({ live, dye, still, stage, turn }: { live: React.RefObject<Live>; dye: Dye; still: boolean; stage: number; turn: string }) {
  const box = useRef<HTMLDivElement>(null);
  const seen = useOnScreen(box, "120px"), [compiled, setCompiled] = useState(false);
  return (
    <div ref={box} className="absolute inset-0" aria-hidden>
      <Canvas frameloop={!compiled ? "never" : still ? "demand" : seen ? "always" : "never"} dpr={[1, 1.6]} camera={{ fov: 30, near: 0.1, far: 40, position: [0.3, 0.25, 7.6] }} gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }} flat>
        <Ribbon live={live} dye={dye} still={still} stage={stage} turn={turn} />
        <Precompile onDone={() => setCompiled(true)} />
      </Canvas>
    </div>
  );
}
