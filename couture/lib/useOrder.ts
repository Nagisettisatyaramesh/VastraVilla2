"use client";
import { useCallback, useEffect, useState } from "react";
import { call } from "./client";
import { orderPhone, rememberOrder } from "./pay";
import { useShop } from "./shop";
import type { Order } from "./types";

/** An order is opened with its number plus the mobile number used on it: remembered from checkout, taken from the account, or typed in. */
export function useOrder(no: string) {
  const { user } = useShop();
  const [o, set] = useState<Order>(), [phone, setPhone] = useState<string | null>(), [bad, setBad] = useState("");
  const load = useCallback(async (ph: string) => {
    setBad("");
    try {
      set(await call<Order>("POST", "/track", { no, phone: ph }));
      setPhone(ph);
      rememberOrder(no, ph);
    } catch (x) { setBad((x as Error).message); setPhone(null); }
  }, [no]);
  const mine = user?.phone;
  useEffect(() => {
    const ph = orderPhone(no) ?? mine;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads sessionStorage, which only exists in the browser
    if (ph) load(ph); else setPhone(null);
  }, [no, mine, load]);
  return { o, phone, bad, load };
}
