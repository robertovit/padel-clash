# Changelog

## 2026-12-17 – GitHub Pages

- The game is published on GitHub Pages (https://robertovit.github.io/padel-clash/) by `.github/workflows/pages.yml` on every push to main. README links to it.

## 2026-12-10 – Development stopped

- The project is left unfinished (decision 66). README and ROADMAP say so.

## 2026-11-03 – First-time clarity

Fixes from the first playtest (`docs/PLAYTEST.md`, session 1):

- **Intro screen** before the first tournament: what the game is, how a point works (read their shot → play cards → higher number wins) and how the tournament runs. "How to play" on the hub opens it again.
- **Map:** stops you can't take yet are drawn as places, not buttons, with a key above the map (Clinic / Coach / Training). Past and future matches lose their button shadow.
- **Next match:** a plain "What to expect" line per rival style ("Big hitters", "Wall at the back", "Readers") and their tells. "How they react to your cards" moved behind a toggle.
- **One threat number:** the poster sticker, the rival plan panel and the meter all show the same threat (shot + modifiers).
- **Meter chips:** both numbers show their parts. Guard (green) and Exposed now show as separate chips, and tapping or hovering a chip explains it. A goal line under the bar says what wins the point.
- **New coach lesson "Guard and Exposed"**; the plan and meter lessons were reworded.

## 2026-11-03 – Playtest kit

- **The game is published as a playable artifact** (link in `docs/PLAYTEST.md`). `npm run build:artifact` builds
  it as one self-contained page.
- **The hub has a Playtest report:** eight questions plus one Send. It bundles this run's matches, map stops,
  draw, deck, coach notes and settings.
  - In the artifact, the owner's sessions save the report into the game's store.
  - Everyone else gets a file through the viewer's save dialog.
  - Locally, it is a download.
- **The match-end log download** goes through the same path, so it also works inside the artifact.
- **PLAYTEST.md** has a new session plan for the whole game: in-person and remote, coach-note observations (C1–C5)
  and success criteria.

## 2026-11-03 – First-run onboarding

- **Coach notes:** ball-yellow sticky notes with an arrow. They show one lesson the first time a concept matters,
  pointing at it.
  - **In the match:** the rival plan, committing cards, pressure vs threat and the outlook, End rally, the cause of
    the result, carrying energy over, big points, card tags, and a Controller reading your habits.
  - **On the hub:** the map, picking or skipping a stop, and rivals in form.
  - Notes never block input. "Got it" files a lesson away.
  - Settings → Coach notes On/Off and "Show all again". Seen lessons are stored in this browser.
- **First tournament:** the quarterfinal is always against Tide Breakers, the easiest field team. The hub says so.
  Later runs draw from the whole field.
- **Simulator:** `--parts qf` gives quarterfinal win rates per profile and field team.
- **e2e:** the flow tests run with coach notes off. A new test covers the coach notes.

## 2026-11-03 – Run variety: Controller and the drawn field

- **New opponent, Brisa Norte (Controller).** No favourite shot: they read your habits from earlier rallies.
  - The habits are coming to the net on their serve, attacking with two cards or more, and building Guard.
  - They plan and respond against these habits, e.g. "You keep coming to the net – they've seen it."
  - The panel shows "Their read of you".
- **Habits** (`MatchState.habits`, `rules/habits.ts`) are counted at End Rally from visible signals only. A habit
  is established at ≥ 50 % after 3 rallies.
- **The field is drawn per run.** The quarterfinal and semifinal opponents come from Tide Breakers, Stone Wall and
  Brisa Norte (six orders). Faro Kings stays the final boss. Quick matches are unchanged.
- **Simulator:**
  - `--parts variety` (habit rates and Controller reactions)
  - per-draw champion rates in `--parts map`
  - the sim CLI can pick any opponent (`--opponents all`)
- **Measured:** Reader planner 43 % of runs (28–52 % by draw), no stops 10 %. Brisa Norte sits between Tide
  Breakers and Stone Wall.

## 2026-11-03 – Tournament map

- **The run is a map.** Between two rounds the run travels a leg of two columns of stops in three lanes. You can
  move to the same lane or the one next to it.
  - **Clinic:** add 1 of 3 cards. This replaces the old single reward.
  - **Coach:** remove a card, never below 8.
  - **Training:** upgrade a card, one per leg.
  - Every stop can be skipped. The map is seeded per run.
- **Twenty trained cards** (Bandeja+, Víbora+ …), each one step better. They show a ball-yellow "Trained" sticker
  on the card face and are listed in the deck.
- **Hub:**
  - The draw list is replaced by an Editorial map poster: match blocks and stamped stop tiles. Reachable stops
    pulse, and the travelled path is drawn in ink.
  - A stop panel shows the printed cards to add, remove or train. Training shows the trained card and what it was.
- **Simulator:** `npm run sim:audit -- --parts map`. It measures stop values and career runs with map policies.
  Older career experiments run on the map with the old one-Clinic structure (`sim/careerPolicy.ts`), with identical
  offers.
- **Measured** (BALANCING): a deliberate traveller gains +35 pp of championships over skipping, a random one +5.
- **Difficulty: rivals in form** (+1 threat per shot in the semifinal and the final, shown on the map and in the
  next-match panel). The skilled planning player wins 46 % of runs instead of 76 %. With no stops it is 8 %.

## 2026-11-03 – Rally presentation (prototype)

- **Audit:** why committing cards felt disconnected from the result, in `docs/RALLY_PRESENTATION.md`. Cards ended as
  numbers, the replay showed only the rival shot, the reaction band covered the ball, and the HUD showed the verdict
  first.
- **The rally is now played out on the court, beat by beat**, every beat built from engine data:
  1. The read: the start positions and the plan.
  2. Each committed card in order, with what it actually did: players move, a guard arc, a charge in pressure,
     "reads lob" tags, marks on the rivals.
  3. Their actual response: stick or switch (the plan arrow is struck through), and the actual hitter and shot.
  4. The decisive moment: your finishing card's own stroke (14 card strokes, e.g. Por Tres goes out over the back
     wall, the Víbora hits the side glass), or their shot beating your receiver. The guard holds or cracks, reads are
     checked or crossed, and a Bounce tag shows when the rolls flipped it.
  5. A tally: a scorecard where each card's pressure and the biggest factors add up to the totals.
  6. The result stamp, with the cause chip.
