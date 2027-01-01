// Shared bits for the Turn on / Turn off / daily run functions. Storage: the SUBS KV binding.
export const HOOK = /^https:\/\/(?:ptb\.|canary\.)?discord(?:app)?\.com\/api\/webhooks\/(\d{1,25})\/([\w-]{1,120})$/;
export const MAX_SUBS = 300, MAX_PER_HOOK = 5, PER_RUN = 3, POSTS_A_DAY = 3;   // PER_RUN: Cloudflare's free plan allows 50 outside requests per run, one game can need 15
export const UA = { "User-Agent": "roblox-game-events/1.0" };
export const json = (d, status = 200) => new Response(JSON.stringify(d), { status, headers: { "Content-Type": "application/json" } });
// What the daily check remembers about a game. Holds no webhook, and clears itself 60 days after its last change.
export const stateKey = key => key.replace(/^sub:/, "state:"), STATE_TTL = 60 * 86400;
// Gives nothing, rather than an error, for a damaged record.
export const parse = text => { try { return JSON.parse(text || "null"); } catch (e) { return null; } };
export const keyFor = (hook, game) => "sub:" + HOOK.exec(hook)[1] + ":" + game;
// Gives up after 10 seconds, so a silent Roblox counts as busy and nobody is left waiting.
export async function get(url) { const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(10000) }); if (!r.ok) throw Object.assign(new Error(url + " " + r.status), { status: r.status }); return r.json(); }
export async function universe(game) {
  const id = (await get(`https://apis.roblox.com/universes/v1/places/${game}/universe`)).universeId;
  if (!id) throw Object.assign(new Error("no such game"), { status: 404 });
  return id;
}
// Running and coming events only. Without fromUtc Roblox sends the oldest first, so games with a long history look empty.
export async function events(uni) { return ((await get(`https://apis.roblox.com/virtual-events/v1/universes/${uni}/virtual-events?limit=25&fromUtc=${new Date().toISOString()}`)).data || []).filter(e => e && e.id != null); }
export async function post(hook, card) {
  return fetch(hook, { method: "POST", signal: AbortSignal.timeout(10000), headers: { "Content-Type": "application/json" }, body: JSON.stringify({ embeds: [card], allowed_mentions: { parse: [] } }) });
}
export const hide = s => String(s).replace(/[^\s`]*\/webhooks\/[^\s`]*/gi, "[webhook hidden]");
// Text from outside shows as plain code in the log: no links, pings or formatting.
const plain = s => "`" + (String(s).replace(/[`\s]+/g, " ").trim() || "?") + "`";
// Each person's own log channel, if they added one: s.log is its webhook, locked like s.hook. It only hears about their own game.
// Returns true when Discord says that webhook is gone, so it can be forgotten.
const LOG_COLOUR = { good: 0x2E8B57, info: 0x5865F2, bad: 0xC0392B };
export async function tell(env, s, kind, title, text = "") {
  if (!s.log) return false;
  const description = hide(plain(s.name) + ` ([${s.game}](https://www.roblox.com/games/${s.game}))` + (text && "\n" + text)).slice(0, 1500);
  try { const r = await post(await unlock(s.log, env), { title, description, color: LOG_COLOUR[kind], timestamp: new Date().toISOString() }); return r.status === 404 || r.status === 401; }
  catch (e) { return false; }
}
// Tries per person per day. The day (UTC) is part of the name, so every count starts fresh at midnight.
// A home gets billions of IPv6 addresses that share their first half, so only that half counts.
export function network(ip) {
  if (!ip.includes(":") || ip.includes(".")) return ip;
  const [a, b] = ip.toLowerCase().split("::"), h = a ? a.split(":") : [], t = b ? b.split(":") : [];
  return [...h, ...Array(Math.max(0, 8 - h.length - t.length)).fill("0"), ...t].slice(0, 4).map(x => x.replace(/^0+(?=.)/, "")).join(":") + "::";
}
export const triesKey = (request, kind) => kind + ":" + network(request.headers.get("CF-Connecting-IP") || "x") + ":" + new Date().toISOString().slice(0, 10);
// Storage is slow to count, so tries are also counted in memory. That catches taps that arrive together.
const memory = new Map(), going = new Map();
export const tries = async (env, key) => Math.max(Number(await env.SUBS.get(key) || 0), memory.get(key) || 0);
export async function addTry(env, key, n) {
  n = Math.max(n, memory.get(key) || 0) + 1; if (memory.size > 5000) memory.clear(); memory.set(key, n);
  try { await env.SUBS.put(key, String(n), { expirationTtl: 86400 }); } catch (e) {}
}
// Marks something as under way until the returned function is called.
export const underWay = key => going.get(key) || 0;
export function begin(key) { going.set(key, underWay(key) + 1); return () => { const n = underWay(key) - 1; n > 0 ? going.set(key, n) : going.delete(key); }; }
// Counts one try for this person today. True when they've had their share.
export async function overLimit(env, request, kind, max) {
  const key = triesKey(request, kind), n = await tries(env, key);
  if (n >= max) return true;
  await addTry(env, key, n); return false;
}
// Busy (429 or 5xx, or no answer) means try later; anything else means the link itself is wrong.
export const busy = s => !s || s === 429 || s >= 500;
export const DISCORD_BUSY = "Discord is busy. Try again in a minute.", BAD_HOOK = "That webhook doesn't work. Make a new one and try again.";
export const gameError = e => busy(e.status) ? "Roblox is busy. Try again in a minute." : "Couldn't find that game on Roblox.";
export async function hookStatus(hook) { try { return (await fetch(hook, { headers: UA, signal: AbortSignal.timeout(10000) })).status; } catch (e) { return 0; } }
// The event's main photo id, so a new photo can be spotted.
export const photo = e => String((Array.isArray(e.thumbnails) ? e.thumbnails : []).filter(Boolean).sort((a, b) => (a.rank || 0) - (b.rank || 0)).map(t => t.mediaId).find(Boolean) || "");
export async function picture(e) {
  const id = photo(e);
  if (!id) return null;
  try { const d = (await get(`https://thumbnails.roblox.com/v1/assets?assetIds=${id}&returnPolicy=PlaceHolder&size=768x432&format=Png`)).data || [];
    return d[0] && d[0].state === "Completed" ? d[0].imageUrl : null; } catch (x) { return null; }
}
// A link with only a number has no name in it, so Roblox's own name is used instead.
export const NAMELESS = "Roblox game";
export const named = (name, x) => name === NAMELESS && x && x.name ? String(x.name).slice(0, 60) : name;
export async function body(request) {
  try { const b = await request.json(); return { game: Number(b.game), name: String(b.name || NAMELESS).slice(0, 60), hook: String(b.hook || "").trim(), log: String(b.log || "").trim() }; }
  catch (e) { return {}; }
}
async function icon(uni) {
  try { return (await get(`https://thumbnails.roblox.com/v1/games/icons?universeIds=${uni}&size=150x150&format=Png`)).data[0].imageUrl; } catch (x) { return null; }
}
export async function gameInfo(uni) { return (await get(`https://games.roblox.com/v1/games?universeIds=${uni}`)).data[0]; }
// Things every card for one game shares: its icon, players online and real name.
export async function shared(uni) { const [logo, g] = await Promise.all([icon(uni), gameInfo(uni).catch(() => null)]); return { logo, now: g?.playing, name: g?.name }; }
async function interested(id) {
  try { return (await get(`https://apis.roblox.com/virtual-events/v1/virtual-events/${id}/rsvps/counters`)).counters.going; } catch (x) { return null; }
}
const ts = (s, f) => Date.parse(s) ? `<t:${Math.floor(Date.parse(s) / 1000)}:${f}>` : "not recorded";
// The Discord card for one new event: text, then a tidy bullet list.
export async function card(e, s, { logo, now }) {
  const t = e.eventTime || {}, going = await interested(e.id);
  const cats = (Array.isArray(e.eventCategories) ? e.eventCategories : []).map(c => c?.category).filter(c => c && typeof c === "string");
  const l = ["- **Starts:** " + ts(t.startUtc, "f"), "- **Ends:** " + ts(t.endUtc, "f")];
  if (t.startUtc && Date.parse(t.startUtc) > Date.now()) l.push("- **Starts in:** " + ts(t.startUtc, "R"));
  if (cats.length) l.push("- **Type:** " + cats.map(c => { const w = c.replace(/(?!^)([A-Z])/g, " $1").toLowerCase(); return w[0].toUpperCase() + w.slice(1); }).join(", "));
  if (going != null) l.push("- **Interested:** " + going.toLocaleString("en-US") + " players");
  if (now != null) l.push("- **Playing now:** " + now.toLocaleString("en-US"));
  l.push(`- [Play now](https://www.roblox.com/games/${s.game})`);
  const text = String(e.displayDescription || "").slice(0, 1500);
  const c = { title: String(e.displayTitle || e.title || "New event").slice(0, 250), description: (text ? text + "\n\n" : "") + l.join("\n"),
    url: "https://www.roblox.com/events/" + e.id, color: 0xF28C28, author: { name: "New " + s.name + " event" } };
  if (logo) c.thumbnail = { url: logo };
  const pic = await picture(e); if (pic) c.image = { url: pic };
  return c;
}
// Webhooks are scrambled (AES-GCM) in storage when the HOOK_KEY secret is set in Cloudflare.
async function aes(env) {
  const raw = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(env.HOOK_KEY));
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}
export async function lock(hook, env) {
  if (!env.HOOK_KEY || hook.startsWith("enc:")) return hook;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aes(env), new TextEncoder().encode(hook)));
  return "enc:" + btoa(String.fromCharCode(...iv, ...ct));
}
export async function unlock(hook, env) {
  if (!hook.startsWith("enc:")) return hook;
  const b = Uint8Array.from(atob(hook.slice(4)), c => c.charCodeAt(0));
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(0, 12) }, await aes(env), b.slice(12)));
}
// True only if the full webhook (secret part too) matches the saved one.
export async function owns(s, hook, env) {
  try { return HOOK.exec(await unlock(s.hook, env))[2] === HOOK.exec(hook)[2]; } catch (e) { return false; }
}
