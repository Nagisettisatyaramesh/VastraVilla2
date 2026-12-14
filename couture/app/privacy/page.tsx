import type { Metadata } from "next";
import Link from "next/link";
import { Prose } from "@/components/Prose";
export const metadata: Metadata = { title: "Privacy", alternates: { canonical: "/privacy" } };
export default function Page() {
  return (
    <Prose title="Privacy" lead="What this site collects, why, and who else handles it.">
      <h2>What we collect</h2><ul><li>When you order: your name, mobile number, delivery address, and your email or GSTIN if you give them.</li><li>When you sign in: your mobile number, confirmed with a one-time code. There is no password.</li><li>Your orders, payment status, reviews, wishlist and messages to us.</li><li>Your email address if you join our mailing list.</li></ul>
      <h2>Payments</h2><p>Online payments are made in Razorpay’s own window. Your card, UPI or bank details go to Razorpay and are never seen or stored by us. We keep the payment reference and amount.</p>
      <h2>On your device</h2><p>One essential cookie keeps you signed in for up to 30 days. Your bag, guest wishlist and recently viewed sarees are kept in your browser’s storage and stay there until you clear them. This site sets no advertising or tracking cookies.</p>
      <h2>Who else is involved</h2><p>We share what is needed with the courier delivering your order, with Razorpay for payments, and with the service that sends our messages. Some photographs load from Unsplash, which receives your IP address when they do.</p>
      <h2>Your choices</h2><p>You can correct your name, email and addresses in <Link href="/account">your account</Link>. To ask for a copy of your data or its deletion, <Link href="/contact">write to us</Link>. Invoices are kept for as long as tax law requires.</p>
    </Prose>
  );
}
