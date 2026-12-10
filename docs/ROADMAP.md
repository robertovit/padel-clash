# Roadmap

> **Status (2026-12-10): development stopped.** Padel Clash was the owner's first game design exercise. It was left unfinished because the core loop and the game feel (juice) did not become interesting enough (decision 66). The table below is the state at that point.

Rule: one major system at a time; a small polished experience beats many unfinished features.

| Phase | Status |
|---|---|
| 1 – Foundation and visual prototype | ✅ Done |
| 2 – Playable rally engine | ✅ Done |
| 3 – Core gameplay and balance | 🟡 In progress |
| 4 – Match system | 🟡 Mostly done (built early) |
| 5 – Players and deckbuilding | ⬜ Planned (roster and attributes exist) |
| 6 – Opponent AI | 🟡 Started (two archetypes) |
| 7 – Career roguelite | 🟡 Started (career skeleton) |
| 8 – Polish and release | 🟡 Started (sound, settings) |

## Phase 1 – Foundation ✅
Vite + React + TS + Tailwind + Zustand + Framer Motion; SVG 2.5D court with perspective projection; HUD,
tactical panel, card hand, action area; responsive layout. Polish pass: clash meter with card preview,
borderless arena, readable court, card redesign, rally replay animation.

## Phase 2 – Playable rally engine ✅
Rally phases, typed rally state, real card effects, energy limits, fatigue, statuses, positioning, configurable
resolution with explanations, next-rally transition, event log, tests for every card.

## Phase 3 – Core gameplay and balance 🟡
- ✅ Cross-rally decision: energy bank (max 2) and big points (stakes, +1 rival threat, +2 momentum)
- ✅ Six attributes with one job each; brief characters (Reyes + Velez home team, roster of four)
- ✅ Situational rival intent with reasons (light version of Phase 6)
- ✅ Balance guard test per opponent (smart > greedy > careless)
- ✅ Gameplay & balance audit (docs/BALANCING.md): rallies mostly solvable, step-function difficulty, free cards
- ✅ Reproducible simulation (`npm run sim`), four strategy profiles incl. Optimal benchmark, balance guard on
  fixed seeds, `?dev` inspector, "Tough point" hint fix
- ✅ Tactical-uncertainty experiment in the simulator (`--model all`): rival response, counter cards, UI-level Reader
- ✅ **Tactical uncertainty in production:** Read → Commit → Response, archetype response tables, outlook words
  (no exact % in the UI), answer cards, free-card fixes, retuned threats, Reader/Plan-follower profiles,
  calibration test
- ✅ **Audit: match format, learning curve, Momentum, card readiness** (`npm run sim:audit`, BALANCING.md):
  mid-skill players lose to the energy economy (not information, threat or Momentum); feedback prototypes in
  `sim/experiments/coaching.ts`; Momentum unchanged; format recommendation pending approval
- ✅ **Energy-economy feedback:** energy-saving hint, response coverage warnings (exposed/contested), plan tips
  that only name cards in hand, archetype-aware drive tip, "Answers the likely …" card tags, outcome causes
  (saved / bounce / read / answered / commitment); validated with hint-following profiles (BALANCING.md)
- ✅ **Concentration feedback + playtest kit:** "more cards add little" tip (energy worth tuned by sweep), calmer
  watch warnings, "if you stop now" energy line, `?seed=` fixed matches, words-only match log, `docs/PLAYTEST.md`
  (stepwise UI player 10 / 7 % → 27 / 26 % over the feedback work; skilled play unchanged)
- ✅ First-run onboarding: coach notes (12 lessons on the real screen), and a gentler first quarterfinal
  (decisions 62–63)
- ✅ Playtest kit: a playable artifact build, the in-game Playtest report (store or file), and a session plan for the
  whole game
- ⬜ **Next: run the first human playtest** (`docs/PLAYTEST.md`, 3–5 players) and act on it; a guided first
  match only if players miss the bank
- ✅ Playwright smoke tests committed (`npm run e2e`: rally flow, full match with stats and log download, phone
  layout, no percentages in the player UI)
