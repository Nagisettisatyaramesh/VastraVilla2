"use client";
import { OrbitControls, useGLTF } from "@react-three/drei";
import { Canvas, useThree } from "@react-three/fiber";
import { Component, Suspense, useEffect, useState } from "react";
import * as THREE from "three";
import { cx } from "@/lib/format";
type Orbit = { target: THREE.Vector3; minDistance: number; maxDistance: number; update: () => void };

/** Camera presets, as a direction from the model and a distance factor. */
const VIEWS = {
  Front: { dir: [0, 0, 1], k: 1 },
  Back: { dir: [0, 0, -1], k: 1 },
  Side: { dir: [1, 0, 0.15], k: 1 },
  "Close up": { dir: [0.25, 0.1, 1], k: 0.42 }
} as const;
type View = keyof typeof VIEWS;

function Model({ url, view }: { url: string; view: { name: View; n: number } }) {
  const { scene } = useGLTF(url);
  const { camera, controls, invalidate } = useThree();
  useEffect(() => {
    const box = new THREE.Box3().setFromObject(scene), c = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2;
    const { dir, k } = VIEWS[view.name], d = (r / Math.sin(THREE.MathUtils.degToRad(17))) * k;
    camera.position.copy(c).add(new THREE.Vector3(...dir).normalize().multiplyScalar(d));
    camera.near = r / 100;
    camera.far = r * 20;
    camera.updateProjectionMatrix();
    const o = controls as unknown as Orbit | null;
    if (o) {
      o.target.copy(c);
      o.minDistance = r * 0.5;
      o.maxDistance = r * 5;
      o.update();
    }
    invalidate();
  }, [scene, view, camera, controls, invalidate]);
  return <primitive object={scene} />;
}

class Catch extends Component<{ children: React.ReactNode; fallback: React.ReactNode }, { bad: boolean }> {
  state = { bad: false };
  static getDerivedStateFromError() {
    return { bad: true };
  }
  render() {
    return this.state.bad ? this.props.fallback : this.props.children;
  }
}

/** Real 3D scan of a product: drag to rotate, scroll or pinch to zoom. Renders only when something changes. */
export default function ModelViewer({ url, name, fallback }: { url: string; name: string; fallback: React.ReactNode }) {
  const [view, setView] = useState<{ name: View; n: number }>({ name: "Front", n: 0 });
  return (
    <Catch fallback={fallback}>
      <div className="relative h-full">
        <Canvas frameloop="demand" dpr={[1, 2]} camera={{ fov: 34 }} role="img" aria-label={`3D model of ${name}. Drag to rotate.`} gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}>
          <ambientLight intensity={0.5} />
          <hemisphereLight args={["#fff4e2", "#5b3a3f", 1.1]} />
          <directionalLight position={[4, 5, 6]} intensity={2.4} color="#fff0dc" />
          <directionalLight position={[-5, 2, -4]} intensity={1.2} color="#f0c9c6" />
          <Suspense fallback={null}>
            <Model url={url} view={view} />
          </Suspense>
          <OrbitControls makeDefault enablePan={false} enableDamping dampingFactor={0.08} />
        </Canvas>
        <div className="absolute inset-x-0 bottom-3 flex flex-wrap justify-center gap-x-1" role="group" aria-label="Views">
          {(Object.keys(VIEWS) as View[]).map((v) => <button key={v} aria-pressed={view.name === v} onClick={() => setView({ name: v, n: view.n + 1 })} className={cx("min-h-11 px-4", view.name === v ? "bg-burgundy text-cream" : "bg-cream/85 hover:bg-white")}>{v}</button>)}
        </div>
      </div>
    </Catch>
  );
}
