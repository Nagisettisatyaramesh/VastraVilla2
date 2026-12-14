"use client";
import { useState } from "react";
import { call } from "@/lib/client";

export function Newsletter() {
  const [s, set] = useState<"idle" | "busy" | "done" | string>("idle");
  if (s === "done") return <p className="mt-7 border-t border-ivory/30 pt-4" role="status">Thank you. You’re on the list.</p>;
  return (
    <form className="mt-7" onSubmit={async (e) => {
      e.preventDefault();
      const email = String(new FormData(e.currentTarget).get("email"));
      set("busy");
      try { await call("POST", "/newsletter", { email }); set("done"); } catch (x) { set((x as Error).message); }
    }}>
      <div className="flex items-end border-b border-ivory/50 focus-within:border-ivory">
        <label className="flex-1"><span className="sr-only">Email address</span><input name="email" type="email" required autoComplete="email" placeholder="Your email address" className="h-13 w-full bg-transparent outline-none placeholder:text-ivory/60" /></label>
        <button className="h-13 pl-5" disabled={s === "busy"}>{s === "busy" ? "Joining…" : "Join"}</button>
      </div>
      {!["idle", "busy"].includes(s) && <p className="small mt-2 text-[#f0b9bb]" role="alert">{s}</p>}
    </form>
  );
}
