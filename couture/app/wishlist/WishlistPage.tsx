"use client";
import Link from "next/link";
import { CardSkeletons, ProductCard } from "@/components/product";
import { useLines, useShop } from "@/lib/shop";

export function WishlistPage() {
  const { wish, ready, user, add, toggleWish } = useShop(), { items, error } = useLines(wish);
  if (ready && !wish.length)
    return <section className="wrap py-[clamp(70px,12vw,180px)]"><h1 className="display">Nothing saved yet</h1><p className="lead mt-6 max-w-[42ch] text-soft">Tap the heart on any saree to keep it here while you decide.</p><Link href="/shop" className="btn mt-9">Browse sarees</Link></section>;
  return (
    <section className="wrap pt-[clamp(36px,5vw,80px)] pb-[var(--sec)]">
      <h1 className="h1">Wishlist</h1>
      {ready && !user && <p className="mt-4 text-soft">Saved on this device. <Link href="/account" className="text-ink underline underline-offset-4">Sign in</Link> to keep it with your account.</p>}
      {error && <p className="err mt-6" role="alert">{error}</p>}
      <ul className="mt-10 grid grid-cols-2 gap-x-4 gap-y-12 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-6">
        {items ? items.filter((p) => wish.includes(p.id)).map((p) => (
          <li key={p.id}><ProductCard p={p} /><button className="btn btn-ghost mt-4 w-full px-3!" disabled={p.stock < 1} onClick={() => { if (add(p)) toggleWish(p); }}>{p.stock < 1 ? "Sold out" : "Move to bag"}</button></li>
        )) : !error && <CardSkeletons />}
      </ul>
    </section>
  );
}
