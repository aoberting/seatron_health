// HTTP-Server: liefert die Oberfläche aus und speichert Fälle je Konto. Keine Verbindung zum Boot.
import fs from "node:fs/promises";
import { fileURLToPath } from "node:url";
import Fastify from "fastify";
import cookie from "@fastify/cookie";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import statics from "@fastify/static";
import { SESSION_DAYS, closeSession, openSession, sessionUser } from "./auth.js";
import { deleteCase, listCases, saveCase } from "./cases.js";

const ROOT = fileURLToPath(new URL("../app/", import.meta.url)), COOKIE = "sitzung", MINUTE = 60_000;
const CSP = { defaultSrc: ["'none'"], scriptSrc: ["'self'"], styleSrc: ["'self'", "'unsafe-inline'"], fontSrc: ["'self'", "data:"], imgSrc: ["'self'", "data:"], connectSrc: ["'self'"], formAction: ["'self'"], baseUri: ["'none'"], frameAncestors: ["'none'"] };
const str = (min, max) => ({ type: "string", minLength: min, maxLength: max });
const LOGIN = { body: { type: "object", required: ["login", "password"], additionalProperties: false, properties: { login: str(1, 40), password: str(1, 200) } } };
const ID = { type: "object", properties: { id: { type: "string", format: "uuid" } } };
const CASE = { params: ID, body: { type: "object", required: ["at", "demo", "ai", "state"], additionalProperties: false, properties: { at: { type: "string", format: "date-time" }, demo: { type: "boolean" }, ai: str(0, 20000), state: { type: "object" } } } };
const TEXT = { 400: "Die Angaben sind ungültig.", 401: "Bitte anmelden.", 403: "Diese Anfrage kam von einer fremden Seite.", 404: "Nicht gefunden.", 409: "Das Konto ist voll. Bitte alte Fälle löschen.", 413: "Der Fall ist zu groß.", 415: "Die Angaben sind ungültig.", 429: "Zu viele Versuche. Bitte später erneut versuchen." };
const fail = status => Object.assign(new Error(TEXT[status]), { statusCode: status });

// Schreibende Anfragen müssen von der eigenen Adresse kommen.
function sameOrigin(req) {
  try { return new URL(req.headers.origin).host === req.headers.host; } catch { return false; }
}

export async function build({ pool, secure = true, loginMax = 10, maxCases = 1000, trustProxy = false, log = false }) {
  const app = Fastify({ bodyLimit: 1_000_000, trustProxy, logger: log && { redact: ["req.headers.cookie"] }, ajv: { customOptions: { coerceTypes: false, removeAdditional: false } } });
  const index = (await fs.readFile(ROOT + "index.html", "utf8")).replace('<html lang="de">', '<html lang="de" data-backend="api">');
  const cookieOpts = { path: "/", httpOnly: true, sameSite: "strict", secure };

  app.setErrorHandler((err, req, reply) => {
    const status = TEXT[err.statusCode] ? err.statusCode : 500;
    if (status === 500) req.log.error(err);
    reply.code(status).send({ data: null, error: TEXT[status] || "Der Server hat einen Fehler. Bitte erneut versuchen." });
  });
  app.setNotFoundHandler((_, reply) => reply.code(404).send({ data: null, error: TEXT[404] }));
  await app.register(helmet, { contentSecurityPolicy: { useDefaults: false, directives: CSP }, strictTransportSecurity: secure });
  await app.register(cookie);
  await app.register(rateLimit, { max: 600, timeWindow: MINUTE });
  app.addHook("onRequest", async req => { if (!["GET", "HEAD"].includes(req.method) && !sameOrigin(req)) throw fail(403); });

  app.get("/", (_, reply) => reply.type("text/html; charset=utf-8").header("cache-control", "no-cache").send(index));
  app.get("/index.html", (_, reply) => reply.redirect("/"));
  await app.register(statics, { root: ROOT, index: false, dotfiles: "ignore", cacheControl: false, setHeaders: r => r.header("cache-control", "no-cache") });

  app.get("/api/health", async (_, reply) => {
    try { await pool.query("SELECT 1"); return { data: "ok", error: null }; }
    catch { return reply.code(503).send({ data: null, error: "Die Datenbank antwortet nicht." }); }
  });
  app.post("/api/login", { schema: LOGIN, config: { rateLimit: { max: loginMax, timeWindow: 15 * MINUTE } } }, async (req, reply) => {
    const s = await openSession(pool, req.body.login, req.body.password);
    if (!s) return reply.code(401).send({ data: null, error: "Name oder Passwort stimmt nicht." });
    reply.setCookie(COOKIE, s.token, { ...cookieOpts, maxAge: SESSION_DAYS * 86400 });
    return { data: { login: s.login }, error: null };
  });

  await app.register(async priv => {
    priv.decorateRequest("user", null);
    priv.addHook("onRequest", async (req, reply) => { reply.header("cache-control", "no-store"); req.user = await sessionUser(pool, req.cookies[COOKIE]); if (!req.user) throw fail(401); });
    priv.get("/me", async req => ({ data: { login: req.user.login }, error: null }));
    priv.post("/logout", async (req, reply) => { await closeSession(pool, req.cookies[COOKIE]); return reply.clearCookie(COOKIE, cookieOpts).code(204).send(); });
    priv.get("/cases", async req => ({ data: await listCases(pool, req.user.id), error: null }));
    priv.put("/cases/:id", { schema: CASE }, async req => { const c = await saveCase(pool, req.user.id, req.params.id, req.body, maxCases); if (!c) throw fail(409); return { data: c, error: null }; });
    priv.delete("/cases/:id", { schema: { params: ID } }, async (req, reply) => { await deleteCase(pool, req.user.id, req.params.id); return reply.code(204).send(); });
  }, { prefix: "/api" });
  return app;
}
