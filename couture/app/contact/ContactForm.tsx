"use client";
import { useState } from "react";
import { call } from "@/lib/client";
export function ContactForm() {
  const [s, set] = useState<"" | "busy" | "done">(""), [bad, setBad] = useState("");
  if (s === "done") return <p className="h3" role="status">Thank you. Your message has reached us and we will write back.</p>;
  return (
    <form className="grid gap-4" onSubmit={async (e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.currentTarget)); set("busy"); setBad(""); try { await call("POST", "/shop/contact", f); set("done"); } catch (x) { setBad((x as Error).message); set(""); } }}>
      <label className="field"><span>Your name</span><input name="name" className="inp" required maxLength={100} autoComplete="name" /></label>
      <label className="field"><span>Mobile number or email</span><input name="reply" className="inp" required maxLength={120} /></label>
      <label className="field"><span>Order number (optional)</span><input name="order" className="inp" maxLength={40} /></label>
      <label className="field"><span>How can we help?</span><textarea name="message" className="inp" rows={5} required minLength={5} maxLength={2000} /></label>
      {bad && <p className="err" role="alert">{bad}</p>}
      <button className="btn justify-self-start" disabled={s === "busy"}>{s === "busy" ? "Sending…" : "Send message"}</button>
    </form>
  );
}
