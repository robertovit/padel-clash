# Balancing

Values live in code; this file explains them and records measurements. Update both together.

## Current values

| Value | Where | Now |
|---|---|---|
| Base energy / min | `rules/energy.ts` | 3 / 1 |
| Energy bank max | `rules/energy.ts` | 2 |
| Hand size / max hand | `rules/energy.ts` | 5 / 8 |
| Roll per side | `RALLY_CONFIG.varianceMax` | 0–3 |
| Net bonus | `netBonus` | +1 |
| Exposed per stack | `exposedPerStack` | +2 |
| Momentum per stack / cap | `momentumPerStack`, `rules/statuses.ts` | +1 / 3 |
| Attribute baseline | `attributeBaseline` | 3 (±1 per point) |
| Fatigue grace / penalty / recovery / max | `fatigue*`, `maxFatigue` | 1 (+stamina) / 1 / 1 / 5 |
| Big point | `bigPoint` | rivals +1 threat, winner +2 momentum |
| Matchups | `matchups` | lob vs net +3, smash vs baseline −2, volley vs net −2, pushed off net −3 |

Rival shot threats (`data/opponents/rivals.ts`):

| Opponent | Smash | Volley | Lob | Drive |
|---|---|---|---|---|
| Tide Breakers (Aggressor) | 13 | 11 | 9 | 9 |
| Stone Wall (Defender) | 9 | 8 | 10 | 10 |
| Faro Kings (Aggressor, career final) | 13 | 11 | 9 | 10 |

Each archetype's signature shots are one point higher (Tide: smash/volley, Stone Wall: lob/drive).
Response behaviour (stick chance, rule multipliers) and outlook thresholds live in `rules/responseConfig.ts`
(table in GAMEPLAY_SYSTEMS.md). Search profiles value one banked energy at 0.08 win chance (`BANK_VALUE`).

## Simulation (`npm run sim`)

```bash
npm run sim                                   # 200 matches per strategy × opponent, seeds 1–200
npm run sim -- --matches 500 --seed 1000      # sample size and first seed
npm run sim -- --opponents stone-wall --strategies saver,optimal --details
npm run -s sim -- --json > sim.json           # machine-readable summaries (-s hides npm's header)
```

Code lives in `sim/` (outside the app bundle; built for Node with `sim/vite.config.ts`). It drives the
**production engine** (`createMatch`, `playCard`, `endRally`, `nextRally`); strategies only choose cards.

**Methodology.** Every strategy plays every opponent on the same seeds `S … S+N−1` (default `1 … 200`).
The seed fixes the deck shuffle, rival intents and rolls, so strategies face the same starting deals and a run
is fully reproducible (verified by `sim/sim.test.ts`). Per rally the runner records energy before/after,
carried energy, cards played, the forecast before cards, after each card and at resolution, zones at start and
resolution, stakes, intent, outcome, luck and the top-3 deciding factors.

**Strategies** (`sim/strategies.ts`):

| Profile | Definition |
|---|---|
| Random | Repeatedly picks uniformly between "stop" and each affordable card. Seeded per match. |
| Greedy | One card at a time: the card with the best immediate forecast (win chance, then margin); stops when nothing improves it. Never saves on purpose. |
| Saver | Plans like Greedy; on a **normal** point plays nothing if the plan ends below 35 % (banks the energy). Always plays big points. |
| Optimal | **Upper-bound benchmark, not a human model.** Exhaustive search over every card sequence this rally (max win chance, then most energy left). Uses exact probabilities and sees what draw effects will draw. |

**Limitations of Optimal.** It knows the exact win distribution for every sequence, searches all orders
without effort, and peeks at the draw pile through Split Step. It plans one rally at a time (no cross-rally
planning), so it is not the true optimum of the whole match either. Treat it as "what the rules allow", not as a
target player. Human play lies somewhere between Greedy/Saver and Optimal; the clash-meter preview pushes humans
toward Optimal.

**Greedy is sensitive to tie-breaking.** Because the forecast is 0 % before any card, many single cards show no
gain. The audit greedy broke ties by hand order (52–56 % matches); the current greedy breaks ties by margin, which
favours Por Tres early and wins far less (11–20 %). Neither is a model of skill.

## Results – 2026-11-02 (200 matches per row, seeds 1–200)

| Opponent | Profile | Matches | Points | Rallies mean (p10/p50/p90) | Spent / rally | Banked / rally | All-in | Saved | Final forecast ≥ 95 % | < 20 % |
|---|---|---|---|---|---|---|---|---|---|---|
| Tide Breakers | Random | 0 % | 24 % | 21.8 (18/21/28) | 1.89 | 1.30 | 27 % | 73 % | 11 % | 69 % |
| Tide Breakers | Greedy | 11 % | 37 % | 28.3 (19/26/43) | 2.41 | 0.04 | 96 % | 4 % | 19 % | 51 % |
| Tide Breakers | Saver | 70 % | 55 % | 37.4 (25/36/58) | 2.31 | 0.55 | 67 % | 33 % | 36 % | 36 % |
| Tide Breakers | Optimal | 100 % | 86 % | 19.2 (16/18/24) | 2.24 | 0.73 | 51 % | 49 % | 72 % | 7 % |
| Stone Wall | Random | 0 % | 26 % | 23.0 (18/21/29) | 1.91 | 1.29 | 27 % | 73 % | 14 % | 66 % |
| Stone Wall | Greedy | 20 % | 44 % | 33.3 (21/31/52) | 2.40 | 0.07 | 94 % | 6 % | 26 % | 44 % |
| Stone Wall | Saver | 66 % | 56 % | 35.6 (22/34/52) | 2.30 | 0.53 | 68 % | 32 % | 39 % | 35 % |
| Stone Wall | Optimal | 100 % | 87 % | 18.8 (16/18/23) | 2.18 | 0.84 | 46 % | 54 % | 74 % | 7 % |

Other measurements from the same run:
- Forecast before any card is 0 % in 99–100 % of rallies for every profile.
- Big points are 26–29 % of rallies.
- Rolls decide 8–15 % of points.
- Home zone at resolution: net 55–69 %, baseline the rest, **mid 0 %**.
- Rival intents: Tide Breakers 61–63 % smash/volley; Stone Wall 17–20 % smash/volley, 45–49 % lob.
- Card play rate (Optimal): Second Wind 100 %, ¡Mía! 85–86 %, Split Step 75–77 %, Globo 51 % vs Aggressor but 27 % vs Defender.
- Top loss reasons: rival momentum and rival power (vs Aggressor); Defensive Lob, rival control and "lob over the net
  team" (vs Defender).

## Tactical uncertainty in production – 2026-11-03 (200 matches per row, seeds 1–200)

Profiles added for this milestone: **Plan follower** (same UI words as Reader, but only covers the shown plan –
does not read the rival) and **Reader** (uses only the player-facing words: likely/possible/unlikely ×
covered/contested/exposed, translated to rough mid-band numbers). Reader − Plan follower = what reading is worth
to a human. **Solver vs shown plan** keeps exact odds but ignores the response.

| Opponent | Profile | Matches | Points | Rallies mean (p10/p50/p90) | Spent | Saved | Fcst ≥ 95 % |
|---|---|---|---|---|---|---|---|
| Tide Breakers | Random | 0 % | 17 % | 19.7 (17/19/24) | 1.96 | 58 % | 3 % |
| Tide Breakers | Greedy | 5 % | 33 % | 26.8 (18/25/40) | 2.42 | 0 % | 9 % |
| Tide Breakers | Saver | 29 % | 47 % | 35.3 (24/32/52) | 2.27 | 30 % | 18 % |
| Tide Breakers | Optimal | 87 % | 62 % | 29.4 (19/27/44) | 2.44 | 21 % | 28 % |
| Tide Breakers | Solver vs plan | 95 % | 65 % | 28.2 (19/26/44) | 2.47 | 38 % | 19 % |
| Tide Breakers | Plan follower | 82 % | 59 % | 31.5 (21/29/46) | 2.44 | 68 % | 4 % |
| Tide Breakers | **Reader** | **89 %** | **63 %** | 30.2 (20/28/45) | 2.53 | 39 % | 13 % |
| Stone Wall | Random | 0 % | 17 % | 19.7 (17/19/24) | 1.96 | 58 % | 3 % |
| Stone Wall | Greedy | 3 % | 34 % | 26.5 (19/25/36) | 2.36 | 2 % | 9 % |
| Stone Wall | Saver | 18 % | 44 % | 34.0 (24/32/52) | 2.24 | 31 % | 14 % |
| Stone Wall | Optimal | 86 % | 62 % | 31.4 (20/29/48) | 2.45 | 19 % | 25 % |
| Stone Wall | Solver vs plan | 80 % | 59 % | 32.4 (21/30/48) | 2.49 | 37 % | 16 % |
| Stone Wall | Plan follower | 60 % | 53 % | 33.5 (22/31/49) | 2.42 | 67 % | 4 % |
| Stone Wall | **Reader** | **82 %** | **61 %** | 30.7 (19/29/46) | 2.46 | 29 % | 9 % |

