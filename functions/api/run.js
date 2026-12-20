// Daily check, called by .github/workflows/events.yml in parts: POST /api/run?cursor=... until done is true.
import { PER_RUN, POSTS_A_DAY, json, universe, events, post, card, icon, lock, unlock } from "./_lib.js";
// Compare keys without stopping at the first wrong letter.
// The event's main photo id, so a new photo can be spotted.
const picKey = e => String((e.thumbnails || []).slice().sort((a, b) => (a.rank || 0) - (b.rank || 0)).map(t => t.mediaId).find(Boolean) || "");
const same = (a, b) => { let d = a.length ^ b.length; for (let i = 0; i < b.length; i++) d |= (a.charCodeAt(i) || 0) ^ b.charCodeAt(i); return d === 0; };
export async function onRequestPost({ request, env }) {
  if (!env.SUBS) return json({ msg: "Not set up" }, 503);
  if (!env.RUN_KEY || !same(request.headers.get("X-Run-Key") || "", env.RUN_KEY)) return json({ msg: "Not allowed" }, 403);
  const cursor = new URL(request.url).searchParams.get("cursor") || undefined;
  if (!cursor) {   // a new round may start at most every 6 hours
    const last = Number(await env.SUBS.get("lastrun") || 0);
    if (Date.now() - last < 6 * 3600e3) return json({ done: true, msg: "Ran recently" });
    await env.SUBS.put("lastrun", String(Date.now()));
  }
  const page = await env.SUBS.list({ prefix: "sub:", limit: PER_RUN, cursor });
  let posted = 0, removed = 0;
  for (const k of page.keys) {
    const s = JSON.parse(await env.SUBS.get(k.name) || "null"); if (!s) continue;
    const save = () => env.SUBS.put(k.name, JSON.stringify(s));
    try {
      s.uni = s.uni || await universe(s.game);
      const hook = await unlock(s.hook, env); s.hook = await lock(hook, env);
      const now = Date.now(); let n = 0, logo; s.last = s.last || new Date(now).toISOString();
      for (const e of await events(s.uni)) {
        const id = String(e.id), pk = picKey(e), old = s.seen.includes(id); s.pics = s.pics || {};
        if (old && (!(id in s.pics) || s.pics[id] === pk)) { s.pics[id] = pk; continue; }   // seen, same photo
        const t = e.eventTime || {};
        if (t.endUtc && Date.parse(t.endUtc) < now) { if (!old) s.seen.push(id); s.pics[id] = pk; continue; }
        if (n >= POSTS_A_DAY) continue;   // left for tomorrow
        if (logo === undefined) logo = await icon(s.uni);
        const c = await card(e, s, logo); if (old) c.author.name = "New photo: " + s.name + " event";
        const r = await post(hook, c);
        if (r.status === 404 || r.status === 401) { await env.SUBS.delete(k.name); removed++; s.gone = true; break; }
        if (!r.ok) break;                 // Discord busy: try again tomorrow
        if (!old) s.seen.push(id); s.pics[id] = pk;
        n++; posted++; s.last = new Date().toISOString();
        await save();                     // remember it now, so it never posts twice
      }
      // Auto-delete: nothing posted for 90 days (counts from turn on); tells the channel first.
      const quiet = Math.max(...[s.last, s.on].map(d => Date.parse(d || 0) || 0));
      if (!s.gone && now - quiet > 90 * 864e5) { await post(hook, { title: "Stopped following: " + s.name, color: 0xF28C28, author: { name: "Roblox Game Events" }, description: "No new events for 90 days. Tap Start on the site to follow it again." }); await env.SUBS.delete(k.name); removed++; s.gone = true; }
      if (!s.gone) { s.seen = s.seen.slice(-200); s.pics = Object.fromEntries(Object.entries(s.pics || {}).filter(([i]) => s.seen.includes(i))); await save(); }
    } catch (e) { /* skip this one today */ }
  }
  return json({ done: page.list_complete, cursor: page.list_complete ? null : page.cursor, checked: page.keys.length, posted, removed });
}
