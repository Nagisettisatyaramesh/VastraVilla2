// Copies the back office into public/, which Vercel serves from its CDN. Run before `vercel deploy` (npm run vercel:prepare).
const fs = require("fs"), path = require("path"), to = path.join(__dirname, "..", "public", "admin");
fs.rmSync(to, { recursive: true, force: true });
fs.cpSync(path.join(__dirname, "..", "..", "admin"), to, { recursive: true });
console.log("Back office copied to server/public/admin");
