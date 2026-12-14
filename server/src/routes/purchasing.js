// Vendors and the purchase cycle: requests → quotes → purchase orders → goods receipt → bills → payments; vendor returns.
const express = require("express");
const { q, one, all, tx } = require("../db");
const { h, pick, insert, update, crud, range } = require("../http");
const { staff, log, assertLocation } = require("../auth");
const { moveStock, post, notify } = require("../services");
const { HttpError, bad, need, int, round2, isGstin } = require("../util");

const r = express.Router();

/* ---------- vendors ---------- */
const VENDOR_FIELDS = ["code", "name", "contact_person", "phone", "email", "gstin", "pan", "bank_name", "bank_account", "ifsc", "upi_id", "address", "city", "state", "pincode",
  "is_seller", "commission_rate", "active"];
r.use("/vendors", crud("vendors", {
  fields: VENDOR_FIELDS, read: ["vendors.read", "purchases.read"], write: ["vendors.write"], search: ["name", "code", "city", "gstin", "phone"], order: "active DESC, name",
  softDelete: true, entity: "vendor",
  validate: async (d, isNew) => {
    if (isNew && !d.name) throw bad("Vendor name is required");
    if (d.gstin) { d.gstin = String(d.gstin).toUpperCase(); if (!isGstin(d.gstin)) throw bad("GSTIN doesn't look right (15 characters, e.g. 36ABCDE1234F1Z5)"); }
    if (d.pan && !/^[A-Z]{5}\d{4}[A-Z]$/.test((d.pan = String(d.pan).toUpperCase()))) throw bad("PAN doesn't look right (e.g. ABCDE1234F)");
    if (d.ifsc && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test((d.ifsc = String(d.ifsc).toUpperCase()))) throw bad("IFSC doesn't look right (e.g. SBIN0001234)");
    if (isNew && !d.code) d.code = "VEN-" + String((await one("SELECT count(*)::int + 1 AS n FROM vendors")).n).padStart(3, "0");
  }
}));

/** Vendor ledger: bills, payments, returns with running balance; outstanding. */
r.get("/vendors/:id(\\d+)/ledger", staff("vendors.read"), h(async (req, res) => {
  const vendor = await one("SELECT * FROM vendors WHERE id = $1", [req.params.id]);
  if (!vendor) throw new HttpError(404, "Vendor not found");
  const rows = await all(`SELECT entry_date, ref_type, ref_id, narration, debit, credit FROM ledger_entries
    WHERE account = 'payable' AND party_type = 'vendor' AND party_id = $1 ORDER BY entry_date, id`, [vendor.id]);
  let bal = 0;
  for (const x of rows) x.balance = bal = round2(bal + x.credit - x.debit);
  const bills = await all("SELECT * FROM purchase_bills WHERE vendor_id = $1 ORDER BY bill_date DESC", [vendor.id]);
  res.json({ vendor, ledger: rows, outstanding: bal, bills,
    overdue: bills.filter((b) => b.status !== "paid" && b.due_date && b.due_date < new Date().toISOString().slice(0, 10)).reduce((s, b) => s + b.total - b.paid, 0) });
}));

