// Uploaded files. They live on this computer's disk, or in Vercel Blob when the API runs on Vercel (whose disk is not kept).
// Either way the address stored in the database is /uploads/<name>.
const path = require("path"), fs = require("fs"), crypto = require("crypto"), { Readable } = require("stream"), multer = require("multer");
const CLOUD = Boolean(process.env.VERCEL), DIR = path.join(__dirname, "..", "uploads");
if (!CLOUD) fs.mkdirSync(DIR, { recursive: true });
const blob = () => require("@vercel/blob");
const newName = (ext) => `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ext}`;
// Vercel refuses request bodies over 4.5 MB
const LIMIT = CLOUD ? 4 * 1024 * 1024 : Infinity;

const local = (types) => multer.diskStorage({ destination: DIR, filename: (req, f, cb) => cb(null, newName(types[f.mimetype])) });
/** multer storage for a table of allowed types */
const storageFor = (types) => (CLOUD ? multer.memoryStorage() : local(types));
async function save(buffer, ext, contentType) {
  const name = newName(ext);
  if (CLOUD) await blob().put(`uploads/${name}`, buffer, { access: "public", addRandomSuffix: false, contentType });
  else await fs.promises.writeFile(path.join(DIR, name), buffer);
  return `/uploads/${name}`;
}
/** Address of a file multer has received */
const keep = (file, types) => (file.filename ? `/uploads/${file.filename}` : save(file.buffer, types[file.mimetype], file.mimetype));
async function remove(url) {
  if (!url || !url.startsWith("/uploads/")) return;
  const name = path.basename(url);
  try { CLOUD ? await blob().del(`uploads/${name}`) : await fs.promises.rm(path.join(DIR, name), { force: true }); } catch (e) { console.error("Could not delete upload", name, e.message); }
}
/** GET /uploads/:name on Vercel */
async function serve(req, res) {
  if (!/^[\w-]+\.\w+$/.test(req.params.name)) return res.status(404).end();
  const f = await blob().head(`uploads/${req.params.name}`).catch(() => null);
  const r = f && (await fetch(f.url));
  if (!r || !r.ok) return res.status(404).end();
  res.set({ "Content-Type": f.contentType, "Content-Length": String(f.size), "Cache-Control": "public, max-age=31536000, immutable", "Content-Security-Policy": "default-src 'none'" });
  Readable.fromWeb(r.body).pipe(res);
}
module.exports = { CLOUD, DIR, LIMIT, storageFor, save, keep, remove, serve };
