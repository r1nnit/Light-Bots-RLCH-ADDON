Light Bots - an RLC Hub Addon Manager addon
By r1nnit - for RL Career Hub 0.2.0-beta.35 and later - manager and player careers - MIT license

For slower PCs (8 GB of RAM, an older CPU) where the bots fall behind the game and play badly or hardly at all.

Why bots fall behind
- RLBot sends every bot the game state up to 120 times a second, and to most bots a ball prediction of about
  120 KB up to 120 times a second as well. A fast PC keeps up; on a slow one the bots can't read it all, RLBot's
  queue to them fills ("outbound message queue is full ... messages missed" in the match log, with lots of
  "Partial read" lines), and the bots end up playing on an old picture of the game: late, or not at all.

What this does
- Every bot car runs through a small, fast pass-through (lite.py, run with the game's own Python) that reads
  everything RLBot sends as fast as it comes, so RLBot's queue never fills, and passes it on to the bot:
  - when the bot is still busy with an earlier game state, it isn't given the backlog: only the newest one, so it
    always acts on the game as it is now;
  - ball predictions are sent 30 a second by default (60, or all of them, in the Setup tab), the newest each time.
    Bots look the ball up by game time, so 30 a second is plenty.
- Everything else goes through whole and in order, and everything the bots send goes to RLBot untouched.
- The bots themselves, their strength, their delays and the game's own relay are not changed.

Settings
- Setup tab, "Light bots": ball predictions sent to each bot: 30 a second (default) / 60 a second / All.
  Applies from the next match you launch.

Checking it
- Each match writes, per bot, how many game states were skipped as stale and how many ball predictions were sent,
  to rl-career-hub (AppData)\rlbot\light-bots\light-bots.log (and a line each minute a bot was behind).
- In the game's own diagnostics, the "outbound message queue is full" warnings should be gone.

How it works
- Before each career match, the addon copies the game's match file (rlbot_match.json) and each bot's settings file
  (.toml) into rl-career-hub (AppData)\rlbot\light-bots, with one change per bot: RLBot starts lite.py, which
  starts the bot exactly as before. The game's own files are never changed.
- If anything about a car can't be set up, that car is left as the game made it and the match starts as usual.
  Training drills and free play are left alone.

What it can't fix
- Rocket League itself running slowly (low frame rate), or the game taking long to start, close or attach
  BakkesMod. Those are the game and the PC.

Install
Put the "light-bots" folder in Documents\RLC Hub Addon Manager\addons, restart RLC Hub Addon Manager, then turn
"Light Bots" on when you create a career (or add it to a running career from the Setup tab).
