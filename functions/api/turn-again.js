import { HOOK, json, universe, events, post, card, shared, POSTS_A_DAY, body, busy, DISCORD_BUSY, BAD_HOOK, gameError, overLimit, named } from "./_lib.js";
// Post again: re-sends the game's current events to this channel. Saves nothing.
export async function onRequestPost({ request, env }) {
  if (!env.SUBS) return json({ msg: "Not set up yet. Try again later." }, 503);
  const { game, name, hook } = await body(request);
  if (!game || !HOOK.test(hook || "")) return json({ msg: "Add a game link and a webhook first." }, 400);
  if (!Number.isSafeInteger(game) || game < 1) return json({ msg: "That game link doesn't look right." }, 400);
  if (await overLimit(env, request, "again", 5)) return json({ msg: "Too many tries today. Try again tomorrow." }, 429);
  let uni, list;
  try { uni = await universe(game); list = await events(uni); }
  catch (e) { return json({ msg: gameError(e) }, 400); }
  const now = Date.now(), live = list.filter(e => !(e.eventTime?.endUtc && Date.parse(e.eventTime.endUtc) < now)).slice(0, POSTS_A_DAY);
  if (!live.length) return json({ msg: "No events on right now." });
  const x = await shared(uni);
  for (const e of live) { const r = await post(hook, await card(e, { game, name: named(name, x), uni }, x));
    if (!r.ok) return json({ msg: busy(r.status) ? DISCORD_BUSY : BAD_HOOK }, 400); }
  return json({ msg: "Posted " + live.length + " event" + (live.length > 1 ? "s" : "") + " again." });
}