- **Skip:** tap the court, the Skip button, or Space/Enter/E/Esc. Fast speed halves the playback. Settings → Rally
  playback **Quick** restores the previous short replay.
- **The HUD keeps the planning numbers until the tally**, so the result isn't read before it is played.
- Reduced motion: beats are cut rather than animated.
- The store records each card play as an engine state diff (`CommitStep`). The engine is unchanged.
- Tests:
  - script invariants over 200+ simulated rallies
  - identical match states with Full and Quick playback, and against the pure engine
  - e2e: playback, skip, and the same results in both modes

## 2026-11-03 – Cards and roles

- **Five roles** on every card: Net, Glass, Read, Tempo and Power. A role is the plan the card serves. It is shown on
  the card footer and counted per role in the hub's deck list.
- **Ten new cards**, offered only as rewards (the starter deck is unchanged), each with its own poster art:
  - Glass: Bloqueo, Bajada, Contrapared
  - Net: Remate
  - Read: Dejada, Transición
  - Tempo: Timeout, Respiro, Lectura
  - Power: Rulo
- **Engine:** effect conditions `rivalAt` and `guardAtLeast`. Cards now use Focus, fatigue recovery, Momentum removal
  and the mid court.
- Play feedback for recovered fatigue, mid court and a broken Momentum. A mid-court lob tip.
- **Simulator:** `npm run sim:audit -- --parts roles` (readiness, pick value in context, career runs with the 20-card
  pool). Results are in BALANCING.md. No card dominates the draft any more (top pick 7–17 %), and the best pick
  depends on the next opponent and the deck.

## 2026-11-03 – Editorial UI

- **Editorial is the game's look** (paper, ink, court blue, signal red; Anton and Space Mono). Broadcast, Collectible
  and the dev look switch are removed; Unbounded and Barlow Condensed fonts dropped.
- **Bigger cards:** ~25 % larger printed cards with a larger trajectory diagram; the desktop hand overlaps to fit;
  hover or pick grows a card to reading size above its neighbours. Long names shrink to fit the spine.
- **Lighter side panel:** the rival plan and threat by default; the read, their options, numbers, condition and log
  behind a Details toggle. The coaching tip moves next to the energy (phones keep it in the panel); played-card chips
  and the long key list leave the action area (the court strip shows played cards).
- **Juice:** the result is a rubber stamp (slam, overshoot, hold) instead of a banner covering the court; the reaction
  band's verdict is stamped; short screen jolts on card landing, a rival switch and the point; faster card flight.
  All motion respects reduced motion.
- Hub reward picks show the printed card; match end, settings and hub use the same paper-and-ink surfaces.
- e2e updated (panel essentials, Details toggle, committed strip).

## 2026-11-03 – Art direction exploration

