import type { Metadata } from "next";
import { OrderPage } from "./OrderPage";
export const metadata: Metadata = { title: "Your order", robots: { index: false } };
export default async function Page({ params }: { params: Promise<{ no: string }> }) { return <OrderPage no={decodeURIComponent((await params).no).toUpperCase()} />; }
