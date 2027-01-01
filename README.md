<div align="center">

# Roblox Game Events

**Any Roblox game's events, posted to your Discord.**

[![Live](https://img.shields.io/badge/live-roblox--game--events.pages.dev-2ea44f)](https://roblox-game-events.pages.dev)
![Free](https://img.shields.io/badge/price-free-blue)
![No login](https://img.shields.io/badge/login-none-purple)
![Works on phone](https://img.shields.io/badge/phone-yes-orange)

[**Open the site**](https://roblox-game-events.pages.dev) · [Stay safe](https://roblox-game-events.pages.dev/safety.html) · [How it compares](developer/COMPARISON.md)

<img src="images/home.png" alt="The Roblox Game Events home page" width="300">

</div>

**Jump to:** [Set up](#set-up) · [Buttons](#buttons) · [How it works](#how-it-works) · [Good to know](#good-to-know) · [Privacy](#privacy)

## Set up
> [!TIP]
> **2 minutes, works on a phone**
> 1. In Discord: channel settings → **Integrations** → **Webhooks** → **New Webhook** → **Copy Webhook URL**.
> 2. Open [roblox-game-events.pages.dev](https://roblox-game-events.pages.dev).
> 3. Paste the game link (a Roblox share link works too) and the webhook.
> 4. Tap **Start**. It posts "Now following" plus the events running now.

**Want a log?** Make a webhook in a second channel, paste it under **More options** → **Log channel**, then tap **Start**. It tells you when that game starts, stops or has a problem.

Stuck? The [step-by-step guide](https://github.com/Ginger-Hermit/Roblox-Game-Events-/wiki/Setup) has every tap.

## Buttons
| Button | What it does |
|---|---|
| **Start** | Follows the game. New events post once a day. |
| **Stop** (in More options) | Asks first, then stops posts and deletes the game and webhook from the helper. |
| **Post again** (in More options) | Reposts the current events (up to 5 times a day). |
| **Log channel** (in More options) | Optional. Messages about this game only: started, stopped or a problem. |
| **Remember on this device** | Keeps the game and webhook in your browser, so you can pick them from a list. |

## How it works
```mermaid
flowchart LR
  A[Game link + webhook] --> B[Helper saves it]
  B --> C[Daily check of Roblox's public events]
  C --> D{New event?}
  D -- yes --> E[Post to your Discord]
  D -- no --> F[Nothing posted]
```

## Good to know
> [!NOTE]
> - **No spam:** each event posts once (again only if its photo changes), at most 3 a day per game.
> - **Limit:** one channel can follow up to 5 games.
> - **Depends on Roblox:** uses its public events list. If Roblox changes it, posts stop.

> [!WARNING]
> - **Keep your webhook secret.** Anyone with it can post in your channel.
> - **Start saves your game and webhook** on the helper so it can post. [Read the risks](https://roblox-game-events.pages.dev/safety.html#risk).

## Privacy
> [!NOTE]
> - **Saved on the helper (only after Start):** the game, your webhook, your log channel's webhook if you add one, the start date and which events it has seen, so it can post. **Stop** deletes them. Webhooks idle for 30 days are deleted automatically.
> - **Saved on your device only:** theme, text size, and any games and webhooks you choose to remember. Delete them in Settings.
> - **Kept for up to 24 hours:** your IP address and a count of your tries, to stop spam.
> - **Log channel (optional):** only gets messages about your own game: started, stopped or a problem.
> - Nothing else is collected. More on the [Stay safe](https://roblox-game-events.pages.dev/safety.html) page.

## Licence
All rights reserved. See [LICENSE](LICENSE).