/** Vendor performance: purchases, on-time delivery, damaged %, returns, outstanding. */
r.get("/vendors/performance", staff("vendors.read", "reports.view"), h(async (req, res) => {
  const { from, to } = range(req, 365);
  res.json(await all(`SELECT v.id, v.code, v.name, v.city,
      COALESCE((SELECT sum(total) FROM purchase_bills b WHERE b.vendor_id = v.id AND bill_date BETWEEN $1 AND $2), 0) AS purchased,
      (SELECT count(*)::int FROM purchase_orders po WHERE po.vendor_id = v.id AND order_date BETWEEN $1 AND $2) AS orders,
      (SELECT count(*)::int FROM purchase_orders po WHERE po.vendor_id = v.id AND order_date BETWEEN $1 AND $2 AND po.status = 'received'
         AND (po.expected_date IS NULL OR (SELECT max(received_date) FROM goods_receipts g WHERE g.po_id = po.id) <= po.expected_date)) AS on_time,
      COALESCE((SELECT sum(i.qty) FROM goods_receipt_items i JOIN goods_receipts g ON g.id = i.grn_id WHERE g.vendor_id = v.id AND received_date BETWEEN $1 AND $2), 0)::int AS received_qty,
      COALESCE((SELECT sum(i.damaged_qty) FROM goods_receipt_items i JOIN goods_receipts g ON g.id = i.grn_id WHERE g.vendor_id = v.id AND received_date BETWEEN $1 AND $2), 0)::int AS damaged_qty,
      COALESCE((SELECT sum(total) FROM vendor_returns vr WHERE vr.vendor_id = v.id AND created_at::date BETWEEN $1 AND $2), 0) AS returned,
      COALESCE((SELECT sum(o.total - 0) FROM order_items o JOIN products p ON p.id = o.product_id JOIN orders od ON od.id = o.order_id
         WHERE p.vendor_id = v.id AND od.status NOT IN ('cancelled') AND od.created_at::date BETWEEN $1 AND $2), 0) AS sold_value,
      COALESCE((SELECT sum(credit - debit) FROM ledger_entries WHERE account = 'payable' AND party_type = 'vendor' AND party_id = v.id), 0) AS outstanding
    FROM vendors v WHERE v.active ORDER BY purchased DESC, v.name`, [from, to]));
}));

/* ---------- purchase requests ---------- */
r.get("/purchases/requests", staff("purchases.read"), h(async (req, res) => {
  res.json(await all("SELECT pr.*, l.name AS location, u.name AS user_name FROM purchase_requests pr LEFT JOIN locations l ON l.id = pr.location_id LEFT JOIN users u ON u.id = pr.user_id ORDER BY pr.id DESC LIMIT 300"));
}));
r.post("/purchases/requests", staff("purchases.write"), h(async (req, res) => {
  need(req.body, ["items"]);
  const x = await one("INSERT INTO purchase_requests(no, location_id, items, note, user_id) VALUES (next_doc_no('PR'),$1,$2,$3,$4) RETURNING *",
    [req.body.location_id || null, JSON.stringify(req.body.items), req.body.note || null, req.user.id]);
  await log(req, "create", "purchase_request", x.no);
  res.status(201).json(x);
}));
r.put("/purchases/requests/:id(\\d+)", staff("purchases.write"), h(async (req, res) => {
  const d = pick(req.body, ["status", "note", "items"]);
  if (d.items) d.items = JSON.stringify(d.items);
  res.json(await update({ query: q }, "purchase_requests", req.params.id, d));
}));

/* ---------- vendor quotations ---------- */
r.get("/purchases/quotes", staff("purchases.read"), h(async (req, res) => {
  res.json(await all("SELECT vq.*, v.name AS vendor, pr.no AS request_no FROM vendor_quotes vq JOIN vendors v ON v.id = vq.vendor_id LEFT JOIN purchase_requests pr ON pr.id = vq.request_id ORDER BY vq.id DESC LIMIT 300"));
}));
r.post("/purchases/quotes", staff("purchases.write"), h(async (req, res) => {
  need(req.body, ["vendor_id", "items"]);
  const total = round2(req.body.items.reduce((s, i) => s + int(i.qty) * Number(i.unit_cost || 0), 0));
  const x = await one(`INSERT INTO vendor_quotes(vendor_id, request_id, ref, quote_date, valid_until, items, total) VALUES ($1,$2,$3,COALESCE($4::date, current_date),$5,$6,$7) RETURNING *`,
    [req.body.vendor_id, req.body.request_id || null, req.body.ref || null, req.body.quote_date || null, req.body.valid_until || null, JSON.stringify(req.body.items), total]);
  await log(req, "create", "vendor_quote", x.id);
  res.status(201).json(x);
}));
r.put("/purchases/quotes/:id(\\d+)", staff("purchases.write"), h(async (req, res) => {
  res.json(await update({ query: q }, "vendor_quotes", req.params.id, pick(req.body, ["status", "valid_until", "ref"])));
}));