- UI audit and **three visual prototypes** of the match screen, switchable in development (top-centre "Look"
  switch, or `L`; on builds only with `?look=editorial|broadcast|collectible`). Details: `docs/ART_DIRECTION.md`.
  - **Editorial** – sports poster: paper, ink, court blue and red, Anton type, printed cards with geometric art,
    rival plan as a headline, stamp on commit.
  - **Broadcast** – prime-time TV graphics: lower-third rival plan, stat-line cards, lock-on brackets, lineup,
    letterboxed replay, point wipe.
  - **Collectible** – cards as objects: 3D tilt and pointer foil, energy coins, toss-and-flip commit onto a table
    pile, the rival card flips on a switch, stickers and confetti.
- Each look is its own lazy chunk and folder (`src/looks/<id>/`); the shipped look is unchanged and stays the default.
- Tests: card stat lines; e2e that switching looks mid-rally keeps the match state and that the switch is hidden by default.

## 2026-11-03 – Feel and polish

- **Sound effects**, synthesised with Web Audio (no files): card play, ball contact on the shot and the answer,
  point won/lost on impact, a sting when a big point is dealt, match won/lost.
- **Settings panel** (gear in the HUD and on the hub, or `?`): sound on/off, volume, rally replay speed
  (normal/fast – fast halves the replay), keyboard shortcuts. Saved in this browser; match hotkeys pause while it is open.
- Stronger impact flash (edge glow) when a point is decided.
- Tests: settings parsing and replay timing; e2e for the panel, persistence and fast replay.

## 2026-11-03 – Card rewards between rounds

- After each won round except the final, the hub offers **3 cards** to add to your deck, or **skip**. The next
  match waits until you choose. The hub shows your run deck with copy counts.
- Career logic: run deck, reproducible reward offers (`rewardOptions`, `chooseReward`); matches use the run deck.
- Simulator: tournament runs with draft policies skip / random / priority (`--parts career`, `--drafts`).

## 2026-11-03 – Career skeleton

- The game opens on the **Costa Lima Open hub**: your draw (rounds, opponents, formats, results), the next opponent's
  response tendencies and scouting, and "Play the quarterfinal →". One loss ends the run; winning the final makes you
  champion; "New tournament" starts over.
- Rounds: Quarterfinal vs Tide Breakers (1 set to 3), Semifinal vs Stone Wall (1 set to 4), Final vs **Faro Kings**
  (new Aggressor final boss, 1 set to 4). Format is round data (`TournamentRound.format`).
- Match end in a career: "Continue" back to the hub, round-aware texts ("advance to the semifinal", "win the …").
- `?seed=N` still opens a quick match (playtest builds and the simulator baseline unchanged).
- Simulator: tournament runs (`--parts career`); tests for career logic and an e2e career flow.

## 2026-11-03 – Playtest support

- Result screen: match statistics (points, big points won, rallies saved and energy carried, points lost to / won by
  cause, most played cards) from the words-only playtest log (`matchStats`).
- Playwright smoke tests (`npm run e2e`, `e2e/smoke.spec.ts`, `@playwright/test` 1.63): rally flow with cause line,
  full fixed-seed match with statistics and log download, phone layout without horizontal scroll, no exact
  percentages in the player UI, no developer panel by default.

## 2026-11-03 – Concentration feedback and playtest kit

- New tip after a commitment: "…more cards add little here. What you don't spend carries over: N energy next rally."
  (normal points, outlook not unfavorable, no further play worth its energy; `ENERGY_WORTH` 0.12).
- Watch warnings are calmer: likely responses always, possible ones only after a commitment and still exposed.
- Action area: "If you stop now, next rally: 3 +2 carried".
- Playtest kit: `?seed=N` fixes the first match, "Download match log (playtest)" on the match-end screen (words only),
  `docs/PLAYTEST.md` protocol with observation sheet, interview and success criteria.
- Simulator: hint generations (old / v1 / v2) and an energy-worth sweep (`--parts enough`).

## 2026-11-03 – Energy-economy feedback and hint fixes

