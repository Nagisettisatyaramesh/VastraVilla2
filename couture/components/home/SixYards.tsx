"use client";
import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { cx } from "@/lib/format";
import { use3D, useOnScreen, usePinProgress } from "@/lib/hooks";
import type { Dye } from "../three/SilkInstallation";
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
  const box = useRef<HTMLElement>(null), live = useRef({ p: 0 });
  const mode = use3D(), near = useOnScreen(box, "900px");
  const [stage, setStage] = useState(0), [dye, setDye] = useState(0), [started, setStarted] = useState(false);
  if (near && !started) setStarted(true);
  usePinProgress(box, (p) => {
    live.current.p = p;
    setStage(Math.min(STAGES.length - 1, Math.round(p * (STAGES.length - 1))));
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
    <section ref={box} className="relative h-[380svh]" aria-label="Six yards of silk, in three dimensions">
      <div className="sticky top-0 h-[100svh] min-h-[560px] overflow-hidden">
        {started && mode && <SilkInstallation live={live} dye={DYES[dye]} still={mode === "still"} stage={stage} />}
        <div className="wrap pointer-events-none relative h-full pt-[calc(var(--head)+clamp(0px,3vh,32px))]">
          <div className="grid">
            {STAGES.map((s, i) => (
              <div key={s.title} className={cx("col-start-1 row-start-1 transition-all duration-700 ease-silk", stage === i ? "opacity-100" : i < stage ? "-translate-y-6 opacity-0" : "translate-y-6 opacity-0")}>
                <h2 className="h1">{s.title}</h2>
                <p className="mt-4 max-w-[38ch] md:text-[1.1rem]">{s.text}</p>
              </div>
            ))}
          </div>
          <fieldset className="pointer-events-auto mt-6 w-fit">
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
        </div>
      </div>
    </section>
  );
}