/* ---------- purchase orders ---------- */
async function poDetail(id) {
  const po = await one("SELECT po.*, v.name AS vendor, v.gstin AS vendor_gstin, v.address AS vendor_address, v.city AS vendor_city, l.name AS location FROM purchase_orders po JOIN vendors v ON v.id = po.vendor_id JOIN locations l ON l.id = po.location_id WHERE po.id = $1", [id]);
  if (!po) throw new HttpError(404, "Purchase order not found");
  po.items = await all("SELECT i.*, p.name, p.sku, p.barcode FROM purchase_order_items i JOIN products p ON p.id = i.product_id WHERE i.po_id = $1 ORDER BY i.id", [id]);
  return po;
}
r.get("/purchases/orders", staff("purchases.read"), h(async (req, res) => {
  const p = [], w = [];
  if (req.query.vendor_id) { p.push(req.query.vendor_id); w.push(`po.vendor_id = $${p.length}`); }
  if (req.query.status) { p.push(req.query.status); w.push(`po.status = $${p.length}`); }
  res.json(await all(`SELECT po.*, v.name AS vendor, l.name AS location FROM purchase_orders po JOIN vendors v ON v.id = po.vendor_id JOIN locations l ON l.id = po.location_id
    ${w.length ? "WHERE " + w.join(" AND ") : ""} ORDER BY po.id DESC LIMIT 500`, p));
}));
r.get("/purchases/orders/:id(\\d+)", staff("purchases.read"), h(async (req, res) => res.json(await poDetail(req.params.id))));
r.post("/purchases/orders", staff("purchases.write"), h(async (req, res) => {
  need(req.body, ["vendor_id", "location_id", "items"]);
  if (!req.body.items.length) throw bad("Add at least one item");
  const po = await tx(async (c) => {
    let sub = 0, tax = 0;
    const items = req.body.items.map((i) => {
      const qty = int(i.qty), cost = round2(Number(i.unit_cost)), rate = i.gst_rate == null ? 5 : Number(i.gst_rate);
      if (!(qty > 0) || !(cost >= 0)) throw bad("Each item needs a quantity and unit cost");
      sub += qty * cost; tax += round2((qty * cost * rate) / 100);
      return { ...i, qty, cost, rate };
    });
    const po = (await c.query(`INSERT INTO purchase_orders(no, vendor_id, location_id, status, order_date, expected_date, notes, subtotal, tax, total, created_by)
      VALUES (next_doc_no('PO'),$1,$2,$3,COALESCE($4::date, current_date),$5,$6,$7,$8,$9,$10) RETURNING *`,
      [req.body.vendor_id, req.body.location_id, req.body.status === "sent" ? "sent" : "draft", req.body.order_date || null, req.body.expected_date || null, req.body.notes || null,
       round2(sub), round2(tax), round2(sub + tax), req.user.id])).rows[0];
    for (const i of items) await c.query("INSERT INTO purchase_order_items(po_id, product_id, qty, unit_cost, gst_rate) VALUES ($1,$2,$3,$4,$5)", [po.id, i.product_id, i.qty, i.cost, i.rate]);
    if (req.body.quote_id) await c.query("UPDATE vendor_quotes SET status = 'accepted' WHERE id = $1", [req.body.quote_id]);
    if (req.body.request_id) await c.query("UPDATE purchase_requests SET status = 'ordered' WHERE id = $1", [req.body.request_id]);
    return po;
  });
  await log(req, "create", "purchase_order", po.no, { vendor_id: po.vendor_id, total: po.total });
  res.status(201).json(await poDetail(po.id));
}));
r.put("/purchases/orders/:id(\\d+)/status", staff("purchases.write"), h(async (req, res) => {
  if (!["draft", "sent", "cancelled"].includes(req.body.status)) throw bad("Status can be draft, sent or cancelled — receiving happens through goods receipt");
  const po = await one("SELECT status FROM purchase_orders WHERE id = $1", [req.params.id]);
  if (["partial", "received"].includes(po.status) && req.body.status === "cancelled") throw bad("Goods have already been received against this order");
  await q("UPDATE purchase_orders SET status = $2 WHERE id = $1", [req.params.id, req.body.status]);
  await log(req, "status", "purchase_order", req.params.id, { status: req.body.status });
  res.json(await poDetail(req.params.id));
}));

