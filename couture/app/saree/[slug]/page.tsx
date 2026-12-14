import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductCard, RecentlyViewed } from "@/components/product";
import { ProductReviews, ProductView } from "@/components/ProductView";
import { getProduct, getSite } from "@/lib/api";
import { SITE_URL } from "@/lib/format";

type P = { params: Promise<{ slug: string }> };
const abs = (u: string) => (u.startsWith("/") ? SITE_URL + u : u);

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const p = await getProduct((await params).slug);
  if (!p) return { title: "Saree not found" };
  const title = p.seo.title || p.name, description = p.seo.description || p.description || [p.name, p.fabric, p.weave].filter(Boolean).join(", ");
  return { title, description, alternates: { canonical: `/saree/${p.slug}` }, openGraph: { title, description, url: `/saree/${p.slug}`, images: p.photos.slice(0, 3).map((x) => abs(x.url)) } };
}

export default async function Page({ params }: P) {
  const [p, site] = await Promise.all([getProduct((await params).slug), getSite()]);
  if (!p) notFound();
  const ld = [
    {
      "@context": "https://schema.org", "@type": "Product", name: p.name, sku: p.sku, image: p.photos.map((x) => abs(x.url)), description: p.description ?? undefined, color: p.color ?? undefined, material: p.fabric ?? undefined, brand: { "@type": "Brand", name: site.store.name },
      offers: { "@type": "Offer", priceCurrency: "INR", price: p.price, availability: `https://schema.org/${p.stock > 0 ? "InStock" : "OutOfStock"}`, url: `${SITE_URL}/saree/${p.slug}` },
      ...(p.rating && { aggregateRating: { "@type": "AggregateRating", ratingValue: p.rating, reviewCount: p.reviews.length } })
    },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [["Shop", "/shop"], [p.category, `/shop?category=${p.categorySlug}`], [p.name, `/saree/${p.slug}`]].map(([name, u], i) => ({ "@type": "ListItem", position: i + 1, name, item: SITE_URL + u })) }
  ];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <ProductView key={p.id} p={p} delivery={site.delivery} />
      <ProductReviews p={p} />
      {p.related.length > 0 && (
        <section className="wrap pb-[var(--sec)]" aria-labelledby="related">
          <h2 id="related" className="h2">You may also like</h2>
          <ul className="no-bar mt-8 grid auto-cols-[64vw] grid-flow-col gap-5 overflow-x-auto sm:auto-cols-[38vw] lg:grid-flow-row lg:auto-cols-auto lg:grid-cols-4">{p.related.slice(0, 4).map((x) => <li key={x.id}><ProductCard p={x} /></li>)}</ul>
        </section>
      )}
      <RecentlyViewed skip={p.id} />
    </>
  );
}
