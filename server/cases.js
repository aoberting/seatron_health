import { diagnose, codesIn } from "../app/engine.js";
import { clean } from "../app/state.js";
import { RULES_VERSION } from "../app/rules/registry.js";
const COLS = "id, at, demo, ai, state", noNul = s => s.replaceAll("\0", ""); // Postgres speichert kein Nullzeichen

export const listCases = async (pool, user) => (await pool.query(`SELECT ${COLS} FROM cases WHERE user_id = $1 ORDER BY at DESC`, [user])).rows;
export const deleteCase = (pool, user, id) => pool.query("DELETE FROM cases WHERE user_id = $1 AND id = $2", [user, id]);

// Speichert nur den geprüften Fall. Gibt null zurück, wenn das Konto voll ist.
export async function saveCase(pool, user, id, body, max) {
  const state = JSON.parse(JSON.stringify(clean(body.state), (_, v) => typeof v === "string" ? noNul(v) : v)), res = diagnose(state);
  const { rows } = await pool.query(`INSERT INTO cases (user_id, id, at, demo, ai, state, motor, gen, level, top_cause, codes, rules_version)
    SELECT $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12
    WHERE (SELECT count(*) FROM cases WHERE user_id = $1) < $13 OR EXISTS (SELECT 1 FROM cases WHERE user_id = $1 AND id = $2)
    ON CONFLICT (user_id, id) DO UPDATE SET at = excluded.at, demo = excluded.demo, ai = excluded.ai, state = excluded.state, motor = excluded.motor, gen = excluded.gen,
      level = excluded.level, top_cause = excluded.top_cause, codes = excluded.codes, rules_version = excluded.rules_version, updated_at = now()
    RETURNING ${COLS}`,
  [user, id, body.at, body.demo, noNul(body.ai), state, state.motor, state.gen, res.verdict.level, res.causes[0]?.id ?? null, codesIn(state.codes), RULES_VERSION, max]);
  return rows[0] ?? null;
}