/* ---------- goods receipt (GRN): stock comes in; damaged pieces are recorded and returned ---------- */
r.get("/purchases/receipts", staff("purchases.read"), h(async (req, res) => {
  res.json(await all(`SELECT g.*, v.name AS vendor, l.name AS location, po.no AS po_no,
      (SELECT json_agg(json_build_object('product_id', i.product_id, 'name', p.name, 'sku', p.sku, 'qty', i.qty, 'damaged_qty', i.damaged_qty, 'unit_cost', i.unit_cost))
         FROM goods_receipt_items i JOIN products p ON p.id = i.product_id WHERE i.grn_id = g.id) AS items,
      (SELECT no FROM purchase_bills b WHERE b.grn_id = g.id LIMIT 1) AS bill_no
    FROM goods_receipts g JOIN vendors v ON v.id = g.vendor_id JOIN locations l ON l.id = g.location_id LEFT JOIN purchase_orders po ON po.id = g.po_id ORDER BY g.id DESC LIMIT 300`));
}));
r.post("/purchases/receipts", staff("purchases.write"), h(async (req, res) => {
  need(req.body, ["items"]);
  const g = await tx(async (c) => {
    let po = null, vendor_id = req.body.vendor_id, location_id = req.body.location_id;
    if (req.body.po_id) {
      po = (await c.query("SELECT * FROM purchase_orders WHERE id = $1 FOR UPDATE", [req.body.po_id])).rows[0];
      if (!po) throw bad("Purchase order not found");
      if (["received", "cancelled"].includes(po.status)) throw bad(`This purchase order is already ${po.status}`);
      vendor_id = po.vendor_id; location_id = location_id || po.location_id;
    }
    if (!vendor_id || !location_id) throw bad("Vendor and location are required");
    assertLocation(req, location_id);
    const g = (await c.query("INSERT INTO goods_receipts(no, po_id, vendor_id, location_id, received_date, notes, created_by) VALUES (next_doc_no('GRN'),$1,$2,$3,COALESCE($4::date, current_date),$5,$6) RETURNING *",
      [po ? po.id : null, vendor_id, location_id, req.body.received_date || null, req.body.notes || null, req.user.id])).rows[0];
    for (const it of req.body.items) {
      const qty = int(it.qty), dmg = int(it.damaged_qty);
      if (qty < 0 || dmg < 0 || qty + dmg === 0) continue;
      let cost = it.unit_cost != null ? round2(Number(it.unit_cost)) : null;
      if (po) {
        const line = (await c.query("SELECT * FROM purchase_order_items WHERE po_id = $1 AND product_id = $2", [po.id, it.product_id])).rows[0];
        if (!line) throw bad("Item is not on this purchase order");
        if (line.received_qty + qty + dmg > line.qty) throw bad(`Receiving more than ordered for product ${it.product_id} (${line.qty - line.received_qty} pending)`);
        await c.query("UPDATE purchase_order_items SET received_qty = received_qty + $2 WHERE id = $1", [line.id, qty + dmg]);
        cost = cost ?? line.unit_cost;
      }
      if (cost == null) cost = (await c.query("SELECT cost_price FROM products WHERE id = $1", [it.product_id])).rows[0].cost_price;
      await c.query("INSERT INTO goods_receipt_items VALUES ($1,$2,$3,$4,$5)", [g.id, it.product_id, qty, dmg, cost]);
      if (qty) await moveStock(c, { product_id: it.product_id, location_id, qty, type: "purchase", ref_type: "grn", ref_id: g.no, user_id: req.user.id });
      if (req.body.update_cost) await c.query("UPDATE products SET cost_price = $2 WHERE id = $1", [it.product_id, cost]);
    }
    if (po) {
      const pend = (await c.query("SELECT count(*)::int n FROM purchase_order_items WHERE po_id = $1 AND received_qty < qty", [po.id])).rows[0].n;
      await c.query("UPDATE purchase_orders SET status = $2 WHERE id = $1", [po.id, pend ? "partial" : "received"]);
    }
    return g;
  });
  await log(req, "create", "goods_receipt", g.no, req.body);
  res.status(201).json(g);
}));

