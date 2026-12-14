// Applies db/schema.sql (idempotent: every statement uses IF NOT EXISTS / OR REPLACE).
require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const fs = require("fs");
const path = require("path");
const { Client } = require("pg");

(async () => {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  try {
    await client.connect();
  } catch (e) {
    console.error("Could not connect to PostgreSQL:", e.message);
    console.error("Has the database been created? See README → Backend setup.");
    process.exit(1);
  }
  await client.query(fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8"));
  await require("./site-content")(client);
  const { rows } = await client.query("SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema = 'public'");
  console.log(`Schema applied — ${rows[0].n} tables.`);
  await client.end();
})();
