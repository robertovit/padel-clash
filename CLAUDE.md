# PADEL CLASH

Padel-themed tactical deckbuilding roguelite. UI text and `docs/` are English; README in Finnish.

**Read `docs/` first** – it is the project's persistent memory: vision (`GAME_DESIGN_DOCUMENT.md`), current rules
(`GAMEPLAY_SYSTEMS.md`), status (`ROADMAP.md`), decisions (`DECISIONS.md`), values and measurements
(`BALANCING.md`), history (`CHANGELOG.md`). When you change rules or values, update GAMEPLAY_SYSTEMS/BALANCING;
when a feature lands, update ROADMAP and CHANGELOG; a changed decision gets a new DECISIONS entry.
Work one major system at a time. The owner is the creative director: challenge weak ideas, explain trade-offs.

Stack: React 19 + TypeScript + Vite, Tailwind CSS v4 (CSS-first config), Zustand, Framer Motion, Vitest. npm.
No game engine yet (no Phaser) – the court is SVG with a hand-rolled perspective projection.

## Commands (run in the repo root)
- `npm run dev` – dev server
- `npm run check` – typecheck (app + vite config) + tests. Run before committing.
- `npm run build` – typecheck + production build
- `npm run build:artifact` – the playtest build: `vite build --base ./` into `dist-artifact/`, then
  `scripts/artifact-page.mjs` inlines CSS, JS and latin woff2 fonts into `dist-artifact/padel-clash.html`. That
  file is published as the claude.ai artifact in `docs/PLAYTEST.md`; republish the same file to keep the URL.
  Reports: `playtests/<viewer>/runs/<id>` (read with `ArtifactData`).
- `npm run e2e` – Playwright smoke tests in `e2e/` (builds, serves with `vite preview` on port 4174; rally flow with
  the panel's Details toggle, full match with stats + log download, phone layout, no percentages in the player UI,
  career run, settings, rally playback + skip + same results in Full and Quick). The `endRally` helper skips the playback.
  Not part of `check`.
- `npm run sim -- [--matches N --seed S --opponents … --strategies … --details --json]` – reproducible simulation
  (`sim/`, built for Node via `sim/vite.config.ts`, never part of the app bundle). Use `npm run -s sim -- --json` for JSON.
- `npm run sim:audit -- [--parts learning,momentum,format,cards,roles,map,variety --matches N]` – milestone audit (learning-curve
  profiles, Momentum alternatives, match formats, card readiness, card roles via `--roles readiness,context,career,glass`
  in `sim/experiments/roles.ts`, the tournament map via `--map values|career --opp …` in `sim/experiments/map.ts`;
  `sim/experiments/audit.ts`). Slow at 200 matches
  (run parts in parallel). Prototype feedback (`sim/experiments/coaching.ts`) is not wired into the UI.
- Rally models: `sim/models.ts` (`CURRENT_MODEL` = production rules); design experiments live in `sim/experiments/`
  and are selected with `--model`. Experiments must resolve with the production `endRally` and never change `src/`.
- Playtests: `?seed=N` fixes the first match (even → Tide Breakers, odd → Stone Wall); the match-end screen
  downloads a words-only log (`src/store/playtestLog.ts`). Protocol: `docs/PLAYTEST.md`. Never use `?dev` in a playtest.
- Dev inspector: open the app with `?dev` (lazy chunk `src/features/dev/`, toggle with the backquote key).

## Responsive policy (decision 55)
Desktop first in this phase: build and polish new features for desktop (1440×900 is the reference screenshot).

On phones, keep the basics working:
- no horizontal scroll (e2e checks it)
- every action reachable
- nothing that breaks the layout

Detailed mobile polish waits for the mobile milestone in ROADMAP. Don't make that later pass harder:
- no fixed pixel widths where `min()`/`clamp()`/fractions work
- no hover-only or keyboard-only actions (keep a tap/click path)
- reuse components instead of desktop-only copies
- keep phone tweaks in the existing `max-lg`/`@media (max-width: 640px)` blocks

