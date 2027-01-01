"use strict";
const $ = id => document.getElementById(id);
function say(id, text, ok) { const el = $(id); el.textContent = text; el.className = "msg " + (ok ? "ok" : "bad"); }
function gameName(s) { try { s = decodeURIComponent(s); } catch (e) {} return s.replace(/-/g, " ").slice(0, 60); }
function readGame() {
  const v = $("game").value, m = v.match(/roblox\.com\/(?:[a-z-]+\/)?games\/(\d+)(?:\/([^/?#]+))?/i) || v.match(/roblox\.com\/.*[?&]placeId=(\d+)/i) || v.trim().match(/^(\d+)$/);
  if (!m || !Number.isSafeInteger(Number(m[1])) || Number(m[1]) < 1) return null;
  const name = m[2] ? gameName(m[2]) : "Roblox game";
  return { id: Number(m[1]), name };
}
// A share link (Roblox's Share button) holds a code, not the game's number. Our helper looks it up, then the box shows the normal link.
function shareLink() {
  let t = $("game").value; try { t = decodeURIComponent(t); } catch (e) {}
  const m = /share(?:[-_]links)?\/?\?code=([0-9a-f]{32})&type=([a-z]+)/i.exec(t);
  return m && { code: m[1], type: m[2] };
}
// Puts the game's normal link, with its name, in the box.
function showGame(id, name) {
  $("game").value = "https://www.roblox.com/games/" + id + "/" + String(name).replace(/['’]/g, "").replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
  $("game").dispatchEvent(new Event("input"));
}
let looking = null;   // the look-up under way, if any
async function lookUp(link) {
  const was = $("game").value; let d = {};
  say("gameMsg", "Looking up the game...", true);
  try { d = await (await fetch("api/share", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(link) })).json(); } catch (e) {}
  if ($("game").value !== was) return;   // changed while we looked
  if (!d.game) return say("gameMsg", d.msg || "Couldn't look up that share link. Check your internet, or paste the address of the game's page.", false);
  showGame(d.game, d.name);
}
// Start and the rest wait for a look-up, so tapping straight after pasting works.
async function looked() { if (looking) { say("onMsg", "Looking up the game...", true); await looking; } }
$("game").addEventListener("input", () => {
  const g = readGame();
  $("pvGame").textContent = g ? g.name : "Roblox game";
  if (!$("game").value.trim()) return say("gameMsg", "", true);
  const link = !g && shareLink();
  if (link) { const me = looking = lookUp(link).finally(() => { if (looking === me) looking = null; }); return; }
  g ? say("gameMsg", "" + g.name + " · number " + g.id, true) : say("gameMsg", "That doesn't look like a Roblox game link.", false);
});
const HOOK = /^https:\/\/(?:ptb\.|canary\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[\w-]+$/;
// Forgives small slips in a pasted link: spaces, < >, a slash at the end, capitals, or a version number.
const cleanHook = v => v.trim().replace(/^<|>$/g, "").replace(/\/+$/, "").replace(/^https:\/\/[^/]+\/api\/(?:v\d+\/)?/i, m => m.toLowerCase().replace(/v\d+\/$/, ""));
const hookNow = () => cleanHook($("hook").value);
// Says what's wrong with the two boxes, or nothing if they're fine.
function missing() {
  if (!readGame()) return $("game").value.trim() ? "That doesn't look like a Roblox game link." : "Add a game link first.";
  if (!HOOK.test(hookNow())) return hookNow() ? "That isn't a Discord webhook link. Tap How do I get this link?" : "Add the link from Discord first.";
  return "";
}
let job = null, okPair = "", okLog = "";   // job: the tap being worked on.   // okPair: the game and webhook that last worked. okLog: the log link that did
const pair = () => { const g = readGame(); return g ? g.id + " " + hookNow() : ""; };
async function turn(what) {
  await looked();
  const g = readGame(), hook = hookNow(), p = pair(), log = what === "on" ? cleanHook($("log").value) : "";
  if (missing()) return say("onMsg", missing(), false);
  if (log && !HOOK.test(log)) return say("onMsg", "That log link isn't a Discord webhook link.", false);
  while (job) { if (job.what === what) return; await job.done; }   // the same button twice counts once; another button waits its turn
  let end; job = { what, done: new Promise(r => { end = r; }) };
  say("onMsg", what === "on" ? "Turning on..." : what === "off" ? "Turning off..." : "Posting...", true);
  try {
    const r = await fetch("api/turn-" + what, { method: "POST", signal: AbortSignal.timeout(60000), headers: { "Content-Type": "application/json" }, body: JSON.stringify({ game: g.id, name: g.name, hook, log }) });
    const d = await r.json(); say("onMsg", d.msg || "Something went wrong.", r.ok);
    if (r.ok && what === "on") { if (d.name && g.name === "Roblox game") showGame(g.id, d.name); okPair = p; okLog = log; remember(); }
  } catch (e) { say("onMsg", e.name === "TimeoutError" ? "No answer yet. It may still have worked, so check your channel before trying again." : "Couldn't reach the helper. Try again later.", false); }
  job = null; end();
}
$("on").addEventListener("click", () => turn("on"));
// Stop asks first, because it deletes things. Changing a box closes the question, so it always names the right game.
const notSure = () => { $("sure").hidden = true; };
$("off").addEventListener("click", async () => {
  await looked(); const g = readGame();
  if (missing()) return turn("off");   // says what's missing
  say("onMsg", "", true); $("sureText").textContent = "Stop " + g.name + "? Posts end and your details are deleted."; $("sure").hidden = false; $("keep").focus();
});
$("yes").addEventListener("click", () => { notSure(); turn("off"); });
$("keep").addEventListener("click", () => { notSure(); $("off").focus(); });
for (const id of ["game", "hook"]) $(id).addEventListener("input", notSure);
$("again").addEventListener("click", () => turn("again"));

// Saved games: kept on this device only (localStorage), only when Remember is on.
const read = key => { try { const l = JSON.parse(localStorage.getItem(key)); return Array.isArray(l) ? l.filter(s => s && s.hook) : []; } catch (e) { return []; } };
const load = () => read("saved");
// Both give false when the browser won't save.
const put = (key, list) => { try { localStorage.setItem(key, JSON.stringify(list)); return true; } catch (e) { return false; } };
const store = list => put("saved", list);
const loadH = () => read("hooks");
const storeH = list => put("hooks", list);
function drawHooks() {
  const list = loadH(), hv = $("hv");
  $("hooksBox").hidden = !list.length; $("hooksN").textContent = list.length; hv.textContent = "";
  list.forEach((s, i) => {
    const a = document.createElement("a"), b = document.createElement("b"), x = document.createElement("button");
    a.href = "#"; a.className = "ch"; b.textContent = s.label; x.textContent = "\u00d7"; x.className = "x"; x.title = "Forget";
    a.onclick = e => { e.preventDefault(); notSure(); $("hook").value = s.hook; $("label").value = s.label === "Discord" ? "" : s.label;
      for (const o of hv.children) o.classList.toggle("on", o === a); };
    x.onclick = e => { e.preventDefault(); e.stopPropagation(); const l = loadH(); l.splice(i, 1); storeH(l); drawHooks(); };
    a.append(b, x); hv.append(a);
  });
}
function draw() {
  drawHooks();
  const list = load(), sv = $("sv");
  $("savedBox").hidden = !list.length; $("savedN").textContent = list.length; sv.textContent = "";
  list.forEach((s, i) => {
    const a = document.createElement("a"), b = document.createElement("b"), sp = document.createElement("span"), x = document.createElement("button");
    a.href = "#"; b.textContent = s.name; sp.textContent = s.label || "Discord"; x.textContent = "\u00d7"; x.className = "x"; x.title = "Forget";
    a.onclick = e => { e.preventDefault(); $("game").value = s.link; $("hook").value = s.hook; $("label").value = s.label || ""; $("log").value = s.log || ""; $("logBox").open = !!s.log;
      $("remember").checked = true; $("nameRow").hidden = false; $("game").dispatchEvent(new Event("input")); say("hookMsg", "", true);
      for (const o of sv.children) o.classList.toggle("on", o === a); };
    x.onclick = e => { e.preventDefault(); e.stopPropagation(); const l = load(); l.splice(i, 1); store(l); draw(); };
    a.append(b, sp, x); sv.append(a);
  });
  const add = document.createElement("a"); add.href = "#"; add.className = "add"; add.textContent = "+ Add a game";
  add.onclick = e => { e.preventDefault(); for (const id of ["game", "hook", "label", "log"]) $(id).value = ""; $("remember").checked = false; $("nameRow").hidden = true; $("game").dispatchEvent(new Event("input")); say("hookMsg", "", true); };
  sv.append(add);
}
const isIt = (s, g, hook) => !!g && s.id === g.id && s.hook === hook;
// Saves only a game and webhook that worked (or are already saved, for a new name).
function remember() {
  if (!$("remember").checked) return;
  const g = readGame(), hook = hookNow();
  if (!g || !HOOK.test(hook) || (okPair !== pair() && !load().some(s => isIt(s, g, hook)))) return say("hookMsg", "Saves once Start works.", true);
  const l = load().filter(s => !isIt(s, g, hook)), was = load().find(s => isIt(s, g, hook)), log = cleanHook($("log").value);
  l.unshift({ id: g.id, name: g.name, link: $("game").value.trim(), hook, label: $("label").value.trim().slice(0, 30),
    log: log && log === okLog ? log : (was && was.log) || "" });
  const kept = store(l.slice(0, 20));
  const label = $("label").value.trim().slice(0, 30), h = loadH().filter(s => s.hook !== hook);
  h.unshift({ hook, label: label || "Discord" }); const both = storeH(h.slice(0, 20)) && kept; draw(); say("hookMsg", both ? "Saved on this device." : "Your browser won't let this site save.", both);
}
// Switching Remember off removes this game, and its webhook if no other saved game uses it.
function forget() {
  const g = readGame(), hook = hookNow(), l = load(), hs = loadH();
  const left = l.filter(s => !isIt(s, g, hook)), keep = left.some(s => s.hook === hook) ? hs : hs.filter(s => s.hook !== hook);
  if (left.length === l.length && keep.length === hs.length) return say("hookMsg", "", true);
  store(left); storeH(keep); draw(); say("hookMsg", "Removed from this device.", true);
}
$("remember").addEventListener("change", () => { const on = $("remember").checked; $("nameRow").hidden = !on; on ? remember() : forget(); });
$("label").addEventListener("change", remember);
draw();
