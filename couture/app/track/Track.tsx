"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { TrackForm } from "@/components/TrackForm";
import { call } from "@/lib/client";
import { rememberOrder } from "@/lib/pay";
export function Track() {
  const router = useRouter(), [bad, setBad] = useState("");
  return <TrackForm bad={bad} onSubmit={(no, phone) => call("POST", "/track", { no, phone }).then(() => { rememberOrder(no, phone); router.push(`/orders/${encodeURIComponent(no)}`); }, (e: Error) => setBad(e.message))} />;
}
