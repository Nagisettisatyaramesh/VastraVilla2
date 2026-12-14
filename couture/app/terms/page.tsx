import type { Metadata } from "next";
import Link from "next/link";
import { Prose } from "@/components/Prose";
import { getSite } from "@/lib/api";
export const metadata: Metadata = { title: "Terms", alternates: { canonical: "/terms" } };
export default async function Page() {
  const { store } = await getSite();
  return (
    <Prose title="Terms of sale" lead={`These terms apply when you buy from ${store.legalName ?? store.name}.`}>
      <h2>Our sarees</h2><p>Handwoven cloth varies. Small irregularities in weave, slub and shade are part of how it is made and are not faults. Colours can look a little different from one screen to another.</p>
      <h2>Prices</h2><p>Prices are in Indian rupees and include GST. Shipping, and the cash on delivery fee where it applies, are shown before you pay.</p>
      <h2>Orders</h2><p>An order is accepted when you see its confirmation page. Sarees are reserved while you pay; an online order left unpaid is cancelled automatically. If we cannot supply something you have paid for, we will tell you and refund you.</p>
      <h2>Cancellations and returns</h2><p>See <Link href="/shipping-returns">shipping and returns</Link>.</p>
      <h2>Reviews</h2><p>Only customers who have received a saree can review it. We read reviews before they appear and may decline those that are abusive or unrelated.</p>
      <h2>Law</h2><p>These terms are governed by the laws of India.</p>
    </Prose>
  );
}
