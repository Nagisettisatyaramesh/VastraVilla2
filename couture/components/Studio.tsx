"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRef, useState } from "react";
import { cx } from "@/lib/format";
import { use3D } from "@/lib/hooks";
import type { Product, StudioProduct } from "@/lib/types";
import { Price } from "./product";
import { Pic } from "./ui/Pic";

const ModelViewer = dynamic(() => import("./three/ModelViewer"), { ssr: false, loading: () => <div className="skeleton h-full" /> });
const PARTS = [["fabric", "Fabric"], ["border", "Border"], ["pallu", "Pallu"]] as const;

/**
 * Inspect one saree. With a real 3D scan on file this is an orbit viewer; otherwise it is a magnifier
 * over the saree's own photograph. We never show a generic model in place of the real thing.
 */
export function Inspector({ p, photo, className, priority }: { p: StudioProduct; photo?: string; className?: string; priority?: boolean }) {
  const mode = use3D(), box = useRef<HTMLDivElement>(null);
  const [three, setThree] = useState(true), [zoom, setZoom] = useState<{ x: number; y: number; k: number } | null>(null);
  const src = photo ?? p.photos[0]?.url, main = src === p.photos[0]?.url;
  const parts = main && p.inspect ? PARTS.filter(([k]) => p.inspect![k]) : [];
  const can3D = Boolean(p.modelUrl) && mode !== "none" && mode !== null;
  const at = (e: React.PointerEvent | React.MouseEvent) => {
    const r = box.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 };
  };
  /** Editors mark points on the whole photograph; convert to the cropped frame the shopper sees. */
  const focusOn = ([px, py]: [number, number]) => {
    const r = box.current!.getBoundingClientRect(), im = box.current!.querySelector("img")!, iw = im.naturalWidth || r.width, ih = im.naturalHeight || r.height, k = Math.max(r.width / iw, r.height / ih);
    const pos = (v: number, full: number, size: number, anchor: number) => Math.min(100, Math.max(0, (((v / 100) * full * k + ((size - full * k) * anchor) / 100) / size) * 100));
    setZoom({ x: pos(px, iw, r.width, parseFloat(p.focus)), y: pos(py, ih, r.height, 30), k: 3 });
  };
  const picture = src && (
    <div ref={box} className={cx("ph h-full touch-pan-y", zoom ? "cursor-zoom-out" : "cursor-zoom-in")} onPointerMove={(e) => { if (zoom && (e.pointerType === "mouse" || e.buttons)) setZoom({ ...at(e), k: zoom.k }); }} onClick={(e) => setZoom(zoom ? null : { ...at(e), k: 2.6 })} onMouseLeave={() => setZoom(null)}>
      <Pic src={src} alt={p.name} fill quality={82} priority={priority} sizes={zoom ? "160vw" : "(min-width:768px) 56vw, 100vw"} className="transition-transform duration-500 ease-out" style={{ objectPosition: p.focus.split(" ")[0] + " 30%", transform: zoom ? `scale(${zoom.k})` : "none", transformOrigin: zoom ? `${zoom.x}% ${zoom.y}%` : "50% 50%" }} />
    </div>
  );
  return (
    <div className={cx("relative overflow-hidden bg-[#e3d8c6]", className)}>
      {can3D && three ? <ModelViewer url={p.modelUrl!} name={p.name} fallback={picture} /> : picture}
      <div className="absolute top-3 left-3 flex gap-1">
        {can3D && [["3D", true], ["Photograph", false]].map(([t, v]) => <button key={String(t)} className={cx("min-h-11 px-4", three === v ? "bg-burgundy text-cream" : "bg-cream/90")} aria-pressed={three === v} onClick={() => setThree(Boolean(v))}>{t}</button>)}
      </div>
      {!(can3D && three) && src && (
        <div className="absolute inset-x-0 bottom-3 flex flex-wrap justify-center gap-1 px-3" role="group" aria-label="Look closer">
          {parts.map(([k, label]) => <button key={k} className="min-h-11 bg-cream/90 px-4 hover:bg-white" onClick={() => focusOn(p.inspect![k]!)}>{label}</button>)}
          <button className="min-h-11 bg-cream/90 px-4 hover:bg-white" onClick={() => setZoom(zoom ? null : { x: 50, y: 45, k: 2.6 })}>{zoom ? "Show whole saree" : "Look closer"}</button>
        </div>
      )}
    </div>
  );
}

export function Studio({ product, others }: { product: StudioProduct; others: Product[] }) {
  const all: StudioProduct[] = [product, ...others.filter((o) => o.id !== product.id).slice(0, 4).map((o) => ({ ...o, modelUrl: null, inspect: null }))];
  const [i, set] = useState(0), p = all[i];
  return (
    <section className="bg-[#ddd0bb]" aria-labelledby="studio">
      <div className="grid md:min-h-[96vh] md:grid-cols-[1.25fr_1fr]">
        <Inspector key={p.id} p={p} className="h-[112vw] max-h-[80svh] md:h-auto md:max-h-none" />
        <div className="flex flex-col justify-center px-[var(--gut)] py-16 md:px-[clamp(32px,5vw,96px)]">
          <h2 id="studio" className="h1">Come closer</h2>
          <p className="lead mt-5 max-w-[36ch]">{p.modelUrl ? "Turn the saree, zoom in and study it from every side." : "Press anywhere on the photograph to bring the cloth to your eye, then move across it."}</p>
          <div className="mt-10" aria-live="polite">
            <h3 className="h2"><Link href={`/saree/${p.slug}`} className="hover:text-rose-ink">{p.name}</Link></h3>
            <p className="mt-2">{[p.fabric, p.weave, p.zari].filter(Boolean).join(", ")}</p>
            <Price p={p} className="mt-2 block" />
          </div>
          <ul className="mt-8 flex gap-3" aria-label="Choose a saree to inspect">
            {all.map((o, k) => (
              <li key={o.id}><button onClick={() => set(k)} aria-pressed={k === i} aria-label={o.name} className={cx("relative block h-20 w-[60px] overflow-hidden transition-opacity", k === i ? "outline-1 outline-offset-4 outline-burgundy" : "opacity-65 hover:opacity-100")}>{o.photos[0] && <Pic src={o.photos[0].url} alt="" fill sizes="60px" className="object-cover" />}</button></li>
            ))}
          </ul>
          <Link href={`/saree/${p.slug}`} className="btn mt-10 self-start">View this saree</Link>
        </div>
      </div>
    </section>
  );
}
