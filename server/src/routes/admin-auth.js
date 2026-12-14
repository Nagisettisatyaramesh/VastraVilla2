// Staff sign-in, two-factor authentication, password change; users, roles, permissions, branches, activity logs.
const express = require("express");
const bcrypt = require("bcryptjs");
const { q, one, all, tx } = require("../db");
const { h, pick, insert, update, crud } = require("../http");
const { sign, staff, log, loadStaff, ipAllowed, clientIp, rateLimit } = require("../auth");
const { newTotpSecret, verifyTotp, HttpError, bad, need } = require("../util");

const r = express.Router();

/* ---------- sign-in ---------- */
r.post("/auth/login", h(async (req, res) => {
  const { email, password, otp } = req.body;
  need(req.body, ["email", "password"]);
  rateLimit(`login:${clientIp(req)}:${String(email).toLowerCase()}`, 8, 10 * 60000);
  const u = await one("SELECT * FROM users WHERE lower(email) = lower($1)", [email]);
  const ok = u && (await bcrypt.compare(String(password), u.password_hash));
  if (!ok) {
    if (u) await q("INSERT INTO activity_logs(user_id, action, ip) VALUES ($1,'login_failed',$2)", [u.id, clientIp(req)]);
    throw new HttpError(401, "Email or password is incorrect");
  }
  if (!u.is_active) throw new HttpError(403, "This account is disabled");
  if (!ipAllowed(u, clientIp(req))) throw new HttpError(403, "Sign-in from this network is not allowed for your account");
  if (u.totp_enabled) {
    if (!otp) return res.json({ need_otp: true });
    if (!verifyTotp(u.totp_secret, otp)) throw new HttpError(401, "The 6-digit code is incorrect");
  }
  await q("UPDATE users SET last_login_at = now() WHERE id = $1", [u.id]);
  req.user = u;
  await log(req, "login");
  const me = await loadStaff(u.id);
  res.json({ token: sign({ sub: u.id, typ: "staff" }, "12h"), user: me });
}));

r.get("/auth/me", staff(), h(async (req, res) => res.json(req.user)));

r.post("/auth/password", staff(), h(async (req, res) => {
  need(req.body, ["current", "password"]);
  if (String(req.body.password).length < 10) throw bad("Use at least 10 characters for the new password");
  const u = await one("SELECT password_hash FROM users WHERE id = $1", [req.user.id]);
  if (!(await bcrypt.compare(String(req.body.current), u.password_hash))) throw bad("Current password is incorrect");
  await q("UPDATE users SET password_hash = $2 WHERE id = $1", [req.user.id, await bcrypt.hash(String(req.body.password), 10)]);
  await log(req, "password_changed", "user", req.user.id);
  res.json({ ok: true });
}));

/* ---------- two-factor (TOTP: Google / Microsoft Authenticator) ---------- */
r.post("/auth/2fa/setup", staff(), h(async (req, res) => {
  const secret = newTotpSecret();
  await q("UPDATE users SET totp_secret = $2, totp_enabled = false WHERE id = $1", [req.user.id, secret]);
  res.json({ secret, otpauth: `otpauth://totp/Vastra%20Villa:${encodeURIComponent(req.user.email)}?secret=${secret}&issuer=Vastra%20Villa` });
}));
r.post("/auth/2fa/enable", staff(), h(async (req, res) => {
  const u = await one("SELECT totp_secret FROM users WHERE id = $1", [req.user.id]);
  if (!u.totp_secret || !verifyTotp(u.totp_secret, req.body.otp || "")) throw bad("The 6-digit code is incorrect — check your phone's clock and try again");
  await q("UPDATE users SET totp_enabled = true WHERE id = $1", [req.user.id]);
  await log(req, "2fa_enabled", "user", req.user.id);
  res.json({ ok: true });
}));
r.post("/auth/2fa/disable", staff(), h(async (req, res) => {
  const u = await one("SELECT password_hash FROM users WHERE id = $1", [req.user.id]);
  if (!(await bcrypt.compare(String(req.body.password || ""), u.password_hash))) throw bad("Password is incorrect");
  await q("UPDATE users SET totp_enabled = false, totp_secret = null WHERE id = $1", [req.user.id]);
  await log(req, "2fa_disabled", "user", req.user.id);
  res.json({ ok: true });
}));

