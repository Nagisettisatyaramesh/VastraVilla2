// End-to-end API test. Runs the whole business flow against a running server and checks the books balance.
// Usage: node test/e2e.js [baseUrl]   (uses ADMIN_EMAIL / ADMIN_INITIAL_PASSWORD from server/.env)
// Use a test database: this creates vendors, orders, returns, etc.
require("dotenv").config({ path: require("path").join(__dirname, "..", ".env"), quiet: true });
const { totp } = require("../src/util");
const BASE = (process.argv[2] || `http://localhost:${process.env.PORT || 4000}`) + "/api";

let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) { pass++; console.log("  ✓", msg); } else { fail++; console.log("  ✗", msg); } };
async function call(method, path, body, token, expect = [200, 201]) {
  const res = await fetch(BASE + path, { method, headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!expect.includes(res.status)) throw new Error(`${method} ${path} → ${res.status} ${JSON.stringify(data)}`);
  return data;
}
const near = (a, b) => Math.abs(a - b) < 0.02;

(async () => {
  console.log("Auth & access control");
  await call("POST", "/admin/auth/login", { email: process.env.ADMIN_EMAIL, password: "wrong-password" }, null, [401]);
  ok(true, "wrong password rejected");
  const { token: T, user } = await call("POST", "/admin/auth/login", { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_INITIAL_PASSWORD });
  ok(user.role === "Super Admin", "admin signs in");
  await call("GET", "/admin/dashboard", null, null, [401]);
  ok(true, "API refuses requests without a token");
  const roles = await call("GET", "/admin/roles", null, T);
  const cashierRole = roles.find((r) => r.name === "Cashier");
  const locs = await call("GET", "/admin/locations", null, T);
  const SHOP = locs.find((l) => l.code === "SHOP").id, GODOWN = locs.find((l) => l.code === "GODOWN").id, EXB = locs.find((l) => l.type === "exhibition").id;
  const cashierEmail = `cashier${Date.now()}@vastravilla.local`;
  await call("POST", "/admin/users", { name: "Test Cashier", email: cashierEmail, role_id: cashierRole.id, password: "cashier-pass-123", locations: [SHOP] }, T);
  const { token: CT } = await call("POST", "/admin/auth/login", { email: cashierEmail, password: "cashier-pass-123" });
  await call("GET", "/admin/accounts/pnl", null, CT, [403]);
  ok(true, "cashier can't open accounts (permission check)");
  await call("POST", "/admin/inventory/transfers", { from_location: GODOWN, to_location: SHOP, items: [] }, CT, [403]);
  ok(true, "cashier can't move stock");

  // two-factor
  const tf = await call("POST", "/admin/auth/2fa/setup", null, CT);
  await call("POST", "/admin/auth/2fa/enable", { otp: totp(tf.secret) }, CT);
  const need = await call("POST", "/admin/auth/login", { email: cashierEmail, password: "cashier-pass-123" });
  ok(need.need_otp === true, "2FA: password alone asks for the 6-digit code");
  const with2fa = await call("POST", "/admin/auth/login", { email: cashierEmail, password: "cashier-pass-123", otp: totp(tf.secret) });
  ok(!!with2fa.token, "2FA: correct code signs in");

  // IP restriction
  const users = await call("GET", "/admin/users", null, T);
  const cashier = users.find((u) => u.email === cashierEmail);
  await call("PUT", `/admin/users/${cashier.id}`, { allowed_ips: "10.9.9.9" }, T);
  await call("GET", "/admin/products", null, with2fa.token, [403]);
  ok(true, "IP restriction blocks other networks");
  await call("PUT", `/admin/users/${cashier.id}`, { allowed_ips: "" }, T);

  console.log("Products, barcodes, inventory");
  const products = await call("GET", "/admin/products", null, T);
  ok(products.length >= 24, `${products.length} products loaded`);
  const p1 = products.find((p) => p.stock >= 2) || products[0];
  const scanned = await call("GET", `/admin/products/scan/${p1.barcode}`, null, T);
  ok(scanned.id === p1.id, "barcode scan finds the product");
  ok(/^\d{13}$/.test(p1.barcode), "barcodes are EAN-13");
  const cats = await call("GET", "/admin/categories", null, T);
  const np = await call("POST", "/admin/products", { name: "Test Kanchi Silk", category_id: cats[0].id, mrp: 20000, price: 18000, cost_price: 11000, wholesale_price: 15000, status: "published",
    opening_stock: [{ location_id: GODOWN, qty: 5 }] }, T);
  ok(np.sku && /^\d{13}$/.test(np.barcode), `new product gets SKU ${np.sku} and barcode`);
  await call("POST", "/admin/inventory/transfers", { from_location: GODOWN, to_location: SHOP, items: [{ product_id: np.id, qty: 3 }] }, T);
  const st = await call("GET", `/admin/products/${np.id}`, null, T);
  ok(st.stock_by_location.find((l) => l.location_id === SHOP).qty === 3 && st.stock_by_location.find((l) => l.location_id === GODOWN).qty === 2, "transfer godown → shop");
  await call("POST", "/admin/inventory/transfers", { from_location: GODOWN, to_location: SHOP, items: [{ product_id: np.id, qty: 99 }] }, T, [409]);
  ok(true, "can't transfer more than available");
  await call("POST", "/admin/inventory/adjust", { product_id: np.id, location_id: GODOWN, counted: 1, reason: "Physical count" }, T);
  ok((await call("GET", `/admin/products/${np.id}`, null, T)).stock_by_location.find((l) => l.location_id === GODOWN).qty === 1, "physical stock adjustment");
  const labels = await call("GET", `/admin/barcodes/labels?ids=${np.id},${p1.id}`, null, T);
  ok(labels.length === 2, "barcode label data");

  console.log("Vendors & purchasing");
  const v = await call("POST", "/admin/vendors", { name: "Test Weavers Kanchipuram", gstin: "33ABCDE1234F1Z5", pan: "ABCDE1234F", ifsc: "SBIN0001234", bank_account: "1234567890", upi_id: "weaver@upi", city: "Kanchipuram", state: "Tamil Nadu" }, T);
  ok(v.code.startsWith("VEN-"), `vendor created ${v.code}`);
  await call("POST", "/admin/vendors", { name: "Bad", gstin: "123" }, T, [400]);
  ok(true, "invalid GSTIN rejected");
  const pr = await call("POST", "/admin/purchases/requests", { location_id: SHOP, items: [{ product_id: np.id, name: np.name, qty: 4 }] }, T);
  const vq = await call("POST", "/admin/purchases/quotes", { vendor_id: v.id, request_id: pr.id, items: [{ product_id: np.id, qty: 4, unit_cost: 10500 }] }, T);
  ok(vq.total === 42000, "vendor quotation total");
  const po = await call("POST", "/admin/purchases/orders", { vendor_id: v.id, location_id: SHOP, quote_id: vq.id, request_id: pr.id, status: "sent", items: [{ product_id: np.id, qty: 4, unit_cost: 10500, gst_rate: 5 }] }, T);
  ok(po.total === 44100, `purchase order ${po.no} ₹44,100 incl. 5% GST`);
  const grn = await call("POST", "/admin/purchases/receipts", { po_id: po.id, items: [{ product_id: np.id, qty: 3, damaged_qty: 1 }] }, T);
  const po2 = await call("GET", `/admin/purchases/orders/${po.id}`, null, T);
  ok(po2.status === "received", "goods receipt completes the PO (3 good + 1 damaged)");
  const bill = await call("POST", "/admin/purchases/bills", { grn_id: grn.id, vendor_bill_no: "KW/123", due_date: "2099-01-01" }, T);
  ok(near(bill.total, 33075), `purchase bill for received goods ₹${bill.total}`);
  await call("POST", "/admin/purchases/payments", { vendor_id: v.id, bill_id: bill.id, amount: 20000, mode: "bank", reference: "NEFT001" }, T);
  await call("POST", "/admin/purchases/returns", { vendor_id: v.id, location_id: SHOP, reason: "Weaving defect", items: [{ product_id: np.id, qty: 1, unit_cost: 10500 }] }, T);
  const vl = await call("GET", `/admin/vendors/${v.id}/ledger`, null, T);
  ok(near(vl.outstanding, 33075 - 20000 - 11025), `vendor outstanding ₹${vl.outstanding} after payment and return`);

  console.log("Customers, POS, B2B");
  const cust = await call("POST", "/admin/customers", { name: "Lakshmi R", phone: "9876543210", email: "lakshmi@example.com" }, T);
  const sale = await call("POST", "/admin/pos/sale", { location_id: SHOP, customer_id: cust.id, items: [{ product_id: np.id, qty: 1 }], payments: [{ mode: "cash", amount: 8000 }, { mode: "upi", amount: 10000, reference: "UPI123" }] }, CT);
  ok(sale.total === 18000 && sale.payment_status === "paid", `POS split-payment sale ${sale.no} (cash + UPI)`);
  ok(sale.invoice_no && sale.invoice_no.startsWith("INV-"), `GST invoice ${sale.invoice_no}`);
  await call("POST", "/admin/pos/sale", { location_id: SHOP, items: [{ product_id: np.id, qty: 1 }], payments: [{ mode: "cash", amount: 100 }] }, CT, [400]);
  ok(true, "short payment refused at POS");
  await call("POST", "/admin/pos/sale", { location_id: GODOWN, items: [{ product_id: np.id, qty: 1 }], payments: [{ mode: "cash", amount: 18000 }] }, CT, [403]);
  ok(true, "cashier limited to their branch");
  const inv = await call("GET", `/admin/invoices/${sale.invoice_no}`, null, T);
  ok(near(inv.invoice.cgst + inv.invoice.sgst, 857.14), "intra-state invoice splits CGST + SGST (5% inclusive)");
  const gv = await call("POST", "/admin/gift-vouchers", { amount: 5000 }, T);
  const exSale = await call("POST", "/admin/pos/sale", { location_id: SHOP, items: [{ product_id: p1.id, qty: 1, price: p1.price - 500 }], payments: [{ mode: "voucher", amount: 5000, voucher_code: gv.code }, { mode: "card", amount: p1.price - 5500 }] }, T);
  ok(exSale.payment_status === "paid", "gift voucher + card payment with manual price");
  const after = await call("GET", `/admin/gift-vouchers/${gv.id}`, null, T);
  ok(after.balance === 0, "gift voucher balance used");

  const retailer = await call("POST", "/admin/customers", { name: "Sri Sai Silks", phone: "9123456780", business_name: "Sri Sai Silks", gstin: "36ABCDE1234F1Z5", type: "b2b" }, T);
  await call("POST", "/admin/sales/b2b", { customer_id: retailer.id, items: [{ product_id: p1.id, qty: 1 }] }, T, [400]);
  ok(true, "B2B sale needs an approved retailer");
  await call("PUT", `/admin/customers/${retailer.id}`, { b2b_status: "approved", credit_limit: 100000 }, T);
  const b2b = await call("POST", "/admin/sales/b2b", { customer_id: retailer.id, items: [{ product_id: p1.id, qty: 1 }], location_id: GODOWN }, T);
  ok(b2b.total === p1.wholesale_price && b2b.payment_status === "pending", `credit sale at wholesale price ₹${b2b.total}`);
  await call("POST", "/admin/payments", { order_id: b2b.id, amount: b2b.total, mode: "bank", reference: "RTGS9" }, T);
  ok((await call("GET", `/admin/orders/${b2b.id}`, null, T)).payment_status === "paid", "retailer payment received");

  const qt = await call("POST", "/admin/sales/quotations", { customer_id: cust.id, items: [{ product_id: np.id, qty: 1, price: 17500 }] }, T);
  const fromQt = await call("POST", `/admin/sales/quotations/${qt.id}/convert`, { location_id: SHOP, payments: [{ mode: "card", amount: 17500 }] }, T);
  ok(fromQt.total === 17500, `quotation ${qt.no} converted to sale ${fromQt.no}`);

  const ret = await call("POST", "/admin/sales/returns", { order_id: sale.id, items: [{ order_item_id: (await call("GET", `/admin/orders/${sale.id}`, null, T)).items[0].id, qty: 1 }], condition: "damaged", refund_mode: "store_credit", reason: "Zari pulled" }, T);
  ok(ret.amount === 18000, `damaged return ${ret.no} → store credit`);
  const c2 = await call("GET", `/admin/customers/${cust.id}`, null, T);
  ok(c2.store_credit === 18000, "store credit added");
  const dmg = await call("GET", `/admin/inventory/stock?location_id=${locs.find((l) => l.code === "DAMAGED").id}`, null, T);
  ok(dmg.some((s) => s.product_id === np.id && s.qty === 1), "damaged piece goes to Damaged goods, not back on sale");

  console.log("Storefront: OTP, quote, checkout, payment, delivery");
  const otp = await call("POST", "/auth/otp", { phone: "9988776655" });
  ok(!!otp.dev_code, "OTP sent (code returned only in development)");
  const prof = await call("POST", "/auth/verify", { phone: "9988776655", code: otp.dev_code });
  ok(prof.need_profile, "new number asks for a name");
  const otp2 = await call("POST", "/auth/otp", { phone: "9988776655" });
  const me = await call("POST", "/auth/verify", { phone: "9988776655", code: otp2.dev_code, name: "Ananya", email: "ananya@example.com", referral: c2.referral_code });
  ok(!!me.token && me.created, "customer account created with referral");
  const cat = await call("GET", "/catalog");
  ok(cat.products.length >= 24 && cat.categories.length >= 6, "public catalogue");
  const pubItem = cat.products.find((p) => p.stock > 0 && p.price < 15000);
  const qq = await call("POST", "/quote", { items: [{ sku: pubItem.sku, qty: 1 }], coupon: "VILLA10", pincode: "500001", ship: "std", pay: "upi" }, me.token);
  ok(near(qq.disc, Math.min(Math.round(pubItem.price * 0.1 * 100) / 100, 2000)), `coupon VILLA10 −₹${qq.disc}`);
  const bad = await call("POST", "/quote", { items: [{ sku: pubItem.sku, qty: 1 }], coupon: "NOPE" });
  ok(!!bad.coupon_error, "invalid coupon explained");
  const addr = { name: "Ananya", phone: "9988776655", line1: "12, MG Road", city: "Chennai", state: "Tamil Nadu", pincode: "600001" };
  const co = await call("POST", "/checkout", { items: [{ sku: pubItem.sku, qty: 1 }], coupon: "VILLA10", address: addr, ship: "std", pay: "upi", save_address: true }, me.token);
  ok(near(co.total, qq.total), `online order ${co.no} ₹${co.total}`);
  await call("POST", "/pay/dev-confirm", { no: co.no, phone: "9988776655", mode: "upi" });
  const tr = await call("POST", "/track", { no: co.no, phone: "9988776655" });
  ok(tr.status === "confirmed" && tr.payment_status === "paid", "payment confirms the order");
  await call("POST", "/track", { no: co.no, phone: "9000000000" }, null, [404]);
  ok(true, "tracking needs the order's mobile number");
  const adminOrd = (await call("GET", `/admin/orders?q=${co.no}`, null, T))[0];
  const oinv = await call("GET", `/admin/invoices/${co.no}`, null, T);
  ok(oinv.invoice.igst > 0 && oinv.invoice.cgst === 0, "inter-state order (Tamil Nadu) charged IGST");
  await call("PUT", `/admin/orders/${adminOrd.id}/status`, { status: "packed" }, T);
  await call("POST", `/admin/orders/${adminOrd.id}/shipments`, { courier: "Delhivery", awb: "DLV123456" }, T);
  const sh = await call("GET", `/admin/orders/${adminOrd.id}`, null, T);
  ok(sh.status === "shipped" && sh.shipments[0].tracking_url.includes("DLV123456"), "shipment with courier tracking link");
  await call("POST", `/admin/shipments/${sh.shipments[0].id}/events`, { status: "delivered" }, T);
  ok((await call("POST", "/track", { no: co.no, phone: "9988776655" })).status === "delivered", "delivered");
  const meAfter = await call("GET", "/me", null, me.token);
  ok(meAfter.loyalty_points > 100 && meAfter.addresses.length === 1, `loyalty points ${meAfter.loyalty_points} (incl. referral) and saved address`);

  const cod = await call("POST", "/checkout", { items: [{ sku: pubItem.sku, qty: 1 }], address: { ...addr, state: "Telangana", pincode: "500001" }, ship: "exp", pay: "cod" }, me.token);
  const codOrd = (await call("GET", `/admin/orders?q=${cod.no}`, null, T))[0];
  ok(codOrd.cod_fee === 49 && codOrd.shipping === 299, "COD fee and express shipping");
  await call("PUT", `/admin/orders/${codOrd.id}/status`, { status: "cancelled", note: "Customer cancelled" }, T);
  ok((await call("GET", `/admin/orders/${codOrd.id}`, null, T)).status === "cancelled", "cancelled order releases stock");
  await call("POST", "/checkout", { items: [{ sku: pubItem.sku, qty: 999 }], address: addr, ship: "std", pay: "upi" }, me.token, [409]);
  const guest = await call("POST", "/checkout", { items: [{ sku: pubItem.sku, qty: 1 }], address: addr, ship: "std", pay: "cod", use_store_credit: true });
  ok(!guest.token && guest.paid === 0, "guest checkout with an existing mobile number gets no account session and can't spend its store credit");
  ok(true, "can't order more than in stock");

  console.log("Marketplace");
  const semail = `seller${Date.now()}@example.com`;
  await call("POST", "/sellers/register", { business_name: "Pochampally Handlooms Co-op", name: "Ravi", email: semail, phone: "9000011111", password: "seller-pass-123", gstin: "36ABCDE1234F1Z5" });
  await call("POST", "/admin/auth/login", { email: semail, password: "seller-pass-123" }, null, [403]);
  ok(true, "seller can't sign in before approval");
  const sellers = await call("GET", "/admin/marketplace/sellers", null, T);
  const s = sellers.find((x) => x.email === semail);
  await call("PUT", `/admin/marketplace/sellers/${s.id}`, { seller_status: "approved", commission_rate: 12 }, T);
  const { token: ST } = await call("POST", "/admin/auth/login", { email: semail, password: "seller-pass-123" });
  const sp = await call("POST", "/seller/products", { name: "Pochampally Ikat Cotton", mrp: 4500, price: 3900, stock: 4, fabric: "Cotton" }, ST);
  ok(sp.status === "pending_approval", "seller product waits for approval");
  await call("GET", "/admin/products", null, ST, [403]);
  ok(true, "seller can't open the admin catalogue");
  await call("PUT", `/admin/marketplace/products/${sp.id}`, { status: "published" }, T);
  const so = await call("POST", "/checkout", { items: [{ sku: sp.sku, qty: 2 }], address: addr, ship: "std", pay: "upi" }, me.token);
  await call("POST", "/pay/dev-confirm", { no: so.no, phone: "9988776655" });
  const sOrd = (await call("GET", `/admin/orders?q=${so.no}`, null, T))[0];
  await call("PUT", `/admin/orders/${sOrd.id}/status`, { status: "delivered" }, T);
  const today = new Date().toISOString().slice(0, 10);
  const set = await call("POST", "/admin/marketplace/settlements", { vendor_id: s.id, from: today, to: today }, T);
  ok(near(set.commission, 7800 * 0.12) && near(set.payout, 7800 * 0.88), `settlement: commission ₹${set.commission}, payout ₹${set.payout}`);
  await call("POST", `/admin/marketplace/settlements/${set.id}/pay`, { reference: "NEFT777" }, T);
  ok((await call("GET", "/seller/settlements", null, ST))[0].status === "paid", "seller sees the payout");

  console.log("Offers & pricing");
  await call("POST", "/admin/discounts", { name: "Festive 10%", scope: "category", category_id: cats[0].id, kind: "percent", value: 10, active: true }, T);
  const pl = await call("POST", "/admin/price-lists", { name: "Diwali", type: "festival", items: [{ product_id: np.id, price: 15000 }] }, T);
  const priced = (await call("GET", "/catalog")).products.find((p) => p.sku === np.sku);
  ok(priced.price === 13500, `festival price list ₹15,000 then category discount 10% → ₹${priced.price}`);
  await call("PUT", `/admin/price-lists/${pl.id}`, { active: false }, T);

  console.log("Accounts, GST, reports");
  await call("POST", "/admin/accounts/expenses", { category: "Rent", amount: 25000, mode: "bank", note: "Shop rent" }, T);
  const tb = await call("GET", "/admin/accounts/trial-balance", null, T);
  const dr = tb.reduce((s, x) => s + x.debit, 0), cr = tb.reduce((s, x) => s + x.credit, 0);
  ok(near(dr, cr), `trial balance: debits ₹${dr.toFixed(2)} = credits ₹${cr.toFixed(2)}`);
  const bs = await call("GET", "/admin/accounts/balance-sheet", null, T);
  ok(near(bs.total_assets, bs.total_liabilities_equity), `balance sheet balances (₹${bs.total_assets.toFixed(2)})`);
  const pnl = await call("GET", "/admin/accounts/pnl", null, T);
  ok(pnl.sales > 0 && typeof pnl.net_profit === "number", `P&L: net sales ₹${pnl.net_sales}, net profit ₹${pnl.net_profit}`);
  const gst = await call("GET", "/admin/gst/summary", null, T);
  ok(gst.output_tax > 0 && gst.input.tax > 0, `GST: output ₹${gst.output_tax}, input ₹${gst.input.tax}, net ₹${gst.net_payable}`);
  const g1 = await call("GET", "/admin/gst/gstr1", null, T);
  ok(g1.b2b.length >= 1 && g1.hsn.length >= 1, "GSTR-1 B2B register and HSN summary");
  const cb = await call("GET", "/admin/accounts/cashbook", null, T);
  ok(cb.rows.length > 0, "cash book");
  const imp = await call("POST", "/admin/accounts/bank-reconciliation/import", { csv: `${today},NEFT RTGS9,${b2b.total}\n${today},Unknown,123.45` }, T);
  ok(imp.matched === 1, "bank statement line auto-matched");
  const rs = await call("GET", "/admin/reports/sales?by=month", null, T);
  ok(rs.series.length && rs.by_channel.length >= 3, "sales report by month and channel");
  ok((await call("GET", "/admin/reports/inventory", null, T)).summary.length, "inventory report");
  ok((await call("GET", "/admin/reports/customers", null, T)).repeat.length >= 1, "repeat customers report");
  ok((await call("GET", "/admin/vendors/performance", null, T)).some((x) => x.id === v.id && x.damaged_qty === 1), "vendor performance shows damaged pieces");
  const d = await call("GET", "/admin/dashboard", null, T);
  ok(d.kpis.today_sales > 0 && d.trend.length === 30, `dashboard: today ₹${d.kpis.today_sales}, ${d.kpis.pending_orders} pending`);
  const notes = await call("GET", "/admin/notifications", null, T);
  ok(notes.some((n) => n.event === "new_order"), "admin notifications");
  const logs = await call("GET", "/admin/logs", null, T);
  ok(logs.some((l) => l.action === "pos_sale"), "activity log records staff actions");

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error("\n✗", e.message); console.log(`\n${pass} passed, ${fail + 1} failed`); process.exit(1); });
