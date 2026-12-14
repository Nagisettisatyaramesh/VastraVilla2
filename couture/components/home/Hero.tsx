"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { cx } from "@/lib/format";
import { use3D, useIdle, usePinProgress } from "@/lib/hooks";
import type { Site } from "@/lib/types";
import { Photo } from "../ui/Photo";

const HeroSilk = dynamic(() => import("../three/HeroSilk"), { ssr: false });
const clamp = (n: number) => Math.min(1, Math.max(0, n));

/**
 * The house signature: a length of burgundy silk is drawn across the campaign photograph.
 * It carries the headline, and scrolling draws it closed like a curtain before the next scene.
 * Without WebGL the photograph and a burgundy ground carry the same composition.
 */
export function Hero({ hero, tagline }: { hero: NonNullable<Site["content"]["hero"]>; tagline: string }) {
  const box = useRef<HTMLElement>(null), copy = useRef<HTMLDivElement>(null), tag = useRef<HTMLParagraphElement>(null), live = useRef({ close: 0 });
  const mode = use3D(), idle = useIdle(), scene = useRef<HTMLDivElement>(null);
  // depth: the photograph leans a few pixels away from the pointer while the cloth, in front of it, leans towards it
  useEffect(() => {
    if (!matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)").matches) return;
    let raf = 0, x = 0, y = 0, tx = 0, ty = 0;
    const run = () => {
      x += (tx - x) * 0.05;
      y += (ty - y) * 0.05;
      if (scene.current) scene.current.style.translate = `${x.toFixed(2)}px ${y.toFixed(2)}px`;
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.1 ? requestAnimationFrame(run) : 0;
    };
    const move = (e: PointerEvent) => {
      tx = (0.5 - e.clientX / innerWidth) * 22;
      ty = (0.5 - e.clientY / innerHeight) * 12;
      raf ||= requestAnimationFrame(run);
    };
    addEventListener("pointermove", move, { passive: true });
    return () => {
      removeEventListener("pointermove", move);
      cancelAnimationFrame(raf);
    };
  }, []);
  const [ready, setReady] = useState(false);
  usePinProgress(box, (p) => {
    live.current.close = clamp(p / 0.62);
    if (scene.current) scene.current.style.scale = String(1.045 + p * 0.06);
    const out = clamp(p / 0.3), inn = clamp((p - 0.5) / 0.25);
    if (copy.current) {
      copy.current.style.opacity = String(1 - out);
      copy.current.style.transform = `translateY(${-out * 46}px)`;
      copy.current.style.visibility = out === 1 ? "hidden" : "";
    }
    if (tag.current) {
      tag.current.style.opacity = String(inn);
      tag.current.style.transform = `translateY(${(1 - inn) * 30}px)`;
    }
  });

  const silk = mode === "full" || mode === "still";
  const words = (hero.headline ?? "The Art of Being Timeless.").split(" "), half = Math.ceil(words.length / 2) - (words.length > 4 ? 1 : 0);
  const lines = [words.slice(0, half).join(" "), words.slice(half, -1).join(" "), words.at(-1)].filter(Boolean);

  return (
    <section ref={box} className={cx("on-dark relative bg-burgundy text-cream", mode !== "none" && "h-[190svh]")} aria-label="Introduction">
      <div className="sticky top-0 h-[100svh] min-h-[600px] overflow-hidden">
        <div ref={scene} className="absolute inset-0 scale-[1.045]"><div className="dolly absolute inset-0">
        <Photo src={hero.image} alt="A woman in a red silk saree with a gold zari border, seated against carved temple stone" focus={hero.focus} focusMobile={hero.focus_mobile} sizes="100vw" priority className="!absolute inset-0" imgClass="brightness-[0.9] saturate-[0.88]" />
        </div></div>
        {/* one warm light on the stone and the silk, cool wine in the shadows */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_70%_at_68%_38%,rgb(246_205_150/0.5),transparent_70%),linear-gradient(200deg,transparent_45%,rgb(40_8_22/0.85))] mix-blend-soft-light" />
        <div className={cx("absolute inset-0 bg-[linear-gradient(90deg,#35121f_6%,rgb(53_18_31/0.86)_34%,rgb(53_18_31/0.12)_62%,transparent)] transition-opacity duration-[1600ms] max-md:bg-[linear-gradient(0deg,#35121f_24%,rgb(53_18_31/0.82)_46%,transparent_74%)]", ready && "opacity-0")} />
        {silk && idle && <HeroSilk live={live} still={mode === "still"} onReady={() => setReady(true)} />}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-[linear-gradient(rgb(28_9_16/0.82),rgb(28_9_16/0.5)_45%,transparent)]" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-[linear-gradient(0deg,rgb(40_10_22/0.72),rgb(40_10_22/0.4)_60%,transparent)] md:hidden" />
        <div ref={copy} className="wrap relative flex h-full flex-col justify-end pb-[clamp(36px,8svh,96px)] will-change-transform md:justify-center md:pt-[var(--head)] md:pb-0">
          <h1 className="display max-w-[8.5ch] text-[clamp(3.2rem,min(8.4vw,15.5svh),9.4rem)]">
            {lines.map((l, i) => <span key={i} className="line"><span style={{ "--d": `${0.25 + i * 0.12}s` } as React.CSSProperties}>{l}</span></span>)}
          </h1>
          <p className="lead fade-in mt-6 max-w-[34ch] text-ivory/90 md:mt-8" style={{ "--d": "0.85s" } as React.CSSProperties}>{hero.text}</p>
          <div className="fade-in mt-7 flex flex-wrap items-center gap-x-9 gap-y-3 md:mt-10" style={{ "--d": "1.05s" } as React.CSSProperties}>
            <Link href={hero.cta_link ?? "/collections"} className="btn btn-ivory">{hero.cta ?? "Discover the Collection"}</Link>
            <Link href={hero.cta2_link ?? "/our-story"} className="lnk">{hero.cta2 ?? "Explore Our Story"}</Link>
          </div>
        </div>
        <p ref={tag} className="h1 pointer-events-none absolute inset-0 grid place-content-center px-[var(--gut)] text-center opacity-0" aria-hidden={mode === "none"}>
          {tagline.split(/(?<=\.)\s/).map((t) => <span key={t} className="block">{t}</span>)}
        </p>
      </div>
    </section>
  );
}
