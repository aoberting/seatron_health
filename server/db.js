import fs from "node:fs/promises";
const DIR = new URL("./migrations/", import.meta.url), LOCK = 7743722;

export async function transaction(pool, fn) {
  const c = await pool.connect();
  try { await c.query("BEGIN"); const r = await fn(c); await c.query("COMMIT"); return r; }
  catch (x) { await c.query("ROLLBACK").catch(() => {}); throw x; }
  finally { c.release(); }
}
// Führt neue SQL-Dateien der Reihe nach aus. Die Sperre verhindert, dass zwei Server gleichzeitig migrieren.
export async function migrate(pool) {
  const files = (await fs.readdir(DIR)).filter(f => /^\d+_.*\.sql$/.test(f)).sort();
  await transaction(pool, async c => {
    await c.query("SELECT pg_advisory_xact_lock($1)", [LOCK]);
    await c.query("CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
    const done = new Set((await c.query("SELECT name FROM schema_migrations")).rows.map(r => r.name));
    for (const f of files) if (!done.has(f)) { await c.query(await fs.readFile(new URL(f, DIR), "utf8")); await c.query("INSERT INTO schema_migrations (name) VALUES ($1)", [f]); }
  });
}
