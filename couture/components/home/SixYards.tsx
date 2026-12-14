"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { cx } from "@/lib/format";
import { use3D, useOnScreen, usePinProgress } from "@/lib/hooks";
import type { Dye, Live } from "../three/SilkInstallation";
import { Photo } from "../ui/Photo";

const SilkInstallation = dynamic(() => import("../three/SilkInstallation"), { ssr: false });

const DYES: (Dye & { name: string })[] = [
  { name: "Burgundy", silk: "#6a1630", shot: "#d0606a", edge: "#35121F" },
  { name: "Emerald", silk: "#0f5242", shot: "#8fae4e", edge: "#5c1228" },
  { name: "Midnight", silk: "#1c2c62", shot: "#9a5fa8", edge: "#5c1228" },
  { name: "Rose", silk: "#b5666c", shot: "#e8b27a", edge: "#6a1630" }
];
const STAGES = [
  { title: "Six yards, uncut.", text: "A saree is one continuous length of cloth. Nothing is stitched, so everything is said on the loom." },
  { title: "The pallu", text: "The end that falls from the shoulder. It carries the densest zari, and it is the last thing seen as you leave a room." },
  { title: "The body", text: "Silk dyed in two colours, one each way, turns as you move. Small buttas are woven in, one by one." },
  { title: "The border", text: "Temple points climb from a band of gold. In a korvai saree, border and body are woven separately and interlocked thread by thread." }
];

/** One modelled saree, inspected from end to end as the visitor scrolls. */
export function SixYards() {
  const box = useRef<HTMLElement>(null), live = useRef<Live>({ p: 0, yaw: 0, pitch: 0, near: false }), grab = useRef<{ x: number; y: number } | null>(null);
  const mode = use3D(), near = useOnScreen(box, "900px");
  const [stage, setStage] = useState(0), [dye, setDye] = useState(0), [started, setStarted] = useState(false);
  const [scrolled, setScrolled] = useState(false), [close, setClose] = useState(false), [turn, setTurn] = useState("");
  // the second scene waits until the visitor is actually on the way to it
  useEffect(() => {
    const on = () => scrollY > 8 && setScrolled(true);
    on();
    addEventListener("scroll", on, { passive: true, once: false });
    return () => removeEventListener("scroll", on);
  }, []);
  if (near && scrolled && !started) setStarted(true);
  const face = (yaw: number, pitch: number) => {
    live.current.yaw = Math.min(1.25, Math.max(-1.25, yaw));
    live.current.pitch = Math.min(0.5, Math.max(-0.5, pitch));
    if (mode === "still") setTurn(`${live.current.yaw.toFixed(2)},${live.current.pitch.toFixed(2)}`);
  };
  const step = (v: boolean) => {
    live.current.near = v;
    setClose(v);
  };
  usePinProgress(box, (p) => {
    live.current.p = p;
    const s = Math.min(STAGES.length - 1, Math.round(p * (STAGES.length - 1)));
    setStage((was) => {
      if (was !== s) {
        live.current.yaw = live.current.pitch = 0; // each chapter opens on its own view
        live.current.near = false;
        setClose(false);
      }
      return s;
    });
  });

  if (mode === "none")
    return (
      <section className="sec" aria-label="Six yards">
        <div className="wrap grid items-center gap-12 md:grid-cols-2">
          <Photo src="https://images.unsplash.com/photo-1588140686379-1b76a52103dc" alt="Woven gold zari borders on silk" sizes="(min-width:768px) 50vw, 100vw" className="aspect-[4/5]" />
          <div className="grid gap-9">{STAGES.map((s, i) => <div key={s.title}><h2 className={i ? "h3" : "h1"}>{s.title}</h2><p className="mt-3 max-w-[44ch] text-soft">{s.text}</p></div>)}</div>
        </div>
      </section>
    );

  return (
    <section ref={box} className="relative h-[380svh] cursor-grab touch-pan-y select-none active:cursor-grabbing" aria-label="Six yards of silk, in three dimensions"
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest("button, label, input, a")) return;
        grab.current = { x: e.clientX, y: e.clientY };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const g = grab.current;
        if (!g) return;
        face(live.current.yaw + (e.clientX - g.x) * 0.006, live.current.pitch + (e.pointerType === "mouse" ? (e.clientY - g.y) * 0.004 : 0));
        grab.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerUp={() => (grab.current = null)} onPointerCancel={() => (grab.current = null)}>
      <div className="sticky top-0 h-[100svh] min-h-[560px] overflow-hidden">
        {started && mode && <SilkInstallation live={live} dye={DYES[dye]} still={mode === "still"} stage={stage} turn={turn + close} />}
        <div className="wrap pointer-events-none relative h-full pt-[calc(var(--head)+clamp(0px,3vh,32px))]">
          <div className="grid">
            {STAGES.map((s, i) => (
              <div key={s.title} className={cx("col-start-1 row-start-1 transition-all duration-700 ease-silk", stage === i ? (close ? "opacity-0" : "opacity-100") : i < stage ? "-translate-y-6 opacity-0" : "translate-y-6 opacity-0")}>
                <h2 className="h1">{s.title}</h2>
                <p className="mt-4 max-w-[38ch] md:text-[1.1rem]">{s.text}</p>
              </div>
            ))}
          </div>
          <div className={cx("pointer-events-auto mt-6 w-fit transition-[background-color,padding] duration-500", close && "bg-ivory/95 px-5 py-4")}>
          <fieldset>
              <legend className="mb-1">Silk in {DYES[dye].name.toLowerCase()}</legend>
              <div className="-ml-2 flex">
                {DYES.map((d, i) => (
                  <label key={d.name} className="grid size-11 cursor-pointer place-items-center">
                    <input type="radio" name="dye" className="peer sr-only" checked={dye === i} onChange={() => setDye(i)} aria-label={d.name} />
                    <span className="size-7 rounded-full outline-offset-4 outline-burgundy transition-transform peer-checked:outline-1 peer-focus-visible:outline-2" style={{ background: `linear-gradient(135deg, ${d.shot}, ${d.silk} 55%)` }} />
                  </label>
                ))}
              </div>
          </fieldset>
          <div className="pointer-events-auto mt-3 flex flex-wrap items-center gap-x-6">
            <button className="lnk" aria-pressed={close} onClick={() => step(!close)}>{close ? "Step back" : "See the threads"}</button>
            <span className="text-soft max-md:hidden">Drag to turn the cloth</span>
          </div>
          </div>
        </div>
      </div>
    </section>
  );
}
