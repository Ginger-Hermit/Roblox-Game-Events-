import { HOOK, MAX_SUBS, MAX_PER_HOOK, json, keyFor, universe, events, post, card, shared, POSTS_A_DAY, body, lock, owns, busy, hookStatus, DISCORD_BUSY, BAD_HOOK, gameError, tell, triesKey, named, NAMELESS } from "./_lib.js";
export async function onRequestPost(ctx) {
  const { request, env } = ctx;
  if (!env.SUBS || !env.HOOK_KEY) return json({ msg: "Not set up yet. Try again later." }, 503);
  const { game, name: given, hook, log } = await body(request);
  if (!game || !HOOK.test(hook || "")) return json({ msg: "Add a game link and a webhook first." }, 400);
  if (!Number.isSafeInteger(game) || game < 1) return json({ msg: "That game link doesn't look right." }, 400);
  if (log && !HOOK.test(log)) return json({ msg: "That log link isn't a Discord webhook link." }, 400);
  if (log && keyFor(log, game) === keyFor(hook, game)) return json({ msg: "Make a separate webhook for the log channel." }, 400);
  // 5 working starts a day per person. Failed tries are counted apart, with more room, so typos don't lock anyone out.
  const startKey = triesKey(request, "ip"), failKey = triesKey(request, "bad"), id = HOOK.exec(hook)[1], key = keyFor(hook, game);
  const [starts, fails] = (await Promise.all([env.SUBS.get(startKey), env.SUBS.get(failKey)])).map(n => Number(n || 0));
  const saved = JSON.parse(await env.SUBS.get(key) || "null"), adding = log && saved && await owns(saved, hook, env);   // adding a log isn't a start
  if ((starts >= 5 && !adding) || fails >= 20) return json({ msg: "Too many tries today. Try again tomorrow." }, 429);
  const count = (k, n) => env.SUBS.put(k, String(n + 1), { expirationTtl: 86400 }).catch(() => {});
  const fail = async (msg, status) => { await count(failKey, fails); return json({ msg }, status); };
  const hs = await hookStatus(hook);
  if (hs !== 200) return busy(hs) ? fail(DISCORD_BUSY, 503) : fail(BAD_HOOK, 400);
  if (log) {
    const ls = await hookStatus(log);
    if (ls !== 200) return busy(ls) ? fail(DISCORD_BUSY, 503) : fail("That log webhook doesn't work. Make a new one and try again.", 400);
  }
  const mine = await env.SUBS.list({ prefix: "sub:" + id + ":" });
  const all = await env.SUBS.list({ prefix: "sub:" });
  if (saved || mine.keys.some(k => k.name === key)) {   // already on: a log channel can still be added or swapped
    if (!adding) return fail("Already on for this channel.", 200);
    saved.log = await lock(log, env);
    await env.SUBS.put(key, JSON.stringify(saved));
    ctx.waitUntil(tell(env, saved, "good", "Log channel added", "Starts, stops and problems for this game will show here."));
    return fail("Already on. Log channel saved.", 200);
  }
  {
    if (mine.keys.length >= MAX_PER_HOOK) return fail(`One channel can follow up to ${MAX_PER_HOOK} games.`, 400);
    if (all.keys.length >= MAX_SUBS || !all.list_complete) return fail("It's full right now. Try again later.", 503);
  }
  let uni, list;
  try { uni = await universe(game); list = await events(uni); }
  catch (e) { return fail(gameError(e), 400); }
  // Post the first few running events now. The rest stay out of "seen", so the daily run posts them.
  const now = Date.now(), open = list.filter(e => !(e.eventTime?.endUtc && Date.parse(e.eventTime.endUtc) < now));
  const live = open.slice(0, POSTS_A_DAY), later = open.slice(POSTS_A_DAY);
  const x = live.length || given === NAMELESS ? await shared(uni) : null, name = named(given, x);
  const s = { game, name, hook: await lock(hook, env), uni, on: new Date().toISOString(), first: live.length,
    seen: list.filter(e => !later.includes(e)).map(e => String(e.id)) };
  if (log) s.log = await lock(log, env);
  await count(startKey, starts);
  await env.SUBS.put(key, JSON.stringify(s));
  try { await post(hook, { title: "Now following: " + name, url: `https://www.roblox.com/games/${game}`, color: 0xF28C28,
    author: { name: "Roblox Game Events" }, description: "New events will post here once a day." }); } catch (e) {}
  if (live.length) {
    const missed = [];
    for (const e of live) { let ok = false; try { ok = (await post(hook, await card(e, s, x))).ok; } catch (err) {} if (!ok) missed.push(String(e.id)); }
    if (missed.length) {   // Discord didn't take these: leave them for the daily run
      s.seen = s.seen.filter(id => !missed.includes(id)); s.first -= missed.length;
      try { await env.SUBS.put(key, JSON.stringify(s)); } catch (err) {}
    }
  }
  ctx.waitUntil(tell(env, s, "good", "Started", `Events posted now: ${s.first}`));
  return json({ msg: "On. New " + name + " events will post here once a day.", name });
}
