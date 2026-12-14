import type { MetadataRoute } from "next";
import { getCollections, getListing } from "@/lib/api";
import { SITE_URL } from "@/lib/format";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const first = (await getListing("per=48"))!, rest = await Promise.all(Array.from({ length: first.pages - 1 }, (_, i) => getListing(`per=48&page=${i + 2}`)));
  const products = [first, ...rest].flatMap((d) => d?.items ?? []);
  return [
    ...["", "/shop", "/collections", "/lookbook", "/our-story", "/contact", "/shipping-returns", "/care", "/track", "/privacy", "/terms"].map((u) => ({ url: SITE_URL + (u || "/") })),
    ...(await getCollections()).map((c) => ({ url: `${SITE_URL}/collections/${c.slug}` })),
    ...products.map((p) => ({ url: `${SITE_URL}/saree/${p.slug}`, images: p.photos.slice(0, 1).map((x) => (x.url.startsWith("/") ? SITE_URL + x.url : x.url)) }))
  ];
}
