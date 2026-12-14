export const inr = (n: number) => "₹" + Number(n).toLocaleString("en-IN", { maximumFractionDigits: Number.isInteger(Number(n)) ? 0 : 2, minimumFractionDigits: Number.isInteger(Number(n)) ? 0 : 2 });
export const day = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
export const off = (p: { price: number; mrp: number }) => (p.mrp > p.price ? Math.round((1 - p.price / p.mrp) * 100) : 0);
export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(" ");
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
export const photoOf = (id: string) => `https://images.unsplash.com/photo-${id}`;
