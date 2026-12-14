import type { Metadata } from "next";
import Link from "next/link";
import { LookSpread } from "@/components/home/sections";
import { getLookbook } from "@/lib/api";
export const metadata: Metadata = { title: "Lookbook", description: "Sarees photographed the way they are lived in.", alternates: { canonical: "/lookbook" } };
export default async function Page() {
  const looks = await getLookbook();
  return (
    <>
      <header className="wrap pt-[clamp(36px,6vw,96px)] pb-[clamp(36px,5vw,80px)]"><h1 className="display text-[clamp(3.6rem,15vw,17rem)]">Lookbook</h1></header>
      {looks.length ? <div className="grid gap-[var(--sec)]">{looks.map((l, i) => <LookSpread key={l.id} l={l} i={i} as="h2" />)}</div> : <p className="wrap lead">The next story is being photographed.</p>}
      <div className="wrap py-[var(--sec)]"><Link href="/shop" className="btn">Shop all sarees</Link></div>
    </>
  );
}