/* ---------- purchase bills: Dr inventory + GST input, Cr vendor payable ---------- */
r.get("/purchases/bills", staff("purchases.read", "accounts.read"), h(async (req, res) => {
  const p = [], w = [];
  if (req.query.vendor_id) { p.push(req.query.vendor_id); w.push(`b.vendor_id = $${p.length}`); }
  if (req.query.status) { p.push(req.query.status); w.push(`b.status = $${p.length}`); }
  res.json(await all(`SELECT b.*, v.name AS vendor, v.gstin AS vendor_gstin FROM purchase_bills b JOIN vendors v ON v.id = b.vendor_id
    ${w.length ? "WHERE " + w.join(" AND ") : ""} ORDER BY b.id DESC LIMIT 500`, p));
}));
r.post("/purchases/bills", staff("purchases.write"), h(async (req, res) => {
  const b = await tx(async (c) => {
    let vendor_id = req.body.vendor_id, subtotal = Number(req.body.subtotal || 0), tax = Number(req.body.tax || 0), po_id = req.body.po_id || null;
    if (req.body.grn_id) {
      const g = (await c.query("SELECT * FROM goods_receipts WHERE id = $1", [req.body.grn_id])).rows[0];
      if (!g) throw bad("Goods receipt not found");
      if ((await c.query("SELECT 1 FROM purchase_bills WHERE grn_id = $1", [g.id])).rowCount) throw bad("A bill already exists for this goods receipt");
      vendor_id = g.vendor_id; po_id = g.po_id;
      const items = (await c.query(`SELECT i.qty, i.unit_cost, COALESCE(poi.gst_rate, p.gst_rate) AS rate FROM goods_receipt_items i JOIN products p ON p.id = i.product_id
        LEFT JOIN purchase_order_items poi ON poi.po_id = $2 AND poi.product_id = i.product_id WHERE i.grn_id = $1`, [g.id, g.po_id])).rows;
      subtotal = round2(items.reduce((s, i) => s + i.qty * i.unit_cost, 0));
      tax = round2(items.reduce((s, i) => s + (i.qty * i.unit_cost * i.rate) / 100, 0));
    }
    if (!vendor_id) throw bad("Vendor is required");
    if (!(subtotal > 0)) throw bad("Bill amount must be more than 0");
    const total = round2(subtotal + tax);
    const b = (await c.query(`INSERT INTO purchase_bills(no, vendor_bill_no, vendor_id, po_id, grn_id, bill_date, due_date, subtotal, tax, total)
      VALUES (next_doc_no('BILL'),$1,$2,$3,$4,COALESCE($5::date, current_date),$6,$7,$8,$9) RETURNING *`,
      [req.body.vendor_bill_no || null, vendor_id, po_id, req.body.grn_id || null, req.body.bill_date || null, req.body.due_date || null, round2(subtotal), round2(tax), total])).rows[0];
    await post(c, { party_type: "vendor", party_id: vendor_id, ref_type: "bill", ref_id: b.no, date: b.bill_date, narration: `Purchase bill ${b.vendor_bill_no || b.no}`,
      lines: [{ account: req.body.grn_id ? "inventory" : req.body.expense_account || "inventory", debit: b.subtotal }, { account: "gst_input", debit: b.tax }, { account: "payable", credit: total, party: true }] });
    return b;
  });
  await log(req, "create", "purchase_bill", b.no, { vendor_id: b.vendor_id, total: b.total });
  res.status(201).json(b);
}));

