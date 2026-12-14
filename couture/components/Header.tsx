"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { call } from "@/lib/client";
import { cx, inr } from "@/lib/format";
import { useShop } from "@/lib/shop";
import type { Collection, Listing } from "@/lib/types";
import { MegaPanel, type Menu, type MenuKey } from "./MegaMenu";
import { Dialog } from "./ui/Dialog";
import { BagIcon, ChevronIcon, CloseIcon, HeartIcon, MenuIcon, SearchIcon, UserIcon } from "./ui/icons";
import { Photo } from "./ui/Photo";

export const NAV = [
  ["New Arrivals", "/shop?sort=new"],
  ["Shop", "/shop"],
  ["Collections", "/collections"],
  ["Wedding", "/shop?occasion=Wedding"],
  ["Lookbook", "/lookbook"],
  ["Our Story", "/our-story"]
] as const;

export const Wordmark = ({ className }: { className?: string }) => (
  <Link href="/" aria-label="Vastra Villa, home" className={cx("font-serif uppercase tracking-[0.16em] whitespace-nowrap leading-none", className)}>
    Vastra Villa
  </Link>
);

const Count = ({ n }: { n: number }) => (n ? <span className="absolute top-1 right-0 grid h-[17px] min-w-[17px] place-items-center rounded-full bg-rose px-1 text-[11px] leading-none text-night num">{n}</span> : null);

const MEGA = ["Shop", "Collections", "Wedding"];