## Architecture rules
- **Game rules live in `src/game/` only** – pure functions, no React, no store imports.
  `engine/match.ts` is the only place that produces a new `MatchState` (`createMatch`, `playCard`, `endRally`, `nextRally`).
  Rally flow: `planning` (cards) → `endRally` → `resolved` (outcome on `rally.outcome`, no cards) → `nextRally` → `planning`.
  Wrong-phase calls return the state unchanged. Every rally keeps an event log (`rally.log`: start / card / resolve).
  `rules/` = small rule helpers (scoring, energy, statuses), `systems/` = deck, rival AI, rally resolution, situation text.
  UI imports game code through `src/game/index.ts`.
- **Resolution formula** lives in `rules/rallyConfig.ts` (`RALLY_CONFIG`: bonuses, matchup table, attribute mapping,
  fatigue, variance). `systems/resolution.ts` turns it into `RallyFactor`s, each with a `reason` clause; the outcome
  explanation is built from the factors that helped the winner. Change numbers in the config, not in the resolver.
  Engine functions take an optional `config` so tests can use e.g. `varianceMax: 0`.
- Fatigue is a team meter (`MatchState.fatigue`), not a status. Six player `attributes` (3 = neutral) each have one
  job in the resolver (table in docs/GAMEPLAY_SYSTEMS.md); add effects through existing resources, not new meters.
- Energy: unspent energy banks into the next rally (max 2). Point stakes (`rally.stakes`) come from `pointStakes()`
  in `rules/scoring.ts`; big points add rival threat and momentum (`RALLY_CONFIG.bigPoint`).
- Rival plan: `systems/rivalAI.ts` chooses `rally.plan` at rally start (rule tables per `OpponentArchetype`:
  aggressor, defender, controller). **Habits** (`rules/habits.ts`, `MatchState.habits`, counted in `endRally`):
  - net: came to the net on a rally the rivals served
  - attack: two or more attack cards
  - guard: any Guard

  A habit is established at ≥ 50 % after 3 rallies (`habitsOf`). Only the Controller reads habits, in its plan
  rules and through the `habit` response condition. The panel shows "Their read of you".
- **Rival response (Read → Commit → Response):** `endRally` draws the actual shot with `systems/rivalResponse.ts`
  (data in `rules/responseConfig.ts`), sets `rally.intent` to it and records `outcome.response`. During planning
  `rally.intent === rally.plan`. Responses may only read visible signals (zones, card types, guard, fatigue,
  stakes) – never exact numbers. `answer` card effects resolve against the actual shot in `resolution.ts`.
- **Player feedback** (words only, current state, no draw-pile peeking, no hidden response): panel tip with
  `tipKind` (`systems/situation.ts`: tough / save / enough / watch / plan), card tags (`systems/cardHints.ts`:
  "Answers the likely lob"), outcome cause (`systems/outcomeCause.ts` → `RallyResult.cause`, computed in `endRally`
  from the actual resolution: saved / bounce / read / answered / commitment). Hint changes are validated with
  `npm run sim:audit -- --parts feedback` (hint-following profiles in `sim/experiments/feedback.ts`).
- **Player UI never shows exact win probabilities.** Use `tacticalOutlook()` (band, likelihood, coverage words);
  exact `winChance`/`probability` fields are for `?dev` and `sim/` only.
  Opponents live in `data/opponents/rivals.ts` (`OPPONENTS`).
- All randomness goes through `utils/random.ts` with the RNG state threaded in `MatchState.rngState` (deterministic, testable).
  Never call `Math.random()` inside game code (only `randomSeed()` when starting a match).
- **Content is data** in `src/data/`. Cards declare `effects` (see `CardEffect` in `types/game.ts`) and a `role`
  (net / glass / read / tempo / power – the deck plan, separate from the type, which drives attributes and rival
  reads); the engine only reads `effects`, so a card's `description` must be kept in sync by hand. Effect conditions
  (`selfAt`, `rivalAt`, `guardAtLeast`) are checked in `conditionMet` when the card is played. The first ten cards
  are the starter cards; the rest are reward-only (`REWARD_POOL` = all). Measure new cards with
  `npm run sim:audit -- --parts roles` (readiness, pick value in context, career drafts) before shipping.
  New effect kinds: add to the `CardEffect` union, handle in `applyEffect` (the switch is exhaustive).
