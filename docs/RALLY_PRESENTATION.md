# Rally presentation

Status: prototype (2026-11-03). One complete rally is staged as a short sequence on the court:
read, commit, response, decisive moment, tally, result. Every beat is built from engine data that already exists.
No engine, card, energy, AI, Momentum or format rule changed.

## 1. Audit – why committing a card felt disconnected

### The flow in code

| Step | Code | What the player sees today |
|---|---|---|
| Read | `startRally` deals the plan (`rally.plan`) | Plan poster, dashed rival flight, threat number |
| Commit | `playCard` → `applyEffect` changes `pressure`, `guard`, `positions`, `receiver`, statuses | The card flies to the "Committed" strip, a "−N" energy print, floating callouts ("+3 Pressure") |
| Response | `endRally` → `drawResponse` picks the actual shot (seeded), `withRivalShot` makes it the intent | A black band across the court: "They stick to it" / "Switch – Lob" |
| Resolution | `resolveRally`: total = base + modifiers + roll (0–3) per side, higher wins | 1.0 s ball flight, then the "Point"/"Lost" stamp |
| Result | `RallyResult`: totals, `factors`, `decidedByLuck`, `response`, `cause`, `summary`, `explanation` | "Point lost 4 – 11", cause chip, explanation sentence in the action area |

### What the engine does *not* have

- **No shot-by-shot rally.** A rally is one comparison: the rivals' shot (threat + their modifiers + roll) against
  your committed cards (pressure + your modifiers + roll). There is no sequence of exchanges, no ball position, no
  "who hit last". The presentation must not invent a long rally with shots that never existed.
- **No per-card result.** Cards change the board when played. Only answer effects are resolved later, against the
  actual shot. The result knows factors by label ("Card pressure", "Your guard", "Bandeja answers"), not which card
  made which part of the pressure.

### Why it felt like "pick modifiers, receive a verdict"

1. **Cards end as numbers.** Pressure and Guard only move the HUD numbers. On court, a committed card is a thumbnail
   in the corner. Only Move effects (Globo, Wall Rebound, Transición) visibly change the court.
2. **The replay shows only the rival.** The 1.0 s flight is always the rival shot. The home reply is a generic arc to a
   point picked from the rally number. It ignores which card you played. Your Bandeja and your Por Tres look the
   same.
3. **The reaction band covers the court** for most of the flight, so the ball is hidden behind the verdict.
4. **The verdict comes first.** At End Rally the HUD meter jumps straight to the final totals and "Won/Lost" while the
   replay is still playing. The animation then only illustrates a result you already read.
