export type Photo = { url: string; label: string | null };
export type Product = {
  id: number; slug: string; sku: string; name: string; category: string; categorySlug: string; fabric: string | null; weave: string | null; zari: string | null;
  color: string | null; occasions: string[]; price: number; mrp: number; stock: number; tags: string[]; photos: Photo[]; focus: string; hue: string | null; hasModel: boolean; demo: boolean;
};
/** Points on the main photograph (percent of width / height) an editor has marked as fabric, border or pallu. */
export type Inspect = Partial<Record<"fabric" | "border" | "pallu", [number, number]>>;
export type StudioProduct = Product & { modelUrl: string | null; inspect: Inspect | null };
export type Review = { id: number; rating: number; title: string | null; body: string; created_at: string; name: string };
export type ProductDetail = StudioProduct & {
  description: string | null; care: string | null; blouse: string | null; length: string | null; origin: string | null; videos: string[];
  seo: { title: string | null; description: string | null }; variants: Product[]; related: Product[]; reviews: Review[]; rating: number | null;
};
export type Facet = { value: string; label: string; count: number };
export type Listing = {
  items: Product[]; total: number; page: number; pages: number;
  facets: Record<"category" | "fabric" | "color" | "occasion" | "weave", Facet[]> & { price: { min: number; max: number } };
};
export type Collection = { slug: string; title: string; description: string | null; image: string | null; count: number };
export type Look = { id: number; title: string; body: string | null; image: string; focus: string | null; layout: "full" | "left" | "right"; collection: string | null; collection_title: string | null };
export type Home = {
  collections: Collection[]; lookbook: Look[]; rails: Record<"new" | "best" | "trending" | "wedding", Product[]>; studio: StudioProduct | null;
  reviews: { rating: number; title: string | null; body: string; name: string; product: string; slug: string }[];
};
export type Site = {
  content: {
    hero?: { headline?: string; text?: string; cta?: string; cta_link?: string; cta2?: string; cta2_link?: string; image?: string; focus?: string; focus_mobile?: string };
    policies?: { returns?: string };
    story?: { headline?: string; text?: string; image?: string }; announcement?: { text?: string; link?: string };
    social: Partial<Record<"instagram" | "facebook" | "youtube" | "pinterest" | "whatsapp", string>>;
  };
  store: { name: string; legalName: string | null; address: string | null; phone: string | null; email: string | null; gstin: string | null };
  delivery: { zones: { name: string; standard_rate: number; express_rate: number; free_above: number | null; eta_days: number }[]; codFee: number; codLimit: number; freeAbove: number | null };
};
export type Address = { id: number; name: string; phone: string; line1: string; line2: string | null; city: string; state: string; pincode: string; is_default: boolean };
export type Customer = {
  id: number; type: string; name: string; phone: string; email: string | null; business_name: string | null; gstin: string | null; b2b_status: string; loyalty_points: number;
  store_credit: number; tier: string | null; referral_code: string | null; created_at: string; addresses?: Address[];
};
export type Order = {
  no: string; channel: string; status: string; payment_status: string; payment_method: string | null; subtotal: number; discount: number; shipping: number; cod_fee: number; tax: number; total: number; paid: number;
  coupon_code: string | null; ship_name: string; ship_line1: string; ship_line2: string | null; ship_city: string; ship_state: string; ship_pincode: string; created_at: string; invoice_no: string | null;
  items: { name: string; sku: string; qty: number; price: number; total: number; photo: string | null; slug?: string; product_id?: number }[];
  history: { status: string; note: string | null; created_at: string }[]; shipments: { courier: string; awb: string | null; tracking_url: string | null; status: string }[];
};
export type Quote = {
  lines: { pid: number; name: string; qty: number; price: number; stock: number; line: number }[]; sub: number; disc: number; ship: number; cod: number; total: number;
  coupon: { code: string; text: string | null } | null; coupon_error: string | null; eta_days: number; zone: string | null; cod_limit: number; free_above: number | null;
};
