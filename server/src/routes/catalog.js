// Products, categories, media, inventory, stock transfers, barcodes.
const express = require("express");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const multer = require("multer");
const { q, one, all, tx } = require("../db");
const { h, pick, insert, update, crud } = require("../http");
const { staff, log, assertLocation } = require("../auth");
const { moveStock, syncProductStatus, post } = require("../services");
const { ean13, HttpError, bad, need, int, round2 } = require("../util");

const r = express.Router();

/* ---------- categories ---------- */
r.use("/categories", crud("categories", { fields: ["parent_id", "slug", "name", "short_name", "region", "description", "photo", "sort"], read: [], write: ["products.write"],
  search: ["name", "slug"], order: "parent_id NULLS FIRST, sort, id", entity: "category" }));

/* ---------- products ---------- */
const PRODUCT_FIELDS = ["sku", "barcode", "name", "category_id", "subcategory_id", "brand", "fabric", "technique", "zari", "pattern", "design_type", "occasion", "color",
  "blouse_piece", "description", "care", "hsn_code", "gst_rate", "cost_price", "wholesale_price", "mrp", "price", "status", "tags", "meta", "vendor_id",
  "slug", "saree_length", "occasions", "variant_group", "seo_title", "seo_description"];

const PRODUCT_LIST = `SELECT p.*, c.name AS category, sc.name AS subcategory, v.name AS vendor,
    COALESCE((SELECT sum(s.qty) FROM stock s JOIN locations l ON l.id = s.location_id WHERE s.product_id = p.id AND l.type IN ('shop','godown')), 0)::int AS stock,
    (SELECT url FROM product_media m WHERE m.product_id = p.id AND kind = 'image' ORDER BY sort, id LIMIT 1) AS image
  FROM products p LEFT JOIN categories c ON c.id = p.category_id LEFT JOIN categories sc ON sc.id = p.subcategory_id LEFT JOIN vendors v ON v.id = p.vendor_id`;

r.get("/products", staff("products.read", "pos.use", "inventory.read", "purchases.read"), h(async (req, res) => {
  const p = [], w = [];
  if (req.query.q) { p.push(`%${req.query.q}%`); w.push(`(p.name ILIKE $${p.length} OR p.sku ILIKE $${p.length} OR p.barcode ILIKE $${p.length} OR p.color ILIKE $${p.length})`); }
  if (req.query.status) { p.push(req.query.status); w.push(`p.status = $${p.length}`); }
  if (req.query.category_id) { p.push(req.query.category_id); w.push(`(p.category_id = $${p.length} OR p.subcategory_id = $${p.length})`); }
  if (req.query.vendor_id) { p.push(req.query.vendor_id); w.push(`p.vendor_id = $${p.length}`); }
  res.json(await all(`${PRODUCT_LIST} ${w.length ? "WHERE " + w.join(" AND ") : ""} ORDER BY p.id DESC LIMIT 2000`, p));
}));

/** Barcode / SKU lookup used by POS scanning and goods receipt. */
r.get("/products/scan/:code", staff("pos.use", "products.read", "inventory.read"), h(async (req, res) => {
  const x = await one(`${PRODUCT_LIST} WHERE p.barcode = $1 OR upper(p.sku) = upper($1)`, [String(req.params.code).trim()]);
  if (!x) throw new HttpError(404, `No product with barcode or SKU ${req.params.code}`);
  x.locations = await all("SELECT s.location_id, l.name, s.qty FROM stock s JOIN locations l ON l.id = s.location_id WHERE s.product_id = $1", [x.id]);
  res.json(x);
}));

r.get("/products/:id(\\d+)", staff("products.read", "pos.use", "inventory.read"), h(async (req, res) => {
  const x = await one(`${PRODUCT_LIST} WHERE p.id = $1`, [req.params.id]);
  if (!x) throw new HttpError(404, "Product not found");
  x.media = await all("SELECT * FROM product_media WHERE product_id = $1 ORDER BY sort, id", [x.id]);
  x.stock_by_location = await all(`SELECT l.id AS location_id, l.name, l.type, COALESCE(s.qty, 0) AS qty, s.bin, COALESCE(s.reorder_level, 1) AS reorder_level, COALESCE(s.max_level, 20) AS max_level
    FROM locations l LEFT JOIN stock s ON s.location_id = l.id AND s.product_id = $1 WHERE l.active ORDER BY l.id`, [x.id]);
  res.json(x);
}));

