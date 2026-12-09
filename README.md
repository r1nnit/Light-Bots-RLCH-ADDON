# Light Bots — an RLC Hub Addon Manager addon

By **r1nnit** · for RL Career Hub 0.2.0-beta.35 and later · manager and player careers · MIT license

For **slower PCs** (8 GB of RAM, an older CPU) where the career bots fall behind the game and play badly or hardly at all.

## Why bots fall behind

RLBot sends every bot the game state up to 120 times a second, and to most bots a ball prediction of about 120 KB up to
120 times a second as well. A fast PC keeps up. On a slow one the bots can't read it all, RLBot's queue to them fills
(*"outbound message queue is full ... messages missed"* in the match log, with lots of *"Partial read"* lines), and the
bots play on an old picture of the game: late, or not at all.

## What it does

Every bot car runs through a small, fast pass-through (`lite.py`, run with the game's own Python) that reads everything
RLBot sends as fast as it comes, so RLBot's queue never fills, and passes it on to the bot:

- **Newest game state only:** when a bot is still busy with an earlier game state, it isn't given the backlog, just the
  newest one, so it always acts on the game as it is now.
- **Fewer ball predictions:** 30 a second by default (60, or all of them, in the Setup tab), the newest each time.
  Bots look the ball up by game time, so 30 a second is plenty.
- **One game state at a time:** a bot that answers every game state gets the next one once it has answered (at most
  50 ms later), so game states can't pile up out of sight in the network buffer.
- Everything else goes through whole and in order, and everything the bots send reaches RLBot untouched.
- The bots themselves, their strength and the game's own relay are not changed. Training drills and free play are left alone.

## Settings

Setup tab → **Light bots** → *Ball predictions sent to each bot*: **30 a second** (default) / 60 a second / All.
Applies from the next match you launch.

## Checking it (and reporting a problem)
The log is `rl-career-hub (AppData)\rlbot\light-bots\light-bots.log`. For each match it has:
- **A PC line:** CPU threads and memory as the match starts.
- **Every minute, per bot:** inputs a second (a bot that keeps up sends about 120); **replies**, how long the bot takes to think about a game state (average, 95% within, slowest; one Rocket League tick is 8.3 ms); the longest a game state waited to reach the bot; and how many game states were skipped (the newest sent instead).
- **At the end, per bot, a verdict:** `kept up`; `kept up, but N% of game states arrived together...` (the PC was busy, not the bot); or `BEHIND: the bot needs longer than a tick to think...`, which means that bot is too heavy for the PC.

Asking for help? Send the log (and your CPU and RAM) after a match.

## How it works

Before each career match the addon copies the game's match file and each bot's settings file into
`rl-career-hub (AppData)\rlbot\light-bots`, with one change per bot: RLBot starts `lite.py`, which starts the bot exactly
as before. The game's own files are never changed. If a car can't be set up, it's left as the game made it.

It can't fix Rocket League itself running slowly (a low frame rate) or the game being slow to start.

## Needs

- [RLC Hub Addon Manager](https://github.com/Dizuyte/RLC-Hub-Addon-Manager), BakkesMod and the game's career plugin (as for playing career games).

## Changes

- **1.1.1**: timings use Windows' precise clock (they were rounded to 15.6 ms, so every bot looked behind, and "60 a second" ball predictions only reached about 30); log lines from different bots no longer get mixed up.
- **1.1.0**: per-bot diagnostics in the log (reply times, inputs a second, waits, a verdict per bot); a bot that
  answers every game state now gets the next one only once it has answered, so old game states can't pile up in the
  network buffer.
- **1.0.0**: first release.

## Install

1. Download this repository (green **Code** button > **Download ZIP**) or the latest release.
2. Put the `light-bots` folder in `Documents\RLC Hub Addon Manager\addons`.
3. Restart RLC Hub Addon Manager, then turn **Light Bots** on when you create a career (or add it from the Setup tab).

## Update from an older version

1. Close RLC Hub Addon Manager.
2. In `Documents\RLC Hub Addon Manager\addons`, delete the old `light-bots` folder.
3. Put the new `light-bots` folder from the release zip in its place.
4. Start RLC Hub Addon Manager again. Your settings and saves are kept.

## License

MIT — see [LICENSE](LICENSE). Not affiliated with RL Career Hub, Psyonix or Epic Games.
