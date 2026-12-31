import { HOOK, MAX_SUBS, MAX_PER_HOOK, json, keyFor, get, universe, events, post, card, icon, POSTS_A_DAY, body, lock } from "./_lib.js";
export async function onRequestPost({ request, env }) {
  if (!env.SUBS || !env.HOOK_KEY) return json({ msg: "Not set up yet. Try again later." }, 503);
  const { game, name, hook } = await body(request);
  if (!game || !HOOK.test(hook || "")) return json({ msg: "Add a game link and a webhook first." }, 400);
  if (!Number.isSafeInteger(game) || game < 1) return json({ msg: "That game link doesn't look right." }, 400);
  // 5 working starts a day per person. Failed tries are counted apart, with more room, so typos don't lock anyone out.
  const ip = request.headers.get("CF-Connecting-IP") || "x";
  const [starts, fails] = (await Promise.all([env.SUBS.get("ip:" + ip), env.SUBS.get("bad:" + ip)])).map(n => Number(n || 0));
  if (starts >= 5 || fails >= 20) return json({ msg: "Too many tries today. Try again tomorrow." }, 429);
  const count = (kind, n) => env.SUBS.put(kind + ip, String(n + 1), { expirationTtl: 86400 }).catch(() => {});
  const fail = async (msg, status) => { await count("bad:", fails); return json({ msg }, status); };
  try { await get(hook); } catch (e) { return fail("That webhook doesn't work. Make a new one and try again.", 400); }
  const id = HOOK.exec(hook)[1], key = keyFor(hook, game);
  const mine = await env.SUBS.list({ prefix: "sub:" + id + ":" });
  const all = await env.SUBS.list({ prefix: "sub:" });
  if (mine.keys.some(k => k.name === key)) return fail("Already on for this channel.", 200);
  {
    if (mine.keys.length >= MAX_PER_HOOK) return fail(`One channel can follow up to ${MAX_PER_HOOK} games.`, 400);
    if (all.keys.length >= MAX_SUBS || !all.list_complete) return fail("It's full right now. Try again later.", 503);
  }
  let uni, list;
  try { uni = await universe(game); list = await events(uni); }
  catch (e) { return fail("Couldn't find that game on Roblox.", 400); }
  // Post the first few running events now. The rest stay out of "seen", so the daily run posts them.
  const now = Date.now(), open = list.filter(e => !(e.eventTime?.endUtc && Date.parse(e.eventTime.endUtc) < now));
  const live = open.slice(0, POSTS_A_DAY), later = open.slice(POSTS_A_DAY);
  const seen = list.filter(e => !later.includes(e)).map(e => String(e.id));
  await count("ip:", starts);
  await env.SUBS.put(key, JSON.stringify({ game, name, hook: await lock(hook, env), uni, seen, on: new Date().toISOString() }));
  await post(hook, { title: "Now following: " + name, url: `https://www.roblox.com/games/${game}`, color: 0xF28C28,
    author: { name: "Roblox Game Events" }, description: "New events will post here once a day." });
  if (live.length) { const logo = await icon(uni); for (const e of live) await post(hook, await card(e, { game, name, uni }, logo)); }
  return json({ msg: "On. New " + name + " events will post here once a day." });
}
