import { build } from "./app.js";
import { openPool } from "./config.js";
import { migrate } from "./db.js";
const pool = openPool(); await migrate(pool);
const app = await build({ pool, log: true, secure: process.env.COOKIE_SECURE !== "false", trustProxy: process.env.TRUST_PROXY === "true" });
await app.listen({ host: process.env.HOST || "127.0.0.1", port: +(process.env.PORT || 8080) });
for (const s of ["SIGINT", "SIGTERM"]) process.once(s, async () => { await app.close(); await pool.end(); });