export function Header({ announcement, menu, collections }: { announcement: { text: string; link?: string } | null; menu: Menu; collections: Collection[] }) {
  const path = usePathname(), shop = useShop();
  const [state, set] = useState({ top: true, hidden: false });
  const last = useRef(0), bar = useRef<HTMLElement>(null), wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [mega, setMega] = useState<MenuKey | null>(null), [shown, setShown] = useState<MenuKey>("Shop");
  const hover = (k: MenuKey | null, ms: number) => {
    clearTimeout(wait.current);
    wait.current = setTimeout(() => { if (k) setShown(k); setMega(k); }, ms);
  };
  useEffect(() => {
    if (!mega) return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setMega(null);
      bar.current?.querySelector<HTMLElement>(`[data-mega="${mega}"]`)?.focus();
    };
    const out = (e: Event) => !bar.current?.contains(e.target as Node) && setMega(null);
    addEventListener("keydown", key);
    addEventListener("pointerdown", out);
    addEventListener("focusin", out);
    return () => { removeEventListener("keydown", key); removeEventListener("pointerdown", out); removeEventListener("focusin", out); };
  }, [mega]);
  useEffect(() => {
    const on = () => {
      const y = scrollY, over = path === "/" ? innerHeight * 1.5 : 12, free = path === "/" ? innerHeight * 0.85 : 12;
      set((s) => {
        const next = { top: y < over, hidden: y > free && y > last.current + 4 ? true : y < last.current - 4 || y <= free ? false : s.hidden };
        return next.top === s.top && next.hidden === s.hidden ? s : next;
      });
      last.current = y;
    };
    on();
    addEventListener("scroll", on, { passive: true });
    return () => removeEventListener("scroll", on);
  }, [path]);
  const clear = path === "/" && state.top && !mega;
  const item = "relative grid size-11 place-items-center transition-opacity hover:opacity-65";

  return (
    <>
      <a href="#main" className="fixed top-2 left-2 z-[60] -translate-y-20 bg-burgundy px-4 py-3 text-cream focus:translate-y-0">Skip to content</a>
      <header ref={bar} onPointerLeave={(e) => e.pointerType === "mouse" && hover(null, 160)} onClick={(e) => { if ((e.target as HTMLElement).closest("a")) { clearTimeout(wait.current); setMega(null); } }} className={cx("no-print inset-x-0 top-0 z-40 transition-[transform,background-color,color] duration-500 ease-silk", clear ? "on-dark text-cream" : "bg-ivory/97 text-ink", path === "/" ? "fixed" : "sticky", state.hidden && !mega && "-translate-y-full")}>
        {announcement && !clear && (
          <div className="bg-burgundy px-4 py-1.5 text-center text-[0.8rem] text-cream sm:text-[0.9rem]">
            {announcement.link ? <Link href={announcement.link} className="hover:underline">{announcement.text}</Link> : announcement.text}
          </div>
        )}
        <div className="wrap grid h-[var(--head)] grid-cols-[1fr_auto_1fr] items-center gap-4 nav:grid-cols-[auto_1fr_auto] nav:gap-[clamp(28px,4vw,72px)]">
          <nav aria-label="Main" className="hidden items-center gap-[clamp(16px,1.9vw,34px)] nav:flex">
            {NAV.map(([label, href]) => (
              <div key={label} className="flex items-center" onPointerEnter={(e) => e.pointerType === "mouse" && hover(MEGA.includes(label) ? (label as MenuKey) : null, mega ? 60 : 130)}>
              <Link href={href} className="relative py-2 whitespace-nowrap text-[0.98rem] after:absolute after:inset-x-0 after:bottom-1 after:h-px after:origin-right after:scale-x-0 after:bg-current after:transition-transform after:duration-500 after:ease-silk hover:after:origin-left hover:after:scale-x-100">
                {label}
              </Link>
              {MEGA.includes(label) && (
                <button data-mega={label} aria-expanded={mega === label} aria-controls="mega" aria-label={`${label} menu`} className="-mr-2 grid h-11 w-6 place-items-center" onClick={() => { clearTimeout(wait.current); setShown(label as MenuKey); setMega(mega === label ? null : (label as MenuKey)); }}>
                  <ChevronIcon className={cx("size-3.5 transition-transform duration-300", mega === label && "rotate-180")} />
                </button>
              )}
              </div>
            ))}
          </nav>
          <div className="flex items-center nav:hidden">
            <button className={cx(item, "-ml-2.5")} onClick={() => shop.open("menu")} aria-label="Open menu"><MenuIcon /></button>
            <button className={item} onClick={() => shop.open("search")} aria-label="Search"><SearchIcon /></button>
          </div>
          <Wordmark className="nav:order-first text-[clamp(1.06rem,1.65vw,1.6rem)]" />
          <div className="-mr-2.5 flex items-center justify-end">
            <button className={cx(item, "max-nav:hidden")} onClick={() => shop.open("search")} aria-label="Search"><SearchIcon /></button>
            <Link className={cx(item, "max-nav:hidden")} href="/account" aria-label={shop.user ? "Your account" : "Sign in"}><UserIcon /></Link>
            <Link className={item} href="/wishlist" aria-label={`Wishlist, ${shop.wish.length} saved`}><HeartIcon /><Count n={shop.wish.length} /></Link>
            <button className={item} onClick={() => shop.open("bag")} aria-label={`Shopping bag, ${shop.count} items`}><BagIcon /><Count n={shop.count} /></button>
          </div>
        </div>
        <div id="mega" role="region" aria-label={`${shown} menu`} inert={!mega} className={cx("absolute inset-x-0 top-full hidden max-h-[calc(100vh-var(--head))] overflow-y-auto bg-ivory text-ink shadow-[0_24px_40px_rgb(37_35_35/0.09)] transition-[opacity,translate,visibility] duration-400 ease-silk nav:block", mega ? "visible" : "invisible -translate-y-2 opacity-0")}>
          <div key={shown} className="wrap fade-in pt-8 pb-12" style={{ animationDuration: "0.3s" }}>{shown && <MegaPanel name={shown} menu={menu} collections={collections} />}</div>
        </div>
      </header>
    </>
  );
}

