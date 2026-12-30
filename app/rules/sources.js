// Woher eine Regel stammt. kind: Bezeichnung am Befund. Die Handbuchwerte wurden aus dem ersten Prototyp übernommen
// und sind nicht erneut am Original nachgeschlagen, Seitenzahlen fehlen noch.
export const SOURCES = {
  vp04: { kind: "Handbuch", short: "Handbuch 7743722", name: "Volvo Penta 7743722, Betriebsanleitung, 2004", scope: "5.0GXi-E/EF" },
  vp04d: { kind: "Abgeleitet", short: "aus Handbuch 7743722 abgeleitet", name: "Abgeleitet aus Volvo Penta 7743722, 2004", scope: "5.0GXi-E/EF" },
  vp06: { kind: "Codeverzeichnis", short: "Codeverzeichnis 7746872", name: "Volvo Penta 7746872, Werkstatthandbuch, 2006", scope: "5.0GXi-F/FF" },
  mc17: { kind: "Handbuch", short: "Handbuch 90-8M0128973", name: "Mercury MerCruiser 90-8M0128973, 2017", scope: "4.5L und 6.2L" },
  mc17d: { kind: "Abgeleitet", short: "aus Handbuch 90-8M0128973 abgeleitet", name: "Abgeleitet aus Mercury MerCruiser 90-8M0128973, 2017", scope: "4.5L und 6.2L" },
  plan: { kind: "Projektvorgabe", short: "Projektvorgabe", name: "Projektvorgabe vom 12.12.2026", scope: "" },
  draft: { kind: "Prototyp", short: "Entwurf", name: "Entwurf durch KI, ohne Beleg", scope: "" },
};
