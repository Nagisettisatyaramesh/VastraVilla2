import type { Metadata } from "next";
import { BagPage } from "./BagPage";
import { RecentlyViewed } from "@/components/product";
export const metadata: Metadata = { title: "Shopping bag", robots: { index: false } };
export default function Page() { return <><BagPage /><RecentlyViewed /></>; }
