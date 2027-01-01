# Rules for Claude: Roblox Game Events

> [!IMPORTANT]
> Read this and the status at the start of every chat. Never ask Ginger for a handoff.

A failed Check opens an issue called "Check failed". Only look when Ginger says, or one open issue by that name exists. Fix it, then close it.

@STATUS.md

## Chat
- Short and blunt: very short bullets, at most about 8. One line per finding, details only if asked. One short question at the end.
- Mockup first for anything new on screen. Settle it in words, then draw one screen.
- Bugs: ask for the exact message or a screenshot first. Don't guess.

## Map
- Site: `site/` (Home = setup, GitHub, Settings), one stylesheet `site/home.css`.
- Helper: `functions/api/` (Cloudflare Pages Functions, KV `SUBS`): turn-on (Start), turn-off (Stop), turn-again (Post again), share (game name and picture look-up), run (daily, called by `.github/workflows/events.yml`). Shared code: `_lib.js`. Errors and other websites: `_middleware.js`.
- Saved in KV: `sub:` is what the person chose (only Start and Stop write it), `state:` is what the daily check remembers.
- Live: roblox-game-events.pages.dev. Pushing to `main` goes live straight away; a red cross on Check = something broke.

## Every change to the site
1. `git pull`. grep the exact spot, read only those lines. All edits in one script.
2. Add `--quiet` to release.py when nothing visible changes (no Updated banner). Run `python3 tools/release.py --title ... --tag New|Changed|Fixed|Removed --meaning ... --see ... --change ...` once. It does version, CHANGELOG, patch note, STATUS and the site test. Never by hand. Tag and GitHub Release are automatic (`release.yml`).
3. Before pushing, run the two tests it doesn't: `python3 tests/test_security.py` and `node --test tests/test_helper.mjs`. A push is live before GitHub's Check finishes.
4. Commit, push. Don't wait for GitHub.

## Rules
- No inline styles or scripts (blocked by security rules).
- Look matches Fishing Cat Data: one card, tabs, coloured side bars. No emojis. Check light, dark, big text.
- Casual words, short buttons, no jargon on screen.
- Never ask for keys or webhooks in chat. The page keeps only look settings, plus games and webhook links if someone ticks Remember (in their browser).
- One script, one round of tests, one push per request. Change only what's asked.

## Saving tokens
- Search once, with grep, then read only those lines. Never print whole files or long logs; show only test totals and failures.
- Don't re-read your edits or repeat a test that passed. No agents or deep research unless asked. Ask before big jobs.
- Rules/docs-only edits: skip release.py, just commit and push.
- Wording or colour jobs: a cheaper model is fine; say so.
- Long jobs stay in this chat. If it's long or full of pictures, say once that a new chat is cheaper.
