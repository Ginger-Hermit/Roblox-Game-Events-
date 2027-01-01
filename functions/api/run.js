// Daily check, called by .github/workflows/events.yml in parts: POST /api/run?cursor=... until done is true.
import { PER_RUN, POSTS_A_DAY, json, universe, events, post, card, shared, lock, unlock, busy, tell, named } from "./_lib.js";
// Compare keys without stopping at the first wrong letter.
// The event's main photo id, so a new photo can be spotted.
const picKey = e => String((e.thumbnails || []).slice().sort((a, b) => (a.rank || 0) - (b.rank || 0)).map(t => t.mediaId).find(Boolean) || "");
const same = (a, b) => { let d = a.length ^ b.length; for (let i = 0; i < b.length; i++) d |= (a.charCodeAt(i) || 0) ^ b.charCodeAt(i); return d === 0; };
const RETRY = " We'll keep trying once a day.";
export async function onRequestPost({ request, env }) {
  if (!env.SUBS) return json({ msg: "Not set up" }, 503);
  if (!env.RUN_KEY || !same(request.headers.get("X-Run-Key") || "", env.RUN_KEY)) return json({ msg: "Not allowed" }, 403);
  const cursor = new URL(request.url).searchParams.get("cursor") || undefined;
  const page = await env.SUBS.list({ prefix: "sub:", limit: PER_RUN, cursor });
  const sum = { checked: 0, skipped: 0, posted: 0, removed: 0, problems: 0 };
  for (const k of page.keys) {
    const s = JSON.parse(await env.SUBS.get(k.name) || "null"); if (!s) continue;
    // Each game is checked at most every 6 hours. So if a run breaks off, running it again only does the games it missed.
    if (Date.now() - (s.at || 0) < 6 * 3600e3) { sum.skipped++; continue; }
    sum.checked++; s.at = Date.now();
    let part = "roblox", ended = "", trouble = "";   // part: what to blame if this fails. The other two are for the person's own log
    try {
      s.uni = s.uni || await universe(s.game);
      part = "other"; const hook = await unlock(s.hook, env); s.hook = await lock(hook, env);
      const now = Date.now(); let x;
      let n = now - (Date.parse(s.on || 0) || 0) < 12 * 3600e3 ? s.first || 0 : 0;   // posts from Start count towards today's 3
      s.last = s.last || new Date(now).toISOString();
      part = "roblox"; const list = await events(s.uni); part = "discord";
      for (const e of list) {
        const id = String(e.id), pk = picKey(e), old = s.seen.includes(id); s.pics = s.pics || {};
        if (old && (!(id in s.pics) || s.pics[id] === pk)) { s.pics[id] = pk; continue; }   // seen, same photo
        const t = e.eventTime || {};
        if (t.endUtc && Date.parse(t.endUtc) < now) { if (!old) s.seen.push(id); s.pics[id] = pk; continue; }
        if (n >= POSTS_A_DAY) continue;   // left for tomorrow
        n++; x = x || await shared(s.uni); s.name = named(s.name, x);   // counts tries too, so a failing webhook can't use up the run
        const c = await card(e, s, x); if (old) c.author.name = "New photo: " + s.name + " event";
        const r = await post(hook, c);
        if (r.status === 404 || r.status === 401) { await env.SUBS.delete(k.name); sum.removed++; s.gone = true; ended = "The webhook for posts was deleted in Discord."; break; }
        if (r.status === 400) { trouble = "Discord wouldn't accept one event, so we skipped it."; if (!old) s.seen.push(id); s.pics[id] = pk; continue; }   // never will: don't hold up the others
        if (!r.ok) { trouble = "Discord didn't take a post." + RETRY; continue; }   // Discord busy: try again tomorrow
        if (!old) s.seen.push(id); s.pics[id] = pk;
        sum.posted++; s.last = new Date().toISOString();
      }
      // Auto-delete: nothing posted for 30 days (counts from turn on); tells the channel first.
      const quiet = Math.max(...[s.last, s.on].map(d => Date.parse(d || 0) || 0));
      if (!s.gone && now - quiet > 30 * 864e5) { await post(hook, { title: "Stopped following: " + s.name, color: 0xF28C28, author: { name: "Roblox Game Events" }, description: "No new events for 30 days. Tap Start on the site to follow it again." }); await env.SUBS.delete(k.name); sum.removed++; s.gone = true; ended = "No new events for 30 days."; }
    } catch (e) {   // skip the rest of this one today
      trouble = (part === "discord" ? "Discord didn't answer." : part === "other" ? "Something went wrong in our helper."
        : busy(e.status) ? "Roblox didn't answer." : "Roblox couldn't find this game.") + RETRY;
    }
    if (s.gone) { await tell(env, s, "bad", "Stopped", ended + " Tap Start on the site to follow it again."); continue; }
    if (trouble) sum.problems++;
    // Told once, not every day, until a check works again.
    if (trouble && !s.bad && await tell(env, s, "bad", "Problem", trouble)) delete s.log;
    if (trouble) s.bad = true; else delete s.bad;
    // Saved even when something failed half way, so nothing posts twice.
    s.seen = s.seen.slice(-200); s.pics = Object.fromEntries(Object.entries(s.pics || {}).filter(([i]) => s.seen.includes(i)));
    try { await env.SUBS.put(k.name, JSON.stringify(s)); } catch (e) { sum.problems++; }
  }
  return json({ done: page.list_complete, cursor: page.list_complete ? null : page.cursor, ...sum });
}