async function nextSku(c, category_id) {
  const cat = category_id ? (await c.query("SELECT slug FROM categories WHERE id = $1", [category_id])).rows[0] : null;
  const pre = "VV-" + (cat ? cat.slug.replace(/[^a-z]/gi, "").slice(0, 3).toUpperCase() : "GEN");
  const n = (await c.query("SELECT count(*)::int + 1 AS n FROM products WHERE sku LIKE $1", [pre + "-%"])).rows[0].n;
  return `${pre}-${String(n).padStart(4, "0")}${crypto.randomBytes(1).toString("hex").toUpperCase()}`;
}
async function nextBarcode(c) {
  const max = (await c.query("SELECT COALESCE(max(id), 0) + 1 AS n FROM products")).rows[0].n;
  for (let i = 0; i < 50; i++) {
    const code = ean13(200000000000 + max + i + Math.floor(Math.random() * 1000) * 100000);
    if (!(await c.query("SELECT 1 FROM products WHERE barcode = $1", [code])).rowCount) return code;
  }
  throw new Error("Could not allocate a barcode");
}
function validateProduct(d) {
  for (const k of ["mrp", "price", "cost_price", "wholesale_price", "gst_rate"]) if (d[k] != null && !(Number(d[k]) >= 0)) throw bad(`${k} must be a number`);
  if (d.mrp != null && d.price != null && Number(d.price) > Number(d.mrp)) throw bad("Selling price can't be more than MRP");
  if (d.barcode && !/^[0-9A-Za-z-]{4,32}$/.test(d.barcode)) throw bad("Barcode can only contain letters, numbers and dashes");
  if (d.slug && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(d.slug)) throw bad("Web address can only use lower-case letters, numbers and dashes");
  if (typeof d.occasions === "string") d.occasions = d.occasions.split(",").map((s) => s.trim()).filter(Boolean);
  if (d.occasions === null) d.occasions = [];
  if (typeof d.tags === "string") d.tags = d.tags.split(",").map((s) => s.trim()).filter(Boolean);
}

r.post("/products", staff("products.write"), h(async (req, res) => {
  need(req.body, ["name", "mrp", "price"]);
  const d = pick(req.body, PRODUCT_FIELDS);
  validateProduct(d);
  const x = await tx(async (c) => {
    d.sku = d.sku || (await nextSku(c, d.category_id));
    d.barcode = d.barcode || (await nextBarcode(c));
    const p = await insert(c, "products", d);
    // opening stock, if given: [{location_id, qty}]
    for (const s of req.body.opening_stock || []) {
      if (int(s.qty) > 0) {
        await moveStock(c, { product_id: p.id, location_id: s.location_id, qty: int(s.qty), type: "opening", note: "Opening stock", user_id: req.user.id });
        await post(c, { ref_type: "opening", ref_id: p.sku, narration: "Opening stock", lines: [{ account: "inventory", debit: round2(p.cost_price * int(s.qty)) }, { account: "capital", credit: round2(p.cost_price * int(s.qty)) }] });
      }
    }
    return p;
  });
  await log(req, "create", "product", x.id, { sku: x.sku, name: x.name });
  res.status(201).json(x);
}));

r.put("/products/:id(\\d+)", staff("products.write"), h(async (req, res) => {
  const d = pick(req.body, PRODUCT_FIELDS);
  validateProduct(d);
  d.updated_at = new Date();
  const before = await one("SELECT price, mrp, cost_price, status FROM products WHERE id = $1", [req.params.id]);
  const x = await tx(async (c) => {
    const p = await update(c, "products", req.params.id, d);
    if (d.status === "published") await syncProductStatus(c, p.id);
    return p;
  });
  await log(req, "update", "product", x.id, { before, after: pick(x, ["price", "mrp", "cost_price", "status"]) });
  res.json(x);
}));

