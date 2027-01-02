// What the server does for the menu and schedule pages. api/saved.mjs and api/pin.mjs connect
// it to the database; the tables are in tools/database.sql.
//   sql  a tagged template that runs a query and gives back its rows
//   env  SCHEDULE_PIN and SESSION_SECRET
import { createHmac, timingSafeEqual } from "node:crypto";

const HOURS = 10, TRIES = 8, TRIES_ALL = 100; // Wrong PINs: for one place in 15 minutes, for everyone in an hour.
const reply = (status, body) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const text = (v, max) => typeof v === "string" && v.length <= max;
const list = v => Array.isArray(v) && v.length <= 200 && v.every(n => text(n, 40));
const only = (v, keys) => v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).every(k => keys.includes(k));

// Each kind of sheet: whether changing it takes the PIN, how much it holds, and what may be in it.
const KINDS = {
  menu: { pin: false, most: 120, ok: (k, v) => /^[a-zA-Z]{1,12}(-\d)?$/.test(k) && text(v, 600) },
  schedule: { pin: true, most: 700, ok: (k, v) => /^[A-Za-z0-9-]{1,14}$/.test(k) && text(v, 700) },
  // Full-time staff, their usual places, and the names to pick from.
  staff: {
    pin: true, most: 3, ok(k, v) {
      if (k === "names") return only(v, ["staff", "sup"]) && list(v.staff) && list(v.sup);
      if (k === "extra") return list(v);
      return k === "usual" && v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length <= 220 && Object.entries(v).every(([id, t]) => /^[a-z0-9-]{1,14}$/.test(id) && text(t, 700));
    },
  },
};
// "staff", or a menu or schedule with the Saturday it starts, within 3 years of today.
function kindOf(sheet) {
  if (sheet === "staff") return KINDS.staff;
  const m = /^(menu|schedule)-(\d{4}-\d\d-\d\d)$/.exec(sheet), day = m && new Date(`${m[2]}T12:00:00Z`);
  return m && day.getUTCDay() === 6 && day.toISOString().startsWith(m[2]) && Math.abs(day - Date.now()) < 3 * 366 * 864e5 ? KINDS[m[1]] : null;
}

export function server(sql, { SCHEDULE_PIN = "", SESSION_SECRET = "" }) {
  const ready = SCHEDULE_PIN.length >= 4 && SESSION_SECRET.length >= 32;
  const sign = said => createHmac("sha256", `${SESSION_SECRET}:${SCHEDULE_PIN}`).update(said).digest("base64url"); // A new PIN ends every pass.
  const equal = (a, b) => timingSafeEqual(createHmac("sha256", SESSION_SECRET).update(a).digest(), createHmac("sha256", SESSION_SECRET).update(b).digest());
  const allowed = request => {
    const [until, mark] = (request.headers.get("authorization") || "").replace(/^Bearer /, "").split(".");
    return ready && +until > Date.now() && !!mark && equal(mark, sign(until));
  };
  const body = async request => {
    if (!(request.headers.get("content-type") || "").startsWith("application/json")) return null;
    const said = await request.text();
    if (said.length > 2e5) return null;
    try { return JSON.parse(said); } catch { return null; }
  };
  const current = async sheet => (await sql`select version, data from forms.sheets where sheet = ${sheet}`)[0] || { version: 0, data: null };

  return {
    // GET ?sheet=staff&sheet=schedule-2026-12-19: each one's version and data, 0 and null if there's none yet.
    async read(request) {
      const wanted = [...new Set(new URL(request.url).searchParams.getAll("sheet"))];
      if (!wanted.length || wanted.length > 3 || !wanted.every(kindOf)) return reply(400, { error: "sheet" });
      const rows = await sql`select sheet, version, data from forms.sheets where sheet = any(${wanted}::text[])`;
      return reply(200, Object.fromEntries(wanted.map(s => { const r = rows.find(r => r.sheet === s); return [s, { version: r?.version || 0, data: r?.data || null }]; })));
    },
    // PUT { sheet, set, unset, first }: changes only those boxes, so two people can work at once.
    // first: the sheet wasn't saved before. 409 gives back what's there if that turned out wrong.
    async write(request) {
      const { sheet, set = {}, unset = [], first = false } = await body(request) || {}, kind = typeof sheet === "string" && kindOf(sheet);
      if (!kind || !set || typeof set !== "object" || Array.isArray(set) || !Array.isArray(unset)) return reply(400, { error: "sheet" });
      if (kind.pin && !allowed(request)) return reply(401, { error: "pin" });
      if (Object.keys(set).length > kind.most || unset.length > kind.most || !Object.entries(set).every(([k, v]) => kind.ok(k, v)) || !unset.every(k => text(k, 20))) return reply(400, { error: "data" });
      const now = JSON.stringify(set);
      if (first) {
        const [made] = await sql`insert into forms.sheets (sheet, data) values (${sheet}, ${now}::jsonb) on conflict (sheet) do nothing returning version, data`;
        return made ? reply(200, made) : reply(409, await current(sheet));
      }
      // The one before is kept when the last kept one is 10 minutes old, or when a lot changes at once.
      const big = Object.keys(set).length + unset.length > 10;
      const [saved] = await sql`
        with kept as (insert into forms.history (sheet, version, data) select sheet, version, data from forms.sheets
          where sheet = ${sheet} and (${big}::boolean or not exists (select 1 from forms.history h where h.sheet = ${sheet} and h.saved_at > now() - interval '10 minutes')))
        update forms.sheets set data = (data - ${unset}::text[]) || ${now}::jsonb, version = version + 1, updated_at = now()
        where sheet = ${sheet} returning version, data`;
      return saved ? reply(200, saved) : reply(409, { version: 0, data: null });
    },
    // POST { pin }: a pass to change the schedule, good for 10 hours.
    async unlock(request) {
      const { pin } = await body(request) || {};
      if (!ready) return reply(503, { error: "setup" });
      if (!text(pin, 20)) return reply(400, { error: "pin" });
      // Counted before it's checked, so many at once don't slip by. Addresses are never stored as they are.
      const who = sign(`who:${request.headers.get("x-real-ip") || ""}`);
      await sql`insert into forms.pin_tries (who) values (${who})`;
      const [{ mine, all }] = await sql`select count(*) filter (where who = ${who} and at > now() - interval '15 minutes')::int as mine, count(*)::int as all from forms.pin_tries where at > now() - interval '1 hour'`;
      if (mine > TRIES || all > TRIES_ALL) return reply(429, { error: "wait" });
      if (!equal(pin, SCHEDULE_PIN)) return reply(401, { error: "pin" });
      await sql`delete from forms.pin_tries where who = ${who} or at < now() - interval '1 day'`;
      const until = String(Date.now() + HOURS * 36e5);
      return reply(200, { pass: `${until}.${sign(until)}` });
    },
  };
}

// Runs one of them, unless the site is set to save in the browser.
export const answer = (run, on) => async request => {
  if (!on) return reply(404, { error: "off" });
  try { return await run(request); } catch (e) { console.error(e.message); return reply(500, { error: "server" }); }
};
