"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { cx, photoOf } from "@/lib/format";
import type { Home } from "@/lib/types";
import { ProductCard } from "../product";
import { Photo } from "../ui/Photo";

/* ---------- product rails ---------- */
const TABS = [
  ["new", "New arrivals", "/shop?sort=new"],
  ["best", "Best sellers", "/shop?sort=popular"],
  ["trending", "Trending", "/shop?sort=popular"],
  ["wedding", "Wedding", "/shop?occasion=Wedding"]
] as const;

export function Rails({ rails }: { rails: Home["rails"] }) {
  const tabs = TABS.filter(([k]) => rails[k]?.length);
  const [on, set] = useState<(typeof TABS)[number][0]>(tabs[0]?.[0] ?? "new");
  const list = useRef<HTMLDivElement>(null);
  if (!tabs.length) return null;
  const key = (e: React.KeyboardEvent, i: number) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    const n = (i + d + tabs.length) % tabs.length;
    set(tabs[n][0]);
    (list.current?.children[n] as HTMLElement)?.focus();
  };
  const cur = tabs.find(([k]) => k === on)!;
  return (
    <section className="sec" aria-label="Featured sarees">
      <div className="wrap">
        <div ref={list} role="tablist" aria-label="Featured sarees" className="no-bar flex gap-x-[clamp(24px,3.4vw,60px)] overflow-x-auto">
          {tabs.map(([k, label], i) => (
            <button key={k} id={`tab-${k}`} role="tab" aria-selected={on === k} aria-controls="rail" tabIndex={on === k ? 0 : -1} onKeyDown={(e) => key(e, i)} onClick={() => set(k)} className={cx("h2 shrink-0 py-2 whitespace-nowrap transition-colors duration-500", on === k ? "text-burgundy" : "text-ink/70 hover:text-ink")}>{label}</button>
          ))}
        </div>
        <div key={on} id="rail" role="tabpanel" aria-labelledby={`tab-${on}`} className="fade-in no-bar mt-9 grid auto-cols-[68vw] grid-flow-col gap-5 overflow-x-auto snap-x sm:auto-cols-[40vw] lg:grid-flow-row lg:auto-cols-auto lg:grid-cols-4 lg:gap-x-6 lg:gap-y-14 lg:overflow-visible">
          {rails[on].slice(0, 8).map((p) => <div key={p.id} className="snap-start"><ProductCard p={p} sizes="(min-width:1024px) 23vw, (min-width:640px) 40vw, 68vw" /></div>)}
        </div>
        <Link href={cur[2]} className="lnk mt-10">See all {cur[1].toLowerCase()}</Link>
      </div>
    </section>
  );
}

/* ---------- shop by occasion: the words are the navigation ---------- */
const OCCASIONS = [
  ["Wedding", "1570212773364-e30cd076539e", "50% 30%"],
  ["Bridal", "1600312914724-0c318dd0eb29", "50% 35%"],
  ["Reception", "1677691256999-45d69a11b197", "50% 30%"],
  ["Festive", "1769275061721-bb6439d24ebc", "50% 30%"],
  ["Party", "1679006831648-7c9ea12e5807", "50% 30%"],
  ["Everyday", "1641699862936-be9f49b1c38d", "50% 30%"]
] as const;
const LABEL: Record<string, string> = { Party: "Party wear", Everyday: "Everyday elegance" };

export function Occasions() {
  const [on, set] = useState(0);
  return (
    <section className="sec bg-[#e9dfcf]" aria-labelledby="occasions">
      <div className="wrap grid items-center gap-10 md:grid-cols-12">
        <div className="md:col-span-7">
          <h2 id="occasions" className="lead">Dress for the occasion</h2>
          <ul className="mt-4">
            {OCCASIONS.map(([o], i) => (
              <li key={o}>
                <Link href={`/shop?occasion=${o}`} onMouseEnter={() => set(i)} onFocus={() => set(i)} className={cx("display block py-[0.07em] text-[clamp(2.7rem,6.6vw,7.4rem)] transition-[color,translate] duration-500 ease-silk", on === i ? "text-burgundy md:translate-x-[0.18em]" : "text-burgundy/100 md:text-ink/70")}>{LABEL[o] ?? o}</Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="relative aspect-[3/4] max-md:order-first md:col-span-4 md:col-start-9" aria-hidden>
          {OCCASIONS.map(([o, id, f], i) => <div key={o} className={cx("absolute inset-0 transition-opacity duration-700", on === i ? "opacity-100" : "opacity-0")}><Photo src={photoOf(id)} alt="" focus={f} sizes="(min-width:768px) 34vw, 92vw" className="h-full" /></div>)}
        </div>
      </div>
    </section>
  );
}
