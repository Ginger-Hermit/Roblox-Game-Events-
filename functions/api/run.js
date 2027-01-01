// Daily check, called by .github/workflows/events.yml in parts: POST /api/run?cursor=... until done is true.
// What a person chose is saved under "sub:", and only Start and Stop write it. What the checks remember goes under "state:".
// So a check that is busy with a game while its owner taps Stop can't bring it back.
import { PER_RUN, POSTS_A_DAY, json, universe, events, post, card, shared, photo, unlock, busy, tell, named, hide, stateKey, STATE_TTL, parse } from "./_lib.js";
// Compare keys without stopping at the first wrong letter.
const same = (a, b) => { let d = a.length ^ b.length; for (let i = 0; i < b.length; i++) d |= (a.charCodeAt(i) || 0) ^ b.charCodeAt(i); return d === 0; };
const RETRY = " We'll keep trying once a day.", HOURS = 3600e3;
export async function onRequestPost({ request, env }) {
  if (!env.SUBS) return json({ msg: "Not set up" }, 503);
  if (!env.RUN_KEY || !same(request.headers.get("X-Run-Key") || "", env.RUN_KEY)) return json({ msg: "Not allowed" }, 403);
  const cursor = new URL(request.url).searchParams.get("cursor") || undefined;
  const page = await env.SUBS.list({ prefix: "sub:", limit: PER_RUN, cursor });
  const sum = { checked: 0, skipped: 0, posted: 0, removed: 0, problems: 0 };
  for (const k of page.keys) {
    try { await check(env, k.name, sum); }
    catch (e) { sum.problems++; console.error("A game couldn't be checked:", hide(e)); }   // one damaged record never stops the others
  }
  return json({ done: page.list_complete, cursor: page.list_complete ? null : page.cursor, ...sum });
}
async function check(env, key, sum) {
  const s = JSON.parse(await env.SUBS.get(key) || "null"); if (!s) return;
  if (typeof s.hook !== "string" || !s.game) throw new Error("damaged record");
  const now = Date.now(), on = Date.parse(s.on || 0) || 0;
  let st = parse(await env.SUBS.get(stateKey(key)));
  // First check since Start, or a game saved before "state:" existed: begin with what Start saved.
  if (!st || st.on !== (s.on || "")) st = { on: s.on || "", seen: s.seen, pics: s.pics, last: s.last, at: s.at, bad: s.bad, first: s.first };
  if (!Array.isArray(st.seen)) st.seen = [];
  if (!st.pics || typeof st.pics !== "object") st.pics = {};
  // A game that had posts today is left alone for 6 hours. So if a run breaks off, running it again only does what it missed.
  if (now - (st.at || 0) < 6 * HOURS) { sum.skipped++; return; }
  sum.checked++;
  let saved = JSON.stringify(st), savedAt = 0;
  const save = async () => {
    const text = JSON.stringify(st); if (text === saved) return true;
    const wait = savedAt + 1100 - Date.now(); if (wait > 0) await new Promise(r => setTimeout(r, wait));   // storage takes one save a second per game
    try { await env.SUBS.put(stateKey(key), text, { expirationTtl: STATE_TTL }); saved = text; savedAt = Date.now(); return true; } catch (e) { return false; }
  };
  const remove = async () => { await env.SUBS.delete(key); await env.SUBS.delete(stateKey(key)); sum.removed++; };
  if (!st.last && !on) st.last = new Date(now).toISOString();
  s.name = st.name || s.name;
  let hook, list, uni, trouble = "", ended = "", plan = [];
  try { hook = await unlock(s.hook, env); } catch (e) { trouble = "Something went wrong in our helper." + RETRY; }
  if (hook) try { uni = s.uni || st.uni || (st.uni = await universe(s.game)); list = await events(uni); }
    catch (e) { trouble = (busy(e.status) ? "Roblox didn't answer." : "Roblox couldn't find this game.") + RETRY; }
  if (list) {
    let n = now - on < 12 * HOURS ? st.first || 0 : 0;   // posts from Start count towards today's 3
    for (const e of list) {
      const id = String(e.id), pk = photo(e), old = st.seen.includes(id), was = st.pics[id];
      if (old && (was === undefined || was === pk)) { st.pics[id] = pk; continue; }   // seen, same photo
      const over = Date.parse(e.eventTime?.endUtc) < now;
      if (!over && n >= POSTS_A_DAY) continue;   // left for tomorrow
      if (!old) st.seen.push(id);
      st.pics[id] = pk;
      if (!over) { n++; plan.push({ e, id, old, was }); }
    }
    st.seen = st.seen.slice(-200); st.pics = Object.fromEntries(Object.entries(st.pics).filter(([i]) => st.seen.includes(i)));
    // Auto-delete: nothing posted for 30 days (counts from turn on); tells the channel first.
    if (!plan.length && now - Math.max(Date.parse(st.last || 0) || 0, on) > 720 * HOURS) {
      try { await post(hook, { title: "Stopped following: " + s.name, color: 0xF28C28, author: { name: "Roblox Game Events" }, description: "No new events for 30 days. Tap Start on the site to follow it again." }); } catch (e) {}
      await remove(); ended = "No new events for 30 days.";
    }
  }
  if (plan.length) {
    // Saved as posted before posting. If storage is full, nothing is posted, so nothing can post twice.
    const last = st.last; st.at = now; st.last = new Date(now).toISOString();
    const undo = p => { if (p.old) st.pics[p.id] = p.was; else { st.seen = st.seen.filter(i => i !== p.id); delete st.pics[p.id]; } };
    let posted = 0, x;
    if (!await save()) { plan.forEach(undo); plan = []; delete st.at; trouble = "Our storage is full for today." + RETRY; }
    for (const [i, p] of plan.entries()) {
      let c, r;
      try {
        x = x || await shared(uni); const name = named(s.name, x); if (name !== s.name) s.name = st.name = name;
        c = await card(p.e, s, x); if (p.old) c.author.name = "New photo: " + s.name + " event";
      } catch (e) { trouble = "One event had details we couldn't read, so we skipped it."; continue; }
      try { r = await post(hook, c); } catch (e) { trouble = "Discord didn't answer." + RETRY; plan.slice(i).forEach(undo); break; }
      if (r.status === 404 || r.status === 401) { await remove(); ended = "The webhook for posts was deleted in Discord."; break; }
      if (r.status === 400) { trouble = "Discord wouldn't accept one event, so we skipped it."; continue; }   // never will: don't hold up the others
      if (!r.ok) { trouble = "Discord didn't take a post." + RETRY; undo(p); continue; }   // Discord busy: try again tomorrow
      posted++; sum.posted++;
    }
    if (!posted) st.last = last;
  }
  if (ended) { await tell(env, s, "bad", "Stopped", ended + " Tap Start on the site to follow it again."); return; }
  if (trouble) {
    sum.problems++;
    // Told once, not every day, until a check works again. st.dead: a log link Discord says is gone.
    if (!st.bad && s.log !== st.dead && await tell(env, s, "bad", "Problem", trouble)) st.dead = s.log;
    st.bad = true;
  } else delete st.bad;
  if (!await save() && !trouble) sum.problems++;
  if (savedAt && await env.SUBS.get(key) === null) await env.SUBS.delete(stateKey(key));   // stopped while we were busy: leave nothing behind
}