- Panel tips: an energy-saving hint after a commitment the hand can no longer turn ("Your current plan is unlikely
  to turn this point. Unspent energy carries over.", cautious variant with a draw card, never on big points);
  coverage warnings about responses, exposed or contested; plan tips name a card only when it is in hand; the
  drive tip follows the archetype (no "good rally to attack" vs the Defender). `tipKind` on the situation.
- Hand cards: "Answers the likely lob" / "Counters the likely smash" / "Useful if they switch" tags.
- Results: a cause line (Saved, Bounce, Read, Answered, Commitment) from the actual resolution (`RallyResult.cause`).
- Simulator: hint-following profiles and observation (`--parts feedback`), outcome cause per rally.
- No change to threats, Momentum, resolution, card effects, match format or energy rules.

## 2026-11-03 – Audit: match format, learning curve, Momentum, card readiness (simulation only)

- `npm run sim:audit` (`sim/experiments/audit.ts`): learning-curve profiles that change one thing at a time
  (UI greedy, bank value, sequence search, face value, Tough-point hint), gap-to-Optimal shadow runs, prototype
  feedback (`sim/experiments/coaching.ts`, not in the UI), Momentum alternatives as rally models, all-profile
  format comparison and per-situation card usage.
- Runner/metrics: Momentum stacks at rally start, momentum-decided points, streaks vs a shuffled baseline,
  match-phase breakdown (`momentumSummary`).
- No gameplay, balance or UI change. Findings and proposals in BALANCING.md; decisions 28–31.

## 2026-11-03 – Tactical uncertainty (Read → Commit → Response)

- Rivals show a plan; after End Rally they stick to it or react to visible commitments per archetype
  (`rules/responseConfig.ts`, `systems/rivalResponse.ts`), seeded. Outcomes record plan vs actual shot.
- Player UI: outlook band and per-shot likelihood/coverage words replace the win percentage; the panel lists
  the rivals' options and their response tendencies; tips warn about likely responses your plan leaves exposed.
  Exact odds, actual responses and rolls live in `?dev` and the simulator.
- Cards: answer effects (Bandeja vs lob, Off the Glass vs smash/drive, Chiquita vs volley, Split Step vs a switch),
  Second Wind energy is temporary, ¡Mía! swaps the receiver. Rival threats retuned.
- Simulator: production model is the response model; new profiles Plan follower and Reader (UI words only);
  bank value for search profiles; calibration and comeback metrics; `--games/--sets/--tiebreak` format override.
  Balance guard checks reading value, calibration, solvability and card usage.

## 2026-11-02 – Experiment: tactical uncertainty (simulator only)

Rally models in the simulator (`sim/models.ts`, `--model`), experimental rival-response model with counter-card
variants (`sim/experiments/`), new profiles Solver-vs-plan and Reader (UI words only), metrics for response,
forecast-band calibration and card diversity. Current-model results unchanged (verified identical). No production
gameplay changes.

## 2026-11-02 – Simulation & instrumentation

- `npm run sim`: reproducible simulation on the production engine (`sim/`), profiles Random, Greedy, Saver and
  Optimal (upper-bound benchmark), metrics for energy, saving, cards, zones, forecasts, reasons, big points.
- Balance guard moved to `sim/balance.test.ts`: fixed seeds, Optimal included, broad expectations only.
- `?dev` inspector (lazy-loaded): rally state, per-card energy/forecast timeline, outcome factors, history.
- Fix: the "Tough point" hint now uses the best reachable win chance with the current hand instead of the 0 %
  pre-card forecast (regression tests in `situation.test.ts`). No other gameplay changes.

## 2026-11-02 – Gameplay audit

Simulation audit with a bot ladder (coin flip → optimal) and no gameplay changes. Results and findings in
BALANCING.md; corrected the match-length claim (strong play ~18 rallies, not ~31).

## 2026-11-02 – Phase 3 start

- **Docs:** design documentation in `docs/` (this set).
- **Opponent logic:** rival intent reacts to position, big points, fatigue and momentum via archetype rule
  tables (Aggressor, Defender); reasons shown in the intent panel; specialist hitter choice; new opponent
  Stone Wall; opponent chosen from the match seed. Balance guard rewritten around design goals.
- **Attributes and characters:** six attributes (power, control, defense, movement, stamina, mental) with one
  job each; roster Velez, Reyes, Costa, Moreau; home team Reyes + Velez; Players section in the panel.
- **Energy bank and big points:** unspent energy carries over (max 2); point stakes (game/break/golden/set/
  match point) with +1 rival threat and +2 momentum; big-point chip, banked energy and save hint in the UI.

## 2026-11-02 – Phase 2: playable rally engine

Rally phases (planning → resolved → next rally), typed rally state with event log and outcome, fatigue as a
team meter, configurable resolution formula with explained outcomes, player attributes, tests for every card,
energy limits, resolution, seeded randomness and phase transitions.

## 2026-11-02 – Match screen polish

Clash meter with card preview, borderless arena layout, single coach-board panel, readable court (larger
figures, zone highlights, ball shadow, intent callout), card redesign (cost gem, unique art, keyword
highlighting), rally replay animation, floating card callouts.

## 2026-11-01 – Phase 1: foundation

Project setup, pure engine (scoring, energy, statuses, deck, rival AI, resolution), SVG 2.5D court, HUD,
tactical panel, card hand, action area, match end screen, Vitest tests.
