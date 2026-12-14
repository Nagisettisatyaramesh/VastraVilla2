import type { Metadata } from "next";
import Link from "next/link";
import { Prose } from "@/components/Prose";
import { getSite } from "@/lib/api";
import { inr } from "@/lib/format";
export const metadata: Metadata = { title: "Shipping and returns", description: "Delivery charges, times, cancellations and refunds.", alternates: { canonical: "/shipping-returns" } };
export default async function Page() {
  const { delivery: d, content } = await getSite();
  return (
    <Prose title="Shipping and returns" lead="We deliver across India. Charges and times below are the ones checkout uses.">
      <h2>Delivery</h2>
      <div className="mt-5 overflow-x-auto"><table className="w-full min-w-[460px] text-left"><thead><tr>{["Where", "Standard", "Express", "Usually takes"].map((x) => <th key={x} className="border-b border-ink py-2 pr-4 font-medium">{x}</th>)}</tr></thead><tbody>{d.zones.map((z) => <tr key={z.name}>{[z.name, inr(z.standard_rate) + (z.free_above ? `, complimentary above ${inr(z.free_above)}` : ""), inr(z.express_rate), `${z.eta_days} days`].map((x, i) => <td key={i} className="border-b border-line py-3 pr-4 align-top num">{x}</td>)}</tr>)}</tbody></table></div>
      <p>Delivery times are estimates and begin when your order is dispatched. Enter your PIN code on any saree’s page or at checkout for yours.</p>
      <h2>Cash on delivery</h2><p>Available on orders up to {inr(d.codLimit)}, with a handling fee of {inr(d.codFee)}.</p>
      <h2>Cancelling an order</h2><p>You can cancel from your order page until we begin packing it. If you have paid, choose a refund to your original payment method or store credit, which is available at once.</p>
      <h2>Returns</h2>
      {content.policies?.returns ? <p className="whitespace-pre-line">{content.policies.returns}</p> : <p>If something is wrong with your saree, <Link href="/contact">write to us</Link> with your order number and photographs as soon as it arrives, and keep it unworn with its packaging. We will arrange what happens next with you directly.</p>}
    </Prose>
  );
}
