// PostgreSQL pool and helpers.
const { Pool, types } = require("pg");

// numeric → JS number (amounts here stay well within double precision); bigint counts → number
types.setTypeParser(1700, (v) => (v === null ? null : parseFloat(v)));
types.setTypeParser(20, (v) => (v === null ? null : parseInt(v, 10)));
// dates as plain YYYY-MM-DD strings (avoid timezone shifts)
types.setTypeParser(1082, (v) => v);

const pool = new Pool({ connectionString: (process.env.VERCEL && process.env.DATABASE_URL_POOLED) || process.env.DATABASE_URL, max: process.env.VERCEL ? 4 : 10, idleTimeoutMillis: 10000 });
// on Vercel, close idle connections before the function is paused
if (process.env.VERCEL) require("@vercel/functions").attachDatabasePool(pool);
// an idle connection dropped by the database (restart, network) must not crash the server; the pool reconnects on next use
pool.on("error", (e) => console.error("Database connection lost:", e.message));

const q = (text, params) => pool.query(text, params);
const one = async (text, params) => (await pool.query(text, params)).rows[0] || null;
const all = async (text, params) => (await pool.query(text, params)).rows;

/** Run fn(client) inside a transaction. */
async function tx(fn) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const out = await fn(client);
    await client.query("COMMIT");
    return out;
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}

module.exports = { pool, q, one, all, tx };
