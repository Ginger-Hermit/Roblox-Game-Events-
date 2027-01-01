import { HOOK, json, keyFor, body, owns, tell, stateKey, parse } from "./_lib.js";
export async function onRequestPost(ctx) {
  const { request, env } = ctx;
  if (!env.SUBS) return json({ msg: "Not set up yet." }, 503);
  const { game, hook } = await body(request);
  if (!game || !HOOK.test(hook || "")) return json({ msg: "Add the game link and webhook you turned on." }, 400);
  const key = keyFor(hook, game);
  const s = parse(await env.SUBS.get(key));
  if (!s || !(await owns(s, hook, env))) return json({ msg: "That game wasn't on for this webhook." }, 404);
  await env.SUBS.delete(key); await env.SUBS.delete(stateKey(key));
  ctx.waitUntil(tell(env, s, "info", "Stopped", "Someone tapped Stop."));
  return json({ msg: "Off. No more posts for this game." });
}
