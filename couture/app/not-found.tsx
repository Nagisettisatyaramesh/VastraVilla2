import Link from "next/link";
export default function NotFound() {
  return <section className="wrap py-[clamp(90px,14vw,220px)]"><h1 className="display">We can’t find that page</h1><p className="lead mt-6 max-w-[42ch] text-soft">The saree may have been sold and taken down, or the link may be old.</p><div className="mt-9 flex flex-wrap gap-x-9 gap-y-3"><Link href="/shop" className="btn">See all sarees</Link><Link href="/" className="lnk self-center">Go to the homepage</Link></div></section>;
}
