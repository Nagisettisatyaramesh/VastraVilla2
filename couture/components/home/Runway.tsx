"use client";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { cx, inr, photoOf } from "@/lib/format";
import type { Product } from "@/lib/types";
import { Photo } from "../ui/Photo";

/* widths and offsets vary so the line-up has the rhythm of a show, not a carousel */
const LOOKS = [
  { id: "1610030469983-98e550d6193c", alt: "Plum saree with a broad gold border, worn with a black velvet blouse", size: "w-[78vw] md:w-[31vw] aspect-[3/4]", at: "md:self-end" },
  { id: "1610189012906-4c0aa9b9781e", alt: "Indigo ikat saree with a silver pallu, spread wide as the model sits", size: "w-[86vw] md:w-[58vw] aspect-[4/3] md:aspect-[16/10]", at: "md:self-center", focus: "50% 55%" },
  { id: "1609748340041-f5d61e061ebc", alt: "Mint organza saree, the pallu falling straight from the shoulder", size: "w-[64vw] md:w-[23vw] aspect-[3/4]", at: "md:self-start" },
  { id: "1610030469668-8e9f641aaf27", alt: "Black saree with a silver woven border", size: "w-[78vw] md:w-[34vw] aspect-[4/5]", at: "md:self-end" },
  { id: "1610189013429-a703f4b245cf", alt: "Portrait in indigo ikat with a magenta and yellow border", size: "w-[70vw] md:w-[27vw] aspect-[3/4]", at: "md:self-center" },
  { id: "1610189026205-27510cfc52f8", alt: "Three models in plum Paithani sarees with peacock blouses", size: "w-[78vw] md:w-[33vw] aspect-[4/5]", at: "md:self-start" }
];

const split = (s: string) => { const a = s.split(" "); return [a.filter((x) => !x.includes("aspect")).join(" "), a.filter((x) => x.includes("aspect")).join(" ")]; };

/** Desktop: vertical scroll walks the line-up sideways. Touch: a native horizontal swipe. */
export function Runway({ sarees }: { sarees: Product[] }) {
  const box = useRef<HTMLElement>(null), track = useRef<HTMLDivElement>(null), line = useRef<HTMLDivElement>(null);
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia();
    mm.add("(min-width: 768px) and (prefers-reduced-motion: no-preference) and (hover: hover)", () => {
      const t = track.current!, dist = () => t.scrollWidth - innerWidth;
      const size = () => (box.current!.style.height = `${dist() + innerHeight}px`);
      size();
      ScrollTrigger.addEventListener("refreshInit", size);
      const walk = gsap.to(t, { x: () => -dist(), ease: "none", scrollTrigger: { trigger: box.current, start: "top top", end: "bottom bottom", scrub: 0.6, invalidateOnRefresh: true, onUpdate: (s) => line.current && (line.current.style.transform = `scaleX(${s.progress})`) } });
      gsap.utils.toArray<HTMLElement>("img", t).forEach((img) =>
        gsap.fromTo(img, { xPercent: -5, scale: 1.12 }, { xPercent: 5, scale: 1.12, ease: "none", scrollTrigger: { trigger: img.parentElement, containerAnimation: walk, start: "left right", end: "right left", scrub: true } })
      );
      return () => {
        ScrollTrigger.removeEventListener("refreshInit", size);
        if (box.current) box.current.style.height = "";
      };
    }, box);
    return () => mm.revert();
  }, []);

  return (
    <section ref={box} className="on-dark relative bg-burgundy text-ivory" aria-labelledby="runway">
      <div className="top-0 flex items-center overflow-hidden md:sticky md:h-screen [@media(hover:none)]:static [@media(hover:none)]:h-auto">
        <div ref={track} tabIndex={0} role="group" aria-label="Runway looks, scroll sideways" className="no-bar flex snap-x scroll-px-[var(--gut)] gap-5 overflow-x-auto px-[var(--gut)] py-20 max-md:items-end md:h-full md:gap-[5vw] md:overflow-visible md:pt-[12vh] md:pb-[8vh] motion-reduce:md:overflow-x-auto [@media(hover:none)]:overflow-x-auto">
          <div className="flex w-[78vw] shrink-0 snap-start flex-col justify-center md:w-[36vw] md:self-center">
            <h2 id="runway" className="display">The couture runway</h2>
            <p className="lead mt-6 max-w-[32ch] text-ivory/85">Six looks, one red room. Nothing on stage but the cloth and the woman wearing it.</p>
          </div>
          {LOOKS.map((l) => {
            // the caption names the saree only when this very photograph belongs to one in the catalogue
            const p = sarees.find((s) => s.photos.some((x) => x.url.includes(l.id))), [w, ratio] = split(l.size);
            const look = <Photo src={photoOf(l.id)} alt={l.alt} focus={l.focus ?? "50% 25%"} sizes="(min-width:768px) 50vw, 80vw" className={cx("max-h-[68vh] w-full bg-wine!", ratio)} imgClass="saturate-[0.82] brightness-[0.9] transition-[filter] duration-700 group-hover:brightness-100 group-hover:saturate-100" />;
            return (
              <figure key={l.id} className={cx("shrink-0 snap-center", w, l.at)}>
                {p ? (
                  <Link href={`/saree/${p.slug}`} className="group block">
                    {look}
                    <figcaption className="mt-4 flex flex-wrap items-baseline justify-between gap-x-6"><span className="h3">{p.name}</span><span className="text-ivory/80 num">{p.stock < 1 ? "Sold out" : inr(p.price)}</span><span className="small w-full text-ivory/75">{[p.weave, p.fabric].filter(Boolean).join(", ")}</span></figcaption>
                  </Link>
                ) : look}
              </figure>
            );
          })}
          <div className="flex w-[70vw] shrink-0 snap-start flex-col items-start justify-center md:w-[26vw] md:self-center">
            <p className="h2">The season, complete.</p>
            <Link href="/shop?sort=new" className="btn btn-ivory mt-7">See new arrivals</Link>
          </div>
        </div>
        <div className="absolute inset-x-[var(--gut)] bottom-6 hidden h-px bg-ivory/20 md:motion-safe:block [@media(hover:none)]:hidden!" aria-hidden><div ref={line} className="h-full origin-left scale-x-0 bg-gold" style={{ transform: "scaleX(0)", scale: "1" }} /></div>
      </div>
    </section>
  );
}
