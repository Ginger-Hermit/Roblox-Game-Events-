# Rules for Claude: Roblox Game Events

> [!IMPORTANT]
> Read this and the status at the start of every chat. Never ask Ginger for a handoff. Ginger's personal rules (short and blunt, mockup first, bug report first) apply too; not repeated here.

A failed Check opens an issue called "Check failed". Only look when Ginger says, or one open issue by that name exists. Fix it, then close it.

@STATUS.md

## Map
- Site: `site/` (Home = setup, GitHub, Settings, Safety), one stylesheet `site/home.css`.
- Helper: `functions/api/` (Cloudflare Pages Functions, KV `SUBS`): turn-on, turn-off, turn-again (Post again), run (daily, called by `.github/workflows/events.yml`).
- Live: roblox-game-events.pages.dev. Pushing to `main` goes live straight away; a red cross on Check = something broke.

## Every change to the site
1. `git pull`. grep the exact spot, read only those lines. All edits in one script.
2. Add `--quiet` to release.py when nothing visible changes (no Updated banner). Run `python3 tools/release.py --title ... --tag New|Changed|Fixed|Removed --meaning ... --see ... --change ...` once. It does version, CHANGELOG, patch note, STATUS and tests. Never by hand. Tag and GitHub Release are automatic (`release.yml`).
3. Commit, push to `main` (goes live). Don't wait for tests.

## Rules
- No inline styles or scripts (blocked by security rules).
- Look matches Fishing Cat Data: one card, tabs, coloured side bars. No emojis. Check light, dark, big text.
- Casual words, short buttons, no jargon on screen.
- Never ask for keys or webhooks in chat. Nothing is saved on the page.
- Change only what's asked.
- After every code change: review the diff for security flaws (keys, permission checks, pings, user input) and breaking flaws (crashes, double posts, Discord or Cloudflare limits, old saved data). Fix what you find; report in one line.

## Discord bot
- Never post the same event twice: save what was posted right after each post.
- Max 3 posts a day per channel.
- The daily job (`events.yml`) must go red when the helper fails.

## Saving tokens
- Rules/docs-only edits: skip release.py, just commit and push.