Compared with the previous model (results table above): Optimal 100 % → 86–87 % matches, 86–87 % → 62 % points,
rallies with forecast ≥ 95 % **72–74 % → 25–28 %**; skilled matches 19 → ~30 rallies.

Findings:
- **Reading pays**: Reader beats Plan follower by +7 pp matches / +4 pp points vs the Aggressor and +22 pp / +8 pp vs
  the Defender. The Aggressor sticks to its plan 60 % of the time, so its reading value is small by design.
- **Words are honest** (Reader): favorable 85–86 % won, neutral 51–53 %, unfavorable 5–8 %. Optimal: 90 / 50–53 / 8–11 %.
- **Archetypes differ**: Aggressor switches 28–29 % of rallies (actual shots 55 % smash/volley); Defender 34–36 %
  (53–55 % lobs).
- **Card usage** (Optimal / Reader): no card above 76 %. Second Wind 43–76 %, Split Step 34–38 %, ¡Mía! 21–28 %
  (were 100 % / 75–100 % / 85–98 %). Bandeja rises vs the Defender (57–63 %), Off the Glass 49–61 %.
- **Still open**: mid-skill profiles struggle (Saver 18–29 %, Greedy 3–5 %); rolls decide 13–18 % of points (was
  8–15 %); exact calculation against the plan (Solver) still beats words vs the Aggressor; momentum is still a top
  loss reason; fatigue and the `mid` zone remain minor; Focus has no card.

## Match length – 2026-11-03 (150 matches per row)

Format override via `npm run sim -- --games N --sets N` (simulation only). Duration assumes ~25 s per rally
(15–20 s planning, 1.6 s replay, a few seconds reading the result) – not measured with players.

| Format | Reader matches (Tide / Stone) | Rallies, Reader mean (p90) | ≈ minutes | Reader wins from 2 games down | Saver matches |
|---|---|---|---|---|---|
| 1 set to 3 (TB 3–3) | 86 % / 77 % | 23.6 / 22.5 (42 / 35) | ~9–10 | 7 % / 6 % of wins | 30 % / 23 % |
| **1 set to 4 (current)** | 87 % / 84 % | 30.1 / 30.0 (45 / 45) | ~12–13 | 8 % / 12 % | 30 % / 19 % |
| 1 set to 5 | 91 % / 86 % | 36.9 / 37.1 (52 / 56) | ~15–16 | 11 % / 16 % | 27 % / 13 % |
| Best of 3 sets to 3 | 94 % / 88 % | 50.4 / 50.3 (76 / 78) | ~21 | 16 % / 23 % | 21 % / 11 % |

Longer formats favour the better player and allow more comebacks but cost time; shorter formats add variance
(Reader vs Defender drops to 77 %). 1 set to 6 was not run to completion (clearly longer than 5). Re-measured with
all six profiles at 200 matches in the audit below.

## Career runs – 2026-11-03 (200 runs per profile, seeds 1–200)

`npm run sim:audit -- --parts career`. Each run plays the Costa Lima Open draw with that round's opponent and
format until a loss. Round columns show matches won / played in that round; ≈ minutes assume 25 s per rally.

| Profile | Quarterfinal vs Tide (to 3) | Semifinal vs Stone (to 4) | Final vs Faro Kings (to 4) | Champion | Rallies / run | ≈ min / run |
|---|---|---|---|---|---|---|
| Saver | 31 % of 200 | 21 % of 62 | 8 % of 13 | 1 % | 43 | 18 |
| UI greedy + hints v2 + tags | 26 % of 200 | 14 % of 51 | 14 % of 7 | 1 % | 36 | 15 |
| Plan follower | 74 % of 200 | 53 % of 147 | 54 % of 78 | 21 % | 63 | 26 |
| **Reader** | 83 % of 200 | 80 % of 166 | **61 % of 132** | **41 %** | 73 | 30 |
| Optimal (benchmark) | 87 % of 200 | 81 % of 173 | 71 % of 140 | 50 % | 73 | 30 |

**Final boss tuning (Faro Kings, Aggressor):** smash/volley as Tide Breakers (13/11); both players mental 4
(composure on big points) and stamina 4.

| Lob / drive threat | Reader in the final | Reader champion |
|---|---|---|
| 10 / 10 | 52 % | 35 % |
| 9 / 9 | 76 % | 50 % |
| **9 / 10 (shipped)** | **61 %** | **41 %** |

At 9 / 9 the final was easier than the semifinal. At 10 / 10 it was a coin flip for a skilled reader. At 9 / 10 the
final is the hardest round, and a skilled UI player wins the tournament about 2 times in 5. That is a fair target
for a first run with no rewards between rounds yet.

**What it shows:**
- A full run takes ~30 min for skilled play (3 matches). That is too long for one session once rewards and events
  are added, so keep regular rounds at 3 games.
- Mid-skill players rarely get past the quarterfinal (26–31 %), so the learning curve still dominates the run
  experience. The playtest must show whether real players beat the stepwise model; rewards between rounds are the
  next lever (deck improvement), not lower threats.

### Card rewards (200 runs per profile and draft policy)

`npm run sim:audit -- --parts career` now drafts after each won round except the final: **skip**, **random**, or
**priority** (a fixed order from the card-readiness audit: Víbora > Poach > Off the Glass > Chiquita > Bandeja >
Globo > Second Wind > Split Step > Por Tres > ¡Mía!).

| Profile | Rewards | Semifinal | Final | Champion | Most taken |
|---|---|---|---|---|---|
| Saver | skip / random / priority | 21 / 18 / 13 % | 8 / 9 / 25 % (n ≤ 13) | 1 / 1 / 1 % | – / mixed / Víbora |
| Plan follower | skip / random / priority | 53 / 52 / 60 % | 54 / 59 / 72 % | **21 / 23 / 32 %** | – / Bandeja, Off the Glass / Víbora, Poach |
| Reader | skip / random / priority | 80 / 79 / 85 % | 61 / 66 / 74 % | **41 / 43 / 53 %** | – / Víbora, Off the Glass / Víbora, Poach |

The quarterfinal is unchanged (no reward before it). Run length is unchanged (~70 rallies, ~30 min for skilled play).

**What it shows:**
- **The choice matters.** A random pick is worth almost nothing (+2 pp champion); a deliberate pick is worth
  +11–12 pp. Skipping is a fair baseline, not a trap.
- **The final stays the hardest round** with good drafting (Reader 74 % vs 85 % in the semifinal), so no retune.
- **Generic cards dominate the draft.** The best simple policy is "take Víbora, then Poach", which matches the
  readiness finding that they are good everywhere. Drafting needs situational cards and archetypes to be
  interesting: the next card milestone (tags + new roles) should make the best pick depend on the deck and the next
  opponent.
- **Rewards don't fix the learning curve.** Saver barely changes, because it rarely gets past the quarterfinal
  where no reward exists yet.

## Cards and roles – 2026-11-03 (200 matches / runs per row, seeds 1–200)

`npm run sim:audit -- --parts roles [--roles readiness,context,career,glass]` (`sim/experiments/roles.ts`). Ten
reward-only cards and five roles (see GAMEPLAY_SYSTEMS → Cards). The starter deck is unchanged, so every earlier
baseline (`npm run sim`, balance guard, playtest seeds) still holds.

### Readiness – starter deck + one copy of each new card (24 cards), Reader

Play rate when in hand; spread = largest difference across the shown plan; ΔFcst = average forecast gain when played.