/* ---------- vendor payments: Dr payable, Cr cash/bank ---------- */
r.get("/purchases/payments", staff("purchases.read", "accounts.read"), h(async (req, res) => {
  const p = [], w = [];
  if (req.query.vendor_id) { p.push(req.query.vendor_id); w.push(`vp.vendor_id = $${p.length}`); }
  res.json(await all(`SELECT vp.*, v.name AS vendor, b.no AS bill_no FROM vendor_payments vp JOIN vendors v ON v.id = vp.vendor_id LEFT JOIN purchase_bills b ON b.id = vp.bill_id
    ${w.length ? "WHERE " + w.join(" AND ") : ""} ORDER BY vp.id DESC LIMIT 500`, p));
}));
r.post("/purchases/payments", staff("purchases.write", "accounts.write"), h(async (req, res) => {
  need(req.body, ["vendor_id", "amount", "mode"]);
  const amount = round2(Number(req.body.amount));
  if (!(amount > 0)) throw bad("Amount must be more than 0");
  const p = await tx(async (c) => {
    if (req.body.bill_id) {
      const b = (await c.query("SELECT * FROM purchase_bills WHERE id = $1 AND vendor_id = $2 FOR UPDATE", [req.body.bill_id, req.body.vendor_id])).rows[0];
      if (!b) throw bad("Bill not found for this vendor");
      if (amount > round2(b.total - b.paid) + 0.01) throw bad(`Only ₹${round2(b.total - b.paid)} is due on this bill`);
      const paid = round2(b.paid + amount);
      await c.query("UPDATE purchase_bills SET paid = $2, status = $3 WHERE id = $1", [b.id, paid, paid + 0.01 >= b.total ? "paid" : "partial"]);
    }
    const p = (await c.query("INSERT INTO vendor_payments(vendor_id, bill_id, amount, mode, reference, paid_on, note, user_id) VALUES ($1,$2,$3,$4,$5,COALESCE($6::date, current_date),$7,$8) RETURNING *",
      [req.body.vendor_id, req.body.bill_id || null, amount, req.body.mode, req.body.reference || null, req.body.paid_on || null, req.body.note || null, req.user.id])).rows[0];
    await post(c, { party_type: "vendor", party_id: p.vendor_id, ref_type: "vendor_payment", ref_id: p.id, date: p.paid_on, narration: `Payment to vendor (${p.mode}) ${p.reference || ""}`.trim(),
      lines: [{ account: "payable", debit: amount, party: true }, { account: p.mode === "cash" ? "cash" : "bank", credit: amount }] });
    await notify(c, { channel: "admin", event: "vendor_payment", message: `Paid ₹${amount.toLocaleString("en-IN")} to vendor #${p.vendor_id} by ${p.mode}.`, payload: { id: p.id } });
    return p;
  });
  await log(req, "create", "vendor_payment", p.id, req.body);
  res.status(201).json(p);
}));

/* ---------- returns to vendor: stock out, Dr payable, Cr inventory + GST input ---------- */
r.get("/purchases/returns", staff("purchases.read"), h(async (req, res) => {
  res.json(await all("SELECT vr.*, v.name AS vendor, l.name AS location FROM vendor_returns vr JOIN vendors v ON v.id = vr.vendor_id JOIN locations l ON l.id = vr.location_id ORDER BY vr.id DESC LIMIT 300"));
}));
r.post("/purchases/returns", staff("purchases.write"), h(async (req, res) => {
  need(req.body, ["vendor_id", "location_id", "items"]);
  assertLocation(req, req.body.location_id);
  const x = await tx(async (c) => {
    let sub = 0, tax = 0;
    const items = [];
    for (const it of req.body.items) {
      const qty = int(it.qty);
      if (!(qty > 0)) continue;
      const p = (await c.query("SELECT cost_price, gst_rate FROM products WHERE id = $1", [it.product_id])).rows[0];
      const cost = it.unit_cost != null ? round2(Number(it.unit_cost)) : p.cost_price;
      sub += qty * cost; tax += (qty * cost * p.gst_rate) / 100;
      items.push({ product_id: it.product_id, qty, unit_cost: cost });
    }
    if (!items.length) throw bad("Add at least one item");
    const vr = (await c.query("INSERT INTO vendor_returns(no, vendor_id, location_id, reason, items, total, user_id) VALUES (next_doc_no('VRN'),$1,$2,$3,$4,$5,$6) RETURNING *",
      [req.body.vendor_id, req.body.location_id, req.body.reason || null, JSON.stringify(items), round2(sub + tax), req.user.id])).rows[0];
    for (const it of items) await moveStock(c, { product_id: it.product_id, location_id: vr.location_id, qty: -it.qty, type: "vendor_return", ref_type: "vendor_return", ref_id: vr.no, note: vr.reason, user_id: req.user.id });
    await post(c, { party_type: "vendor", party_id: vr.vendor_id, ref_type: "vendor_return", ref_id: vr.no, narration: `Return to vendor: ${vr.reason || ""}`.trim(),
      lines: [{ account: "payable", debit: vr.total, party: true }, { account: "inventory", credit: round2(sub) }, { account: "gst_input", credit: round2(vr.total - round2(sub)) }] });
    return vr;
  });
  await log(req, "create", "vendor_return", x.no, req.body);
  res.status(201).json(x);
}));

module.exports = r;