/* ---------- media upload (images, video, 360° frames) ---------- */
const UPLOADS = path.join(__dirname, "..", "..", "uploads");
fs.mkdirSync(UPLOADS, { recursive: true });
const TYPES = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "video/mp4": ".mp4", "video/webm": ".webm" };
const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOADS,
    filename: (req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${TYPES[file.mimetype]}`)
  }),
  limits: { fileSize: 40 * 1024 * 1024, files: 36 },
  fileFilter: (req, file, cb) => cb(TYPES[file.mimetype] ? null : bad("Only JPG, PNG, WebP, MP4 or WebM files"), Boolean(TYPES[file.mimetype]))
});
r.post("/products/:id(\\d+)/media", staff("products.write"), upload.array("files", 36), h(async (req, res) => {
  const kind = ["image", "video", "360"].includes(req.body.kind) ? req.body.kind : null;
  const base = (await one("SELECT COALESCE(max(sort), 0) AS s FROM product_media WHERE product_id = $1", [req.params.id])).s;
  const out = [];
  for (const [i, f] of (req.files || []).entries()) {
    const k = kind || (f.mimetype.startsWith("video") ? "video" : "image");
    out.push(await one("INSERT INTO product_media(product_id, url, kind, label, sort) VALUES ($1,$2,$3,$4,$5) RETURNING *",
      [req.params.id, `/uploads/${f.filename}`, k, req.body.label || null, base + i + 1]));
  }
  if (req.body.url) out.push(await one("INSERT INTO product_media(product_id, url, kind, label, sort) VALUES ($1,$2,$3,$4,$5) RETURNING *",
    [req.params.id, req.body.url, kind || "image", req.body.label || null, base + 1]));
  await log(req, "upload_media", "product", req.params.id, { files: out.length });
  res.status(201).json(out);
}));
/* ---------- 3D model of this exact saree (binary glTF) ---------- */
const modelUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024, files: 1 } });
r.post("/products/:id(\\d+)/model", staff("products.write"), modelUpload.single("file"), h(async (req, res) => {
  if (!req.file || req.file.buffer.toString("latin1", 0, 4) !== "glTF") throw bad("Upload a binary glTF file (.glb), up to 25 MB");
  const old = await one("SELECT model_url FROM products WHERE id = $1", [req.params.id]);
  if (!old) throw new HttpError(404, "Product not found");
  const name = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}.glb`;
  await fs.promises.writeFile(path.join(UPLOADS, name), req.file.buffer);
  const x = await one("UPDATE products SET model_url = $2, updated_at = now() WHERE id = $1 RETURNING id, model_url", [req.params.id, `/uploads/${name}`]);
  if (old.model_url && old.model_url.startsWith("/uploads/")) fs.rm(path.join(UPLOADS, path.basename(old.model_url)), () => {});
  await log(req, "upload_model", "product", req.params.id);
  res.status(201).json(x);
}));
r.delete("/products/:id(\\d+)/model", staff("products.write"), h(async (req, res) => {
  const old = await one("SELECT model_url FROM products WHERE id = $1", [req.params.id]);
  await q("UPDATE products SET model_url = NULL WHERE id = $1", [req.params.id]);
  if (old && old.model_url && old.model_url.startsWith("/uploads/")) fs.rm(path.join(UPLOADS, path.basename(old.model_url)), () => {});
  await log(req, "remove_model", "product", req.params.id);
  res.json({ ok: true });
}));
r.delete("/products/:id(\\d+)/media/:mid(\\d+)", staff("products.write"), h(async (req, res) => {
  const m = await one("DELETE FROM product_media WHERE id = $1 AND product_id = $2 RETURNING url", [req.params.mid, req.params.id]);
  if (m && m.url.startsWith("/uploads/")) fs.rm(path.join(UPLOADS, path.basename(m.url)), () => {});
  res.json({ ok: true });
}));

/* ---------- inventory ---------- */
r.get("/inventory/stock", staff("inventory.read", "pos.use"), h(async (req, res) => {
  const p = [], w = ["l.active"];
  if (req.user.scope) { p.push(req.user.scope); w.push(`l.id = ANY($${p.length})`); }
  if (req.query.location_id) { p.push(req.query.location_id); w.push(`l.id = $${p.length}`); }
  if (req.query.q) { p.push(`%${req.query.q}%`); w.push(`(pr.name ILIKE $${p.length} OR pr.sku ILIKE $${p.length} OR pr.barcode ILIKE $${p.length})`); }
  if (req.query.alert === "low") w.push("s.qty > 0 AND s.qty <= s.reorder_level");
  if (req.query.alert === "out") w.push("s.qty = 0");
  if (req.query.alert === "over") w.push("s.qty > s.max_level");
  res.json(await all(`SELECT s.*, pr.name, pr.sku, pr.barcode, pr.cost_price, pr.price, pr.status, l.name AS location, l.type AS location_type
    FROM stock s JOIN products pr ON pr.id = s.product_id JOIN locations l ON l.id = s.location_id
    WHERE ${w.join(" AND ")} ORDER BY pr.name, l.id LIMIT 5000`, p));
}));

