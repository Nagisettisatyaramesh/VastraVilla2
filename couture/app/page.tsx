import type { Metadata } from "next";
import { Hero } from "@/components/home/Hero";
import { Occasions, Rails } from "@/components/home/interactive";
import { Runway } from "@/components/home/Runway";
import { Collections, LookbookTeaser, Reviews, Story, Weaving } from "@/components/home/sections";
import { SixYards } from "@/components/home/SixYards";
import { RecentlyViewed } from "@/components/product";
import { Studio } from "@/components/Studio";
import { getHome, getListing, getSite } from "@/lib/api";

const TAGLINE = "Woven in Tradition. Designed for Tomorrow.";
export async function generateMetadata(): Promise<Metadata> {
  const { content } = await getSite();
  return { alternates: { canonical: "/" }, openGraph: { title: "Vastra Villa | The Digital Couture House", description: TAGLINE, url: "/", images: content.hero?.image ? [`${content.hero.image}${content.hero.image.includes("unsplash") ? "?w=1200&h=630&fit=crop&q=80" : ""}`] : [] } };
}

export default async function Page() {
  const [home, site, all] = await Promise.all([getHome(), getSite(), getListing("per=48")]);
  return (
    <>
      <Hero hero={site.content.hero ?? {}} tagline={TAGLINE} />
      <SixYards />
      <Collections items={home.collections} />
      <Runway sarees={all?.items ?? []} />
      <Rails rails={home.rails} />
      <Studio bench={home.bench} />
      <Weaving />
      <Occasions />
      <LookbookTeaser looks={home.lookbook} />
      <Story story={site.content.story ?? {}} />
      <Reviews items={home.reviews} />
      <RecentlyViewed />
    </>
  );
}
