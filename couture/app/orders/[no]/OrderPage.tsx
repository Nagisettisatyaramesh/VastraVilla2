"use client";
import { useEffect, useState } from "react";
import { OrderView } from "@/components/OrderView";
import { TrackForm } from "@/components/TrackForm";
import { call } from "@/lib/client";
import { day } from "@/lib/format";
import type { PayConfig } from "@/lib/pay";
import { useOrder } from "@/lib/useOrder";

export function OrderPage({ no }: { no: string }) {
  const { o, phone, bad, load } = useOrder(no), [cfg, setCfg] = useState<PayConfig>();
  useEffect(() => { call<PayConfig>("GET", "/pay/config").then(setCfg, () => {}); }, []);
  const settled = o && (Number(o.paid) >= Number(o.total) || o.payment_method === "cod");
  const title = !o ? `Order ${no}` : o.status === "cancelled" ? "Order cancelled" : ["new", "confirmed"].includes(o.status) && settled ? `Thank you, ${o.ship_name.split(" ")[0]}` : "Your order";
  return (
    <section className="wrap pt-[clamp(36px,5vw,80px)] pb-[var(--sec)]">
      <h1 className="h1">{title}</h1>
      {o && <p className="mt-4 text-soft num">Order {o.no}, placed {day(o.created_at)}</p>}
      <div className="mt-10">
        {o && phone ? <OrderView o={o} phone={phone} cfg={cfg} reload={() => load(phone)} /> : phone === null ? <><p className="mb-6 max-w-[46ch] text-soft">To keep your details private, please confirm the mobile number used on this order.</p><TrackForm no={no} bad={bad} onSubmit={(_, ph) => load(ph)} /></> : <div className="skeleton h-72" aria-label="Loading" />}
      </div>
    </section>
  );
}
