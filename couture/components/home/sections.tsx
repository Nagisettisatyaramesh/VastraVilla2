import Link from "next/link";
import { cx, photoOf } from "@/lib/format";
import type { Collection, Home, Look } from "@/lib/types";
import { Photo } from "../ui/Photo";
import { WeaveBand } from "../ui/WeaveBand";

/* ---------- signature collections: a hung exhibition, every frame a different size ---------- */
const HANG = [
  "md:col-span-7 aspect-[4/5] md:aspect-[5/6]",
  "md:col-span-4 md:col-start-9 md:mt-[22vw] aspect-[3/4]",
  "md:col-span-4 md:col-start-2 md:mt-[4vw] aspect-[3/4]",
  "md:col-span-6 md:col-start-7 md:mt-[9vw] aspect-[4/5]",
  "md:col-span-5 md:mt-[5vw] aspect-[4/5]",
  "md:col-span-5 md:col-start-8 md:mt-[12vw] aspect-[3/4]"
];
/* these three also walk the runway, so here they are shown as cloth: a close crop of the same photograph */
const CROP: Record<number, string> = { 2: "origin-[52%_62%] !scale-[1.9] group-hover:!scale-100", 3: "origin-[62%_70%] !scale-[1.8] group-hover:!scale-100", 4: "origin-[60%_72%] !scale-[1.8] group-hover:!scale-100" };
/* on hover the camera moves: whole pictures go in to the cloth, close crops step back to the woman wearing it */
const INTO = "origin-[55%_70%] group-hover:!scale-[1.4]";
export function Collections({ items }: { items: Collection[] }) {
  return (
    <section className="sec" aria-labelledby="collections">
      <div className="wrap">
        <div className="flex flex-wrap items-end justify-between gap-6 pb-[clamp(40px,6vw,96px)]">
          <h2 id="collections" className="h1 max-w-[12ch]">Six weaves, six temperaments</h2>
          <Link href="/collections" className="lnk">All collections</Link>
        </div>
        <div className="grid gap-x-6 gap-y-14 md:grid-cols-12">
          {items.slice(0, 6).map((c, i) => {
            const [, span, ratio] = HANG[i].match(/^(.*?)((?:md:)?aspect-.*)$/)!;
            return (
              <Link key={c.slug} href={`/collections/${c.slug}`} className={cx("group block", span)}>
                <div data-rv="img"><Photo src={c.image} alt="" focus="50% 28%" sizes="(min-width:768px) 70vw, 120vw" className={ratio} imgClass={CROP[i] ?? INTO} /></div>
                <WeaveBand slug={c.slug} className="mt-4 text-gold-ink" />
                <h3 className="h2 mt-4">{c.title}</h3>
                <p className="mt-2 max-w-[46ch] text-soft">{c.description}</p>
                <p className="lnk mt-2">{c.count ? `Shop ${c.count} ${c.count === 1 ? "saree" : "sarees"}` : "View collection"}</p>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ---------- the art of weaving ---------- */
const CRAFT = [
  { title: "Korvai", place: "Kanchipuram", text: "Body and border are thrown with separate shuttles and locked together along the join, so the border can hold a colour of its own.", img: "1707978932202-751b08324daf", alt: "Warp threads and cloth on a wooden handloom" },
  { title: "Kadhwa", place: "Varanasi", text: "Every motif is woven on its own, with no loose threads carried across the back. It is slow work, and the reverse is as clean as the face.", img: "1773847099342-33b0381cbe0d", alt: "Golden warp threads stretched on a loom" },
  { title: "Ikat", place: "Pochampally", text: "Yarn is tied and dyed before it ever meets the loom. The pattern is planned in thread and appears only as the cloth is woven.", img: "1640292343595-889db1c8262e", alt: "A weaver working on ikat cloth" }
];
export function Weaving() {
  return (
    <section className="on-dark sec bg-ink text-ivory" aria-labelledby="weaving">
      <div className="wrap grid gap-x-12 md:grid-cols-12">
        <div className="md:col-span-5">
          <div className="md:sticky md:top-[22vh]">
            <h2 id="weaving" className="h1">The art of weaving</h2>
            <p className="lead mt-6 max-w-[38ch] text-ivory/80">India does not have one way of making a saree. Each weaving town solved the same loom differently, and the solution became its signature.</p>
            <Link href="/our-story" className="lnk mt-7">Read our story</Link>
          </div>
        </div>
        <ol className="mt-14 grid gap-[clamp(64px,9vw,150px)] md:col-span-6 md:col-start-7 md:mt-0">
          {CRAFT.map((c, i) => (
            <li key={c.title} className={cx(i === 1 && "md:-ml-[9vw] md:mr-[9vw]")}>
              <div data-rv="img"><Photo src={photoOf(c.img)} alt={c.alt} sizes="(min-width:768px) 48vw, 92vw" className={i === 1 ? "aspect-[4/5]" : "aspect-[4/3]"} imgClass="saturate-[0.7] contrast-[1.04]" /></div>
              <div className="mt-6 flex flex-wrap items-baseline justify-between gap-x-6"><h3 className="h2">{c.title}</h3><span className="text-ivory/70">{c.place}</span></div>
              <p className="mt-3 max-w-[50ch] text-ivory/80">{c.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ---------- lookbook spreads ---------- */
export function LookSpread({ l, i, as: H = "h3" }: { l: Look; i: number; as?: "h2" | "h3" }) {
  const copy = (
    <>
      <H className="h1">{l.title}</H>
      {l.body && <p className="lead mt-5 max-w-[40ch]">{l.body}</p>}
      {l.collection && <Link href={`/collections/${l.collection}`} className="lnk mt-6">Shop {l.collection_title}</Link>}
    </>
  );
  if (l.layout === "full")
    return (
      <article className="on-dark relative text-cream">
        <Photo src={l.image} alt="" focus={l.focus} sizes="100vw" className="h-[86svh] min-h-[520px]" />
        <div className="absolute inset-0 bg-[linear-gradient(0deg,rgb(28_9_16/0.78),transparent_58%)]" />
        <div className="wrap absolute inset-x-0 bottom-0 pb-12 md:pb-16">{copy}</div>
      </article>
    );
  const right = l.layout === "right";
  return (
    <article className="wrap grid items-end gap-8 md:grid-cols-12 md:gap-12">
      <div data-rv="img" className={right ? "md:order-2 md:col-span-7 md:col-start-6" : "md:col-span-6"}><Photo src={l.image} alt="" focus={l.focus} sizes="(min-width:768px) 55vw, 92vw" className={i % 2 ? "aspect-[4/5]" : "aspect-[5/6]"} /></div>
      <div className={cx("md:pb-10", right ? "md:order-1 md:col-span-5" : "md:col-span-5 md:col-start-8")}>{copy}</div>
    </article>
  );
}
export function LookbookTeaser({ looks }: { looks: Look[] }) {
  if (!looks.length) return null;
  return (
    <section aria-label="Lookbook" className="grid gap-[var(--sec)] pt-[var(--sec)]">
      {looks.slice(0, 2).map((l, i) => <LookSpread key={l.id} l={l} i={i} />)}
      <div className="wrap -mt-[calc(var(--sec)*0.4)]"><Link href="/lookbook" className="btn btn-ghost">Open the lookbook</Link></div>
    </section>
  );
}

/* ---------- brand story ---------- */
export function Story({ story }: { story: { headline?: string; text?: string; image?: string } }) {
  return (
    <section className="sec" aria-labelledby="story">
      <div className="wrap grid items-center gap-12 md:grid-cols-12">
        <div className="md:col-span-6">
          <h2 id="story" className="h1">{story.headline}</h2>
          <p className="lead mt-7 max-w-[46ch]">{story.text}</p>
          <Link href="/our-story" className="btn mt-9">Our story</Link>
        </div>
        <div data-rv="img" className="md:col-span-5 md:col-start-8"><Photo src={story.image} alt="" focus="50% 60%" sizes="(min-width:768px) 42vw, 92vw" className="aspect-[3/4]" /></div>
      </div>
    </section>
  );
}

/* ---------- only genuine, approved reviews ever reach this block ---------- */
export function Reviews({ items }: { items: Home["reviews"] }) {
  if (!items.length) return null;
  return (
    <section className="wrap pb-[var(--sec)]" aria-labelledby="reviews">
      <h2 id="reviews" className="h2">From the people who wear them</h2>
      <ul className="mt-10 grid gap-10 md:grid-cols-3">
        {items.slice(0, 3).map((r, i) => (
          <li key={i}><blockquote className="h3">“{r.body}”</blockquote><p className="mt-4 text-soft">{r.name}, on <Link className="underline underline-offset-4" href={`/saree/${r.slug}`}>{r.product}</Link></p></li>
        ))}
      </ul>
    </section>
  );
}
