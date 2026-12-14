"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { cx, inr } from "@/lib/format";
import type { Facet, Listing as Data } from "@/lib/types";
import { ProductCard } from "./product";
import { Dialog } from "./ui/Dialog";
import { CheckIcon, CloseIcon } from "./ui/icons";

const GROUPS = [["category", "Category"], ["fabric", "Fabric"], ["color", "Colour"], ["occasion", "Occasion"], ["weave", "Weave"]] as const;
const SORTS = [["featured", "Featured"], ["new", "Newest first"], ["popular", "Most loved"], ["price-asc", "Price, low to high"], ["price-desc", "Price, high to low"]] as const;

/** Every filter lives in the URL, so a filtered view can be shared, bookmarked and reached with the back button. */
function useFilters() {
  const router = useRouter(), path = usePathname(), sp = useSearchParams(), [busy, start] = useTransition();
  const push = (fn: (q: URLSearchParams) => void, keepPage = false) => {
    const q = new URLSearchParams(sp.toString());
    fn(q);
    if (!keepPage) q.delete("page");
    start(() => router.push(`${path}${q.size ? "?" + q : ""}`, { scroll: false }));
  };
  const values = (k: string) => sp.get(k)?.split(",").filter(Boolean) ?? [];
  return {
    busy, sp, path, values, push,
    toggle: (k: string, v: string) => push((q) => {
      const cur = values(k), next = cur.some((x) => x.toLowerCase() === v.toLowerCase()) ? cur.filter((x) => x.toLowerCase() !== v.toLowerCase()) : [...cur, v];
      next.length ? q.set(k, next.join(",")) : q.delete(k);
    }),
    reset: () => push((q) => ["category", "fabric", "color", "occasion", "weave", "min", "max", "available"].forEach((k) => q.delete(k)))
  };
}

function Options({ k, label, list, f }: { k: string; label: string; list: Facet[]; f: ReturnType<typeof useFilters> }) {
  if (list.length < 2 && !f.values(k).length) return null;
  const on = f.values(k).map((x) => x.toLowerCase());
  return (
    <details className="group border-b border-line" open={on.length > 0 || k === "category"}>
      <summary className="flex min-h-14 list-none items-center justify-between text-[1.06rem] [&::-webkit-details-marker]:hidden">{label}<span className="text-xl leading-none transition-transform group-open:rotate-45" aria-hidden>+</span></summary>
      <ul className="pb-4">
        {list.map((o) => {
          const sel = on.includes(o.value.toLowerCase());
          return (
            <li key={o.value}>
              <label className="flex min-h-11 cursor-pointer items-center gap-3">
                <input type="checkbox" className="peer sr-only" checked={sel} onChange={() => f.toggle(k, o.value)} />
                <span className={cx("grid size-5 place-items-center border outline-offset-2 outline-burgundy peer-focus-visible:outline-2", sel ? "border-burgundy bg-burgundy text-cream" : "border-ink/45")}>{sel && <CheckIcon className="size-4" />}</span>
                <span className="flex-1">{o.label}</span><span className="small text-soft num">{o.count}</span>
              </label>
            </li>
          );
        })}
      </ul>
    </details>
  );
}

function PriceRange({ d, f }: { d: Data; f: ReturnType<typeof useFilters> }) {
  const { min, max } = d.facets.price;
  if (max <= min) return null;
  return (
    <form key={f.sp.toString()} className="border-b border-line py-4" onSubmit={(e) => {
      e.preventDefault();
      const x = new FormData(e.currentTarget);
      f.push((q) => (["min", "max"] as const).forEach((k) => { const v = Number(x.get(k)); v > 0 ? q.set(k, String(v)) : q.delete(k); }));
    }}>
      <p className="text-[1.06rem]">Price</p>
      <p className="small text-soft num">{inr(min)} to {inr(max)}</p>
      <div className="mt-3 flex items-center gap-2">
        <input className="inp min-h-11! px-3! py-1!" name="min" type="number" inputMode="numeric" min={0} placeholder="From" aria-label="Lowest price in rupees" defaultValue={f.sp.get("min") ?? ""} />
        <input className="inp min-h-11! px-3! py-1!" name="max" type="number" inputMode="numeric" min={0} placeholder="To" aria-label="Highest price in rupees" defaultValue={f.sp.get("max") ?? ""} />
        <button className="lnk shrink-0">Apply</button>
      </div>
    </form>
  );
}

