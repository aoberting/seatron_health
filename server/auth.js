import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { transaction } from "./db.js";
const scrypt = promisify(scryptCb), COST = { N: 2 ** 16, r: 8, p: 2, maxmem: 2 ** 28 }, MIN = 12, MAX = 200;
export const SESSION_DAYS = 7;
const sha = t => createHash("sha256").update(t).digest();

export async function hashPassword(pw) {
  const salt = randomBytes(16), key = await scrypt(pw, salt, 32, COST);
  return `scrypt$${COST.N}$${COST.r}$${COST.p}$${salt.toString("base64")}$${key.toString("base64")}`;
}
export async function verifyPassword(pw, stored) {
  const [, N, r, p, salt, key] = stored.split("$"), want = Buffer.from(key, "base64");
  return timingSafeEqual(want, await scrypt(pw, Buffer.from(salt, "base64"), want.length, { N: +N, r: +r, p: +p, maxmem: COST.maxmem }));
}
const checkPassword = pw => { if (typeof pw !== "string" || pw.length < MIN || pw.length > MAX) throw new Error(`Das Passwort braucht ${MIN} bis ${MAX} Zeichen.`); };

export async function addUser(pool, login, pw) {
  const name = String(login).toLowerCase();
  if (!/^[a-z0-9._-]{2,40}$/.test(name)) throw new Error("Der Name darf nur Buchstaben a bis z, Ziffern, Punkt und Strich enthalten, 2 bis 40 Zeichen.");
  checkPassword(pw);
  const { rowCount } = await pool.query("INSERT INTO users (login, password_hash) VALUES ($1, $2) ON CONFLICT (login) DO NOTHING", [name, await hashPassword(pw)]);
  if (!rowCount) throw new Error(`Das Konto „${name}“ gibt es schon.`);
}
export async function setPassword(pool, login, pw) {
  checkPassword(pw); const hash = await hashPassword(pw);
  await transaction(pool, async c => {
    const { rows } = await c.query("UPDATE users SET password_hash = $2 WHERE login = $1 RETURNING id", [String(login).toLowerCase(), hash]);
    if (!rows.length) throw new Error(`Das Konto „${login}“ gibt es nicht.`);
    await c.query("DELETE FROM sessions WHERE user_id = $1", [rows[0].id]);
  });
}
// Auch bei unbekanntem Namen wird gerechnet, damit die Antwortzeit nichts verrät.
const DUMMY = hashPassword(randomBytes(16).toString("hex"));
export async function openSession(pool, login, pw) {
  const { rows: [u] } = await pool.query("SELECT id, login, password_hash FROM users WHERE login = $1", [login.toLowerCase()]);
  const ok = await verifyPassword(pw, u?.password_hash ?? await DUMMY); if (!u || !ok) return null;
  const token = randomBytes(32).toString("base64url");
  await pool.query("DELETE FROM sessions WHERE expires_at < now()");
  await pool.query("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + make_interval(days => $3))", [sha(token), u.id, SESSION_DAYS]);
  return { token, login: u.login };
}
export async function sessionUser(pool, token) {
  if (!token) return null;
  return (await pool.query("SELECT u.id, u.login FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = $1 AND s.expires_at > now()", [sha(token)])).rows[0] ?? null;
}
export const closeSession = (pool, token) => pool.query("DELETE FROM sessions WHERE token_hash = $1", [sha(token)]);