| Card | Role | Play Tide / Stone / Faro | Spread | ΔFcst | Answer hit | Verdict |
|---|---|---|---|---|---|---|
| Bloqueo | Glass | 52 / 48 / 47 % | 10–12 % | 7–9 pt | – | Enabler; replaces itself |
| Bajada | Glass | 33 / 36 / 33 % | 6–20 % | 52–59 pt | – | Strong when enabled, rarely enabled |
| Contrapared | Glass | 34 / **51** / 35 % | 17–31 % | 10–18 pt | 31 / **56** / 29 % | Anti-Defender (lobs) |
| Remate | Net | 51 / **69** / 51 % | **46–53 %** | 45–55 pt | – | Situational: rivals deep (vs lob/drive plans) |
| Dejada | Read | 38 / **57** / 36 % | 19–34 % | 18–21 pt | 30 / 36 / 35 % | Anti-drive; best vs the Defender |
| Transición | Read | 24 / 37 / 21 % | 5–12 % | 12–21 pt | – | Niche hedge |
| Timeout | Tempo | 22 / 22 / 18 % | 11–12 % | ~1 pt | – | Multi-rally setup (forecast can't see it) |
| Respiro | Tempo | 44 / 48 / 39 % | 9–21 % | 5–6 pt | – | Played when fatigued |
| Lectura | Tempo | 26 / 29 / 28 % | 3–12 % | 1–2 pt | – | Hand quality |
| Rulo | Power | 37 / 35 / 39 % | 8–20 % | 28–30 pt | – | Solid; below Víbora |

Víbora (73–78 %) and Poach (60–66 %) keep their play rates when they are in hand – they are still the best generic
cards. **Tuned during the milestone:** Timeout was 1 energy and played 70–83 % everywhere (a same-rally discount
engine) → 2 energy, 18–22 %. Respiro was 1 energy and played 8–12 % → free, 39–48 %. Bajada needed 2 Guard and was
rarely enabled → any Guard, +3. Bloqueo was +2 Guard and made every deck worse (−3…−9 pp) → +2 Guard and draw 1,
now neutral to slightly positive (−2…+3 pp).

### Pick value in context – Reader, match win % with the deck + one card, pp vs skipping

Measured before the Bloqueo change (Bloqueo rows are from the focused re-measure). Noise is about ±4 pp.

| Context | Skip | Best picks | Víbora / Poach rank |
|---|---|---|---|
| Starter vs Stone Wall (Defender) | 82 % | Bandeja +6, Respiro +5, Víbora +2, Contrapared +2 | #3 / #5 |
| Starter vs Faro Kings (Aggressor) | 69 % | Víbora +7, Chiquita +3, Remate +2, Poach +1 | #1 / #4 |
| Starter vs Tide Breakers (Aggressor) | 89 % | Chiquita +5, Víbora +2, Poach +2, Off the Glass +1 | #2 / #3 |
| Starter + Remate vs Stone Wall | 82 % | Bandeja +11, Respiro +10, Remate +9, Víbora +7, Rulo +7 | #4 / #9 |

- **The best pick depends on the next opponent.** Bandeja is +6 against the lobbing Defender and −11 against Faro
  Kings. Contrapared +2 / −7, Respiro +5 / 0, Chiquita +1 / +3 / +5.
- **…and on the deck.** With a Remate already in the deck, Rulo goes from −7 to +7 and ¡Mía! from −13 to +3, while
  Poach drops from #5 to #9.
- **Skipping is a real option.** Most cards make a 14-card deck slightly worse, including second copies of starter
  cards (Por Tres −12, Split Step −11, ¡Mía! −13 vs Stone Wall). Thin decks draw their best cards more often.
- **The Glass counter is the weak plan for the simulated reader.** Bajada stays −6…+2 even with Bloqueo. Its forecast
  gain when played is the highest of the new cards, so sequencing (guard first) is likely the problem, not raw
  value. This is a playtest question.

### Career runs with the 20-card pool

Draft policies:
- **skip**
- **random**
- **generic:** the old Víbora > Poach … order, new cards last.
- **scout:** the option with the best measured value against the next opponent.

| Profile | Draft | Semifinal | Final | Champion | Top pick share |
|---|---|---|---|---|---|
| Plan follower | skip / random / generic / scout | 53 / 54 / 59 / 62 % | 54 / 51 / 59 / 60 % | 21 / 21 / 26 / **28 %** | – / 8 / 17 / 13 % |
| Reader | skip / random / generic / scout | 80 / 82 / 81 / 81 % | 61 / 60 / 66 / 66 % | 41 / 41 / 45 / 44 % | – / 7 / 16 / 12 % |

- **No card dominates the draft any more:** the most-taken card is 7–17 % of picks. With the 10-card pool, the
  priority policy took Víbora / Poach almost every time.
- **Drafting is worth +4–7 pp of championships**, less than the +12 pp of the 10-card pool. With 20 cards the
  strongest staples are offered less often, and a random pick is now worth nothing. The reward choice matters more
  per decision but adds less power. Fine for now: difficulty is unchanged, and the next lever is events (removal,
  upgrades), not stronger cards.
- **scout ≈ generic for the Reader.** Picking for the next opponent beats picking by a fixed order only for the
  Plan follower (+2 pp). The context table shows real differences, but they are small next to match noise.

## Tournament map – 2026-11-03 (200 matches / runs per row, seeds 1–200)

Measured with `npm run sim:audit -- --parts map`:

- `--map values --opp stone-wall` and `--opp faro-kings` (run them in parallel, ~6 min each) write
  `sim/.cache/map-values-<opp>.json`.
- `--map career` reads those files.

### What a stop is worth

The Reader plays the starter deck with one change, against the next round's opponent: 1 set to 4, paired seeds.
Values are pp of match wins.

| vs | Starter | Clinic (add) | Coach (remove) | Training (upgrade) |
|---|---|---|---|---|
| Stone Wall (SF) | 82 % | best +6 (Bandeja, Respiro) · mean −3 | best +9 (Por Tres), Globo +6, ¡Mía! +5 · mean 0 | best +15 (Lectura), Bandeja +12, ¡Mía! +12 · mean +6 |
| Faro Kings (Final) | 69 % | best +7 (Víbora), Chiquita +3 · mean −5 | best +6 (Por Tres, Second Wind) · mean −3 | best +14 (Poach, Respiro, ¡Mía!, Transición) · mean +9 |

- **Training is almost always a gain**, because an upgrade is never worse (tested).
- **Clinic is situational.** Most cards make a 14-card deck slightly worse; the right card for the next opponent
  helps.
- **Coach helps when it cuts a weak card:** Por Tres, Second Wind, ¡Mía!, Globo.
- **Context still matters:**
  - Bandeja is +6 as a Clinic pick vs Stone Wall but −11 vs Faro Kings.
  - Cutting Bandeja is −6 vs Stone Wall but +1 vs Faro Kings.
  - Cutting Víbora is −11 vs Stone Wall and −29 vs Faro Kings.
- **Tuned:** Timeout+ at 1 energy measured +15 / +28. That is the same-rally discount engine that decision 52
  removed. It is now 2 energy plus "Draw 1": +5 / +10.

### Career runs on the map

The policies choose cards by the value tables above, against the next opponent:

| Policy | How it travels the map |
|---|---|
| **draft only** | The old structure: one Clinic per gap, no other stops. |
| **skip** | Skips every stop. |
| **random** | Random lanes and random choices. |
| **clinics / coachs / trainings** | Prefers that stop kind. |
| **planner** | Plans the leg by table value. |

| Profile | draft only | skip | random | clinics | coaches | trainings | planner |
|---|---|---|---|---|---|---|---|
| Plan follower – champion | 26 % | 21 % | 28 % | 32 % | 44 % | 46 % | **48 %** |
| Reader – semifinal | 84 % | 80 % | 83 % | 89 % | 93 % | 95 % | 95 % |
| Reader – final | 76 % | 61 % | 67 % | 80 % | 82 % | 92 % | 96 % |
| **Reader – champion** | 54 % | 41 % | 46 % | 59 % | 64 % | 73 % | **76 %** |

- **First version, with each kind in every column:** Training could be taken twice per leg. The Reader planner
  reached 81 % champion and the trainings policy 81 %. Now there is one Training per leg: 76 % and 73 %.
- **The map's choices matter:**
  - A random traveller gains only +5 pp over skipping.
  - A deliberate one gains +35 pp: card choice plus path.
  - Every stop kind beats skipping, and the best kind depends on the deck. The planner mixes Coach (cut Por Tres,
    Second Wind) with Training (Bandeja, Poach).
- **The run is now easy for skilled play.** 76 % champion for the Reader, and 73 % for a simple "always train"
  rule, against 41 % with no stops. The map adds the power the roadmap asked for (decision 42: rewards are the
  lever, not lower threat), but difficulty has not been retuned for it.
  - The semifinal is nearly a formality (95 %).
  - Open decision for the creative director: retune the semifinal and final, add a round, or make stops cost
    something (see ROADMAP).
- **Most taken choices are generic** (cut Por Tres, train Bandeja or Poach), because the starter deck has clear
  weak and strong cards. Situational picks show up in the Clinic.

### Difficulty with the map: rivals in form

Rivals in form add threat to every shot in a round (`TournamentRound.form`). Swept with
`--map career --forms 0/1/1,0/1/2,0/2/2,0/2/3` (QF / SF / Final):

| Form | Reader skip | Reader draft only | Reader trainings | Reader planner | Plan follower planner |
|---|---|---|---|---|---|
| 0 / 0 / 0 (before) | 41 % | 54 % | 73 % | 76 % | 48 % |
| **0 / 1 / 1 (shipped)** | **8 %** | **12 %** | **39 %** | **46 %** | **21 %** |
| 0 / 1 / 2 | 3 % | 2 % | 12 % | 11 % | 12 % |
| 0 / 2 / 2 | 1 % | 0 % | 4 % | 6 % | 5 % |

Champion rates; 200 runs each.

**Shipped 0 / 1 / 1**, for these reasons:

- A skilled player who uses the map wins about half the runs. "Always train" wins 39 %.
- With no stops, a run is won only 8 % of the time, so the map's choices decide the run.
- With form, the semifinal is a real match again: 80 % for the planner, 43 % with no stops. The final is the
  hardest round (68 %).
- One point of threat is a coarse step: +2 in the final already drops the planner to 11 %.

The quarterfinal is unchanged, and quick matches and the playtest seeds keep the plain profiles.

## First quarterfinal – 2026-11-03 (200 matches per row, 1 set to 3, starter deck)

`npm run sim:audit -- --parts qf`:

| Profile | Tide Breakers | Brisa Norte | Stone Wall | Debut (Tide) vs field average |
|---|---|---|---|---|
| UI greedy + hints v2 + tags | 34 % | 27 % | 28 % | +4 pp |
| Saver + hints v2 | 40 % | 36 % | 21 % | +8 pp |
| Plan follower | 78 % | 73 % | 56 % | +9 pp |
| Reader | 87 % | 84 % | 75 % | +5 pp |

- **The debut draw helps a little.** It gives +4–9 pp in the first match.
- **The simulated mid-skill player still wins only about a third of quarterfinals.** Its gap is the energy economy
  (audit above). The coach notes teach exactly that, and teaching can't be simulated. The playtest has to show
  whether notes move real players.

## Run variety: Controller and the drawn field – 2026-11-03 (200 matches / 300 runs per row)

### Brisa Norte (Controller) as an opponent

Quick-match format, 1 set to 4, starter deck. `npm run sim -- --opponents all`:

| Opponent | Plan follower | Reader | Optimal |
|---|---|---|---|
| Tide Breakers | 82 % | 89 % | 87 % |
| **Brisa Norte** | **71 %** | **88 %** | **82 %** |
| Stone Wall | 60 % | 82 % | 86 % |
| Faro Kings | 59 % | 69 % | 66 % |

Brisa Norte sits between the two field teams. A reading player handles it best, because its response odds are
in the outlook like any other rival's.

### Habits: do they fire, and does the Controller react?

`--parts variety`, Reader. Shares are of rallies.

| Opponent | Net habit | Guard habit | Attack habit | Lob, net habit / none | Smash+volley, Guard habit / none |
|---|---|---|---|---|---|
| Tide Breakers (control) | 45 % | 16 % | 3 % | 22 / 24 % | 53 / 53 % |
| Stone Wall (control) | 19 % | 21 % | 13 % | 54 / 53 % | 13 / 14 % |
| **Brisa Norte** | 26 % | 13 % | 8 % | **48 / 34 %** | **48 / 37 %** |

- **The first version counted any rally at the net.** The server starts there, so the net habit showed in 70–86 %
  of rallies for everyone. It now counts only rallies the rivals served.
- **The Guard threshold went from 2 to 1.** At 2 the habit never fired with the starter deck.
- Only Brisa Norte shifts its shots. The control rows don't move.

### Career runs with the drawn field

Rivals in form 0/1/1, 300 runs per row; per-draw cells have about 45–60 runs (noisy).

| Profile | Policy | Champion | By draw (QF→SF) |
|---|---|---|---|
| Reader | skip | 10 % | 7–14 % |
| Reader | draft only | 10 % | 4–15 % |
| Reader | trainings | 35 % | 19–46 % |
| **Reader** | **planner** | **43 %** | Stone→Tide 28 %, Stone→Brisa 35 %, Tide→Brisa 41 %, Brisa→Stone 45 %, Tide→Stone 50 %, Brisa→Tide 52 % |
| Plan follower | planner | 21 % | 13–30 % |

- **Difficulty holds:** 43 % here against 46 % with the fixed Tide→Stone draw.
- **The hardest draw is Stone Wall in the quarterfinal** (regular format, no map before it), then Tide Breakers in
  form.
- **Choices follow the opponent more.** The planner now also cuts Bandeja, which is +6 vs Tide Breakers but −6 vs
  Stone Wall.

## Concentration feedback – 2026-11-03 (200 matches per row, seeds 1–200)

Added in production: the **"enough"** tip ("…more cards add little here. What you don't spend carries over: N energy
next rally."), calmer **watch** warnings (likely responses; possible ones only after a commitment and still
exposed), and the action area line "If you stop now, next rally: 3 +2 carried". Hint generations:
- **v1:** Tough point, then the energy-saving hint (previous milestone).
- **v2:** v1 + "enough".

**First try, dropped:** a pre-commit "Good point to bank" hint, using the same search with a bank value. It fired
in 0 % of rallies: whenever nothing in hand is worth its energy, "Tough point" already shows. The gap is
over-spending after a commitment, not failing to save before one.

**Energy-worth sweep** for "enough" (UI greedy + hints v1 + tags + enough; `--parts enough`; matches Tide / Stone):

| Worth per carried energy | 0 (never) | 0.08 | **0.12** | 0.16 | 0.20 |
|---|---|---|---|---|---|
| Matches | 23 / 23 % | 23 / 27 % | **27 / 26 %** | 31 / 23 % | 35 / 22 % |

0.12 is the only value that helps against both rivals. The effects are small, about the noise of a paired
200-match run (±3 pp). Higher values help vs the Aggressor and hurt vs the Defender.

**Validation** (`--parts feedback`; matches / points):

| Profile | Tide | Stone | Banked / rally |
|---|---|---|---|
| UI greedy (ignores hints) | 10 % / 38 % | 7 % / 36 % | 0.15 / 0.07 |
| + old hints | 20 % / 44 % | 17 % / 43 % | 0.49 / 0.38 |
| + hints v1 + tags | 24 % / 45 % | 23 % / 45 % | 0.43 / 0.36 |
| **+ hints v2 + tags** | **27 % / 46 %** | **26 % / 46 %** | 0.44 / 0.38 |
| Saver → Saver + hints v2 | 29 → 36 % / 47 → 48 % | 18 → 18 % / 44 → 45 % | 0.53 → 0.56 / 0.54 → 0.58 |
| Reader / Optimal (observed) | 89 / 87 % | 82 / 86 % | – |

| Hint | Tide | Stone | Notes |
|---|---|---|---|
| "Enough" shown (any time) | 1–9 % of rallies | 1–6 % | Reader **stops when it shows 97 %**, Optimal 84–87 %: it agrees with skilled play |
| Watch warning, UI greedy / hint follower / Reader / Optimal | 33 / 25 / 35 / 35 % | **85 / 67 / 76 / 81 %** | was 38 / 33 / 44 / 43 % and 99 / 81 / 92 / 91 % |
| Calibration (favorable / neutral / unfavorable won) | 85–90 / 48–53 / 3–9 % | 86–90 / 50–54 / 3–11 % | unchanged |

Findings:
- Over the whole feedback work, the stepwise UI player went from 10 / 7 % to **27 / 26 %** matches, about Saver
  level (29 / 18 %). Reader and Optimal are untouched.
- "Enough" is rare (≤ 9 %) and agrees with skilled play almost every time it shows. It teaches concentration
  where it applies, but it applies rarely: most over-spending happens on points the hand can still improve.
- The watch warning is calmer vs the Aggressor and somewhat calmer vs the Defender. Against the Defender it is
  still on most rallies, because the Defender almost always has a likely or open answer. That is its identity,
  so further cuts would hide real information.
- Not measurable in the simulator: whether people read and believe the tips. That is the playtest's job
  (`docs/PLAYTEST.md`).

## Energy-economy feedback – 2026-11-03 (200 matches per row, seeds 1–200)

Production feedback added this milestone (rules in GAMEPLAY_SYSTEMS.md → "Player feedback"):
- an energy-saving hint after a commitment;
- coverage warnings about responses (exposed or contested);
- plan tips that only name cards in hand, and an archetype-aware drive tip;
- "Answers the likely …" card tags;
- an outcome cause on every result.

No threat, Momentum, resolution, card, format or energy rule changed. Measured with
`npm run sim:audit -- --parts feedback` (`sim/experiments/feedback.ts`). Hint-following profiles act on what the
panel says; Saver, Reader and Optimal keep their own decisions and are observed.

| Profile | Tide: matches / points | Stone: matches / points | Banked / rally | Decisions differ vs no hints |
|---|---|---|---|---|
| UI greedy (ignores hints) | 10 % / 38 % | 7 % / 36 % | 0.15 / 0.07 | – |
| UI greedy + **old** hints (Tough point) | 20 % / 44 % | 17 % / 43 % | 0.49 / 0.38 | 20 / 19 % |
| UI greedy + **new** hints (Tough point + save) | 20 % / 44 % | 16 % / 43 % | 0.47 / 0.38 | 20 / 18 % |
| UI greedy + new hints + **card tags** | **24 % / 45 %** | **23 % / 45 %** | 0.43 / 0.36 | 34 / 32 % |
| UI greedy + Tough point at < 35 % (experiment, not shipped) | 22 % / 44 % | 16 % / 43 % | 0.51 / 0.47 | 21 / 23 % |
| Saver / Saver + new hints | 29 → 27 % / 47 → 46 % | 18 → 17 % / 44 % | 0.53 / 0.54 | 0 % |
| Reader (observed) | 89 % / 63 % | 82 % / 61 % | 0.58 / 0.43 | – |
| Optimal (observed) | 87 % / 62 % | 86 % / 62 % | 0.34 / 0.30 | – |

**Hint frequency and accuracy** (share of rallies):

| Profile | Tough point (before cards) | Save hint (any time) | Save hint still on at End Rally → rally won | Watch warning (Tide / Stone) | ≥ 1 tag in the starting hand | Tagged plays whose shot came |
|---|---|---|---|---|---|---|
| UI greedy (ignores hints) | 25–28 % | 6–7 % (keeps playing 97–98 %) | – | 38 / 99 % | 51–61 % | 75–76 % |
| UI greedy + new hints + tags | 19–21 % | 1 % | 14–16 % | 33 / 81 % | 45–51 % | 71–76 % |
| Reader | 11–12 % | 1–2 % (keeps playing 37–50 %) | 16–22 % | 44 / 92 % | 48–55 % | 74–77 % |
| Optimal | 13–18 % | 1–2 % (keeps playing 36–63 %) | 2–11 % | 43 / 91 % | 47–56 % | 73–77 % |

**Calibration is unchanged.** Words → rally won across all profiles: favorable 85–90 %, neutral 49–54 %,
unfavorable 3–11 %.

**Outcome causes** (share of lost rallies):

| Profile | Saved | Bounce | Read | Commitment |
|---|---|---|---|---|
| UI greedy (ignores hints) | 5–11 % | 11–12 % | 4–10 % | **73–74 %** |
| UI greedy + new hints + tags | 34–40 % | 13–14 % | 6–12 % | 40–41 % |
| Reader | 31–43 % | **31–33 %** | 8–10 % | 16–28 % |
| Optimal | 30–44 % | 20–23 % | 9–13 % | 27–35 % |

Wins: 34–59 % "answered" (higher for stronger play), 5–20 % lucky bounce.

Findings:
- **The new save hint is accurate but rarely needed.** When it is still showing at End Rally, the rally is won only
  2–22 % of the time. It appears in 1–2 % of rallies for players who follow it, and in 6–7 % for those who don't.
  Because the old "Tough point" already re-evaluated after cards, old vs new hints give the same results (20 / 17 %
  vs 20 / 16 %). The milestone's main fix is that the after-commit case now has its own correct text and rules:
  never on big points, never when nothing can be saved, cautious with a draw card in hand.
- **Card tags help most:** +4 / +7 pp matches and +1 / +2 pp points over the new hints alone. When a tagged card
  was played, its shot came 71–79 % of the time. Tags change a third of the stepwise decisions without
  touching skilled play.
- **Feedback makes the learning signal visible.** For a player who spends every rally, 73–74 % of losses read
  "outweighed what you committed". With hints that falls to ~40 %, and "saved" rises to 34–40 %. For skilled
  play, a third of losses are honest bounces, which the result line now says.
- **Skilled play is unaffected** (Reader, Optimal unchanged; Saver decisions differ 0 %). Saver already
  avoids the cases the hints address.
- **Raising the pre-commit Tough-point threshold to the unfavorable band** (< 35 %) adds nothing (22 / 16 %), so
  it was not shipped.
- **Limits.**
  - The remaining gap to "UI greedy + bank" (53 / 30 %) is about valuing energy *before* committing and
    concentrating it, which a per-rally hint cannot teach.
  - The watch warning shows in 81–99 % of rallies vs the Defender: informative, but close to always-on.
  - Optimal plays on after the save hint in 36–63 % of those rare cases (e.g. cheap or temporary-energy plays),
    so the hint is advice, not a rule.
  - Profiles do not learn; real players might improve over a session in ways the simulator cannot show.

## Audit: learning curve, Momentum, format and cards – 2026-11-03 (200 matches per row, seeds 1–200)

`npm run sim:audit -- --parts learning,momentum,format,cards` (`sim/experiments/audit.ts`). Simulation only:
no production rule or UI changed. Experiments are strategy profiles and rally models in `sim/experiments/`
that resolve with the production engine. The four parts take ~6 / ~25 / ~25 / ~1 min; run them in parallel.

### Learning curve – why Greedy and Saver lose

Each profile changes **one** thing relative to a neighbour (`sim/experiments/learning.ts`), so each gap has
one cause. "UI greedy" is the mid-skill human model: it sees the outlook words and the Clash meter
(pressure vs. plan threat), plays one card at a time while that improves, and never saves on purpose.

| Profile | What changes | Tide: matches / points | Stone: matches / points | Banked / rally |
|---|---|---|---|---|
| Random | – | 0 % / 17 % | 0 % / 17 % | 0.99 |
| Face value | plays the biggest printed Pressure/Guard | 2 % / 26 % | 1 % / 28 % | 0.01 |
| Greedy (exact odds) | one card at a time, no saving | 5 % / 33 % | 3 % / 34 % | 0.00 |
| Words greedy (no meter) | Greedy with UI words only | 2 % / 28 % | 5 % / 34 % | 1.18 / 0.38 |
| **UI greedy** (words + meter) | Greedy with what the UI shows | 10 % / 38 % | 7 % / 36 % | 0.15 / 0.07 |
| Greedy + Tough-point hint | concedes when the production hint fires | 20 % / 44 % | 13 % / 43 % | 0.59 / 0.36 |
| Saver | concedes normal points < 35 % | 29 % / 47 % | 18 % / 44 % | 0.53 |
| Greedy + bank value | values carried energy | 14 % / 41 % | 33 % / 48 % | 0.95 / 0.75 |
| **UI greedy + bank** | values carried energy | **53 % / 51 %** | **30 % / 48 %** | 0.84 / 0.66 |
| Coached (prototype hints) | UI greedy + bank + coverage advice | 54 % / 51 % | 25 % / 46 % | 0.84 / 0.67 |
| Search, no bank value | every card sequence, energy worth nothing later | 42 % / 49 % | 39 % / 49 % | 0.03 / 0.00 |
| Plan follower | search on UI words, shown plan only | 82 % / 59 % | 60 % / 53 % | 1.10 / 1.08 |
| Reader | search on UI words, reads responses | 89 % / 63 % | 82 % / 61 % | 0.58 / 0.43 |
| Optimal (benchmark) | search + bank value, exact odds | 87 % / 62 % | 86 % / 62 % | 0.34 / 0.30 |

**Gap to Optimal from the same state** (100 matches; the game follows the profile, Optimal's choice is only
recorded; "gap + bank" counts carried energy at `BANK_VALUE`):

| Profile | Gap + bank (Tide / Stone) | Rallies > 10 pt worse | Plays more than Optimal (per 100 rallies) | Plays less than Optimal |
|---|---|---|---|---|
| Greedy | 14.8 / 14.3 pt | 26–30 % | Por Tres 15–17, Bandeja 19 (Tide) | Bandeja 13–30, Off the Glass 11–12, Second Wind 10–11 |
| Saver | 10.6 / 13.2 pt | 32–39 % | Por Tres 11–13 | Bandeja 22–37, Off the Glass 17–18, Globo 12–17 |
| UI greedy | 14.3 / 13.9 pt | 29–30 % | Por Tres 16 | Bandeja 18–28, Off the Glass 15–16, Second Wind 12–13 |
| UI greedy + bank | 15.9 / 16.7 pt | 49–50 % | Por Tres 10–11 | Bandeja 32–39, Off the Glass 26–27, Second Wind 21–22, Globo 15–20 |
| Reader | 4.9 / 4.5 pt | 29–33 % | – (≤ 8) | Bandeja 14–15, Off the Glass 12 |

**Causes, ranked by measured effect:**

1. **Energy management across rallies (largest).** Win chance is a step function of committed energy: a
   rally is won by a concentrated investment, and a partial one is worth almost nothing. A player who spends
   every rally finishes 47–52 % of rallies below a 20 % forecast *after spending*. Valuing carried energy
   alone lifts UI greedy from 10 % → 53 % (Tide) and 7 % → 30 % (Stone). Optimal without bank value falls to
   39–42 %. The UI teaches saving only through the "Tough point" tip, and that tip alone is worth +10–15 pp.
2. **Conditional card value / sequencing (second).** One-card-at-a-time evaluation cannot see setups. Bandeja
   (net + lob answer), Off the Glass (drop back + answer), Globo and Second Wind (enabler) show little on their
   own, so stepwise players skip them. Por Tres shows the biggest single jump, so they over-play it. Search
   instead of stepwise is worth +36–37 pp of matches without any bank. **Por Tres is the trap card**:
   Saver plays it on 66–69 % of draws, Reader and Optimal on 25–33 %.
3. **Opponent threat creates the cliff, but is not the fix.** −1 threat on every shot: Greedy 5 → 40 %, Saver
   29 → 74 %, but Reader and Optimal reach 96–99 %. −2: everyone wins 78–100 %. Lowering threat removes the
   game for skilled players before it rescues mid-skill ones.
4. **Information is not the bottleneck.** UI greedy (words + meter) does *better* than Greedy with exact odds
   (10 / 7 % vs 5 / 3 %), and Reader ≈ Optimal. Words alone are too coarse for stepwise play, because one card
   rarely changes a word (2–5 %). The Clash meter is what gives stepwise players a gradient, so keep it.
5. **The qualitative outlook is honest** (calibration unchanged; see the production table). It does not
   mislead; it just does not teach the energy economy.
6. **Face value is a poor guide** (1–2 % matches): situational effects (positions, answers, Exposed) are most
   of a card's worth. Expected for this design, but the card UI should surface the situational part.

### Hint review (current player-facing text)

| Where | What it does | Problem found |
|---|---|---|
| Rival plan + reasons | Explains why they chose the plan | Fine. |
| Their options rows (likely/possible × covered/contested/exposed) + read | Shows why a switch may come and what is exposed | Answers *what*, not *what to do*. Nothing links a row to the cards in hand that answer it. |
| Tip: "Tough point …" | Suggests saving when the best reachable chance < 25 % | Works (+10–15 pp for Greedy), but it is the only energy guidance. Nothing warns about *half-measures*: spending energy without changing the outlook. |
| Tip: "Watch the X …" | A likely, *exposed* non-plan shot | Ignores *contested* rows and the plan itself. |
| Static per-shot tips | e.g. "Smash coming – Globo pushes them off the net.", "Safe drive – a good rally to attack." | Name cards that may not be in hand. The drive tip is a trap vs the Defender: two attack cards → lob/drive ×1.5; Bandeja/Globo take you to the net → lob ×3. |
| Outcome explanation | Top-3 factors + switch read + "lucky bounce" | Does not say what *kind* of loss it was (bounce, out-resourced, read). |

**Prototype feedback** (`sim/experiments/coaching.ts`, words only, never numbers, never "the best play"):
- `coverageAdvice`: names the weakest likely shot, why they would play it, and the hand cards that raise its
  coverage word. It finds a card in only **22–33 %** of rallies. Following it changes nothing (Coached
  54 / 25 % vs UI greedy + bank 53 / 30 %). **Not worth shipping as a "play this" hint.**
- `lossLesson`: after a loss, would a card still in hand have changed the coverage word against the actual
  shot? Only **2–4 %** of losses. **Bounce** (the plan covered the shot): 10–25 %. **Out-resourced** (nothing
  left covered it): 72–89 %. Losses are about energy and commitment, not a missed card. "You should have
  played X" would be rare and mostly misleading.

**Proposed feedback** (not implemented; for approval):
1. **Half-measure warning** (highest value). Trigger: the player has spent energy, the outlook is still
   unfavorable, and the likely shots are still exposed. Text: "Cards so far don't turn this point – unspent
   energy carries over." It targets cause #1 directly and reveals nothing the meter doesn't.
2. **Loss category line.** One of: "Your plan covered their lob – bad bounce."; "They switched because you
   crowded the net."; "Their smash outweighed what you committed – this point needed more energy or none."
   (These come from the factors and the response, which the engine already records.)
3. **Answer chips on hand cards** when a likely shot matches the card's answer ("answers the likely lob").
   Low risk: it surfaces the card's own rules text in context, which helps cause #2 without solving the rally.
4. Fix the static tips: name a card only when it is in hand, and drop "a good rally to attack" against a
   Defender at the net.

### Card and synergy readiness

Play rate when drawn by situation (Reader / Optimal). Spread = the largest difference in play rate across shown
plan and start zone; a low spread means the card is played regardless of situation. Answer hit = the share of
plays where the answer effect actually triggered.

| Card | Play (Tide / Stone) | Spread | Answer hit (Tide / Stone) | Verdict |
|---|---|---|---|---|
| Víbora | 69–76 % | 11–23 % | – | **Generic**: +4 and Exposed are good everywhere. |
| Poach | 53–61 % | 12–23 % | – | Mostly generic (bonus at the net). |
| Por Tres | 25–33 % | 9–14 % | – | Generic finisher; trap for stepwise players. |
| Bandeja | 42–43 % / 57–63 % | 13–38 % | 29–31 % / 57 % | Situational; the lob answer lands vs the Defender. |
| Globo | 50 % / 21–26 % | 7–42 % | – | Situational vs the Aggressor (played vs volley/smash plans, not lobs); weak vs the Defender, who is already deep. |
| Chiquita | 51–61 % / 48–58 % | 20–36 % | 30 % / **9 %** | The volley answer rarely triggers; played for Exposed (generic). |
| Off the Glass | 49–61 % | 14–30 % | 45–56 % | Situational, working as intended. |
| Split Step | 34–38 % | 8–20 % | 29–37 % | Rarely decisive (it adds ~4 pt of forecast when played). |
| ¡Mía! | 21–28 % | 9–11 % | – | Niche; mostly played as +1 Guard. |
| Second Wind | 43–76 % | 10–18 % | – | Enabler; value depends on the hand, not on the rival. |

**Missing tactical roles:** anything that uses the `mid` zone. Counter-attack that converts Guard into Pressure.
Interaction with Momentum (break theirs, protect yours). Fatigue recovery or tempo. Focus (no card grants it).
A second draw/hand-quality card. Multi-rally setup (pay now, gain next rally). A volley answer that matters
against the Defender.

**Traits:** there is no trait system. `CardType` (attack / position / defense / tactic) is the only taxonomy,
and it also drives the attribute bonus (attack → power, position/tactic → control), so it cannot double as a
synergy tag. Deck archetypes (net pressure, glass defence, counter-puncher) need:
- a separate `tags` list on `CardDefinition`;
- one or two effect conditions that read it (e.g. "if you played a Defense card this rally");
- answer effects broad enough to build around.

Two of today's ten cards are generic (Víbora, Poach) and two answers rarely trigger (Chiquita vs the Defender,
Split Step). **Readiness:** the engine is ready, because effects are data and the effect union is exhaustive.
The design is not ready yet: fix the energy-economy feedback first, otherwise new cards widen the skill gap
(every new conditional card is another one stepwise players can't evaluate).

### Momentum audit

Instrumentation: the runner records stacks at rally start, the net momentum term and whether it alone decided
the point (`decidedByMomentum`: without it the result flips or ties). The summary is `momentumSummary()` in
`sim/metrics.ts`. Losing a point clears all stacks, so only one team holds Momentum at any time.

| Profile (Tide / Stone) | Own stacks 0/1/2/3 | Rival stacks 0/1/2/3 | Reached cap (you / rivals) | Point win at own 0 → 3 stacks | Decided by momentum (for you / rivals) |
|---|---|---|---|---|---|
| Random | 83/10/5/2 % | 22/14/12/52 % | 22–27 % / 100 % | 16 → 22–29 % | 11 % (1 / 9–10) |
| Greedy | 67/14–15/9/9–11 % | 37/14–15/12–13/35–37 % | 63 % / 99–100 % | 27–29 → 56–63 % | 14–17 % (4–5 / 10–12) |
| Saver | 54–56/18–19/13/12–15 % | 47–49/18/13/20–22 % | 85–92 % / 98–99 % | 44–45 → 55–61 % | 11–12 % (5–7 / 5) |
| Reader | 40–42/17/12–13/29–30 % | 61–63/15/10–11/11–13 % | 97–99 % / 79–82 % | 52–55 → 78–80 % | 21–22 % (18 / 3) |
| Optimal | 41/17–18/13/29 % | 62–63/15–16/11/10–12 % | 99 % / 77–87 % | 57 → 77 % | 17 % (14 / 3) |

**Snowball and timing** (Reader; Optimal similar):

| Metric | Tide | Stone |
|---|---|---|
| Point win overall / after 3+ won / after 3+ lost | 63 / 79 / 53 % | 61 / 82 / 49 % |
| Longest point streak per match: observed vs same points shuffled | 8.3 vs 6.8 | 8.8 vs 6.6 |
| Decided by momentum, first / middle / last third of the match | 16 / 22 / 26 % | 15 / 21 / 30 % |
| Mean |net momentum|, big points vs normal points | 2.3 vs 1.9 | 2.3 vs 1.9 |

Without Momentum the observed streaks are *shorter* than shuffled (4.1–4.6 vs 5.6–5.9) and the win rate after
three won points drops to 36–44 %. The underlying game is mean-reverting: you spend after wins and bank after
losses. **Momentum is the only source of streaks.**

**Alternatives** (experiment models `sim/experiments/momentum.ts`; matches Tide / Stone):

| Model | Reader | Optimal | Saver | Greedy | Reader points | Decided (Reader) | Streak obs/shuffled (Reader) | Reader rallies |
|---|---|---|---|---|---|---|---|---|
| **Production** (cap 3, clear on loss, big point +2) | 89 / 82 % | 87 / 86 % | 29 / 18 % | 5 / 3 % | 63 / 61 % | 21 / 22 % | 8.3/6.8 · 8.8/6.6 | 30 / 31 |
| No momentum (counterfactual) | 94 / 83 % | 94 / 94 % | 25 / 20 % | 4 / 6 % | 58 / 56 % | 0 % | 4.6/5.9 · 4.5/5.9 | 34 / 37 |
| Cap 2 | 85 / 78 % | 86 / 79 % | 31 / 18 % | 7 / 3 % | 60 / 57 % | 16 / 15 % | 6.9/6.3 · 6.5/6.0 | 31 / 35 |
| Keep half on loss | 87 / 80 % | 86 / 83 % | 36 / 19 % | 6 / 5 % | 62 / 62 % | 20 / 21 % | 8.1/6.9 · 9.0/7.1 | 30 / 30 |
| Decay (−1 per point lost) | 82 / 78 % | 85 / 83 % | 25 / 16 % | 4 / 6 % | 63 / 61 % | 21 / 21 % | 8.1/6.7 · 8.4/7.0 | 28 / 30 |
| Reset each game | 87 / 76 % | 88 / 87 % | 30 / 13 % | 3 / 2 % | 60 / 57 % | 12 / 13 % | 6.0/6.0 · 5.9/5.9 | 33 / 35 |
| Big points +1 (not +2) | 87 / 82 % | 90 / 82 % | 31 / 19 % | 7 / 5 % | 63 / 61 % | 20 / 19 % | 8.1/6.6 · 8.6/6.6 | 29 / 31 |

(With point-only timing, "decay" means "−1 per point not won", because some team wins every rally.)

Findings:
- **Momentum is large and almost always present.** Mean |net| is ~2 stacks; the skilled player reaches the cap in
  97–99 % of matches, the rivals in 77–87 %. It alone decides 17–23 % of points for skilled play.
- **It amplifies whoever is winning points.** For skilled play it adds +4–5 pp of points but *costs* match wins
  (Optimal 87 / 86 % → 94 / 94 % without it). The rivals' runs are the main way a skilled player loses a match.
  For weak play it mostly belongs to the rivals: they are at the cap in 35–53 % of rallies against
  Random/Greedy.
- **It snowballs.** After three won points the skilled win rate is 78–82 % (base 61–63 %), and streaks are ~25 %
  longer than chance.
- **It matters more late.** The decided share rises from ~15 % to 26–30 % in the last third, and big points carry
  more of it.
- **It does not explain the learning curve.** Greedy and Saver win the same share of matches with or without
  Momentum (±4 pp). Their problem is the energy economy (above).
- **Alternatives:** cap 2, decay, keep-half and big-points +1 change little, or only lower skilled win rates.
  Reset-each-game is the only option that removes the excess streakiness (observed = shuffled) while
  keeping Optimal's match rate. It costs Reader −2 / −6 pp of matches, Saver vs the Defender −5 pp, and
  +3–5 rallies per match.

**Recommendation: no Momentum change now.** The data shows a real snowball, but no alternative improves the
mid-skill problem, and each one trades skilled-player results or match length for less streakiness. If
playtests show that rival runs feel unfair, test *reset each game* first: it is the only option that removes
the streak effect, and it fits padel's game-by-game rhythm. Re-measure after the energy-feedback work.

### Match format (200 matches per row)

| Format | Reader (Tide / Stone) | Optimal | Saver | Plan follower | Reader rallies mean (p90) | ≈ minutes | Reader wins from 2 games down |
|---|---|---|---|---|---|---|---|
| 1 set to 3 | 87 / 75 % | 85 / 80 % | 31 / 23 % | 78 / 56 % | 23.5 / 22.5 (40 / 35) | ~9–10 | 9 / 6 % of wins |
| **1 set to 4 (current)** | 89 / 82 % | 87 / 86 % | 29 / 18 % | 82 / 60 % | 30.2 / 30.7 (45 / 46) | ~12–13 | 11 / 12 % |
| 1 set to 5 | 92 / 85 % | 90 / 89 % | 27 / 14 % | 86 / 56 % | 36.8 / 37.9 (48 / 58) | ~15–16 | 13 / 17 % |
| Best of 3 sets to 3 | 95 / 86 % | 94 / 93 % | 23 / 10 % | 89 / 59 % | 50.0 / 51.2 (75 / 81) | ~21 | 19 / 23 % |

Random wins 0 % and Greedy 1–8 % in every format. Duration assumes ~25 s per rally (not measured with players).

- **Longer formats separate skill more:** Reader − Saver = 56 / 52 pp (to 3) → 60 / 64 (to 4) → 65 / 71 (to 5) →
  72 / 76 (Bo3). The mid-skill player loses *more* as matches get longer; a short format is kinder to
  learners.
- **Shorter formats cost comebacks** (6–9 % of skilled wins from two games down vs 11–12 % at 4) and add some
  upset risk (Reader vs Defender 75 % vs 82 %).

**Recommendation (unchanged, not implemented):**
- Regular career matches: one set to 3 (~23 rallies, ~10 min).
- Rival, semifinal and final matches: one set to 4 (~30 rallies, ~13 min, more comebacks, stronger skill
  separation).

Longer formats (to 5, best of 3) are too long for a run-based career: a full run would take more than two
hours.

**Configurable through content, not rules.** The format is already data: `TournamentInfo.format`
(`MatchFormat`), read by the scoring rules from `state.tournament.format`. When the career exists, a round
entry can carry an optional `format` that overrides the tournament's (e.g. finals and rival rounds). That
needs no new architecture and no rule code. Don't add it before there is a career map that has rounds.

## Experiment: tactical uncertainty (2026-11-02, historical – superseded by production)

Code: `sim/experiments/tacticalUncertainty.ts`, run with `npm run sim -- --model all` (or `response`,
`response-counters`, `response-shifted`). Production rules are untouched; each model adjusts the committed
state and resolves with the real `endRally`. 200 matches per row, seeds 1–200.

Models:
- **Current** – the shown intent is the shot.
- **A – rival response:** after End Rally the rivals stick to the shown plan (Aggressor 60 %, Defender 40 %) or
  react to visible commitments (your zone, attack-card count, guard, their own zone, your fatigue, big point).
- **B – A + counter bonuses:** Bandeja +3 vs lob, Off the Glass +2 guard vs smash/drive, Chiquita +2 vs volley.
- **C – A + shifted cards:** the same counters, but value moved from generic to conditional
  (Bandeja +1 / +4 vs lob, Off the Glass guard 1 / +3, Chiquita 0 / +3).

Extra profiles: **Solver vs shown plan** (exhaustive search that ignores the response – pure calculation, no
reading) and **Reader** (sees only the proposed UI words: likely/possible/unlikely × covered/contested/exposed).

| Model | Opponent | Optimal match / point | Solver match / point | Reader match / point | Saver match | Optimal fcst ≥ 95 % | Optimal rallies |
|---|---|---|---|---|---|---|---|
| Current | Tide Breakers | 100 % / 86 % | = Optimal | – | 70 % | 72 % | 19.2 |
| Current | Stone Wall | 100 % / 87 % | = Optimal | – | 66 % | 74 % | 18.8 |
| A | Tide Breakers | 95 % / 69 % | 98 % / 74 % | 97 % / 70 % | 42 % | 37 % | 25.9 |
| A | Stone Wall | 89 % / 66 % | 88 % / 64 % | 89 % / 66 % | 43 % | 34 % | 27.6 |
| B | Tide Breakers | 100 % / 87 % | 100 % / 84 % | 100 % / 83 % | 81 % | 69 % | 18.9 |
| B | Stone Wall | 100 % / 94 % | 100 % / 79 % | 100 % / 86 % | 89 % | 84 % | 17.2 |
| C | Tide Breakers | 55 % / 53 % | 71 % / 56 % | 73 % / 58 % | 15 % | 19 % | 32.3 |
| C | Stone Wall | 80 % / 62 % | 66 % / 56 % | 78 % / 62 % | 13 % | 29 % | 29.6 |

Findings:
- **A** halves solvability (≥ 95 % rallies 72–74 % → 34–37 %) but **reading does not pay**: the solver that ignores
  the response does as well as Optimal, because alternative shots lead to similar outcomes.
- **B** makes reading pay (vs Defender: 94 % vs 79 % points) but pure bonuses make the game easier again.
- **C** is the right *direction*: reading beats calculation vs the Defender (+6 pp points, +12 pp matches) and
  solvability drops to 9–29 %. It is too hard as-is (no compensation for weaker cards) and matches grow to ~30 rallies.
- The proposed bands are **honest**: favorable wins 85–92 %, neutral ~50 %, unfavorable 3–13 % (Exp C).
- The archetypes differ clearly: Aggressor switches 28–29 % of the time, Defender 35–37 %; actual Defender shots
  are 53 % lobs.
- **Optimal is myopic.** Under uncertainty it spends more for small expected gains and banks less (18 % saved vs 42 %
  for Reader), so it can lose to Reader/Solver on match wins. It is not an upper bound in response models.
- The diversity metric (exp entropy of plays, 8–9.6 of 10) barely moves; Second Wind stays at 100 % and ¡Mía!
  85–98 % for strong profiles – free cards need fixing in any model.

## Experiment: exchanges inside a point (2026-11-03, prototype 1 – not shipped)

Creative-director feedback: a point is decided by one commit, so it never feels like a padel rally. Prototype
`sim/experiments/exchanges.ts` (`npm run sim:audit -- --parts exchanges [--variants …]`):
- each **exchange** is resolved with the production `endRally`;
- its margin moves an **initiative** marker (bands 3/7/11 → 1/2/3 steps, or 2/6/10);
- the point ends at ±3, and later exchanges get a new rival shot, repositioning and an energy/card budget.

40 matches per cell, 1 set to 4, starter deck. Win rates are against Tide Breakers / Stone Wall / Brisa Norte.

| Variant | Reader | Plan follower | Greedy | Exchanges per point | Decisions per match |
|---|---|---|---|---|---|
| Production (1 exchange) | 83 / 88 / 88 % | 80 / 45 / 80 % | 8 / 8 / 3 % | 1 | 30 |
| Full energy + hand every exchange | 0 / 0 / 0 % | 0 / 0 / 0 % | 0 / 0 / 0 % | 2.6 | 44 |
| Threat ×0.7, +2 energy +2 cards | 98 / 30 / 83 % | 90 / 33 / 93 % | 95 / 35 / 100 % | 4.5 | 80 |
| Threat ×0.7, narrow band | 95 / 55 / 90 % | 98 / 68 / 88 % | 98 / 63 / 98 % | 3.9 | 68 |
| Threat ×0.55, +1 energy +1 card | 18 / 0 / 3 % | 30 / 0 / 0 % | 30 / 0 / 10 % | 3.9 | 68 |

**Findings**
- The single-rally formula is built for one all-in commit per point. Rival threat (9–13) is far above the
  home team's base, so an exchange without cards loses by 7–17, and saving inside a point loses the point.
- At unchanged threat even full energy every exchange wins nothing.
- Scaling threat gives a cliff, not a curve: ×0.55 lean ≈ 0 %, ×0.7 budget ≈ 95 %.
- Rallies run long (4–5.5 exchanges per point, 70–110 decisions per match).
- **Skill stops mattering:** Greedy ≥ Reader.

**Conclusion:** exchanges cannot be bolted onto the current resolution. An exchange has to be its own, smaller
unit:
- one shot against one shot;
- small numbers;
- a three-way outcome: winner, error, keep the ball in play.

The serve and the return belong in that design as the opening exchange.

## Balance guard (`sim/balance.test.ts`)

Runs Random, Greedy, Saver, Optimal, Solver vs plan, Plan follower and Reader against every opponent on fixed
seeds 1001–1060 (60 matches) and checks broad design expectations only:
- Decisions matter: Optimal beats Random by > 30 pp of points; Reader beats Random by > 50 pp of matches.
- Reading pays: Reader ≥ Plan follower in points and matches.
- Optimal can't solve most rallies (forecast ≥ 95 % in < 50 % of rallies) and wins < 100 % of matches.
- A skilled UI-only player beats the first opponents (Reader > 60 %); Random wins < 20 %.
- The outlook is honest: favorable > 70 % won, unfavorable < 30 %, ordered (Optimal, Reader, Saver).
- Saving matters: Saver banks > 0.25 energy/rally more than Greedy and wins more matches.
- The archetypes respond differently (switch rate, lob share, net-shot share).
- No card is played ≥ 95 % of the time it is drawn by Optimal or Reader.

`sim/experiments/experiments.test.ts` checks that the audit experiments behave as described (Momentum variants
resolve like production, prototype feedback contains no numbers, profiles are deterministic).

## Audit 2026-11-02 (scratch harness, superseded by `npm run sim`)

Bot ladder, 200–300 matches per row. "Optimal" searches every card order this rally (max win chance, then
most energy left) – roughly what a careful player does with the clash-meter preview.

| Profile | Tide Breakers: matches / points / rallies | Stone Wall: matches / points / rallies |
|---|---|---|
| Coin flip per card | 0 % / 18 % / 20 | 0 % / 24 % / 22 |
| Dump all affordable | 48 % / 49 % / 31 | 42 % / 49 % / 34 |
| Greedy (one card at a time) | 52 % / 51 % / 33 | 56 % / 55 % / 32 |
| Greedy, no bank | 19 % / 42 % / 30 | 30 % / 46 % / 33 |
| Saver (greedy combo, concede < 35 %) | 95 % / 63 % / 31 | 94 % / 64 % / 31 |
| Saver, no bank | 18 % / 40 % / 31 | 28 % / 46 % / 34 |
| Only plays big points | 12 % / 36 % / 32 | 1 % / 28 % / 26 |
| **Optimal** | **100 % / 86 % / 19** | **100 % / 88 % / 18** |
| Optimal, no bank | 93 % / 65 % / 28 | 89 % / 65 % / 29 |

Findings:
- **Greedy is a poor proxy for skill.** Win chance before any card is 0 % in 99–100 % of rallies, so single
  cards often show no gain; greedy picks by hand order and spends everything (81–83 % of rallies end at 0 energy).
- **Win chance is a step function of energy.** Threat 11–14 vs. ~1 base means partial investment is worth ~0;
  concentrating energy wins. The bank enables concentration, which is why it multiplies weak play (+40 pp).
- **Rallies are mostly solved.** Optimal play reaches ≥ 95 % win chance in 73–76 % of rallies and concedes only
  2–7 %. A careful player with the exact forecast is close to unbeatable.
- **Momentum snowballs.** "Rival momentum" is the #1 loss reason for every profile.
- **Fatigue is nearly inert.** Average home fatigue 0.1–0.7 with a grace of 2; it almost never costs pressure.
- **Free cards.** Second Wind (~100 % play rate), Split Step (~90 %), ¡Mía! (95–100 % for optimal) are not decisions.
- **Mid zone unused** (0 % of rallies). Stone Wall stays at the baseline in 84–87 % of rallies.
- **Big points:** 26–29 % of rallies. Conceding all normal points does not work (1–12 % matches).
- ~~Bug~~ **fixed 2026-11-02:** the "Tough point" tip showed on 100 % of normal points (it read the 0 % pre-card
  chance). It now uses the best win chance reachable with the current hand (`bestReachableChance`, no deck peeking).

## History

Earlier measurements (before `npm run sim`; greedy broke ties by hand order):

2026-11-02, after opponent logic (200 matches per row, `Costa Lima Open` format):

| Opponent | Bot | Matches won | Points won | Rallies / match |
|---|---|---|---|---|
| Tide Breakers | greedy | 52 % | 51.5 % | 32.5 |
| Tide Breakers | saver | 95 % | 62.7 % | 30.7 |
| Tide Breakers | random | 0 % | 3.7 % | 16.6 |
| Stone Wall | greedy | 56 % | 54.6 % | 31.6 |
| Stone Wall | saver | 94 % | 64.5 % | 30.7 |
| Stone Wall | random | 0 % | 7.9 % | 17.4 |

History:
- Before the energy bank: greedy used 92 % of its energy every rally; greedy 85 % matches vs dump-all 47 %.
- Energy bank alone: saver 100 % vs greedy 91 % matches (game became too easy → threats raised).
- Six attributes: home bonuses rose sharply (greedy 95 % points) → rival threats +2, later Tide Breakers +1.

## Notes and open questions

- Mid-skill players lose to the energy economy, not to information or Momentum (audit above). Feedback
  (2026-11-03) lifted the stepwise UI player from 10 / 7 % to 27 / 26 % matches without touching skilled play; the
  rest of the gap is valuing energy before committing. Keep fixing it with feedback first; lowering threat makes skilled play trivial (−1 threat → Reader 96–99 %).
- Momentum alone decides 17–23 % of skilled points and creates the only streaks in the game; unchanged pending
  playtests (candidate if needed: reset each game).
- Point win ~63 % for a skilled player still means many lost points; that is intended (padel is a game of
  margins), but monitor frustration in real play.
- Match length depends on skill: optimal ~18 rallies (p90 22–24), mediocre ~31 (p90 46–51, max 78).
  Making the game harder will push skilled matches toward ~30 rallies, so format and difficulty must be decided together.
- Only Transición uses the `mid` zone; the defense attribute only applies when receiving at the back.
- The Glass counter (Bloqueo → Bajada) underperforms for the simulated reader (sequencing). Watch whether humans find
  it before tuning further.
- Career difficulty with the map: rivals in form +1 from the semifinal.
  - Reader planner wins 46 % of runs, no stops 8 %, Plan follower planner 21 %.
  - Mid-skill players still rarely pass the quarterfinal, which has no map before it. Watch this in the playtest.
- Drawn field: run difficulty depends on the draw (Reader planner 28–52 %); Stone Wall in the quarterfinal is the
  hardest start. Keep it unless playtests find it unfair; the fix would be a per-round pool.