export function Listing({ d, hideCategory }: { d: Data; hideCategory?: boolean }) {
  const f = useFilters(), [open, setOpen] = useState(false);
  const chips = GROUPS.flatMap(([k]) => f.values(k).map((v) => ({ k, v, label: d.facets[k].find((x) => x.value.toLowerCase() === v.toLowerCase())?.label ?? v })));
  const min = f.sp.get("min"), max = f.sp.get("max"), any = chips.length > 0 || min || max || f.sp.get("available");
  const page = (n: number) => { const q = new URLSearchParams(f.sp.toString()); n > 1 ? q.set("page", String(n)) : q.delete("page"); return `${f.path}${q.size ? "?" + q : ""}`; };
  const panel = (
    <>
      {GROUPS.filter(([k]) => !(hideCategory && k === "category")).map(([k, label]) => <Options key={k} k={k} label={label} list={d.facets[k]} f={f} />)}
      <PriceRange d={d} f={f} />
      <label className="flex min-h-14 cursor-pointer items-center gap-3"><input type="checkbox" className="size-5 accent-burgundy" checked={f.sp.get("available") === "1"} onChange={(e) => f.push((q) => (e.target.checked ? q.set("available", "1") : q.delete("available")))} />In stock only</label>
    </>
  );
  return (
    <div className="wrap pb-[var(--sec)]">
      <div className="sticky top-0 z-20 -mx-[var(--gut)] flex items-center justify-between gap-4 bg-ivory/97 px-[var(--gut)] py-3">
        <button className="lnk lg:hidden" onClick={() => setOpen(true)}>Filter{chips.length > 0 && ` (${chips.length})`}</button>
        <p className="text-soft max-lg:hidden" aria-live="polite">{d.total} {d.total === 1 ? "saree" : "sarees"}</p>
        <label className="flex items-center gap-2"><span className="text-soft max-sm:sr-only">Sort by</span>
          <select className="min-h-11 bg-transparent pr-1" value={f.sp.get("sort") ?? "featured"} onChange={(e) => f.push((q) => (e.target.value === "featured" ? q.delete("sort") : q.set("sort", e.target.value)))}>{SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </label>
      </div>
      <div className="mt-4 grid gap-x-[clamp(32px,4vw,72px)] lg:grid-cols-[250px_1fr]">
        <aside className="max-lg:hidden" aria-label="Filters"><div className="no-bar sticky top-20 max-h-[calc(100vh-96px)] overflow-y-auto pb-8">{panel}</div></aside>
        <div className={cx("transition-opacity", f.busy && "opacity-50")} aria-busy={f.busy}>
          {any && (
            <ul className="mb-6 flex flex-wrap gap-2">
              {chips.map((c) => <li key={c.k + c.v}><button className="flex min-h-11 items-center gap-2 bg-[#e7dccb] pr-3 pl-4 hover:bg-[#dccdb6]" onClick={() => f.toggle(c.k, c.v)} aria-label={`Remove filter ${c.label}`}>{c.label}<CloseIcon className="size-4" /></button></li>)}
              {(min || max) && <li><button className="flex min-h-11 items-center gap-2 bg-[#e7dccb] pr-3 pl-4 num" onClick={() => f.push((q) => { q.delete("min"); q.delete("max"); })} aria-label="Remove price filter">{min && max ? `${inr(+min)} to ${inr(+max)}` : min ? `From ${inr(+min)}` : `Up to ${inr(+max!)}`}<CloseIcon className="size-4" /></button></li>}
              <li><button className="lnk ml-2" onClick={f.reset}>Clear all</button></li>
            </ul>
          )}
          {d.items.length ? (
            <><h2 className="sr-only">Sarees</h2><ul className="grid grid-cols-2 gap-x-4 gap-y-11 md:grid-cols-3 md:gap-x-6 md:gap-y-16">{d.items.map((p, i) => <li key={p.id}><ProductCard p={p} priority={i < 3} sizes="(min-width:1024px) 26vw, (min-width:768px) 32vw, 46vw" /></li>)}</ul></>
          ) : (
            <div className="py-20"><h2 className="h2">No sarees match</h2><p className="mt-3 max-w-[44ch] text-soft">Try removing a filter or two. Searching for a weave, a colour or an occasion usually works best.</p>{any ? <button className="btn mt-7" onClick={f.reset}>Clear filters</button> : <Link href="/shop" className="btn mt-7">See all sarees</Link>}</div>
          )}
          {d.pages > 1 && (
            <nav className="mt-16 flex items-center justify-center gap-1" aria-label="Pages">
              {d.page > 1 && <Link className="lnk mr-4" href={page(d.page - 1)}>Previous</Link>}
              {Array.from({ length: d.pages }, (_, i) => i + 1).map((n) => <Link key={n} href={page(n)} aria-label={`Page ${n}`} aria-current={n === d.page ? "page" : undefined} className={cx("grid size-11 place-items-center num", n === d.page ? "bg-burgundy text-cream" : "hover:bg-[#e7dccb]")}>{n}</Link>)}
              {d.page < d.pages && <Link className="lnk ml-4" href={page(d.page + 1)}>Next</Link>}
            </nav>
          )}
        </div>
      </div>
      <Dialog open={open} onClose={() => setOpen(false)} label="Filters" className="drawer">
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between px-6 pt-5 pb-2"><h2 className="h3">Filter</h2><button className="-mr-2 grid size-11 place-items-center" onClick={() => setOpen(false)} aria-label="Close filters"><CloseIcon /></button></div>
          <div className="flex-1 overflow-y-auto px-6">{panel}</div>
          <div className="p-6"><button className="btn w-full" onClick={() => setOpen(false)}>Show {d.total} {d.total === 1 ? "saree" : "sarees"}</button></div>
        </div>
      </Dialog>
    </div>
  );
}
