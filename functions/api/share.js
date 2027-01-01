import { UA, json, universe, gameInfo, gameError, overLimit } from "./_lib.js";
// Share links hold a code, not the game's number. Roblox's public share page names the game for link previews, so no login is needed.
// Only the code and type are taken from the visitor, and the address is fixed, so this can't be pointed at another site. The link isn't saved.
export async function onRequestPost({ request, env }) {
  if (!env.SUBS) return json({ msg: "Not set up yet. Try again later." }, 503);
  let b; try { b = await request.json(); } catch (e) {}
  const code = String(b?.code), type = String(b?.type);
  if (!/^[0-9a-f]{32}$/i.test(code) || !/^[a-z]{1,40}$/i.test(type)) return json({ msg: "That share link doesn't look right." }, 400);
  if (await overLimit(env, request, "share", 30)) return json({ msg: "Too many tries today. Try again tomorrow." }, 429);
  let r, html; try { r = await fetch(`https://www.roblox.com/share-links?code=${code}&type=${type}`, { headers: UA, signal: AbortSignal.timeout(8000) }); html = await r.text(); } catch (e) {}
  if (!r?.ok || html === undefined) return json({ msg: "Couldn't look up that share link. Paste the address of the game's page instead." }, 502);
  const place = /<meta name="roblox:start_place_id" content="(\d{1,15})"/.exec(html);
  if (!place) return json({ msg: "Couldn't find a game from that link. Use Share on the game's own page." }, 404);
  try { const game = Number(place[1]); return json({ game, name: (await gameInfo(await universe(game)))?.name || "Roblox game" }); }
  catch (e) { return json({ msg: gameError(e) }, 502); }
}
