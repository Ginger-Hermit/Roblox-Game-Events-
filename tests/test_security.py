# Security guard: red cross if any of these safety rules is undone.
import pathlib, re, sys
R = pathlib.Path(__file__).resolve().parent.parent
f = lambda p: (R / p).read_text()
checks = {
    "Turn on needs HOOK_KEY": "!env.HOOK_KEY" in f("functions/api/turn-on.js"),
    "Daily run needs RUN_KEY": "!env.RUN_KEY ||" in f("functions/api/run.js"),
    "Webhooks encrypted (AES-GCM)": "AES-GCM" in f("functions/api/_lib.js"),
    "Logs hide webhook links": "[webhook hidden]" in f("functions/api/_lib.js"),
    "Log links encrypted too": (sets := re.findall(r"\.log = (.*?);", f("functions/api/turn-on.js"))) and set(sets) == {"await lock(log, env)"},
    "Changing a log needs the full webhook": "adding = log && saved && await owns(saved, hook, env)" in f("functions/api/turn-on.js") and "if (!adding) return" in f("functions/api/turn-on.js"),
    "The daily check never writes what a person saved (or Stop could be undone)": "SUBS.put(key" not in f("functions/api/run.js") and "SUBS.put(stateKey(key)" in f("functions/api/run.js"),
    "Other websites are turned away": "from !== new URL(ctx.request.url).origin" in f("functions/api/_middleware.js"),
    "Posts can't ping anyone": "allowed_mentions: { parse: [] }" in f("functions/api/_lib.js"),
    "Strict page safety rules": all(x in f("site/_headers") for x in
        ["default-src 'none'", "script-src 'self'", "frame-ancestors 'none'", "nosniff"]),
    "No inline scripts": all("<script>" not in p.read_text() for p in (R / "site").glob("*.html")),
}
bad = [k for k, ok in checks.items() if not ok]
for k in bad: print("FAIL:", k)
sys.exit(1 if bad else print("security ok"))