r.put("/inventory/stock/:product_id(\\d+)/:location_id(\\d+)", staff("inventory.write"), h(async (req, res) => {
  assertLocation(req, req.params.location_id);
  const d = pick(req.body, ["bin", "reorder_level", "max_level"]);
  await q(`INSERT INTO stock(product_id, location_id, bin, reorder_level, max_level) VALUES ($1,$2,$3,COALESCE($4,1),COALESCE($5,20))
    ON CONFLICT (product_id, location_id) DO UPDATE SET bin = COALESCE($3, stock.bin), reorder_level = COALESCE($4, stock.reorder_level), max_level = COALESCE($5, stock.max_level)`,
    [req.params.product_id, req.params.location_id, d.bin ?? null, d.reorder_level ?? null, d.max_level ?? null]);
  res.json({ ok: true });
}));

r.get("/inventory/movements", staff("inventory.read"), h(async (req, res) => {
  const p = [], w = [];
  for (const k of ["product_id", "location_id", "type"]) if (req.query[k]) { p.push(req.query[k]); w.push(`m.${k} = $${p.length}`); }
  if (req.query.from) { p.push(req.query.from); w.push(`m.created_at >= $${p.length}::date`); }
  if (req.query.to) { p.push(req.query.to); w.push(`m.created_at < $${p.length}::date + 1`); }
  res.json(await all(`SELECT m.*, pr.name, pr.sku, l.name AS location, u.name AS user_name FROM stock_movements m
    JOIN products pr ON pr.id = m.product_id JOIN locations l ON l.id = m.location_id LEFT JOIN users u ON u.id = m.user_id
    ${w.length ? "WHERE " + w.join(" AND ") : ""} ORDER BY m.id DESC LIMIT 1000`, p));
}));

/** Physical stock count / adjustment: set counted qty (or a +/- change) with a reason. */
r.post("/inventory/adjust", staff("inventory.write"), h(async (req, res) => {
  need(req.body, ["product_id", "location_id", "reason"]);
  assertLocation(req, req.body.location_id);
  const out = await tx(async (c) => {
    const cur = (await c.query("SELECT qty FROM stock WHERE product_id = $1 AND location_id = $2", [req.body.product_id, req.body.location_id])).rows[0];
    const now = cur ? cur.qty : 0;
    const change = req.body.counted != null ? int(req.body.counted) - now : int(req.body.change);
    if (!change) return { balance: now, change: 0 };
    const balance = await moveStock(c, { product_id: req.body.product_id, location_id: req.body.location_id, qty: change, type: "adjustment", ref_type: "adjust", note: req.body.reason, user_id: req.user.id });
    const cost = (await c.query("SELECT cost_price FROM products WHERE id = $1", [req.body.product_id])).rows[0].cost_price;
    const v = round2(Math.abs(change) * cost);
    await post(c, { ref_type: "adjust", ref_id: req.body.product_id, narration: `Stock adjustment: ${req.body.reason}`,
      lines: change > 0 ? [{ account: "inventory", debit: v }, { account: "stock_adjustment", credit: v }] : [{ account: "stock_adjustment", debit: v }, { account: "inventory", credit: v }] });
    return { balance, change };
  });
  await log(req, "stock_adjust", "product", req.body.product_id, { ...req.body, ...out });
  res.json(out);
}));

/** Opening stock for a product at a location. */
r.post("/inventory/opening", staff("inventory.write"), h(async (req, res) => {
  need(req.body, ["product_id", "location_id", "qty"]);
  assertLocation(req, req.body.location_id);
  await tx(async (c) => {
    const qty = int(req.body.qty);
    if (!(qty > 0)) throw bad("Quantity must be at least 1");
    await moveStock(c, { product_id: req.body.product_id, location_id: req.body.location_id, qty, type: "opening", note: "Opening stock", user_id: req.user.id });
    const cost = (await c.query("SELECT cost_price FROM products WHERE id = $1", [req.body.product_id])).rows[0].cost_price;
    await post(c, { ref_type: "opening", ref_id: req.body.product_id, narration: "Opening stock", lines: [{ account: "inventory", debit: round2(cost * qty) }, { account: "capital", credit: round2(cost * qty) }] });
  });
  await log(req, "stock_opening", "product", req.body.product_id, req.body);
  res.json({ ok: true });
}));

