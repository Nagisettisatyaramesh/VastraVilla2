"use client";
import { useEffect, useState, useSyncExternalStore, type RefObject } from "react";

export function useOnScreen(ref: RefObject<HTMLElement | null>, margin = "0px") {
  const [on, set] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const io = new IntersectionObserver(([e]) => set(e.isIntersecting), { rootMargin: margin });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [ref, margin]);
  return on;
}

export function useMedia(query: string) {
  return useSyncExternalStore(
    (cb) => {
      const m = matchMedia(query);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => matchMedia(query).matches,
    () => false
  );
}
export const useReducedMotion = () => useMedia("(prefers-reduced-motion: reduce)");

/** "full" = animate, "still" = render one frame, "none" = photography only. Null until known. */
export function use3D(): "full" | "still" | "none" | null {
  const reduced = useReducedMotion();
  const [ok, set] = useState<boolean | null>(null);
  useEffect(() => {
    const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
    let gl: WebGL2RenderingContext | null = null;
    try {
      gl = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    } catch {}
    const able = Boolean(gl) && !nav.connection?.saveData && (nav.deviceMemory ?? 8) >= 3;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    set(able);
  }, []);
  return ok === null ? null : ok ? (reduced ? "still" : "full") : "none";
}

/** True once the page has loaded and the browser is idle: heavy scenes wait for this so reading and tapping come first. */
export function useIdle() {
  const [on, set] = useState(false);
  useEffect(() => {
    let id = 0, t: ReturnType<typeof setTimeout>;
    const go = () => ("requestIdleCallback" in window ? (id = requestIdleCallback(() => set(true), { timeout: 1500 })) : (t = setTimeout(() => set(true), 300)));
    if (document.readyState === "complete") go();
    else addEventListener("load", go, { once: true });
    return () => {
      removeEventListener("load", go);
      if (id) cancelIdleCallback(id);
      clearTimeout(t);
    };
  }, []);
  return on;
}

/** 0 → 1 as `ref` scrolls through a pinned (sticky) stretch. Calls back outside React to avoid re-rendering on scroll. */
export function usePinProgress(ref: RefObject<HTMLElement | null>, fn: (p: number) => void) {
  useEffect(() => {
    let raf = 0;
    const run = () => {
      raf = 0;
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect(), len = r.height - innerHeight;
      fn(len > 0 ? Math.min(1, Math.max(0, -r.top / len)) : 0);
    };
    const on = () => (raf ||= requestAnimationFrame(run));
    run();
    addEventListener("scroll", on, { passive: true });
    addEventListener("resize", on);
    return () => {
      removeEventListener("scroll", on);
      removeEventListener("resize", on);
      cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref]);
}
