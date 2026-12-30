// Fallspeicher für den Klickdummy: gleiche Schnittstelle wie die Datenbank der Claude-Seite, Daten bleiben im Browser.
const KEY = "antriebsdiagnose.cases.v1";

export function localCases(storage) {
  const read = () => { try { const v = JSON.parse(storage.getItem(KEY)); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; } catch { return {}; } };
  let listener = null;
  const emit = () => listener?.({ docs: Object.entries(read()).map(([id, d]) => ({ id, data: () => d })) });
  const write = all => { storage.setItem(KEY, JSON.stringify(all)); emit(); };
  return {
    doc: id => ({
      set: async d => write({ ...read(), [id]: d }),
      delete: async () => write(Object.fromEntries(Object.entries(read()).filter(([k]) => k !== id))),
    }),
    onSnapshot(fn) { listener = fn; emit(); return () => { listener = null; }; },
  };
}
