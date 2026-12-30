// Fallspeicher auf dem eigenen Server. col hat dieselbe Schnittstelle wie localstore.js.
export function remoteStore(fetchFn, onExpired = () => {}) {
  let docs = new Map(), listener = null;
  const emit = () => listener?.({ docs: [...docs].map(([id, d]) => ({ id, data: () => d })) });
  const put = all => { docs = new Map(all); emit(); }, entry = ({ id, ...d }) => [id, d];
  async function call(method, path, body) {
    let r; try { r = await fetchFn("api/" + path, { method, ...body && { headers: { "content-type": "application/json" }, body: JSON.stringify(body) } }); }
    catch { throw new Error("Keine Verbindung zum Server."); }
    if (r.status === 204) return null;
    const j = await r.json().catch(() => ({})); if (r.ok) return j.data;
    throw Object.assign(new Error(j.error || "Der Server hat einen Fehler. Bitte erneut versuchen."), { status: r.status });
  }
  const signedIn = async (...a) => { try { return await call(...a); } catch (x) { if (x.status === 401) { put([]); onExpired(); } throw x; } };
  return {
    me: async () => { try { return (await call("GET", "me")).login; } catch (x) { if (x.status === 401) return null; throw x; } },
    login: async (login, password) => (await call("POST", "login", { login, password })).login,
    logout: async () => { await call("POST", "logout").catch(x => { if (x.status !== 401) throw x; }); put([]); },
    load: async () => put((await signedIn("GET", "cases")).map(entry)),
    col: {
      doc: id => ({
        set: async d => { const saved = await signedIn("PUT", "cases/" + id, d); put([...docs, entry(saved)]); },
        delete: async () => { await signedIn("DELETE", "cases/" + id); put([...docs].filter(([k]) => k !== id)); },
      }),
      onSnapshot(fn) { listener = fn; emit(); return () => { listener = null; }; },
    },
  };
}
