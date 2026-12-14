// Tests the couture storefront API: catalogue, sessions, stock, cancellation and refunds, reviews, payments.
// Usage: DATABASE_URL=<a TEST database> node test/shop.js
// Starts its own server on port 4199 with made-up Razorpay keys; nothing is sent to Razorpay.
const crypto = require("crypto"), path = require("path"), { spawn } = require("child_process"), { Client } = require("pg");
if (!process.env.DATABASE_URL || !/test/i.test(process.env.DATABASE_URL)) { console.error("Set DATABASE_URL to a database whose name contains 'test'. This creates orders and changes stock."); process.exit(1); }
const KEY = "fake-secret-for-tests", HOOK = "fake-webhook-secret", PORT = 4199, BASE = `http://localhost:${PORT}/api`;
const srv = spawn(process.execPath, ["src/index.js"], { cwd: path.join(__dirname, ".."), env: { ...process.env, PORT, NODE_ENV: "development", RAZORPAY_KEY_ID: "rzp_test_fake", RAZORPAY_KEY_SECRET: KEY, RAZORPAY_WEBHOOK_SECRET: HOOK }, stdio: "ignore" });
const db = new Client(process.env.DATABASE_URL);
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : fail++; console.log(c ? "  ✓" : "  ✗", m); };
async function call(method, p, body, { cookie, csrf = true, token, want = [200, 201], headers = {}, full } = {}) {
  const r = await fetch(BASE + p, { method, headers: { "Content-Type": "application/json", ...(cookie && { cookie }), ...(csrf && { "X-VV-Client": "1" }), ...(token && { Authorization: "Bearer " + token }), ...headers }, body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!want.includes(r.status)) throw new Error(`${method} ${p} → ${r.status} ${JSON.stringify(d).slice(0, 200)}`);
  return full ? { d, r } : d;
}
const hmac = (k, s) => crypto.createHmac("sha256", k).update(s).digest("hex");
(async () => {
  await db.connect();
  for (let i = 0; i < 60; i++) { try { await fetch(BASE + "/shop/site"); break; } catch { await new Promise((r) => setTimeout(r, 250)); } }
  const one = async (s, p) => (await db.query(s, p)).rows[0];

  console.log("Catalogue");
  const a = await call("GET", "/shop/products?category=banarasi&sort=price-asc");
  ok(a.total > 1 && a.items.every((p) => p.categorySlug === "banarasi") && a.items.every((p, i) => !i || p.price >= a.items[i - 1].price), "category filter and price sort");
  ok(a.facets.category.length > 1, "other categories stay available as filters");
  const lo = await call("GET", "/shop/products?min=10000&max=20000"); ok(lo.items.every((p) => p.price >= 10000 && p.price <= 20000), "price range");
  const p1 = await call("GET", "/shop/products?per=5"), p2 = await call("GET", "/shop/products?per=5&page=2"); ok(p1.pages > 1 && !p1.items.some((x) => p2.items.some((y) => y.id === x.id)), "pagination does not repeat");
  ok((await call("GET", "/shop/products?q=" + encodeURIComponent("'; DROP TABLE products;--"))).total === 0, "hostile search is harmless");
  const bench = (await call("GET", "/shop/home")).bench; ok(bench.length > 0 && bench.length <= 5 && bench.every((p) => p.stock > 0 && (p.modelUrl || p.inspect)), "inspection bench holds only in-stock sarees with a model or marked cloth");
  await call("GET", "/shop/products/not-a-saree", undefined, { want: [404] }); ok(true, "unknown saree is 404");
  const pub = await call("GET", "/shop/products/" + p1.items[0].slug); ok(!("cost_price" in pub) && !("wholesale_price" in pub), "cost and wholesale prices are never exposed");

  console.log("Session cookie and request forgery");
  const phone = "8" + String(Date.now()).slice(-9), otp = await call("POST", "/auth/otp", { phone });
  const { d: v, r } = await call("POST", "/auth/verify", { phone, code: otp.dev_code, name: "Asha Test" }, { full: true });
  const sc = r.headers.get("set-cookie") || "", cookie = sc.split(";")[0]; ok(/HttpOnly/i.test(sc) && /SameSite=Lax/i.test(sc), "cookie is httpOnly and SameSite");
  ok((await call("GET", "/shop/session", undefined, { cookie })).customer.id === v.customer.id, "cookie signs the customer in");
  const evil = await call("PUT", "/me", { name: "Hacked" }, { cookie, csrf: false, want: [401, 403] }); ok(Boolean(evil.error), "a change without the site's own header is refused");
  ok((await call("GET", "/me", undefined, { cookie })).name === "Asha Test", "and nothing changed");
  await call("PUT", "/shop/wishlist", { ids: [p1.items[0].id, 999999] }, { cookie }); ok(String(await call("GET", "/shop/wishlist", undefined, { cookie })) === String(p1.items[0].id), "wishlist saved to the account");

  console.log("Stock, orders, cancellation");
  const locs = (await db.query("SELECT id, code FROM locations WHERE code IN ('SHOP','GODOWN')")).rows, L = Object.fromEntries(locs.map((x) => [x.code, x.id]));
  const p = await one("SELECT p.id, p.slug FROM products p JOIN stock s ON s.product_id = p.id AND s.location_id = $1 WHERE p.status = 'published' ORDER BY p.price LIMIT 1", [L.SHOP]);
  const set = async (s, g) => { for (const [l, n] of [[L.SHOP, s], [L.GODOWN, g]]) await db.query("INSERT INTO stock(product_id, location_id, qty) VALUES ($1,$2,$3) ON CONFLICT (product_id, location_id) DO UPDATE SET qty = $3", [p.id, l, n]); };
  const total = async () => (await one("SELECT sum(qty)::int AS n FROM stock WHERE product_id = $1 AND location_id = ANY($2)", [p.id, [L.SHOP, L.GODOWN]])).n;
  const address = { name: "Asha Test", phone, line1: "1 Test Street", city: "Hyderabad", state: "Telangana", pincode: "500001" };
  const order = (qty, pay, o = { cookie }) => call("POST", "/checkout", { items: [{ pid: p.id, qty }], address, ship: "std", pay }, o);
  await set(1, 3); const o1 = await order(3, "cod"); ok((await total()) === 1, "an online order draws on shop and godown stock together");
  await order(2, "cod", { cookie, want: [400, 409] }); ok((await total()) === 1, "overselling is refused and stock is untouched");
  await call("POST", `/shop/orders/${o1.no}/cancel`, { phone: "9000000000" }, { want: [404] }); ok(true, "a stranger can't cancel someone's order");
  await call("POST", `/shop/orders/${o1.no}/cancel`, { phone }); ok((await total()) === 4, "cancelling returns the stock");

  console.log("Razorpay signature checks");
  const o2 = await order(1, "upi"), o3 = await order(1, "upi");
  await db.query("UPDATE orders SET gateway_order_id = 'order_A' || id WHERE no = ANY($1)", [[o2.no, o3.no]]);
  const g = async (no) => one("SELECT gateway_order_id AS g, paid::float, total::float, status, payment_status FROM orders WHERE no = $1", [no]), g2 = (await g(o2.no)).g, g3 = (await g(o3.no)).g, pay = "pay_" + Date.now();
  await call("POST", "/pay/razorpay/verify", { razorpay_order_id: g2, razorpay_payment_id: pay, razorpay_signature: "0".repeat(64), no: o2.no }, { want: [400] }); ok((await g(o2.no)).paid === 0, "a forged signature is refused");
  await call("POST", "/pay/razorpay/verify", { razorpay_order_id: g3, razorpay_payment_id: pay, razorpay_signature: hmac(KEY, `${g3}|${pay}`), no: o2.no }, { want: [400] }); ok((await g(o2.no)).paid === 0, "a real payment for another order can't be reused");
  const good = { razorpay_order_id: g2, razorpay_payment_id: pay, razorpay_signature: hmac(KEY, `${g2}|${pay}`), no: o2.no };
  await call("POST", "/pay/razorpay/verify", good); await call("POST", "/pay/razorpay/verify", good); const x2 = await g(o2.no); ok(x2.paid === x2.total && x2.status === "confirmed", "a genuine payment is recorded exactly once");
  const ev = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: pay + "w", order_id: g3 } } } });
  await call("POST", "/pay/razorpay/webhook", ev, { csrf: false, headers: { "x-razorpay-signature": "bad" }, want: [400] });
  await call("POST", "/pay/razorpay/webhook", ev, { csrf: false, headers: { "x-razorpay-signature": hmac(HOOK, ev) } }); ok((await g(o3.no)).payment_status === "paid", "webhook confirms a payment when the browser was closed");
  await call("POST", "/pay/dev-confirm", { no: o3.no, phone }, { want: [404] }); ok(true, "simulated payments are off once Razorpay is configured");

  console.log("Refunds");
  const login = await call("POST", "/admin/auth/login", { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_INITIAL_PASSWORD }), T = { token: login.token };
  await call("POST", `/shop/orders/${o2.no}/cancel`, { refund_to: "original" }, { cookie }); const rf = (await call("GET", "/admin/refunds", undefined, T)).find((x) => x.order_no === o2.no); ok(rf && rf.status === "pending" && Number(rf.amount) === x2.total, "cancelled paid order creates a refund to process");
  await call("POST", `/admin/refunds/${rf.id}/process`, { reference: "UTR-TEST-1" }, T); await call("POST", `/admin/refunds/${rf.id}/process`, { reference: "UTR-TEST-2" }, { ...T, want: [400] }); ok(true, "a refund can't be processed twice");
  await call("POST", `/shop/orders/${o3.no}/cancel`, { refund_to: "store_credit" }, { cookie }); ok((await call("GET", "/me", undefined, { cookie })).store_credit === x2.total, "store credit refund is available at once");
  const bal = await one("SELECT sum(debit)::float AS d, sum(credit)::float AS c FROM ledger_entries"); ok(Math.abs(bal.d - bal.c) < 0.02, "the books still balance");

  console.log("Reviews and contact");
  await call("POST", `/shop/products/${p.id}/reviews`, { rating: 5, body: "Lovely cloth and colour" }, { cookie, want: [403] }); ok(true, "no review without a delivered order");
  await set(2, 2); const o4 = await order(1, "cod"); await db.query("UPDATE orders SET status = 'delivered' WHERE no = $1", [o4.no]);
  await call("POST", `/shop/products/${p.id}/reviews`, { rating: 5, body: "Lovely <b>cloth</b> and colour" }, { cookie });
  const revs = async () => (await call("GET", "/shop/products/" + p.slug)).reviews.length, before = await revs(), mine = (await call("GET", "/admin/site/reviews", undefined, T)).find((x) => x.customer === "Asha Test" && x.status === "pending");
  await call("PUT", "/admin/site/reviews/" + mine.id, { status: "approved" }, T); ok((await revs()) === before + 1, "a review appears only after approval");
  ok((await call("POST", `/shop/orders/${o4.no}/invoice`, {}, { cookie })).invoice.no, "invoice available to its owner"); await call("POST", `/shop/orders/${o4.no}/invoice`, {}, { want: [404] });
  await call("POST", "/shop/contact", { name: "A", reply: "nonsense", message: "hello there" }, { want: [400] }); await call("POST", "/shop/contact", { name: "A", reply: "a@b.co", message: "hello there" }); ok(true, "contact form validates and is stored");
  await call("PUT", "/admin/site/content/hero", { cta_link: "javascript:alert(1)" }, { ...T, want: [400] }); ok(true, "unsafe links are refused in site content");

  await db.query("DELETE FROM reviews WHERE id = $1", [mine.id]);
  console.log(`\n${pass} passed, ${fail} failed`);
})().catch((e) => { fail++; console.log("✗", e.message); }).finally(() => { srv.kill(); db.end().finally(() => process.exit(fail ? 1 : 0)); });
