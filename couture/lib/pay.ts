"use client";
import { call } from "./client";

export type PayConfig = { razorpay_key: string | null; dev_mode: boolean };
type RzpResult = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
type RzpOptions = Record<string, unknown> & { handler: (r: RzpResult) => void };
declare global { interface Window { Razorpay?: new (o: RzpOptions) => { open(): void; on(e: string, f: (r: { error?: { description?: string } }) => void): void } } }

const script = () =>
  new Promise<void>((ok, bad) => {
    if (window.Razorpay) return ok();
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => ok();
    s.onerror = () => (s.remove(), bad(new Error("The payment window couldn't load. Please check your connection and try again.")));
    document.head.append(s);
  });

/**
 * Opens Razorpay for an order that already exists on the server. The browser never decides that an order is paid:
 * the server checks Razorpay's signature (and receives its webhook) before recording anything.
 */
export async function payOnline(no: string, phone: string): Promise<"paid" | "closed"> {
  const o = await call<{ key: string; razorpay_order_id: string; amount: number; currency: string; name: string; prefill: object }>("POST", "/pay/razorpay/order", { no, phone });
  await script();
  return new Promise((ok, bad) => {
    const rz = new window.Razorpay!({
      key: o.key, order_id: o.razorpay_order_id, amount: o.amount, currency: o.currency, name: o.name, description: `Order ${no}`, prefill: o.prefill, theme: { color: "#35121F" },
      modal: { ondismiss: () => ok("closed") },
      handler: (r) => call("POST", "/pay/razorpay/verify", { ...r, no }).then(() => ok("paid"), bad)
    });
    rz.open();
  });
}

/** Lets a guest reopen the order they just placed, for this browser tab only. */
export const rememberOrder = (no: string, phone: string) => { try { sessionStorage.setItem("vvc_order_" + no, phone); } catch {} };
export const orderPhone = (no: string) => { try { return sessionStorage.getItem("vvc_order_" + no); } catch { return null; } };