/** Transfer between shop / godown / exhibition. */
r.post("/inventory/transfers", staff("inventory.write"), h(async (req, res) => {
  need(req.body, ["from_location", "to_location", "items"]);
  if (Number(req.body.from_location) === Number(req.body.to_location)) throw bad("Choose two different locations");
  assertLocation(req, req.body.from_location);
  const t = await tx(async (c) => {
    const t = (await c.query("INSERT INTO stock_transfers(no, from_location, to_location, note, user_id) VALUES (next_doc_no('TRF'),$1,$2,$3,$4) RETURNING *",
      [req.body.from_location, req.body.to_location, req.body.note || null, req.user.id])).rows[0];
    for (const it of req.body.items) {
      const qty = int(it.qty);
      if (!(qty > 0)) throw bad("Quantity must be at least 1");
      await c.query("INSERT INTO stock_transfer_items VALUES ($1,$2,$3)", [t.id, it.product_id, qty]);
      await moveStock(c, { product_id: it.product_id, location_id: t.from_location, qty: -qty, type: "transfer_out", ref_type: "transfer", ref_id: t.no, user_id: req.user.id });
      await moveStock(c, { product_id: it.product_id, location_id: t.to_location, qty, type: "transfer_in", ref_type: "transfer", ref_id: t.no, user_id: req.user.id });
    }
    return t;
  });
  await log(req, "create", "transfer", t.no, req.body);
  res.status(201).json(t);
}));
r.get("/inventory/transfers", staff("inventory.read"), h(async (req, res) => {
  res.json(await all(`SELECT t.*, f.name AS from_name, tl.name AS to_name, u.name AS user_name,
      (SELECT json_agg(json_build_object('product_id', i.product_id, 'name', p.name, 'sku', p.sku, 'qty', i.qty)) FROM stock_transfer_items i JOIN products p ON p.id = i.product_id WHERE i.transfer_id = t.id) AS items
    FROM stock_transfers t JOIN locations f ON f.id = t.from_location JOIN locations tl ON tl.id = t.to_location LEFT JOIN users u ON u.id = t.user_id ORDER BY t.id DESC LIMIT 300`));
}));

/** Stock alerts across shop & godown. */
r.get("/inventory/alerts", staff("inventory.read", "dashboard.view"), h(async (req, res) => {
  res.json(await all(`SELECT s.*, p.name, p.sku, l.name AS location,
      CASE WHEN s.qty = 0 THEN 'out' WHEN s.qty <= s.reorder_level THEN 'low' ELSE 'over' END AS alert
    FROM stock s JOIN products p ON p.id = s.product_id JOIN locations l ON l.id = s.location_id
    WHERE l.type IN ('shop','godown') AND p.status <> 'archived' AND (s.qty <= s.reorder_level OR s.qty > s.max_level) ORDER BY s.qty, p.name`));
}));

/** Item ledger: every movement for one product with running balance per location. */
r.get("/inventory/item-ledger/:id(\\d+)", staff("inventory.read"), h(async (req, res) => {
  res.json(await all(`SELECT m.*, l.name AS location, u.name AS user_name FROM stock_movements m JOIN locations l ON l.id = m.location_id
    LEFT JOIN users u ON u.id = m.user_id WHERE m.product_id = $1 ORDER BY m.id`, [req.params.id]));
}));

/* ---------- barcodes ---------- */
/** Label data for printing (barcodes are drawn in the browser). ?ids=1,2,3&copies=2 */
r.get("/barcodes/labels", staff("barcodes.print"), h(async (req, res) => {
  const ids = String(req.query.ids || "").split(",").map(Number).filter(Boolean);
  if (!ids.length) throw bad("Choose at least one product");
  res.json(await all("SELECT id, name, sku, barcode, mrp, price, color, fabric FROM products WHERE id = ANY($1) ORDER BY name", [ids]));
}));
/** Give a product a new auto-generated barcode, or set one manually. */
r.post("/barcodes/:id(\\d+)", staff("barcodes.print", "products.write"), h(async (req, res) => {
  const code = await tx(async (c) => {
    const v = req.body.barcode ? String(req.body.barcode).trim() : await nextBarcode(c);
    if (!/^[0-9A-Za-z-]{4,32}$/.test(v)) throw bad("Barcode can only contain letters, numbers and dashes");
    if ((await c.query("SELECT 1 FROM products WHERE barcode = $1 AND id <> $2", [v, req.params.id])).rowCount) throw bad("That barcode is already used by another product");
    await c.query("UPDATE products SET barcode = $2, updated_at = now() WHERE id = $1", [req.params.id, v]);
    return v;
  });
  await log(req, "barcode", "product", req.params.id, { barcode: code });
  res.json({ barcode: code });
}));

module.exports = r;
