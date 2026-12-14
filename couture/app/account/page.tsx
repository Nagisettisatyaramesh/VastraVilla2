import type { Metadata } from "next";
import { Account } from "./Account";
export const metadata: Metadata = { title: "Your account", robots: { index: false } };
export default function Page() { return <section className="wrap pt-[clamp(36px,5vw,80px)] pb-[var(--sec)]"><Account /></section>; }
