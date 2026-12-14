import type { Metadata } from "next";
import { getSite } from "@/lib/api";
import { ContactForm } from "./ContactForm";
export const metadata: Metadata = { title: "Contact", description: "Ask about a saree, an order or a fitting for a wedding.", alternates: { canonical: "/contact" } };
export default async function Page() {
  const { store: s, content } = await getSite(), wa = content.social.whatsapp;
  return (
    <section className="wrap grid gap-12 pt-[clamp(36px,5vw,80px)] pb-[var(--sec)] md:grid-cols-12">
      <div className="md:col-span-6"><h1 className="display">Talk to us</h1><p className="lead mt-6 max-w-[38ch] text-soft">About a colour, a wedding date, an order on its way, or a saree you can’t stop thinking about.</p>
        {(s.phone || s.email || s.address || wa) && <ul className="mt-9 grid gap-2">{s.phone && <li><a className="lnk num" href={`tel:${s.phone.replace(/[^\d+]/g, "")}`}>{s.phone}</a></li>}{s.email && <li><a className="lnk" href={`mailto:${s.email}`}>{s.email}</a></li>}{wa && <li><a className="lnk" href={wa} target="_blank" rel="noopener noreferrer">WhatsApp</a></li>}{s.address && <li className="mt-3 whitespace-pre-line">{s.address}</li>}</ul>}
      </div>
      <div className="md:col-span-5 md:col-start-8 md:pt-6"><ContactForm /></div>
    </section>
  );
}