/* ---------- users ---------- */
const USER_FIELDS = ["name", "email", "phone", "role_id", "vendor_id", "is_active", "allowed_ips"];
r.get("/users", staff("users.manage"), h(async (req, res) => {
  res.json(await all(`SELECT u.id, u.name, u.email, u.phone, u.role_id, r.name AS role, u.vendor_id, u.is_active, u.totp_enabled, u.allowed_ips, u.last_login_at,
      COALESCE((SELECT array_agg(location_id) FROM user_locations WHERE user_id = u.id), '{}') AS locations
    FROM users u JOIN roles r ON r.id = u.role_id ORDER BY u.id`));
}));
function cleanUser(b) {
  const d = pick(b, USER_FIELDS);
  if (typeof d.allowed_ips === "string") d.allowed_ips = d.allowed_ips.split(/[\s,]+/).filter(Boolean);
  if (Array.isArray(d.allowed_ips) && !d.allowed_ips.length) d.allowed_ips = null;
  return d;
}
async function setLocations(c, id, locations) {
  if (!Array.isArray(locations)) return;
  await c.query("DELETE FROM user_locations WHERE user_id = $1", [id]);
  for (const l of locations) await c.query("INSERT INTO user_locations VALUES ($1,$2)", [id, l]);
}
r.post("/users", staff("users.manage"), h(async (req, res) => {
  need(req.body, ["name", "email", "role_id", "password"]);
  if (String(req.body.password).length < 10) throw bad("Use at least 10 characters for the password");
  const u = await tx(async (c) => {
    const x = await insert(c, "users", { ...cleanUser(req.body), password_hash: await bcrypt.hash(String(req.body.password), 10) });
    await setLocations(c, x.id, req.body.locations);
    return x;
  });
  await log(req, "create", "user", u.id, { email: u.email, role_id: u.role_id });
  res.status(201).json({ id: u.id });
}));
r.put("/users/:id(\\d+)", staff("users.manage"), h(async (req, res) => {
  await tx(async (c) => {
    const d = cleanUser(req.body);
    if (req.body.password) {
      if (String(req.body.password).length < 10) throw bad("Use at least 10 characters for the password");
      d.password_hash = await bcrypt.hash(String(req.body.password), 10);
    }
    if (req.body.reset_2fa) { d.totp_enabled = false; d.totp_secret = null; }
    if (Number(req.params.id) === req.user.id && d.is_active === false) throw bad("You can't disable your own account");
    if (Object.keys(d).length) await update(c, "users", req.params.id, d);
    await setLocations(c, req.params.id, req.body.locations);
  });
  await log(req, "update", "user", req.params.id, { ...pick(req.body, USER_FIELDS), password: req.body.password ? "changed" : undefined, locations: req.body.locations });
  res.json({ ok: true });
}));

/* ---------- roles & permissions ---------- */
r.get("/permissions", staff("roles.manage", "users.manage"), h(async (req, res) => res.json(await all("SELECT * FROM permissions ORDER BY module, code"))));
r.get("/roles", staff(), h(async (req, res) => {
  res.json(await all(`SELECT r.*, COALESCE(array_agg(rp.perm_code) FILTER (WHERE rp.perm_code IS NOT NULL), '{}') AS permissions,
    (SELECT count(*)::int FROM users WHERE role_id = r.id) AS users FROM roles r LEFT JOIN role_permissions rp ON rp.role_id = r.id GROUP BY r.id ORDER BY r.id`));
}));
async function saveRole(req, id) {
  return tx(async (c) => {
    const d = pick(req.body, ["name", "description"]);
    const role = id ? await update(c, "roles", id, d) : await insert(c, "roles", d);
    if (Array.isArray(req.body.permissions)) {
      if (role.name === "Super Admin") throw bad("Super Admin always has every permission");
      await c.query("DELETE FROM role_permissions WHERE role_id = $1", [role.id]);
      for (const p of req.body.permissions) await c.query("INSERT INTO role_permissions VALUES ($1,$2)", [role.id, p]);
    }
    return role;
  });
}
r.post("/roles", staff("roles.manage"), h(async (req, res) => {
  need(req.body, ["name"]);
  const x = await saveRole(req);
  await log(req, "create", "role", x.id, req.body);
  res.status(201).json(x);
}));
r.put("/roles/:id(\\d+)", staff("roles.manage"), h(async (req, res) => {
  const x = await saveRole(req, req.params.id);
  await log(req, "update", "role", x.id, req.body);
  res.json(x);
}));

/* ---------- branches / godowns / exhibitions ---------- */
r.use("/locations", crud("locations", { fields: ["code", "name", "type", "address", "city", "state", "starts_on", "ends_on", "active"], read: [], write: ["settings.manage"],
  search: ["name", "code", "city"], order: "active DESC, type, id", entity: "location" }));

/* ---------- activity logs ---------- */
r.get("/logs", staff("logs.view"), h(async (req, res) => {
  const p = [], w = [];
  if (req.query.user_id) { p.push(req.query.user_id); w.push(`l.user_id = $${p.length}`); }
  if (req.query.action) { p.push(req.query.action); w.push(`l.action = $${p.length}`); }
  if (req.query.entity) { p.push(req.query.entity); w.push(`l.entity = $${p.length}`); }
  res.json(await all(`SELECT l.*, u.name AS user_name FROM activity_logs l LEFT JOIN users u ON u.id = l.user_id
    ${w.length ? "WHERE " + w.join(" AND ") : ""} ORDER BY l.id DESC LIMIT 500`, p));
}));

/* ---------- settings ---------- */
r.get("/settings", staff(), h(async (req, res) => {
  res.json(Object.fromEntries((await all("SELECT key, value FROM settings")).map((x) => [x.key, x.value])));
}));
r.put("/settings/:key", staff("settings.manage"), h(async (req, res) => {
  if (!["store", "invoice", "loyalty", "cod_limit", "cod_fee", "free_shipping_above"].includes(req.params.key)) throw bad("Unknown setting");
  await q("INSERT INTO settings VALUES ($1,$2) ON CONFLICT (key) DO UPDATE SET value = $2", [req.params.key, JSON.stringify(req.body.value)]);
  await log(req, "update", "setting", req.params.key, req.body.value);
  res.json({ ok: true });
}));

/* ---------- notifications (admin bell + outbox) ---------- */
r.get("/notifications", staff(), h(async (req, res) => {
  const channel = req.query.channel || "admin";
  res.json(await all("SELECT * FROM notifications WHERE channel = $1 ORDER BY id DESC LIMIT 200", [channel]));
}));
r.get("/notifications/unread", staff(), h(async (req, res) => {
  res.json(await one("SELECT count(*)::int AS n FROM notifications WHERE channel = 'admin' AND read_at IS NULL"));
}));
r.post("/notifications/read", staff(), h(async (req, res) => {
  await q("UPDATE notifications SET read_at = now() WHERE channel = 'admin' AND read_at IS NULL");
  res.json({ ok: true });
}));

module.exports = r;
