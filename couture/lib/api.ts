import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import type { Menu } from "@/components/MegaMenu";
import type { Collection, Home, Listing, Look, ProductDetail, Site } from "./types";

const API = process.env.API_URL ?? "http://localhost:4000";

export class ApiDown extends Error {}

/** Server-side read. Signed-in shoppers' cookie is passed on so trade accounts see their own prices. */
async function read<T>(path: string, { personal = false, revalidate = 30 } = {}): Promise<T | null> {
  const token = personal ? (await cookies()).get("vv_session")?.value : undefined;
  let r: Response;
  try {
    r = await fetch(`${API}/api/shop${path}`, token ? { headers: { cookie: `vv_session=${token}` }, cache: "no-store" } : { next: { revalidate } });
  } catch {
    throw new ApiDown("The boutique's server can't be reached");
  }
  if (r.status === 404) return null;
  if (!r.ok) throw new ApiDown(`The boutique's server answered ${r.status}`);
  return r.json();
}

export const getSite = cache(async () => (await read<Site>("/site"))!);
export const getHome = cache(async () => (await read<Home>("/home", { personal: true, revalidate: 10 }))!);
// price and stock are never served from a cache
export const getProduct = cache((slug: string) => read<ProductDetail>(`/products/${encodeURIComponent(slug)}`, { personal: true, revalidate: 0 }));
export const getListing = (qs: string) => read<Listing>(`/products?${qs}`, { personal: true, revalidate: 0 });
export const getCollections = cache(async () => (await read<Collection[]>("/collections")) ?? []);
/** Navigation menus, built from what is really in the catalogue. Prices here are retail; product pages show trade prices. */
export const getMenu = cache(async (): Promise<Menu> => {
  const [all, fresh, wed] = await Promise.all(["per=1", "per=2&sort=new&available=1", "per=2&occasion=Wedding&sort=price-desc&available=1"].map((q) => read<Listing>(`/products?${q}`, { revalidate: 60 })));
  const pick = (k: "category" | "fabric" | "occasion") => (all?.facets[k] ?? []).map((f) => ({ label: f.label, n: f.count, href: `/shop?${k}=${encodeURIComponent(f.value)}` }));
  const occasions = pick("occasion");
  return { weaves: pick("category"), fabrics: pick("fabric"), occasions, wedding: occasions.filter((o) => /wedding|bridal|reception|festive/i.test(o.label)), fresh: fresh?.items ?? [], bridal: wed?.items ?? [] };
});
export const getLookbook = cache(async () => (await read<Look[]>("/lookbook")) ?? []);
