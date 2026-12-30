// Konten anlegen: node server/admin.js add <name>, Passwort ändern: node server/admin.js password <name>. Passwort über die Eingabe.
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { addUser, setPassword } from "./auth.js";
import { openPool } from "./config.js";
import { migrate } from "./db.js";
const [cmd, login] = process.argv.slice(2), run = { add: addUser, password: setPassword }[cmd];
if (!run || !login) { console.error("Aufruf: admin.js add|password <name>"); process.exit(2); }
const ask = text => new Promise(done => {
  const tty = process.stdin.isTTY, rl = createInterface({ input: process.stdin, output: tty ? new Writable({ write: (_, __, cb) => cb() }) : undefined, terminal: tty });
  if (tty) process.stdout.write(text);
  rl.once("line", l => { rl.close(); if (tty) process.stdout.write("\n"); done(l); });
});
const pool = openPool();
try { const pw = await ask("Passwort (mindestens 12 Zeichen, wird nicht angezeigt): "); await migrate(pool); await run(pool, login, pw); console.log(cmd === "add" ? `Konto „${login}“ angelegt.` : "Passwort geändert, alle Sitzungen beendet."); }
catch (x) { console.error(x.message); process.exitCode = 1; }
finally { await pool.end(); }
