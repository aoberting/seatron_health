import pg from "pg";
// Datenbankzugang kommt aus PGHOST, PGUSER, PGPASSWORD und PGDATABASE. Fehlt etwas, startet der Server nicht.
export function openPool(env = process.env) {
  const miss = ["PGHOST", "PGUSER", "PGPASSWORD", "PGDATABASE"].filter(k => !env[k]); if (miss.length) throw new Error(`Es fehlt: ${miss.join(", ")}`);
  const pool = new pg.Pool({ max: 10, connectionTimeoutMillis: 5000 }); pool.on("error", x => console.error("Datenbankverbindung verloren:", x.message));
  return pool;
}
