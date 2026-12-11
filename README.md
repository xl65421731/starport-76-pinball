# Starport 76 Pinball

An original single-screen pinball table for the desktop browser. All files
are local; the page loads nothing from the network. Keyboard and mouse.

## Run

Serve the game directory with any static file server and open index.html:

    node serve.ts            # from the kit starter layout, port 8080

or any equivalent (`python3 -m http.server --directory game 8080`).

## How it plays

- Left flipper: `Z` or `Left arrow`; right flipper: `/` or `Right arrow`.
- Launch: hold `Space` to charge the plunger, release to fire.
- Nudge: `X` (limited to 3 nudges per ball, then TILT drains the ball).
- 3 balls per game. Bank clear opens the multiplier, a fresh ball resets it.

## Scoring rules (reproducible)

| Event | Base points | Multiplied? |
|---|---|---|
| Bumper | 100 | yes |
| Slingshot | 50 | yes |
| Target lamp (first hit of a bank lamp) | 500 | yes |
| Loop ramp (right rail) | 1000 | yes |
| Multiplier | x1 up to x5 | - |

Multiplier: clearing all six bank lamps (three rows: 3 upper, 2 middle,
1 lower) raises the multiplier by one, capped at x5. The chain window is
30 seconds of game time without a bank-clear; after it lapses the
multiplier resets to x1. Ball drains end the chain.

Multi-ball: each bank clear (while single-ball) launches a second ball
from the plunger lane for 30 seconds (config MULTIBALL_DURATION). During
multi-ball a drained ball does not cost a life; when the timer ends the
table returns to single ball.

Lock lane: the far end of the left plunger lane (config LOCK_SCORE,
5000) pays a lock bonus scaled by the multiplier.

## Physics parameters (reproducible)

All numbers live in `game/src/config.js` and are the single source of truth.

- Playfield: 1280x720 canvas, playfield box left 140, right 1140, top 40, bottom 690.
- Gravity: 1800 px/s^2 downward.
- Integration: fixed substep 1/240 s, at most 8 substeps per animation frame.
- Ball: radius 11 px, point mass.
- Restitution: walls 0.55, bumpers 1.15 (active, adds energy), flippers 0.75.
- Tangential damping: 0.995 per substep.
- Bumper kick: 460 px/s impulse along the contact normal.
- Flipper restitution: 0.85 (tuned 12-10 for livelier saves).
- Flippers: length 92 px, rest -32 degrees, up 24 degrees, swing 1600 deg/s;
  contact-point surface velocity is transferred to the ball (momentum pass).
- Plunger: charge up to 0.55 s, launch speed 1500 px/s at full charge.
- Nudge: 260 px/s random kick, 3 per ball before TILT.

Collision resolution is circle-vs-segment (closest point, positional
correction along the surface normal, impulse with restitution) and
circle-vs-circle for bumpers, in `game/src/world.js`.

## Run
Open `game/index.html` directly (file://, double-click works) or serve the repo folder and open it. All assets are local; no network needed.
