// Zahlen, Zeiten und Eingaben in deutscher Schreibweise.
export const fmt = (n, d = 0) => n.toLocaleString("de-DE", { minimumFractionDigits: d, maximumFractionDigits: d });
export const auto = n => n.toLocaleString("de-DE", { maximumFractionDigits: 2 });
export const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")} min`;
export const num = v => { const t = String(v ?? "").trim().replace(",", "."); return /^-?\d+(\.\d+)?$/.test(t) ? +t : null; };
