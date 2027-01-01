// Runs the real helper code against a pretend Discord, Roblox and storage, to check each person's log channel.
import { cpSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";

const dir = mkdtempSync(join(tmpdir(), "helper-"));
cpSync(new URL("../functions/api", import.meta.url), dir, { recursive: true });
writeFileSync(join(dir, "package.json"), '{"type":"module"}');
const load = async name => (await import(pathToFileURL(join(dir, name + ".js")))).onRequestPost;
const on = await load("turn-on"), off = await load("turn-off"), run = await load("run");

const HOOK = "https://discord.com/api/webhooks/111/main", LOG = "https://discord.com/api/webhooks/222/log", LOG2 = "https://discord.com/api/webhooks/333/log";
const KEY = "sub:111:5";
function world() {
  const kv = new Map(), sent = [], w = { kv, sent, gone: new Set(), roblox: 200, list: [] };
  w.env = { HOOK_KEY: "k", RUN_KEY: "r", SUBS: {
    get: async k => kv.get(k) ?? null, put: async (k, v) => void kv.set(k, v), delete: async k => void kv.delete(k),
    list: async ({ prefix }) => ({ keys: [...kv.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })), list_complete: true }) } };
  globalThis.fetch = async (url, o = {}) => {
    const reply = (d, status = 200) => new Response(JSON.stringify(d), { status });
    if (url.includes("discord.com")) {
      if (w.gone.has(url)) return reply({}, 404);
      if (o.method === "POST") sent.push({ to: url, ...JSON.parse(o.body).embeds[0] });
      return reply({});
    }
    if (w.roblox !== 200) return reply({}, w.roblox);
    if (url.endsWith("/universe")) return reply({ universeId: 9 });
    if (url.includes("/virtual-events?")) return reply({ data: w.list });
    return reply({}, 500);
  };
  w.call = async (fn, body, path = "") => {
    const waits = [], request = new Request("https://x/api" + path, { method: "POST", headers: { "X-Run-Key": "r" }, body: JSON.stringify(body) });
    const r = await fn({ request, env: w.env, waitUntil: p => waits.push(p) }); await Promise.all(waits);
    return { status: r.status, ...await r.json() };
  };
  w.daily = async () => { kv.delete("lastrun"); return w.call(run, {}); };
  w.start = more => w.call(on, { game: 5, name: "Fish", hook: HOOK, ...more });
  w.saved = () => JSON.parse(kv.get(KEY) || "null");
  w.logs = (to = LOG) => sent.filter(m => m.to === to).map(m => m.title);
  return w;
}
const event = id => ({ id, title: "Party", eventTime: { endUtc: new Date(Date.now() + 864e5).toISOString() } });

test("no log channel: works as before, nothing extra saved or sent", async () => {
  const w = world(); assert.equal((await w.start()).status, 200);
  assert.equal("log" in w.saved(), false); assert.ok(w.sent.every(m => m.to === HOOK));
});
test("log channel hears start and stop, and its link is stored locked", async () => {
  const w = world(); await w.start({ log: LOG });
  assert.match(w.saved().log, /^enc:/); assert.ok(![...w.kv.values()].some(v => v.includes("/webhooks/")));
  await w.call(off, { game: 5, hook: HOOK }); assert.deepEqual(w.logs(), ["Started", "Stopped"]); assert.equal(w.saved(), null);
});
test("bad log links are refused before anything starts", async () => {
  const w = world();
  assert.equal((await w.start({ log: "https://evil.example/x" })).status, 400);
  assert.equal((await w.start({ log: HOOK })).status, 400);
  w.gone.add(LOG); assert.equal((await w.start({ log: LOG })).status, 400);
  assert.equal(w.saved(), null); assert.equal(w.sent.length, 0);
});
test("already on: a log can be added or swapped, and an empty box changes nothing", async () => {
  const w = world(); await w.start();
  assert.match((await w.start({ log: LOG })).msg, /Log channel saved/); const first = w.saved().log;
  assert.match((await w.start()).msg, /^Already on for/); assert.equal(w.saved().log, first);
  await w.start({ log: LOG2 }); assert.notEqual(w.saved().log, first); assert.deepEqual(w.logs(LOG2), ["Log channel added"]);
});
test("a problem is told once, then again only after it has worked", async () => {
  const w = world(); await w.start({ log: LOG });
  w.roblox = 500; assert.equal((await w.daily()).problems, 1); await w.daily();
  assert.deepEqual(w.logs(), ["Started", "Problem"]);
  w.roblox = 200; assert.equal((await w.daily()).problems, 0);
  w.roblox = 500; await w.daily(); assert.deepEqual(w.logs(), ["Started", "Problem", "Problem"]);
});
test("log says why a game ended", async () => {
  const w = world(); await w.start({ log: LOG });
  w.list = [event(1)]; w.gone.add(HOOK); assert.equal((await w.daily()).removed, 1);
  assert.equal(w.saved(), null); assert.match(w.sent.at(-1).description, /webhook for posts was deleted/);
});
test("log hears about 30 quiet days", async () => {
  const w = world(); await w.start({ log: LOG });
  const s = w.saved(); s.on = s.last = new Date(Date.now() - 31 * 864e5).toISOString(); w.kv.set(KEY, JSON.stringify(s));
  await w.daily(); assert.match(w.sent.at(-1).description, /30 days/); assert.equal(w.sent.at(-1).to, LOG);
});
test("a deleted log webhook is forgotten, and posts carry on", async () => {
  const w = world(); await w.start({ log: LOG });
  w.gone.add(LOG); w.roblox = 500; await w.daily(); assert.equal("log" in w.saved(), false);
  w.roblox = 200; w.list = [event(1)]; assert.equal((await w.daily()).posted, 1);
});
test("people only hear about their own game", async () => {
  const w = world(); await w.start({ log: LOG });
  await w.start({ game: 6, name: "Other", hook: "https://discord.com/api/webhooks/444/b", log: LOG2 });
  assert.deepEqual(w.logs(), ["Started"]); assert.ok(!w.sent.filter(m => m.to === LOG).some(m => m.description.includes("Other")));
});
