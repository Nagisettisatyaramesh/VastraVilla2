// Small shared helpers: money, GST, EAN-13 barcodes, TOTP (two-factor) and validation.
const crypto = require("crypto");

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

/** GST contained in a tax-inclusive amount. */
const gstIncluded = (amount, rate) => round2(amount - amount / (1 + rate / 100));

/** EAN-13 with check digit, from a 12-digit number. Internal codes start with "2" (in-store use). */
function ean13(base12) {
  const d = String(base12).padStart(12, "0").slice(-12);
  const sum = [...d].reduce((s, c, i) => s + Number(c) * (i % 2 ? 3 : 1), 0);
  return d + ((10 - (sum % 10)) % 10);
}

/* ---- TOTP (RFC 6238), compatible with Google Authenticator / Microsoft Authenticator ---- */
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
function base32Encode(buf) {
  let bits = "", out = "";
  for (const b of buf) bits += b.toString(2).padStart(8, "0");
  for (let i = 0; i < bits.length; i += 5) out += B32[parseInt(bits.slice(i, i + 5).padEnd(5, "0"), 2)];
  return out;
}
function base32Decode(s) {
  let bits = "";
  for (const c of s.replace(/=+$/, "").toUpperCase()) bits += B32.indexOf(c).toString(2).padStart(5, "0");
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}
const newTotpSecret = () => base32Encode(crypto.randomBytes(20));
function totp(secret, step = Math.floor(Date.now() / 30000)) {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(step));
  const h = crypto.createHmac("sha1", base32Decode(secret)).update(msg).digest();
  const o = h[h.length - 1] & 0xf;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, "0");
}
/** Accepts the current code and one step either side, to allow for clock drift. */
function verifyTotp(secret, code) {
  const now = Math.floor(Date.now() / 30000);
  return [-1, 0, 1].some((d) => crypto.timingSafeEqual(Buffer.from(totp(secret, now + d)), Buffer.from(String(code).padStart(6, "0").slice(0, 6))));
}

/* ---- validation ---- */
class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const bad = (msg) => new HttpError(400, msg);
const isPhone = (s) => /^[6-9]\d{9}$/.test(String(s || ""));
const isPin = (s) => /^[1-9]\d{5}$/.test(String(s || ""));
const isGstin = (s) => /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(String(s || "").toUpperCase());
function need(obj, fields) {
  for (const f of fields) if (obj[f] === undefined || obj[f] === null || obj[f] === "") throw bad(`${f} is required`);
}
const int = (v, d = 0) => (Number.isFinite(Number(v)) ? Math.trunc(Number(v)) : d);

module.exports = { round2, gstIncluded, ean13, newTotpSecret, totp, verifyTotp, HttpError, bad, isPhone, isPin, isGstin, need, int };
