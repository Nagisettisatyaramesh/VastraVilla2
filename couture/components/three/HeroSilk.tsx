"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { drapeVertex, shadowFragment, shadowVertex, silkFragment, veilFragment } from "./silk-shader";
import { borderTexture } from "./zari";
import { useOnScreen } from "@/lib/hooks";
import { Precompile } from "./Precompile";

type Live = { close: number };

function Drape({ live, still, onReady }: { live: React.RefObject<Live>; still: boolean; onReady: () => void }) {
  const { size, invalidate, frameloop } = useThree();
  const started = useRef(false);
  const aim = useRef({ x: 0.2, y: 0.5, stir: 0 });
  const portrait = size.width / size.height < 0.82;
  const segments = useMemo<[number, number]>(() => (size.width < 800 ? [260, 90] : [460, 150]), [size.width]);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 4 }, uTimeF: { value: 0 }, uAspect: { value: 1.6 }, uIn: { value: still ? 1 : 0 }, uClose: { value: 0 }, uPortrait: { value: 0 },
      uPointer: { value: new THREE.Vector2(0.2, 0.5) }, uStir: { value: 0 }, uKey: { value: new THREE.Vector2(still ? 0 : -1.5, 0) }, uFade: { value: 1 },
      uSilk: { value: new THREE.Color("#5c1228") }, uShot: { value: new THREE.Color("#c2545a") }, uEdge: { value: new THREE.Color("#35121F") }, uGold: { value: new THREE.Color("#d3ac66") },
      uBorderTex: { value: borderTexture() }, uBodyTex: { value: null }, uPalluTex: { value: null }
    }),
    [still]
  );
  // built by hand: passing `uniforms` as a JSX prop would copy them and freeze the animation
  const [shadow, veil, cloth] = useMemo(
    () => [
      new THREE.ShaderMaterial({ vertexShader: shadowVertex, fragmentShader: shadowFragment, uniforms, transparent: true, depthTest: false, depthWrite: false }),
      new THREE.ShaderMaterial({ defines: { VEIL: 1 }, vertexShader: drapeVertex, fragmentShader: veilFragment, uniforms, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide }),
      new THREE.ShaderMaterial({ vertexShader: drapeVertex, fragmentShader: silkFragment(0), uniforms, transparent: true, side: THREE.DoubleSide })
    ],
    [uniforms]
  );
  useEffect(() => {
    uniforms.uAspect.value = size.width / size.height;
    uniforms.uPortrait.value = portrait ? 1 : 0;
    invalidate();
  }, [size, portrait, uniforms, invalidate, frameloop]);

  useEffect(() => {
    if (still) return;
    const move = (e: PointerEvent) => {
      const a = aim.current, x = e.clientX / innerWidth, y = 1 - e.clientY / innerHeight;
      a.stir = Math.min(1, a.stir + Math.hypot(x - a.x, y - a.y) * 5);
      a.x = x;
      a.y = y;
    };
    addEventListener("pointermove", move, { passive: true });
    return () => removeEventListener("pointermove", move);
  }, [still]);

  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05), u = uniforms, a = aim.current;
    u.uClose.value = THREE.MathUtils.damp(u.uClose.value, live.current?.close ?? 0, still ? 1000 : 7, dt);
    // the photograph's scrim is only lifted once the cloth is there to carry the headline
    if (!started.current && u.uIn.value > 0.8) {
      started.current = true;
      onReady();
    }
    if (still) return;
    u.uTime.value += dt;
    u.uIn.value = THREE.MathUtils.damp(u.uIn.value, 1, 1.25, dt);
    u.uKey.value.x = THREE.MathUtils.damp(u.uKey.value.x, (a.x - 0.5) * 0.9, 1.3, dt);
    u.uKey.value.y = THREE.MathUtils.damp(u.uKey.value.y, (a.y - 0.5) * 0.6, 1.3, dt);
    a.stir = THREE.MathUtils.damp(a.stir, 0, 1.1, dt);
    u.uStir.value = THREE.MathUtils.damp(u.uStir.value, a.stir, 5, dt);
    u.uPointer.value.x = THREE.MathUtils.damp(u.uPointer.value.x, a.x, 4, dt);
    u.uPointer.value.y = THREE.MathUtils.damp(u.uPointer.value.y, a.y, 4, dt);
  });

  return (
    <>
      <mesh frustumCulled={false} renderOrder={0} material={shadow}>
        <planeGeometry args={[1, 1]} />
      </mesh>
      <mesh frustumCulled={false} renderOrder={1} material={veil}>
        <planeGeometry args={[1, 1, portrait ? 120 : 200, 60]} />
      </mesh>
      <mesh frustumCulled={false} renderOrder={2} material={cloth}>
        <planeGeometry args={[1, 1, ...segments]} />
      </mesh>
    </>
  );
}

/** Keeps one world unit equal to half the frame height, whatever the window size. */
function Frame() {
  const { camera } = useThree();
  useEffect(() => {
    camera.position.set(0, 0, 1 / Math.tan(THREE.MathUtils.degToRad(13)));
    camera.updateProjectionMatrix();
  }, [camera]);
  return null;
}

export default function HeroSilk({ live, still, onReady }: { live: React.RefObject<Live>; still: boolean; onReady: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const seen = useOnScreen(box, "80px"), [compiled, setCompiled] = useState(false);
  return (
    <div ref={box} className="absolute inset-0" aria-hidden>
      <Canvas frameloop={!compiled ? "never" : still ? "demand" : seen ? "always" : "never"} dpr={[1, 1.6]} camera={{ fov: 26, near: 0.1, far: 20 }} gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }} flat>
        <Frame />
        <Drape live={live} still={still} onReady={onReady} />
        <Precompile onDone={() => setCompiled(true)} />
      </Canvas>
    </div>
  );
}
