# Art direction

**Decision (2026-11-03): Editorial is the game's only visual direction.** It was chosen from three live prototypes
as the most original and minimal. The Broadcast and Collectible prototypes, and the look switch, are removed. Do not
bring their elements back: no navy/lime palette, no green felt, no rounded glossy cards.

## Identity

- **Paper, ink, court blue, signal red.**
  - Paper stock backgrounds with grain, black ink borders, and hard offset shadows instead of glows.
  - Square corners.
  - Ball yellow is the only accent.
- **Type:**
  - Anton for display (condensed poster type).
  - Space Mono for labels.
  - Barlow for running text.
- **The court is a big blue poster block**, with a giant outlined "PADEL CLASH" masthead behind it.
- **Bold stamps and bands** for the moments that matter: "PLAYED", "SWITCH – DEFENSIVE LOB", "LOST", "POINT".
- **Minimal:** information stays one click away rather than on screen.

The token names in `styles/index.css` are semantic, not literal:

| Token | Meaning | Color |
|---|---|---|
| `lime` | you, energy, pressure | court blue |
| `flare` | rival threat, End Rally | signal red |
| `teal` | guard, information | green |
| `chalk` | text | ink |
| `night`, `deep` | surfaces | paper |

## The printed card

From top left to bottom:

- **Cost:** a playing-card index (Anton numeral, "EN").
- **Name:** runs up the spine and shrinks to fit long names.
- **Trajectory diagram:** the centre of the card. Flat court geometry with the ball's path, made for each card
  (`features/cards/CardArt.tsx`).
- **Rules text:** keywords in the semantic colors.
- **Tag tape:** a black strip, e.g. "Answers the likely lob".
- **Footer:** type code, collector number and hotkey.

A trained card ("Bandeja+") carries a ball-yellow "Trained" sticker on its diagram.

`CardFace` is the one printed face. It is used in the hand, for the flying copy and for reward picks on the hub.

**Size:**

- Desktop: 12.25 × 17.75 rem at 1440 px, smaller on narrower or shorter screens.
- The hand overlaps when it is wider than its row.
- Hover or pick grows the card from its bottom edge (×1.22 / ×1.26) above its neighbours, so the full text reads
  large.
- Phones keep a scroll strip with a small lift.

## The tournament map

The hub shows the run as a poster board:

- **Rounds:** ink-bordered blocks. Blue when won, red for the next round, black when lost.
- **Stops:** stamped tiles. Clinic is a blue "+", Coach a red "−", Training a green "↑".
- **Reachable stops** turn ball yellow and pulse. The pulse is off with reduced motion.
- **The travelled path** is drawn as a thick ink line, and each taken stop is labelled with what came of it
  ("+ Remate", "↑ Bandeja+").
- **Stops not taken** fade.

## Coach notes

A coach note is a ball-yellow sticky note:

- an ink border, a hard shadow and a slight tilt
- an Anton title and a short Barlow body
- an ink "Got it" button
- an arrow pointing at the thing it explains

There is only ever one note on screen, and it never covers the action it asks for when there is room elsewhere.

## The screen

- **Court overlays** (`features/court/CourtOverlays.tsx`):
  - The rival plan is a headline poster with a yellow threat sticker. After the rally it is struck through with
    "→ new shot", or marked "As planned".
  - The "Committed" strip shows the cards played this rally.
  - The reaction band and the result stamp.
- **Side panel:** the rival plan and threat, plus big-point stakes when they apply. The read, their options,
  numbers, condition, log, players and scouting are behind **Details** and two more toggles.
- **Action area:**
  - energy, and what carries over
  - the coaching tip (energy economy, coverage)
  - Play and End Rally
  - after the rally: the result and its cause
- On phones the tip stays in the panel, because the action bar is compact.

## Juice (feedback and motion)

| Moment | What happens | Time |
|---|---|---|
| Hover a card | Lifts and grows to reading size; the ink shadow deepens; the art drifts | spring |
| Pick | Lifts higher with a slight tilt; red "Picked" tape slams on; red offset shadow | spring |
| Commit | The printed card is thrown in an arc onto the Committed strip; a "Played" rubber stamp hits it; tap jolt | 0.34 s |
| Spend energy | A big red "−N" is printed next to the energy, overshoots and lifts away | 0.95 s |
| Rival reaction | An ink band sweeps across the court; the verdict is stamped onto it. A switch turns the band red with a hit jolt | 0.18 s + stamp |
| Result | A rubber stamp, "Point" on ball yellow or "Lost" in red, slams in oversized, overshoots and holds; hit or slam jolt | 0.26 s + hold |
| Rally playback (Full) | A black ticker along the bottom of the court names each beat (the read, each card, the response, the point, the tally). Card chips stamp over your receiver. A green guard arc; dashed "reads …" tags that are checked or crossed. The actual shot flies in yellow, and your stroke as a white dashed trail. A paper scorecard, then the result stamp with the cause chip. Skip at the top right | ~4–5 s, Fast half |

- Stamps share one motion: oversized, then an overshoot, then a hold (`stampIn` in `animation/juice.ts`).
- Jolts are short Web Animations on the screen: 2–7 px, 140–260 ms.
- Everything respects `prefers-reduced-motion`:
  - Framer Motion runs with `MotionConfig reducedMotion="user"`.
  - Jolts are skipped.
  - CSS transitions are switched off.
- Fast replay halves the replay timeline, and the stamps follow it.

## Where things live

| What | Where |
|---|---|
| Tokens and base surfaces (`.panel`, `.label`, `.arena`) | `styles/index.css` |
| Card, overlay and effect styles, plus HUD styling through inert `data-part` hooks | `styles/editorial.css` |
| Card face and hand card | `features/cards/GameCard.tsx` |
| Card-play effects | `features/cards/PlayFx.tsx` |
| Court overlays | `features/court/CourtOverlays.tsx` |
| Commit events and replay beats | `hooks/usePlayEvents.ts` |
| Jolts and stamp motion | `animation/juice.ts` |
| Rally playback: script, clock, court layer, ticker/tally | `features/rally/` (`docs/RALLY_PRESENTATION.md`) |
| Tournament map poster, stop panel | `features/career/TournamentMap.tsx`, `StopPanel.tsx` |

## History

Three prototypes were built on the same live screen (PR #32).

- **Editorial** (sports poster) was chosen.
- **Broadcast** (TV graphics) and **Collectible** (cards as objects) read as generic AI-generated game art and were
  removed.

The audit that started it found these problems with the earlier UI:

- one surface for everything
- no confrontation between your hand and the rival's plan
- template cards
- commits with no destination
- silent energy
- no reaction beat
- a generic result banner
- a safe palette
