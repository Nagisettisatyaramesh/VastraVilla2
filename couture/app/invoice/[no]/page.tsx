import type { Metadata } from "next";
import { Invoice } from "./Invoice";
export const metadata: Metadata = { title: "Invoice", robots: { index: false } };
export default async function Page({ params }: { params: Promise<{ no: string }> }) { return <Invoice no={decodeURIComponent((await params).no).toUpperCase()} />; }