5. **The "why" is a sentence after the fact.** The factors that decided the point (your guard absorbing 3, the
   Bandeja answering the lob, the rival's power) are all in `RallyResult.factors`. They appear only as one sentence in
   the action area, never next to the cards that caused them.
6. **Answers and reads are invisible at the moment they matter.** A card that reads the lob looks the same whether the
   read paid off or not.

## 2. Design – one rally as a sequence

| # | Beat | What is shown | Driven by |
|---|---|---|---|
| 1 | **Read** | The court at the start of the rally: both teams in the zones they started in, the plan arrow and the hitter. Ticker: rally no., stakes, zones | `commits[0].from.positions` (or the board at End Rally when nothing was played), `before.rally.plan`, `before.rally.stakes` |
| 2 | **Commit** × card | Each card in play order: its name stamped on court at your receiver, then what it actually did: players slide (Move), a green guard arc (Guard), a blue charge (+Pressure), a dashed "reads the lob" tag (Answer), the receiver ring jumping to the partner (¡Mía!), marks on the rivals (Exposed, Fatigue) | `CommitStep`: the diff of the engine state before/after each `playCard` call, plus the engine's own callouts |
| 3 | **Response** | Ticker: "They stick to it" or "Switch → Lob" with the read. A struck plan arrow when they switch. The actual hitter strikes; the ball flies the actual shot's shape | `result.response` (`switched`, `actualName`, `hitter`, `reads`), `after.rally.intent.move` (shot kind, target zone) |
| 4 | **Decisive moment** | Won: guard and answer tags flash (✓ / ✗), your receiver meets the ball, your **finishing card's stroke** flies into the rival court. Lost: the ball beats your receiver to the back glass, guard cracks, missed reads are crossed out. Won without cards: the rivals put it in the net. A "Bounce" tag when the rolls flipped it | `result.winner`, `result.factors` (answers / reads it / your guard), `result.decidedByLuck`, `before.rally.played` (finisher = last card with a stroke; the engine's summary also names the last card), `after.rally.receiver` |
| 5 | **Tally** | A scorecard: your column (one row per card's pressure, then the biggest other factors, your roll) against theirs (shot threat, guard, the biggest factors, their roll), counting up to the totals | `result.factors`, `result.home/away` (`pressure`, `variance`, `total`), `CommitStep.pressure` per card |
| 6 | **Result** | The rubber stamp "Point" / "Lost" with the cause chip (Answered, Read, Bounce, Commitment, Saved) and the cause line | `result.winner`, `result.cause` |

Nothing in the sequence is chosen at random by the UI. The shapes are the only presentation data: the rival shots use
`SHOT_SHAPE`, and the home strokes use `features/rally/strokes.ts` (one stroke per card that is a shot).

## 3. Architecture

```
store.play(uid) ──► commitStep(before, after)  ──► store.commits[]      (UI-only record, engine untouched)
store.endRally() ─► replay { before, after, result, commits }
                         │
                         ▼
       buildRallyScript(replay, timing)   pure: beats with start/duration and their data
                         │
       useRallyPlayback (CourtStage) ── timers ──► playback store { script, index, done }
            │                 │                      │                │
       Court (SVG layer)   RallyTheater (HTML)   ClashMeter        sfx
       positions, ball,    ticker, tally,        hides totals      hits and point
       guard, tags         stamp, Skip           until the tally   sounds on the beats
```

| Piece | File |
|---|---|
| Diff of one card play | `src/features/rally/commitStep.ts` |
| Home strokes per card | `src/features/rally/strokes.ts` |
| Beat list (pure, tested) | `src/features/rally/rallyScript.ts` |
| Clock and skip | `src/features/rally/playback.ts` |
| On-court layer (SVG, same projection as the court) | `src/features/rally/RallyCourtLayer.tsx` |
| Ticker, tally, stamp, Skip | `src/features/rally/RallyTheater.tsx` |

The engine is called exactly as before. The store adds two things, a list of commit steps and an `after` reference
on the replay. Neither feeds back into any engine call.

## 4. Skip, speed and fallbacks

**Skip and speed**

- **Skip:** tap or click the court, press the **Skip ›** button, or press Space, Enter, E or Esc during the
  playback. The board jumps to the resolved rally, and the next key deals the next rally as before.
- **Speed:**
  - Settings → Rally replay **Fast** halves every beat.
  - Settings → Rally playback **Quick** brings back the previous 1.5 s replay (band and stamp), with no sequence.
- **Reduced motion** (`prefers-reduced-motion`): the beats stay, because they carry information, but they are cut
  rather than animated. Players and the ball appear at each beat's end position, there are no jolts, and the beats
  are shorter.

**When an event has nothing to show:**

| Case | What happens |
|---|---|
| No card played | The commit beats are skipped. The decisive moment shows the ball passing ("Let it go") and the stamp shows "Saved". |
| A card has no visible effect (draw, energy, focus) | Its commit beat still stamps the name and shows the engine's callout text ("Draw 1"). |
| The finishing card has no stroke (tactics) | The latest card that has a stroke is used. Without one, a plain return labelled with no card name. |
| Commit steps missing (e.g. a replay built without them) | The script falls back to `before.rally.played` with no per-card deltas. The tally then shows "Card pressure" as one row. |
| The tally rows don't add up to the clamped total (a side floored at 0) | An honest "Floor" row closes the gap. |
| The rivals miss (you win without a card) | The shot drops into the net ("They miss"), as the engine summary says. It is rare: it never came up in the 200+ test rallies. |

## 5. Timing, phone and limits

**Timing.** Beat lengths in seconds at Normal speed (`BEAT_TIME` in `rallyScript.ts`):

| Beat | Length |
|---|---|
| Read | 0.5 |
| Commit | 0.5 per card, at most 1.6 s for all cards |
| Response | 0.8 |
| Decisive | 0.95 |
| Tally | 1.15 |
| Result | 0.9 |

- A rally with two cards takes about 5.3 s. Fast takes half, and reduced motion takes 60 %.
- The score, the new hand and the result in the action area appear when the playback ends or is skipped.

The Committed strip hides during the playback (the cards are staged one by one on court) and comes back at rest.

**Phone.**

- The ticker shows only the big line.
- The scorecard sits low on the court, and Skip sits in the top corner.
- Card chips over the receiver are small at phone width, so the ticker carries the card name.

**Limits of the prototype.**

- Both home players stand in the same zone, so a card is staged at the receiver, the player who faces the shot. Card
  attribute bonuses ("Reyes control") come from the team's best player for that attribute and appear only in the
  tally.
- One stroke per card. The stroke doesn't change with the shot it answers. A Bandeja against a drive is still drawn
  as an overhead.
- Sound uses the existing synthesised hits. There are no stroke-specific sounds yet.

## 6. Validation

- `rallyScript.test.ts`: over hundreds of engine-simulated rallies, every script matches its result:
  - the winner
  - a switch beat only when they switched
  - ✓ tags only for cards whose answer factor is present
  - per-card pressure that sums to the engine's pressure
  - tally rows that sum to the totals
  - a reply stroke only on home wins with a stroke card
- `matchStore.test.ts`: the same seeded actions give identical `MatchState`s with the presentation on and off. The
  playback setting is never read by the store.
- `e2e`: the same seed and the same inputs played with Full and with Quick playback give the same results and score.
  Skip works with a click and with a key.
