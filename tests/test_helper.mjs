// Runs the real helper code against a pretend Discord, Roblox and storage, to check the daily run, the limits and each person's log channel.
import { cpSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import test, { mock } from "node:test";
import assert from "node:assert/strict";

const dir = mkdtempSync(join(tmpdir(), "helper-"));
cpSync(new URL("../functions/api", import.meta.url), dir, { recursive: true });
writeFileSync(join(dir, "package.json"), '{"type":"module"}');
const load = async name => (await import(pathToFileURL(join(dir, name + ".js")))).onRequestPost;
const on = await load("turn-on"), off = await load("turn-off"), run = await load("run"), again = await load("turn-again");
mock.timers.enable({ apis: ["Date"], now: Date.now() });
const hours = n => mock.timers.tick(n * 3600e3);

const HOOK = "https://discord.com/api/webhooks/111/main", LOG = "https://discord.com/api/webhooks/222/log", LOG2 = "https://discord.com/api/webhooks/333/log";
const KEY = "sub:111:5";
function world() {
  const kv = new Map(), sent = [], ends = new Map(), w = { kv, sent, gone: new Set(), roblox: 200, list: [], refuse: {}, out: 0 };
  w.env = { HOOK_KEY: "k", RUN_KEY: "r", SUBS: {
    get: async k => { if (ends.get(k) <= Date.now()) { kv.delete(k); ends.delete(k); } return kv.get(k) ?? null; }, delete: async k => void kv.delete(k),
    put: async (k, v, o = {}) => { kv.set(k, v); o.expirationTtl ? ends.set(k, Date.now() + o.expirationTtl * 1000) : ends.delete(k); },
    list: async ({ prefix, limit = 1000, cursor }) => {
      const all = [...kv.keys()].filter(k => k.startsWith(prefix)).sort(), i = Number(cursor || 0), done = i + limit >= all.length;
      return { keys: all.slice(i, i + limit).map(name => ({ name })), list_complete: done, cursor: done ? undefined : String(i + limit) };
    } } };
  globalThis.fetch = async (url, o = {}) => {
    w.out++; const reply = (d, status = 200) => new Response(JSON.stringify(d), { status });
    if (url.includes("discord.com")) {
      if (w.gone.has(url)) return reply({}, 404);
      if (o.method === "POST") {
        const m = { to: url, ...JSON.parse(o.body).embeds[0] };
        if (w.refuse[m.title]) return reply({}, w.refuse[m.title]);
        sent.push(m);
      }
      return reply({});
    }
    if (w.roblox !== 200) return reply({}, w.roblox);
    if (url.endsWith("/universe")) return reply({ universeId: 9 });
    if (url.includes("/virtual-events?")) return reply({ data: w.list });
    if (url.includes("/v1/games?")) return reply({ data: [{ name: "Real Name", playing: 3 }] });
    return reply({}, 500);
  };
  w.call = async (fn, body, path = "") => {
    const waits = [], request = new Request("https://x/api" + path, { method: "POST", headers: { "X-Run-Key": "r", "CF-Connecting-IP": "1.1.1.1" }, body: JSON.stringify(body) });
    const r = await fn({ request, env: w.env, waitUntil: p => waits.push(p) }); await Promise.all(waits);
    return { status: r.status, ...await r.json() };
  };
  w.daily = async () => { hours(24); return w.call(run, {}); };
  w.start = more => w.call(on, { game: 5, name: "Fish", hook: HOOK, ...more });
  w.saved = () => JSON.parse(kv.get(KEY) || "null");
  w.logs = (to = LOG) => sent.filter(m => m.to === to).map(m => m.title);
  return w;
}
const event = (id, title = "Party") => ({ id, title, thumbnails: [{ mediaId: id }], eventTime: { endUtc: new Date(Date.now() + 90 * 864e5).toISOString() } });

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
test("a run that breaks off can be run again: only the missed games are checked", async () => {
  const w = world(); for (const i of [1, 2, 3, 4, 5]) { await w.call(on, { game: 5, name: "Fish", hook: `https://discord.com/api/webhooks/${i}/a` }); hours(24); }
  const first = await w.call(run, {}); assert.equal(first.checked, 3); assert.equal(first.done, false);   // and then the job dies
  const a = await w.call(run, {}), b = await w.call(run, {}, "?cursor=" + a.cursor);
  assert.deepEqual([a.checked, a.skipped, b.checked, b.done], [0, 3, 2, true]);
});
test("daily limits start fresh each day, and still stop the 6th try in one day", async () => {
  const w = world(); w.list = [event(1)]; const go = () => w.call(again, { game: 5, hook: HOOK });
  for (let i = 0; i < 12; i++) { assert.equal((await go()).status, 200); hours(24); }
  for (let i = 0; i < 5; i++) assert.equal((await go()).status, 200);
  assert.equal((await go()).status, 429);
  const v = world(); for (let i = 1; i <= 12; i++) { assert.equal((await v.call(on, { game: 5, hook: `https://discord.com/api/webhooks/${i}/a` })).status, 200); hours(24); }
});
test("after 5 starts today, a log can be added but a 6th game can't start", async () => {
  const w = world(); for (const game of [5, 6, 7, 8, 9]) await w.start({ game });
  assert.equal((await w.start({ log: LOG })).status, 200); assert.match(w.saved().log, /^enc:/);
  assert.equal((await w.start({ game: 10, log: LOG })).status, 429);
  assert.equal((await w.start({ hook: "https://discord.com/api/webhooks/111/wrong", log: LOG2 })).status, 429);
});
test("events Discord won't accept are skipped, busy ones are kept for later", async () => {
  const w = world(); await w.start({ log: LOG }); hours(24);
  w.list = [event(1, "A"), event(2, "B"), event(3, "C"), event(4, "D")]; w.refuse = { A: 400, B: 400, C: 503 };
  await w.daily(); await w.daily(); assert.ok(w.sent.some(m => m.title === "D")); assert.ok(!w.saved().seen.includes("3"));
  w.refuse = {}; await w.daily(); assert.deepEqual(w.sent.filter(m => "ABC".includes(m.title)).map(m => m.title), ["C"]);
});
test("a link with only a number gets the game's real name, old ones too", async () => {
  const w = world(); const r = await w.start({ name: "Roblox game" });
  assert.equal(r.name, "Real Name"); assert.equal(w.saved().name, "Real Name"); assert.match(w.sent[0].title, /Real Name/);
  const s = w.saved(); s.name = "Roblox game"; w.kv.set(KEY, JSON.stringify(s)); w.list = [event(1)];
  await w.daily(); assert.match(w.sent.at(-1).author.name, /Real Name/); assert.equal(w.saved().name, "Real Name");
});
test("one part of the daily run stays under Cloudflare's 50 outside requests", async () => {
  const w = world(); for (const i of [1, 2, 3]) await w.call(on, { game: 5, hook: `https://discord.com/api/webhooks/${i}/a`, log: `https://discord.com/api/webhooks/9${i}/b` });
  for (const [k, v] of w.kv) if (k.startsWith("sub:")) { const s = JSON.parse(v); delete s.uni; s.on = s.last = new Date(Date.now() - 31 * 864e5).toISOString(); w.kv.set(k, JSON.stringify(s)); }
  w.list = [event(1, "A"), event(2, "B"), event(3, "C"), event(4, "D")]; w.refuse = { A: 503, B: 503, C: 503 }; w.out = 0;
  await w.daily(); assert.ok(w.out <= 50, "used " + w.out);
});
