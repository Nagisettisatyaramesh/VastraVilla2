// Express helpers: async handler wrapper and a whitelisted CRUD router for simple master tables.
const express = require("express");
const { q, one, all } = require("./db");
const { HttpError, bad } = require("./util");
const { staff, log } = require("./auth");

/** Wrap an async handler so rejected promises reach the error middleware. */
const h = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/** Pick whitelisted fields from a body; empty strings become null. */
function pick(body, fields) {
  const out = {};
  for (const f of fields) if (body[f] !== undefined) out[f] = body[f] === "" ? null : body[f];
  return out;
}

async function insert(c, table, data) {
  const k = Object.keys(data);
  if (!k.length) throw bad("Nothing to save");
  return (await c.query(`INSERT INTO ${table}(${k.join(",")}) VALUES (${k.map((_, i) => "$" + (i + 1)).join(",")}) RETURNING *`, Object.values(data))).rows[0];
}
async function update(c, table, id, data) {
  const k = Object.keys(data);
  if (!k.length) throw bad("Nothing to save");
  const r = (await c.query(`UPDATE ${table} SET ${k.map((x, i) => `${x} = $${i + 2}`).join(", ")} WHERE id = $1 RETURNING *`, [id, ...Object.values(data)])).rows[0];
  if (!r) throw new HttpError(404, "Not found");
  return r;
}
const db = { query: (t, p) => q(t, p) };

/**
 * CRUD router: GET / (search ?q over searchCols), GET /:id, POST /, PUT /:id, DELETE /:id (soft delete via `active` when present).
 * Column names come only from the `fields` whitelist.
 */
function crud(table, { fields, read, write, search = [], order = "id DESC", softDelete = false, validate, entity = table }) {
  const r = express.Router();
  r.get("/", staff(...read), h(async (req, res) => {
    const params = [], where = [];
    if (req.query.q && search.length) { params.push(`%${req.query.q}%`); where.push(`(${search.map((s) => `${s}::text ILIKE $1`).join(" OR ")})`); }
    if (softDelete && req.query.all !== "1") where.push("active");
    res.json(await all(`SELECT * FROM ${table} ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY ${order} LIMIT 1000`, params));
  }));
  r.get("/:id(\\d+)", staff(...read), h(async (req, res) => {
    const x = await one(`SELECT * FROM ${table} WHERE id = $1`, [req.params.id]);
    if (!x) throw new HttpError(404, "Not found");
    res.json(x);
  }));
  r.post("/", staff(...write), h(async (req, res) => {
    const data = pick(req.body, fields);
    if (validate) await validate(data, true);
    const x = await insert(db, table, data);
    await log(req, "create", entity, x.id, data);
    res.status(201).json(x);
  }));
  r.put("/:id(\\d+)", staff(...write), h(async (req, res) => {
    const data = pick(req.body, fields);
    if (validate) await validate(data, false);
    const x = await update(db, table, req.params.id, data);
    await log(req, "update", entity, x.id, data);
    res.json(x);
  }));
  r.delete("/:id(\\d+)", staff(...write), h(async (req, res) => {
    if (softDelete) await q(`UPDATE ${table} SET active = false WHERE id = $1`, [req.params.id]);
    else await q(`DELETE FROM ${table} WHERE id = $1`, [req.params.id]);
    await log(req, softDelete ? "deactivate" : "delete", entity, req.params.id);
    res.json({ ok: true });
  }));
  return r;
}

/** Date range from ?from=&to= (defaults: last 30 days). */
function range(req, days = 30) {
  const to = req.query.to || new Date().toISOString().slice(0, 10);
  const from = req.query.from || new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) throw bad("Dates must be YYYY-MM-DD");
  return { from, to };
}

module.exports = { h, pick, insert, update, crud, range };