- ✅ Match format decided: regular rounds 1 set to 3, semifinal/final/rival 1 set to 4, as round data (career skeleton)
- ✅ **Cards and roles:** five roles (net / glass / read / tempo / power) on every card, conditions `rivalAt` and
  `guardAtLeast`, ten reward-only cards for the missing roles (mid court, guard → pressure counter, Momentum,
  fatigue, Focus/multi-rally, a second draw card); measured with `--parts roles` – no dominant draft pick
- ✅ `mid` zone used (Transición: the hedge between net and baseline)
- ⬜ Glass counter (Bloqueo → Bajada) underperforms in simulation – check with humans before tuning
- ⬜ Still generic: Víbora and Poach (best cards when in hand); rarely-triggering answers (Chiquita vs the Defender, Split Step)
- ⬜ Momentum: re-measure after the feedback work; test "reset each game" only if playtests find rival runs unfair
- ⬜ Make fatigue matter, use or remove Focus
- ⬜ Decide match format together with difficulty (strong play ~18 rallies, mediocre ~31) and evaluate multi-exchange rallies

## Phase 4 – Match system 🟡
- ✅ Points, games, sets, golden point, tiebreak, victory/defeat, configurable format, big points
- ✅ Match statistics on the result screen (points, big points converted, energy saved/carried, points lost to /
  won by cause, most played cards) – from the playtest log, counts only
- ⬜ Per-situation statistics (e.g. by rival plan) if playtests ask for them
- ⬜ Match-level resources (e.g. timeouts) – only if they create decisions

## Phase 5 – Players and deckbuilding ⬜
Character selection, special abilities, starting decks, card rewards, upgrades, removal, rarity, synergies.

## Phase 6 – Opponent AI 🟡
- ✅ Archetype rule tables (Aggressor, Defender), specialist hitter choice, readable reasons
- ✅ Controller (Brisa Norte): reads the player's visible habits from earlier rallies; the panel shows their read
- ⬜ Risk taker, Balanced

## Phase 7 – Career roguelite 🟡
- ✅ Career skeleton: app-level screen/state layer (`careerStore`, hub ↔ match), Costa Lima Open run of three rounds
  (Tide Breakers → Stone Wall → final boss Faro Kings), format per round, one loss ends the run, reproducible
  per-round seeds, run simulation (`npm run sim:audit -- --parts career`)
- ✅ Card rewards between rounds: pick 1 of 3 library cards or skip; run deck shown on the hub (draft value measured)
- ⬜ Removal, upgrades and rarity – after the card-tag work
- ✅ **Tournament map:** branching legs between rounds with Clinic, Coach and Training stops, and twenty trained
  cards. Measured with `--parts map`.
- ✅ Run difficulty with the map: rivals in form +1 in the semifinal and the final. Reader planner wins 46 % of runs,
  no stops 8 % (decision 59).
- ⬜ More stop kinds once there is something to spend or carry over: shop (needs a currency), recovery (needs
  carry-over), rival encounters
- ⬜ Carry-over between matches (fatigue, injuries) only if it creates decisions

## Phase 8 – Polish and release 🟡
- ✅ Sound effects (synthesised: card, ball contact, point won/lost, big point, match result), settings panel (sound,
  volume, fast replay, keyboard shortcuts; gear button or `?`), stronger impact flash
- ✅ **Rally presentation (prototype):** the rally is played beat by beat from engine data (read, commit per card,
  response, decisive stroke, tally, result). It is skippable, Quick keeps the old replay, and the HUD holds the
  verdict until the tally (`docs/RALLY_PRESENTATION.md`).
- ⬜ Rally presentation after the playtest: length per beat, strokes for more cards, sound per stroke
- ⬜ **Mobile optimization milestone** (decision 55). It starts once the core gameplay, the visual direction and the
  desktop UI are mature. Known items:
  - phone readability of the rally playback (card chips over the receiver, the tally)
  - the hand strip
  - touch targets
  - the action bar
- ✅ Art direction: Editorial chosen from three prototypes and polished – bigger printed cards with trajectory
  diagrams, a lighter side panel, stamps and jolts (`docs/ART_DIRECTION.md`)
- ✅ **First-time clarity** (playtest session 1): intro screen, map stops as places, a plain next-match box, one threat number, meter chips for Guard/Exposed and the rest (decision 65)
- ⬜ Simpler card text (main effect large, conditions and answers on their own line) – waits for the rally-model decision (exchanges prototype, BALANCING)
- ⬜ Music, versioned save data, performance, release build
