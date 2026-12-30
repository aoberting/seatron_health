import { SOURCES } from "./rules/sources.js";
import { RULES, fingerprint, statusOf, statusText, summary } from "./rules/registry.js";
const $ = id => document.getElementById(id), esc = v => String(v).replace(/[&<>"']/g, m => "&#" + m.charCodeAt(0) + ";");
const n = summary(), groups = [...new Set(RULES.map(r => r.group))];
$("sum").textContent = `${n.approved} von ${n.total} Regeln freigegeben${n.stale ? `, ${n.stale} seit der Freigabe geändert` : ""}.`;
$("group").innerHTML = `<option value="">Alle Bereiche</option>` + groups.map(g => `<option>${esc(g)}</option>`).join("");
$("source").innerHTML = `<option value="">Alle Quellen</option>` + Object.entries(SOURCES).map(([k, x]) => `<option value="${k}">${esc(x.name)}</option>`).join("");
const row = r => `<tr><td><b>${esc(r.name)}</b><small>${esc(r.id)}</small></td><td>${esc(r.text)}</td><td>${esc(SOURCES[r.source].name)}${SOURCES[r.source].scope ? `<small>gilt für ${esc(SOURCES[r.source].scope)}</small>` : ""}</td><td class="${statusOf(r.id)}">${esc(statusText(r.id))}<small>Prüfzeichen ${fingerprint(r)}</small></td></tr>`;
function draw() {
  const show = RULES.filter(r => (!$("group").value || r.group === $("group").value) && (!$("source").value || r.source === $("source").value));
  $("count").textContent = show.length === 1 ? "1 Regel angezeigt" : `${show.length} Regeln angezeigt`;
  $("list").innerHTML = groups.map(g => [g, show.filter(r => r.group === g)]).filter(([, l]) => l.length).map(([g, l]) => `<h2>${esc(g)} (${l.length})</h2><div class="scroll" tabindex="0" role="region" aria-label="${esc(g)}"><table><thead><tr><th>Regel</th><th>Inhalt</th><th>Quelle</th><th>Freigabe</th></tr></thead><tbody>${l.map(row).join("")}</tbody></table></div>`).join("") || "<p>Keine Regel passt zu dieser Auswahl.</p>";
}
$("group").addEventListener("change", draw); $("source").addEventListener("change", draw); $("print").addEventListener("click", () => print()); draw();
