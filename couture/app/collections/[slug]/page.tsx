import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Listing } from "@/components/Listing";
import { Photo } from "@/components/ui/Photo";
import { WeaveBand } from "@/components/ui/WeaveBand";
import { getCollections, getListing } from "@/lib/api";
import { toQuery, type Search } from "@/lib/query";

type P = { params: Promise<{ slug: string }>; searchParams: Promise<Search> };
const find = async (p: P["params"]) => { const { slug } = await p; return (await getCollections()).find((c) => c.slug === slug); };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const c = await find(params);
  return c ? { title: c.title, description: c.description ?? undefined, alternates: { canonical: `/collections/${c.slug}` }, openGraph: { title: c.title, images: c.image ? [c.image] : [] } } : {};
}

export default async function Page({ params, searchParams }: P) {
  const c = await find(params);
  if (!c) notFound();
  const d = await getListing(toQuery(await searchParams, { collection: c.slug }));
  if (!d) notFound();
  return (
    <>
      <header className="mb-8 grid items-stretch bg-burgundy text-ivory md:grid-cols-2">
        <div className="flex flex-col justify-end px-[var(--gut)] py-14 md:py-20"><h1 className="display text-[clamp(2.8rem,6.6vw,7.4rem)]">{c.title}</h1><p className="lead mt-6 max-w-[40ch] text-ivory/85">{c.description}</p><WeaveBand slug={c.slug} className="mt-9 text-gold" /></div>
        <Photo src={c.image} alt="" focus="50% 26%" sizes="(min-width:768px) 50vw, 100vw" priority className="h-[88vw] max-h-[78svh] md:h-[78svh] max-md:order-first" />
      </header>
      <Listing d={d} hideCategory />
    </>
  );
}
