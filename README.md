# Coin-Op Carnage

A 90s pixel-art arcade lobby for four browser party games. Walk up to a machine to play it:

| Machine | Game | Modes |
| --- | --- | --- |
| Air hockey table | **Puck Panic**: two robots play air hockey while you stand on the table | Last One Standing, Survival |
| Pool table | **Rack Attack**: two robots play 8-ball while you dodge on the felt | Battle Royale, Survival |
| Green cabinet | **Slither Slaughter**: hungry snakes, and friends you can shove into them | Battle Royale, Survival, Snake Boss |
| Purple cabinet | **Tetromino Mayhem**: falling blocks, flying limbs | Battle Royale, Survival, Block Boss |

Three spots (two on the wall, one on the floor) are left open for new games.

**Play:** https://gooberguy811-del.github.io/coin-carnage/

## Features

- **Parties.** Press **PARTY**, start one and share the 5-character code. When the host picks a machine, everyone in the party is taken to it and lands in the same game lobby. When the host walks back to the arcade, the party comes back too.
- **Player card.** Set your name and shirt colour once at the token machine (or the P1 button). Every game uses it.
- **Every game works solo, two players on one keyboard, or online** (up to 8 players).
- Attract-mode demos on every machine, keyboard and gamepad support, phone layout with touch controls.

Online play in this version connects players directly over the internet with [PeerJS](https://peerjs.com) (WebRTC). No accounts needed. Some school or work networks block these connections; a phone hotspot usually works.

## Files

| File | What it is |
| --- | --- |
| `index.html` | The playable arcade: everything in one file (built, don't edit by hand) |
| `arcade.html` | Source of the arcade lobby. Also runs as a claude.ai artifact, where online play uses claude.ai rooms |
| `standalone-net.js` | The online layer for the standalone build: claude.ai's room interface implemented over PeerJS |
| `games/*.html` | The four games, each with a small bridge that lets it use the arcade's online connection |
| `build-standalone.py` | Builds `index.html` from the files above |

After changing `arcade.html`, `standalone-net.js` or a game, rebuild:

```bash
python3 build-standalone.py
```

## Changelog and Discord

Every update gets an entry at the top of [`CHANGELOG.md`](CHANGELOG.md). When a change to that file reaches `main`, a GitHub Action posts the newest entry to the Discord updates channel.

The Discord webhook URL is a secret, so it lives in the repository secret `DISCORD_WEBHOOK` (Settings → Secrets and variables → Actions), never in the code. Until that secret is set, the action just skips posting.

## Adding a game

1. Put the game's HTML in `games/`, with the same bridge script the other games have right after `<body>`.
2. Add it to `GAMES` in `arcade.html`, and put its id in a free spot in `SPOTS`.
3. Add it to the `GAMES` list in `build-standalone.py` and rebuild.
