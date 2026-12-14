import Link from "next/link";
import type { Collection, Product } from "@/lib/types";
import { inr } from "@/lib/format";
import { Photo } from "./ui/Photo";

type Entry = { label: string; href: string; n: number };
export type Menu = { weaves: Entry[]; fabrics: Entry[]; occasions: Entry[]; wedding: Entry[]; fresh: Product[]; bridal: Product[] };
export type MenuKey = "Shop" | "Collections" | "Wedding";

const List = ({ title, items }: { title: string; items: Entry[] }) =>
  items.length ? (
    <div>
      <p className="text-soft">{title}</p>
      <ul className="mt-2">{items.map((x) => <li key={x.href}><Link href={x.href} className="group/l flex min-h-9 items-baseline gap-2 py-1 text-[1.08rem] hover:text-rose-ink">{x.label}<span className="small text-soft num">{x.n}</span></Link></li>)}</ul>
    </div>
  ) : null;

const Pieces = ({ items }: { items: Product[] }) => (
  <ul className="col-span-5 col-start-8 grid grid-cols-2 gap-5">
    {items.slice(0, 2).map((p) => (
      <li key={p.id}><Link href={`/saree/${p.slug}`} className="group block"><Photo src={p.photos[0]?.url} alt="" focus={p.focus.split(" ")[0] + " 28%"} sizes="18vw" zoom className="aspect-[4/5] max-h-[40vh] w-full" /><p className="mt-3 leading-snug">{p.name}</p><p className="small text-soft num">{inr(p.price)}</p></Link></li>
    ))}
  </ul>
);

/** What opens under the header. Every entry and count comes from the live catalogue, so a menu never leads to an empty page. */
export function MegaPanel({ name, menu, collections }: { name: MenuKey; menu: Menu; collections: Collection[] }) {
  if (name === "Collections")
    return (
      <ul className="grid grid-cols-6 gap-5">
        {collections.slice(0, 6).map((c) => (
          <li key={c.slug}><Link href={`/collections/${c.slug}`} className="group block"><Photo src={c.image} alt="" focus="50% 28%" sizes="15vw" zoom className="aspect-[3/4]" /><p className="h3 mt-3 text-[1.25rem]">{c.title}</p><p className="small text-soft">{c.count} {c.count === 1 ? "saree" : "sarees"}</p></Link></li>
        ))}
      </ul>
    );
  if (name === "Wedding")
    return (
      <div className="grid grid-cols-12 gap-5">
        <div className="col-span-4"><p className="h3">For the ceremony and every evening around it</p><Link href="/shop?occasion=Wedding" className="lnk mt-4">See all wedding sarees</Link></div>
        <div className="col-span-2"><List title="Occasion" items={menu.wedding} /></div>
        <Pieces items={menu.bridal} />
      </div>
    );
  return (
    <div className="grid grid-cols-12 gap-5">
      <div className="col-span-2"><List title="Weave" items={menu.weaves.slice(0, 8)} /><Link href="/shop" className="lnk mt-2">See all sarees</Link></div>
      <div className="col-span-2"><List title="Fabric" items={menu.fabrics.slice(0, 8)} /></div>
      <div className="col-span-2"><List title="Occasion" items={menu.occasions.slice(0, 8)} /></div>
      <Pieces items={menu.fresh} />
    </div>
  );
}
