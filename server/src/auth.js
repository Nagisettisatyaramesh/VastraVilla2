// Authentication for staff (admin panel / POS / seller portal) and customers (storefront).
// Tokens are signed JWTs sent as "Authorization: Bearer ...". Staff and customer tokens are
// distinguished by `typ`, so a customer token can never reach admin routes.
const jwt = require("jsonwebtoken");
const { one, q } = require("./db");
const { HttpError } = require("./util");

const SECRET = process.env.JWT_SECRET;
if (!SECRET || SECRET.length < 32) throw new Error("JWT_SECRET must be set in server/.env (at least 32 characters)");

const sign = (payload, expiresIn) => jwt.sign(payload, SECRET, { expiresIn, algorithm: "HS256" });
const verify = (token) => jwt.verify(token, SECRET, { algorithms: ["HS256"] });

const clientIp = (req) => (req.ip || "").replace(/^::ffff:/, "");

function bearer(req) {
  const h = req.headers.authorization || "";
  return h.startsWith("Bearer ") ? h.slice(7) : null;
}

/** Staff user with role permissions and branch access; enforces IP restrictions on every request. */
async function loadStaff(id) {
  return one(`SELECT u.id, u.name, u.email, u.role_id, r.name AS role, u.vendor_id, u.is_active, u.allowed_ips, u.totp_enabled,
      COALESCE(array_agg(DISTINCT rp.perm_code) FILTER (WHERE rp.perm_code IS NOT NULL), '{}') AS permissions,
      COALESCE((SELECT array_agg(location_id) FROM user_locations ul WHERE ul.user_id = u.id), '{}') AS locations
    FROM users u JOIN roles r ON r.id = u.role_id LEFT JOIN role_permissions rp ON rp.role_id = u.role_id
    WHERE u.id = $1 GROUP BY u.id, r.name`, [id]);
}

function ipAllowed(user, ip) {
  return !user.allowed_ips || !user.allowed_ips.length || user.allowed_ips.includes(ip);
}

const staff = (...perms) => async (req, res, next) => {
  try {
    const t = bearer(req);
    if (!t) throw new HttpError(401, "Please sign in");
    let p;
    try { p = verify(t); } catch { throw new HttpError(401, "Your session has expired — please sign in again"); }
    if (p.typ !== "staff") throw new HttpError(401, "Please sign in");
    const u = await loadStaff(p.sub);
    if (!u || !u.is_active) throw new HttpError(401, "Account disabled");
    if (!ipAllowed(u, clientIp(req))) throw new HttpError(403, "Access from this network is not allowed for your account");
    const isSuper = u.role === "Super Admin";
    if (perms.length && !isSuper && !perms.some((x) => u.permissions.includes(x))) throw new HttpError(403, "You don't have permission for this");
    u.isSuper = isSuper;
    /** Location filter: null = all locations, otherwise array of allowed location ids. */
    u.scope = isSuper || !u.locations.length ? null : u.locations;
    req.user = u;
    next();
  } catch (e) { next(e); }
};

/** Throws if the staff user can't act at the given location. */
function assertLocation(req, location_id) {
  if (req.user.scope && !req.user.scope.includes(Number(location_id))) throw new HttpError(403, "You don't have access to this branch");
}

/* Customer session cookie: httpOnly, so page scripts can't read it. State-changing requests that rely on
   it must also send X-VV-Client, a header other sites can't add (CSRF protection). */
const COOKIE = "vv_session";
function cookieToken(req) {
  const m = (req.headers.cookie || "").match(new RegExp(`(?:^|; )${COOKIE}=([^;]+)`));
  if (!m) return null;
  if (!["GET", "HEAD"].includes(req.method) && !req.headers["x-vv-client"]) throw new HttpError(403, "Request blocked");
  return m[1];
}
const cookieOpts = () => ({ httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" });
const setSession = (res, token) => res.cookie(COOKIE, token, { ...cookieOpts(), maxAge: 30 * 864e5 });
const clearSession = (res) => res.clearCookie(COOKIE, cookieOpts());

const customer = (required = true) => async (req, res, next) => {
  try {
    const t = bearer(req) || cookieToken(req);
    if (t) {
      try {
        const p = verify(t);
        if (p.typ === "customer") req.customer = await one("SELECT * FROM customers WHERE id = $1", [p.sub]);
      } catch { /* fall through */ }
    }
    if (required && !req.customer) throw new HttpError(401, "Please sign in");
    next();
  } catch (e) { next(e); }
};

/** Activity log for staff actions. */
async function log(req, action, entity, entity_id, details) {
  await q("INSERT INTO activity_logs(user_id, action, entity, entity_id, details, ip) VALUES ($1,$2,$3,$4,$5,$6)",
    [req.user ? req.user.id : null, action, entity || null, entity_id == null ? null : String(entity_id), details || null, clientIp(req)]);
}

/* Simple in-memory rate limiter for login / OTP endpoints. */
const hits = new Map();
function rateLimit(key, max, windowMs) {
  const now = Date.now();
  const h = hits.get(key) || { n: 0, reset: now + windowMs };
  if (now > h.reset) { h.n = 0; h.reset = now + windowMs; }
  h.n++;
  hits.set(key, h);
  if (h.n > max) throw new HttpError(429, "Too many attempts — please wait a few minutes and try again");
}
setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (now > v.reset) hits.delete(k); }, 60000).unref();

module.exports = { setSession, clearSession, sign, verify, staff, customer, log, loadStaff, ipAllowed, clientIp, rateLimit, assertLocation };
