import type { Metadata } from "next";
import Link from "next/link";
import { Photo } from "@/components/ui/Photo";
import { WeaveBand } from "@/components/ui/WeaveBand";
import { getCollections } from "@/lib/api";
import { cx } from "@/lib/format";

export const metadata: Metadata = { title: "Collections", description: "Kanchipuram, Banarasi, Paithani, Pochampally ikat, organza and contemporary sarees.", alternates: { canonical: "/collections" } };

export default async function Page() {
  const all = await getCollections();
  return (
    <div className="wrap pb-[var(--sec)]">
      <h1 className="display pt-[clamp(36px,6vw,96px)] pb-[clamp(36px,5vw,80px)]">Collections</h1>
      <ul className="grid gap-[clamp(56px,8vw,130px)]">
        {all.map((c, i) => (
          <li key={c.slug}>
            <Link href={`/collections/${c.slug}`} className="group grid items-end gap-6 md:grid-cols-12 md:gap-12">
              <div data-rv="img" className={cx("md:col-span-7", i % 2 === 1 && "md:order-2 md:col-start-6")}><Photo src={c.image} alt="" focus="50% 28%" sizes="(min-width:768px) 56vw, 92vw" zoom priority={i === 0} className="aspect-[5/4]" /></div>
              <div className={cx("md:col-span-4", i % 2 ? "md:order-1 md:col-start-1" : "md:col-start-9")}>
                <WeaveBand slug={c.slug} className="mb-5 text-gold-ink" /><h2 className="h1 text-[clamp(2.4rem,4.3vw,5rem)]">{c.title}</h2><p className="mt-4 text-soft">{c.description}</p><p className="lnk mt-4">See {c.count} {c.count === 1 ? "saree" : "sarees"}</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