- **Career layer:** `src/game/career/career.ts` (pure: `createCareer`, `matchSetup`, `recordResult`, per-round seeds,
  the **tournament map** – `generateMap` legs between rounds, `reachableLanes`/`chooseStop`/`resolveStop`, stops
  Clinic (add 1 of 3 from `rewardOptions`), Coach (remove, `MIN_DECK`), Training (upgrade, one per leg), `journal` of
  stops taken; run deck as card ids; reward pool `REWARD_POOL` in `data/cards/starterDeck.ts`; trained cards in
  `data/cards/upgrades.ts` – ids end in "+", resolve with `cardDef`/`buildDeck`, base art via `baseId`),
  tournament content in `src/data/tournaments/tournaments.ts` (`TournamentDef` with rounds, opponent ids from
  `OPPONENTS_BY_ID`, format and `form` per round, and a round `pool`. The run's opponents are drawn into `career.draw`
  by `drawOpponents`; read them with `opponentIdOf`, never `round.opponentId`), app state in `src/store/careerStore.ts` (mode career/quick, screen hub/match).
  `App.tsx` shows `features/career/TournamentHub` (with `TournamentMap` and `StopPanel`) or the match. `OPPONENTS`
  stays the quick-match/balance pair. Measure map changes with `npm run sim:audit -- --parts map` (stop values per
  opponent into `sim/.cache/`, then career runs with map policies; `sim/careerPolicy.ts` replays the old
  one-reward structure).
- **Playtest data** (`src/playtest/`, decision 64): `buildRunReport` (pure) and `sendReport` / `saveFile`. They
  use the artifact's `db` (`window.claude.use`), then `downloads`, then a browser download. Never assume
  `window.claude`: it exists only in the claude.ai viewer. The hub's `PlaytestPanel` holds the questions
  (`FEEDBACK_QUESTIONS`). `careerStore.runMatches` collects each finished match's `exportLog`.
- **Intro and meter chips** (decision 65):
  - `features/intro/Intro.tsx` is shown on the hub until the lesson id `intro` is seen (`selectIntroVisible` in `coachStore`). The hub's "How to play" reopens it with `openIntro`.
  - `features/match/meterBreakdown.ts` groups the resolver's factors into chips (`meterChips` for the board, `resultChips` for a result) with `GLOSSARY` texts. The chips must add up to the meter's numbers (tested).
  - The threat shown anywhere is `previewRally(board).away`, never `move.pressure` alone.