export function MobileMenu({ collections }: { collections: Collection[] }) {
  const { panel, open, user } = useShop(), path = usePathname();
  useEffect(() => open(null), [path, open]);
  const go = () => open(null);
  return (
    <Dialog open={panel === "menu"} onClose={() => open(null)} label="Menu" className="on-dark fade-in m-0 h-[100dvh] max-h-none w-screen max-w-none overflow-y-auto bg-burgundy text-ivory">
      <div className="flex min-h-full flex-col px-[var(--gut)] pb-10">
        <div className="flex h-[var(--head)] items-center justify-between">
          <span className="font-serif text-[1.06rem] uppercase tracking-[0.16em]">Vastra Villa</span>
          <button className="-mr-2.5 grid size-11 place-items-center" onClick={() => open(null)} aria-label="Close menu"><CloseIcon /></button>
        </div>
        <nav aria-label="Menu" className="mt-5 grid">
          {NAV.map(([label, href], i) => (
            <Link key={label} href={href} onClick={go} className="line py-1 font-serif text-[clamp(2.3rem,11vw,3.6rem)] leading-[1.12]"><span style={{ "--d": `${0.05 * i}s` } as React.CSSProperties}>{label}</span></Link>
          ))}
        </nav>
        <div className="mt-8 grid grid-cols-2 gap-x-5 border-t border-ivory/20 pt-5">
          {collections.map((c) => <Link key={c.slug} href={`/collections/${c.slug}`} onClick={go} className="py-2 text-ivory/85">{c.title}</Link>)}
        </div>
        <div className="mt-auto flex flex-wrap gap-x-7 pt-8">
          <button className="py-2.5" onClick={() => open("search")}>Search</button>
          <Link className="py-2.5" href="/account" onClick={go}>{user ? "Your account" : "Sign in"}</Link>
          <Link className="py-2.5" href="/wishlist" onClick={go}>Wishlist</Link>
          <button className="py-2.5" onClick={() => open("bag")}>Shopping bag</button>
        </div>
      </div>
    </Dialog>
  );
}

export function Search({ collections }: { collections: Collection[] }) {
  const { panel, open } = useShop(), router = useRouter();
  const [q, setQ] = useState("");
  const [res, setRes] = useState<{ q: string; d?: Listing; error?: string }>();
  useEffect(() => {
    const s = q.trim();
    if (s.length < 2) return;
    let live = true;
    const t = setTimeout(() => call<Listing>("GET", `/shop/products?per=6&q=${encodeURIComponent(s)}`).then((d) => live && setRes({ q: s, d }), (e: Error) => live && setRes({ q: s, error: e.message })), 220);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q]);
  const close = () => open(null), has = q.trim().length > 1, d = has ? res?.d : undefined;
  return (
    <Dialog open={panel === "search"} onClose={close} label="Search" className="fade-in m-0 max-h-[100dvh] w-screen max-w-none overflow-y-auto bg-cream pb-12">
      <form className="wrap flex items-center gap-4 border-b border-line py-6" onSubmit={(e) => { e.preventDefault(); if (q.trim()) { close(); router.push(`/shop?q=${encodeURIComponent(q.trim())}`); } }}>
        <SearchIcon className="size-7 shrink-0" />
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} role="searchbox" inputMode="search" enterKeyHint="search" aria-label="Search sarees" placeholder="Search by weave, colour or occasion" className="h2 w-full min-w-0 bg-transparent py-1 outline-none placeholder:text-soft/70" />
        <button type="button" className="grid size-11 shrink-0 place-items-center" onClick={close} aria-label="Close search"><CloseIcon /></button>
      </form>
      <div className="wrap pt-8">
        {!has && (
          <div className="flex flex-wrap gap-x-8 gap-y-1">
            {collections.map((c) => <Link key={c.slug} href={`/collections/${c.slug}`} onClick={close} className="h3 py-1.5 hover:text-rose-ink">{c.title}</Link>)}
          </div>
        )}
        {has && res?.error && <p role="alert">{res.error}</p>}
        {has && d && d.total === 0 && <p>Nothing matches “{res!.q}”. Try a weave such as Banarasi, or a colour.</p>}
        {d && d.total > 0 && (
          <>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 lg:grid-cols-6">
              {d.items.map((p) => (
                <li key={p.id}>
                  <Link href={`/saree/${p.slug}`} onClick={close} className="group block">
                    <Photo src={p.photos[0]?.url} alt="" focus={p.focus} sizes="(min-width:1024px) 16vw, 45vw" zoom className="aspect-[3/4]" />
                    <p className="mt-2.5 leading-snug">{p.name}</p>
                    <p className="small text-soft num">{inr(p.price)}</p>
                  </Link>
                </li>
              ))}
            </ul>
            {d.total > d.items.length && <Link className="lnk mt-7" href={`/shop?q=${encodeURIComponent(res!.q)}`} onClick={close}>See all {d.total} sarees</Link>}
          </>
        )}
      </div>
    </Dialog>
  );
}
