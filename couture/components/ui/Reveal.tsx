"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** One observer for every [data-rv] on the page. The hidden state only applies once `html.anim` is set here, so content is never lost without JS. */
export function Reveals() {
  const path = usePathname();
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = document.documentElement;
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => {
        if (!e.isIntersecting && e.boundingClientRect.top > 0) return;
        e.target.classList.add("in");
        io.unobserve(e.target);
      }),
      { rootMargin: "0px 0px -8% 0px" }
    );
    const scan = () => document.querySelectorAll<HTMLElement>("[data-rv]:not(.in)").forEach((el) => {
      if (!root.classList.contains("anim") && el.getBoundingClientRect().top < innerHeight) el.classList.add("in");
      io.observe(el);
    });
    scan();
    root.classList.add("anim");
    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, [path]);
  return null;
}
