# Changelog

Every change, newest first. Layout: [Keep a Changelog](https://keepachangelog.com). Each version is also on the [Releases](https://github.com/Ginger-Hermit/Roblox-Game-Events-/releases) page.

Updates up to 1.0.42 have no version number, so they are grouped by day.

## [1.0.56] - 2027-01-01 · [code](https://github.com/Ginger-Hermit/Roblox-Game-Events-/compare/v1.0.55...v1.0.56)

### Fixed

- **Tougher against breaks** · Stop always stays stopped, events can't post twice when storage is full, and the page says exactly which link is wrong.

## [1.0.55] - 2027-01-01 · [code](https://github.com/Ginger-Hermit/Roblox-Game-Events-/compare/v1.0.54...v1.0.55)

### Changed

- **Tidier Home page** · Start is easier to find, Stop asks first, and Post again, Stop and the log channel are in More options. Send a test is gone, as Start already posts straight away.

## [1.0.54] - 2027-01-01 · [code](https://github.com/Ginger-Hermit/Roblox-Game-Events-/compare/v1.0.53...v1.0.54)

### Fixed

- **Bug fixes** · A broken daily check can be run again without missing games, daily limits reset every day, and links with only a number show the game's real name.

## [1.0.53] - 2027-01-01 · [code](https://github.com/Ginger-Hermit/Roblox-Game-Events-/compare/v1.0.52...v1.0.53)

### Added

- **Log channel for everyone** · Anyone can add a log channel that says when their own game starts, stops or has a problem. It replaces the site owner's log.

## [1.0.52] - 2027-01-01 · [code](https://github.com/Ginger-Hermit/Roblox-Game-Events-/compare/v1.0.51...v1.0.52)

### Added

- **Share links work** · You can paste a Roblox share link as the game link. Our helper looks up the game.

## [1.0.51] - 2026-12-31 · [code](https://github.com/Ginger-Hermit/Roblox-Game-Events-/compare/v1.0.50...v1.0.51)

### Added

- **Log channel** · The site owner can link a private Discord log channel for starts, stops, errors and daily totals. It never gets webhooks or IP addresses.

## [1.0.50] - 2026-12-31 · [code](https://github.com/Ginger-Hermit/Roblox-Game-Events-/compare/v1.0.49...v1.0.50)

### Fixed

- **Popular games post again** · Popular games now post their current events. Error text is easier to read, and busy Discord gets the right advice.

## [1.0.49] - 2026-12-31 · [code](https://github.com/Ginger-Hermit/Roblox-Game-Events-/compare/v1.0.48...v1.0.49)

### Fixed

- **Bug fixes** · Busy games no longer miss events, Remember only keeps links that work, and the Privacy page is corrected.

## [1.0.48] - 2026-12-15 · [code](https://github.com/Ginger-Hermit/Roblox-Game-Events-/compare/v1.0.47...v1.0.48)

### Added

- **Tip me tab** · A Tip me tab links to my Ko-fi page.

## [1.0.47] - 2026-11-15 · [code](https://github.com/Ginger-Hermit/Roblox-Game-Events-/compare/v1.0.46...v1.0.47)

### Added

- **Google check file** · Lets Google confirm the site is ours

## [1.0.46] - 2026-11-15 · [code](https://github.com/Ginger-Hermit/Roblox-Game-Events-/compare/v1.0.45...v1.0.46)

### Fixed

- **Test posts work with every Discord link** · Send a test now works with ptb, canary and discordapp webhook links. The bug report no longer names the wrong game.

## [1.0.45] - 2026-11-15 · [code](https://github.com/Ginger-Hermit/Roblox-Game-Events-/compare/v1.0.44...v1.0.45)

### Changed

- **More event info** · Event posts show the full description and players online

## [1.0.44] - 2026-11-15 · [code](https://github.com/Ginger-Hermit/Roblox-Game-Events-/compare/v1.0.43...v1.0.44)

### Changed

- **Repost new photos** · Events post again when their photo changes

## [1.0.43] - 2026-11-15 · [code](https://github.com/Ginger-Hermit/Roblox-Game-Events-/compare/v1.0.42...v1.0.43)

### Added

- **Post again** · Re-send the game's current events to your channel

## 2026-11-14

### Added

- **TDLR box** · A short TDLR box at the top
- **Help link to guide** · Need help opens the setup guide
- **Clearer buttons** · Send a test and Stop
- **Simpler home page** · Fewer boxes, plain steps and one Start button
- **New heading** · Clearer heading on Home

### Changed

- **Clearer risks** · Shorter risks plus links to the rules
- **Safer key check** · Tighter security

### Fixed

- **Quiet updates** · Small fixes no longer show an Updated banner

### Removed

- **No Updated banner** · The Updated banner is gone

<details>
<summary><b>2026-11-13</b> · 34 updates</summary>

### Added

- **What's new line** · After an update, the top of the page says what changed
- **Post again button** · Repost the game's current events any time
- **Colour themes** · Pick a colour for buttons and links
- **Real risks** · Plain list of the actual risks of using it
- **Turn on button** · Anyone can switch on daily event posts with one tap, no GitHub needed.
- **Saved channels** · Webhooks are saved as their own list, so one channel can be used for many games.
- **Remember your games** · Save games and webhooks on your phone and pick them from a list.
- **Post button** · Post a card for your game to Discord straight from the page.
- **Stay safe, Privacy and Legal** · Safety, privacy and legal info, like Fishing Cat Data.
- **First numbered version** · The site now has a version number, and tells you when a newer one is ready.
- **Home, tabs and settings** · A new look matching Fishing Cat Data, with setup on the home page.
- **First release** · The bot checks a Roblox game once a day and posts new events to Discord.
- **Discord posts link to the event** · Tapping a Discord post opens that event's own Roblox page.

### Changed

- **Spam limit** · Max 5 Turn ons per visitor a day, and odd game numbers are refused.
- **Webhooks always encrypted** · Turn on is blocked if the encryption key is missing, so webhooks are never saved unencrypted.
- **30-day note** · The page says it turns off after 30 days with no posts.
- **Safety page wording** · Safety page no longer names the host.
- **Safer Turn off** · Only the person with the full webhook can turn off or repost alerts.
- **Old bot off** · Only the website posts now, so no double posts
- **Guide updated** · The GitHub guide now matches the website setup
- **Current events on turn on** · Turn on now posts the game's current events too
- **Locked daily run** · Only GitHub can start the daily run
- **No repeat posts** · Tapping Turn on again no longer reposts
- **Scrambled webhooks** · Webhooks are scrambled in storage
- **Discord-style preview** · Preview now looks like a real Discord post
- **Risks link** · Risks are linked right under Turn on
- **Tidier posts** · Posts now list start, end, countdown, type, interested players and a Play link, with the game icon
- **Full disclaimer back** · Restored the full professional disclaimer.
- **Shorter disclaimer** · Disclaimer cut to short lines.
- **Proper disclaimer** · The Legal section is now a proper disclaimer.

### Fixed

- **Safety fixes** · Older follows aren't wrongly deleted; the daily run needs its key.

### Removed

- **Tidy up** · Removed unused code
- **Auto-delete quiet webhooks** · A webhook with no posts for 30 days is deleted by itself.
- **Up-to-date wording** · Removed old GitHub secret steps

</details>