- **Coach notes** (`features/coach/`, decision 62):
  - Lessons are data in `lessons.ts`: id, title, body, anchor selector, side and a `when(context)`. The first
    unseen lesson whose condition holds is shown by `CoachNote` (mounted in `App`, a fixed note placed next to its
    anchor).
  - Seen ids, on/off and `runsFinished` live in `store/coachStore.ts` (localStorage). `runsFinished === 0` makes a
    new run the **debut** (`createCareer(…, debut)`, the round's `debutOpponentId`).
  - Lessons say what to look at, never what to play. Add a lesson for a new concept, and give it a stable anchor
    (`data-part`).
  - The e2e flow tests turn notes off (and mark the intro seen) with an init script; the coach test runs with them on and clicks through the intro.
- **Audio and settings:** sound effects are synthesised with Web Audio in `src/audio/sfx.ts` (no audio files) and
  triggered only from `src/audio/useSoundEffects.ts`, which subscribes to store changes (card play, replay shot/answer/
  point, big point, match result) and to the playback beats – never call sounds from `src/game/`. Settings (sound, volume, replay speed) live in
  `src/store/settingsStore.ts`, saved to localStorage with try/catch (a per-viewer convenience). Replay timing comes
  from `replayTimeline(speed)` in `animation/motion.ts`. `SettingsPanel` (gear button or `?`) also lists the shortcuts
  and blocks match hotkeys while open.
- **Editorial UI** (the only look, `docs/ART_DIRECTION.md`; never reintroduce navy/lime, green felt or glossy rounded
  cards): tokens and base surfaces in `styles/index.css`, card/overlay/effect styles and `data-part` hooks on HUD
  pieces in `styles/editorial.css`. `CardFace` (in `features/cards/GameCard.tsx`) is the one printed card (hand,
  flying copy, hub rewards). `features/court/CourtOverlays.tsx` stages the rival plan poster, committed strip,
  reaction band and result stamp; `features/cards/PlayFx.tsx` the card flight and energy print. Both read
  `hooks/usePlayEvents.ts` (commit events measured before the hand card leaves the DOM; replay beats). Jolts and the
  stamp motion are in `animation/juice.ts` (skipped with reduced motion). Readability before effects; keep motion short.
- `src/store/matchStore.ts` wraps the engine and holds only UI state on top (selection, hover, notice, last result,
  card-play callouts, replay). Use one selector per value (`useMatchStore((s) => s.x)`); don't return new objects from selectors.
- **Rally presentation** (`docs/RALLY_PRESENTATION.md`, `src/features/rally/`): `play` records a `CommitStep` per
  card (engine state diff + callouts) in `store.commits`; `endRally` hands `{ before, after, result, commits }` to the
  replay. `buildRallyScript` (pure, tested in `rallyScript.test.ts`) turns it into beats (read / commit / response /
  decisive / tally / result); `useRallyPlaybackController` (in `CourtStage`) runs the clock in the `usePlayback` store
  and calls `finishReplay()`; `RallyCourtLayer` (SVG, inside `Court` via its `stage` prop) and `RallyTheater` (HTML)
  draw it. Every beat must come from engine data – never invent shots, reactions or advantages. Home strokes per card
  are presentation data in `strokes.ts`. Settings → Rally playback `full` (default) / `quick` (the old replay);
  `skipPlayback()` (court click, Skip, Space/Enter/E/Esc) ends it. The store never reads the playback setting.
- **Rally replay:** `endRally` applies the engine result immediately to `match` but also stores `replay.before`
  (the board at the moment of End Rally). Components that draw the board read `selectBoard` (frozen board during a
  replay), so the ball flight, score change and new hand happen on screen in order. The playback controller owns the
  timeline (the script, or `replayTimeline(speed)` / `REPLAY` for Quick) and calls `finishReplay()`. Input is ignored
  while `replay` is set (except the skip keys).
- Forecasts: `previewRally` (current) and `previewPlay(state, uid)` (ghost preview for hovered/selected card) drive
  the `ClashMeter` in the HUD. Card-play callouts come from `describePlay` (state diff), never from card text.
- Court: `features/court/projection.ts` (camera, `project()`), `courtLayout.ts` (zone → metres). Players and the ball
  move with CSS transitions on SVG transforms (`.court-move`); Framer Motion is used for HTML UI.
- Color language (token names are semantic): `lime` = you / energy / pressure (court blue), `flare` = rival threat and
  the End Rally action (signal red), `teal` = guard, defense and information (green), `chalk` = ink text,
  `night`/`deep` = paper. Card type print colors are in `features/cards/cardStyle.ts`.
- Colors only via theme tokens in `src/styles/index.css` (`bg-night`, `text-lime`, `text-flare`, `text-teal`, …).
- Motion presets in `src/animation/motion.ts`. Framer variants: every variant the element can switch to must set
  `opacity` explicitly, otherwise it animates back to the `initial` value.

## Tests
Test fixtures (`newMatch`, `withHand`, `withRally`) are in `src/game/testing/fixtures.ts`. `src/data/cards/cards.test.ts`
has one expectation row per card and fails if a card is added without one.

## Balance
`sim/balance.test.ts` runs the strategy profiles (`sim/strategies.ts`: random, greedy, saver, optimal, plan-solver, plan-follower, reader) on fixed
seeds and checks broad design expectations: reading value (Reader ≥ Plan follower), outlook calibration,
Optimal can't solve most rallies, skilled play beats the first opponents, saving matters, archetypes differ, no
always-played card. Optimal is an upper-bound
benchmark (exhaustive search, exact odds, sees draws) – never treat it as a human model. Before and after any tuning,
run `npm run sim` and record the table in docs/BALANCING.md. `searchBestPlay` / `bestReachableChance`
(`engine/forecast.ts`) are shared by the Optimal profile and the "Tough point" hint.
