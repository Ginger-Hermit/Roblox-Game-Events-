"use strict";
const $ = id => document.getElementById(id);
function say(id, text, ok) { const el = $(id); el.textContent = text; el.className = "msg " + (ok ? "ok" : "bad"); }
function gameName(s) { try { s = decodeURIComponent(s); } catch (e) {} return s.replace(/-/g, " ").slice(0, 60); }
function readGame() {
  const m = $("game").value.match(/roblox\.com\/(?:[a-z-]+\/)?games\/(\d+)(?:\/([^/?#]+))?/i) || $("game").value.trim().match(/^(\d+)$/);
  if (!m) return null;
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
// Start, Test and the rest wait for a look-up, so tapping straight after pasting works.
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
let busy = false, okPair = "", okLog = "";   // okPair: the game and webhook that last worked. okLog: the log link that did
const pair = () => { const g = readGame(); return g ? g.id + " " + $("hook").value.trim() : ""; };
$("post").addEventListener("click", async () => {
  await looked(); if (busy) return;
  const g = readGame(), url = $("hook").value.trim();
  if (!g) return say("onMsg", "Add the game link first.", false);
  if (!HOOK.test(url)) return say("onMsg", "That isn't a Discord webhook link.", false);
  const p = pair(); busy = true; say("onMsg", "Posting...", true);
  const card = { title: "Now following: " + g.name, url: "https://www.roblox.com/games/" + g.id,
    description: "New events will post here once a day.", color: 0xF28C28, author: { name: "Roblox Game Events" } };
  try {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ embeds: [card], allowed_mentions: { parse: [] } }) });
    r.ok ? say("onMsg", "Test sent. Events only post after you tap Start.", true)
      : say("onMsg", r.status === 429 || r.status >= 500 ? "Discord is busy. Try again in a minute." : "That webhook doesn't work. Make a new one and try again.", false);
    if (r.ok) { okPair = p; remember(); }
  } catch (e) { say("onMsg", "Couldn't reach Discord. Check your internet.", false); }
  busy = false;
});
async function turn(what) {
  await looked(); if (busy) return;
  const g = readGame(), hook = $("hook").value.trim();
  if (!g || !HOOK.test(hook)) return say("onMsg", "Add a game link and a webhook first.", false);
  const log = what === "on" ? $("log").value.trim() : "";
  if (log && !HOOK.test(log)) return say("onMsg", "That log link isn't a Discord webhook link.", false);
  const p = pair(); busy = true;
  say("onMsg", what === "on" ? "Turning on..." : what === "off" ? "Turning off..." : "Posting...", true);
  try {
    const r = await fetch("api/turn-" + what, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ game: g.id, name: g.name, hook, log }) });
    const d = await r.json(); say("onMsg", d.msg || "Something went wrong.", r.ok);
    if (r.ok && what === "on") { if (d.name && g.name === "Roblox game") showGame(g.id, d.name); okPair = p; okLog = log; remember(); }
  } catch (e) { say("onMsg", "Couldn't reach the helper. Try again later.", false); }
  busy = false;
}
$("on").addEventListener("click", () => turn("on"));
$("off").addEventListener("click", () => turn("off"));
$("again").addEventListener("click", () => turn("again"));

// Saved games: kept on this phone only (localStorage), only when Remember is on.
const read = key => { try { const l = JSON.parse(localStorage.getItem(key)); return Array.isArray(l) ? l.filter(s => s && s.hook) : []; } catch (e) { return []; } };
const load = () => read("saved");
const store = list => { try { localStorage.setItem("saved", JSON.stringify(list)); } catch (e) {} };
const loadH = () => read("hooks");
const storeH = list => { try { localStorage.setItem("hooks", JSON.stringify(list)); } catch (e) {} };
function drawHooks() {
  const list = loadH(), hv = $("hv");
  $("hooksBox").hidden = !list.length; $("hooksN").textContent = list.length; hv.textContent = "";
  list.forEach((s, i) => {
    const a = document.createElement("a"), b = document.createElement("b"), x = document.createElement("button");
    a.href = "#"; a.className = "ch"; b.textContent = s.label; x.textContent = "\u00d7"; x.className = "x"; x.title = "Forget";
    a.onclick = e => { e.preventDefault(); $("hook").value = s.hook; $("label").value = s.label === "Discord" ? "" : s.label;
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
  const g = readGame(), hook = $("hook").value.trim();
  if (!g || !HOOK.test(hook) || (okPair !== pair() && !load().some(s => isIt(s, g, hook)))) return say("hookMsg", "Saves once Start or Send a test works.", true);
  const l = load().filter(s => !isIt(s, g, hook)), was = load().find(s => isIt(s, g, hook)), log = $("log").value.trim();
  l.unshift({ id: g.id, name: g.name, link: $("game").value.trim(), hook, label: $("label").value.trim().slice(0, 30),
    log: log && log === okLog ? log : (was && was.log) || "" });
  store(l.slice(0, 20));
  const label = $("label").value.trim().slice(0, 30), h = loadH().filter(s => s.hook !== hook);
  h.unshift({ hook, label: label || "Discord" }); storeH(h.slice(0, 20)); draw(); say("hookMsg", "Saved on this phone.", true);
}
// Switching Remember off removes this game, and its webhook if no other saved game uses it.
function forget() {
  const g = readGame(), hook = $("hook").value.trim(), l = load(), hs = loadH();
  const left = l.filter(s => !isIt(s, g, hook)), keep = left.some(s => s.hook === hook) ? hs : hs.filter(s => s.hook !== hook);
  if (left.length === l.length && keep.length === hs.length) return say("hookMsg", "", true);
  store(left); storeH(keep); draw(); say("hookMsg", "Removed from this phone.", true);
}
$("remember").addEventListener("change", () => { const on = $("remember").checked; $("nameRow").hidden = !on; on ? remember() : forget(); });
$("label").addEventListener("change", remember);
draw();
