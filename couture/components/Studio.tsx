"use client";
import Link from "next/link";
import { useState } from "react";
import { cx } from "@/lib/format";
import type { StudioProduct } from "@/lib/types";
import { Inspector } from "./Inspector";
import { AddButton, Price, stockNote } from "./product";
import { Pic } from "./ui/Pic";

/** Come closer: a bench of sarees whose cloth can really be studied, each with a 3D model or marked fabric, border and pallu. */
export function Studio({ bench = [] }: { bench?: StudioProduct[] }) {
  const [i, set] = useState(0), p = bench[i];
  if (!p) return null;
  return (
    <section className="bg-[#e9dfcf]" aria-labelledby="studio">
      <div className="grid md:min-h-[100vh] md:grid-cols-[1.45fr_1fr]">
        <Inspector key={p.id} p={p} className="h-[124vw] max-h-[82svh] md:h-auto md:max-h-none" />
        <div className="flex flex-col justify-center px-[var(--gut)] py-14 md:px-[clamp(32px,4.4vw,84px)]">
          <h2 id="studio" className="h1">Come closer</h2>
          <p className="lead mt-5 max-w-[36ch]">{p.modelUrl ? "Turn the saree, change the light and study it from every side." : "Go straight to the border, the pallu or the weave, or press the cloth anywhere and move across it."}</p>
          <div className="mt-9" aria-live="polite">
            <h3 className="h2"><Link href={`/saree/${p.slug}`} className="hover:text-rose-ink">{p.name}</Link></h3>
            <dl className="mt-4 grid max-w-sm grid-cols-[auto_1fr] gap-x-8 gap-y-1.5">
              {([["Weave", p.weave], ["Fabric", p.fabric], ["Zari", p.zari]] as const).filter(([, v]) => v && !/^no /i.test(v)).map(([k, v]) => <div key={k} className="contents"><dt className="text-soft">{k}</dt><dd>{v}</dd></div>)}
            </dl>
            <Price p={p} className="mt-5 block text-[1.2rem]" />
            <p className="small mt-1">{stockNote(p)}</p>
          </div>
          {bench.length > 1 && (
            <ul className="mt-8 flex gap-3" aria-label="Choose a saree to inspect">
              {bench.map((o, k) => (
                <li key={o.id}><button onClick={() => set(k)} aria-pressed={k === i} aria-label={o.name} className={cx("relative block h-[84px] w-[60px] overflow-hidden transition-opacity", k === i ? "outline-1 outline-offset-4 outline-burgundy" : "opacity-65 hover:opacity-100")}>{o.photos[0] && <Pic src={o.photos[0].url} alt="" fill sizes="60px" className="object-cover" />}</button></li>
              ))}
            </ul>
          )}
          <div className="mt-9 flex flex-wrap items-center gap-x-8 gap-y-3">
            <AddButton key={p.id} p={p} className="btn" />
            <Link href={`/saree/${p.slug}`} className="lnk">View this saree</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
