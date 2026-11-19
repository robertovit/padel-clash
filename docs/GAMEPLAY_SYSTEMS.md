# Gameplay systems

What the code does today. Numbers come from `src/game/rules/rallyConfig.ts`, `src/game/rules/energy.ts` and
`src/data/`; change them there and update this file and [BALANCING.md](BALANCING.md).

## Rally flow

```
startRally ─► planning ──playCard*──► endRally ─► resolved ──nextRally──► planning …
```

| Phase | What happens | Allowed |
|---|---|---|
| `planning` | Hand dealt, intent revealed, stakes known | `playCard`, `endRally` |
| `resolved` | Point scored, `rally.outcome` holds result + explanation | `nextRally` |

Wrong-phase calls return the state unchanged. At `nextRally` the hand and played cards go to the discard pile,
5 cards are drawn (discard reshuffles when the draw pile is empty), fatigue recovers, energy refills and a new
intent is chosen. Every rally keeps an event log (`start`, `card`, `resolve`).

**Rally start.** The serving team starts at the **net**, the receiver at the **baseline**. The rivals stand where
their chosen shot is played from. The home **receiver** is the home player on the same side as the rival hitter
(shots go cross-court).

## Read → Commit → Response

1. **Read.** At rally start the rivals choose a **plan** (`rally.plan`, see "Rival intent" below) and show it with
   its reasons. The scouting panel lists the archetype's response tendencies.
2. **Commit.** The player plays cards. The UI shows a qualitative **outlook** (favorable / neutral / unfavorable)
   and, for every possible rival shot, a **likelihood** (likely / possible / unlikely) and **coverage**
   (covered / contested / exposed). No exact win probability is shown to the player.
3. **Response.** On End Rally the rivals either stick to the plan or react to what the player *visibly*
   committed, drawn with the match RNG. The rally then resolves with the normal formula against the shot they
   actually played; `rally.intent` becomes that shot and `outcome.response` records plan, actual shot,
   probability and the read behind a switch.

**Response distribution** (`systems/rivalResponse.ts`, data in `rules/responseConfig.ts`):

```
P(shot) = stick · [shot = plan] + (1 − stick) · w(shot) / Σw
w(shot) = tendency(shot) × Π multipliers of every rule whose condition matches
```

Signals the rivals can read:

- home zone
- rival zone
- attack cards played
- guard
- home fatigue
- big point
- **habits**: what the player visibly did in earlier rallies of the match. Only the Controller reads them.
They never see exact pressure or threat, so the same visible commit always gets the same response odds.
A switched shot is hit by the rival specialist for it; the receiver is the cross-court home player (or the
partner after ¡Mía!).

| Archetype | Stick to plan | Reacts to |
|---|---|---|
| Aggressor (Tide Breakers) | 60 % | net rush → lob ×1.5 · 2+ attack cards → smash ×1.6 · your fatigue ≥ 2 → smash/volley ×1.5 · big point → smash ×2 |
| Defender (Stone Wall) | 40 % | net rush → lob ×3 · 2+ attack cards → lob/drive ×1.5 · you stay at the baseline → volley ×2.2 · big point → lob/drive ×1.5 |
| Controller (Brisa Norte) | 50 % | habit net → lob ×2.2 · habit Guard → smash/volley ×1.8 · habit attack → lob/drive ×1.7 · you stay at the baseline → volley ×1.4 |
| Everyone | – | pushed to the baseline → smash/volley ×0.3, lob/drive ×1.4 |

**Habits** (`rules/habits.ts`, `MatchState.habits`, counted at End Rally):

| Habit | Counted in a rally when |
|---|---|
| **net** | You were at the net. |
| **attack** | You played two or more attack cards. |
| **guard** | You had Guard 2 or more. |

- A habit is **established** once it shows in at least half the rallies so far, after 3 rallies (`habitsOf`).
- It uses the same visible signals as the response, so varying your game keeps a Controller guessing.

**Outlook words** (thresholds in `RESPONSE_CONFIG`): band from the expected win chance (< 35 % unfavorable,
> 65 % favorable); likelihood from the response probability (≥ 45 % likely, ≥ 15 % possible); coverage from the
win chance against that shot (≥ 65 % covered, ≥ 35 % contested).

## Player feedback (words only)

All feedback reads the **current** rally state and the same qualitative information the player sees (shown
plan, likelihood/coverage words, the hand). It never uses the draw pile or the hidden response, and it never
shows a probability.

**Panel tip** (`systems/situation.ts`, one tip, first match wins; `tipKind` names the rule):

| Kind | When | Text |
|---|---|---|
| `tough` | Normal point, no card played yet, and even the best play with this hand stays < 25 % (`HOPELESS`) | "Tough point – … saving it for a big point is a valid play." |
| `save` | Normal point, ≥ 1 card committed, energy left to bank, outlook **unfavorable** (< 35 %), and the best the hand can still reach stays unfavorable *and* gains < 10 pt (`SAVE_GAIN`) | "Your current plan is unlikely to turn this point. Unspent energy carries over." (with an affordable draw card: "… unless a draw helps …") |
| `enough` | Normal point, ≥ 1 card committed, energy left to carry, outlook **not unfavorable**, and no further play with the hand is worth the energy it costs (`ENERGY_WORTH` = 0.12 win chance per carried energy; draws count as nothing) | "You're favored already – more cards add little here. What you don't spend carries over: 5 energy next rally." |
| `watch` | A **likely** response (not the plan – its coverage is on the Clash meter) is exposed or contested; once you have committed a card, also a *possible* response that is still fully exposed. Exposed first | "Watch the deep lob: if you crowd the net, they lob – almost always. What you've committed leaves it exposed / only contests it." |
| `plan` | Otherwise: advice about the shown plan | Names a card only if it is in hand (e.g. Globo vs a smash from the net); the drive tip uses the archetype's attack read ("Safe drive planned – but under attack they absorb and reset.") |

Never on big points: `tough`, `save`, `enough` (trying to win the point is a reasonable choice there).
The action area shows what stopping now carries: "If you stop now, next rally: 3 +2 carried".

**Card tags** (`systems/cardHints.ts`): an affordable hand card with an `answer` effect gets a small tag when
the answered shot is **likely** in the state after playing it: "Answers the likely lob" (pressure answer),
"Counters the likely smash" (guard answer), "Useful if they switch" (Split Step, when a non-plan shot is
likely). It describes what the card is good against, not that it is the right play.

**Outcome cause** (`systems/outcomeCause.ts`, `RallyResult.cause`), classified from the actual resolution in
this order:

| Kind | Rule |
|---|---|
| `saved` | Lost with no card played ("You saved your energy on this point – it carries over.") |
| `bounce` | `decidedByLuck`: the rolls flipped the result (lost: "Bad bounce – …", won: "Lucky bounce – …") |
| `read` | Lost, the rivals switched, and the same commitment with the same rolls would have beaten their plan |
| `answered` | Won and an answer effect contributed ("Bandeja answered their deep lob.") |
| `commitment` | Otherwise: the commitment decided it (won: "Your commitment carried it." · lost: "Their smash outweighed what you committed.") |

## Resources

| Resource | Rules |
|---|---|
| **Energy** | Each rally: `3 − home fatigue` (min 1) **plus banked energy**. Unspent energy carries over, max 2; temporary energy (Second Wind) is spent first and never banks. Cards cost 0–3. Never below 0. |
| **Pressure** | Home attack value this rally, built by cards. |
| **Guard** | Reduces the rival threat 1:1 this rally. |
| **Threat** | Base value of the rival shot (per opponent move). |
| **Fatigue** | Team meter 0–5. Each point costs 1 energy next rally. Above the team's grace (1 + stamina bonus) each point costs 1 pressure/threat. Recovers 1 per rally. |

**Statuses** (short-lived): **Momentum** +1 per stack (max 3; win a point +1, a big point +2; losing clears it, so
only one team holds it; measured: it alone decides 17–23 % of skilled points and is the game's only source of
point streaks – BALANCING.md → "Momentum audit"),
**Focus** next card costs 1 less per stack (spent by the next card that costs energy; no current card grants it), **Exposed** +2 to the other
side per stack (cleared after the rally).

## Positions

Zones per team: `net`, `mid`, `baseline` (Transición moves you to `mid`: no net bonus, but neither the lob-over-the-net nor the deep-volley triggers apply). Cards move either team.
Holding the net gives +1. Matchups (data in `RALLY_CONFIG.matchups`):

| Rival shot | Situation | Effect |
|---|---|---|
| Lob | You at the net | Rivals +3 |
| Smash | You at the baseline | Rivals −2 (glass soaks it) |
| Volley | You at the net | Rivals −2 |
| Smash / volley | Rivals pushed to the baseline | Rivals −3 |

## Attributes

1–5, 3 = neutral; every point above/below is ±1. One job each:

| Attribute | Home team | Rivals |
|---|---|---|
| Power | Team best, once per rally if an **attack** card was played | Smash and drive |
| Control | Team best, once per rally if a **position/tactic** card was played | Lob |
| Defense | Receiver at `baseline`/`mid` | – |
| Movement | Receiver at `net` | Volley |
| Stamina | Team average (rounded) above 3 raises fatigue grace | same |
| Mental | Team average (rounded) − 3 as *Composure* on big points | same |

The rival hitter is chosen with weight `attribute²` for the shot, so the specialist usually hits it.

## Big points

Stakes are computed at rally start by playing the point both ways through the scoring rules:
*Game point*, *Break point* (receiver can win the game), *Golden point* (40–40), *Set point*, *Match point*.
On a big point the rivals get **+1 threat** and the winner gains **+2 Momentum**; Composure (Mental) applies.

## Resolution

```
home total  = card pressure + home modifiers + roll(0..3)
rival total = shot threat   + rival modifiers + roll(0..3)     (both clamped ≥ 0)
```

Higher total wins; a tie is a seeded coin flip. Modifiers: momentum, exposed, net bonus, guard, matchups,
attributes, composure, fatigue, big point. Each modifier is a `RallyFactor` with a plain-language `reason`.
The **explanation** joins the three largest factors that helped the winner (their positives, the loser's
negatives) and adds "lucky bounce" when the rolls flipped the result. When the rivals switched from their plan, the explanation starts with what they switched to and the read behind it. The forecast (`previewRally`) enumerates
all roll combinations to give an exact win chance.

## Rival plan (chosen at rally start)

Base weight = the opponent's tendency for the move. Rules multiply it:

- All: lob ×1.6 vs. a team at the net; smash ×0.7 vs. a team at the baseline.
- Aggressor: smash/volley ×1.7 on big points, ×1.4 if you have ≥2 fatigue; if they have ≥2 fatigue,
  net shots ×0.5 and safe shots ×1.5.
- Defender: lob/drive ×1.7 on big points; lob ×1.5 if you have ≥2 momentum; net shots ×1.3 if you have ≥2 fatigue.
- Controller: lob ×2.2 against a net habit, smash/volley ×1.8 against a Guard habit, lob/drive ×1.7 against an
  attack habit. The reasons say so: "You keep coming to the net – they've seen it."

Rules that raised the chosen shot are shown as its reasons.

## Cards (library: 20 cards; starter deck: 14 cards from the first 10)

**Answer** effects resolve against the rivals' *actual* shot: they pay off only when the read is right.
**Conditions** are read from the board when the card is played: your zone (`selfAt`), the rivals' zone (`rivalAt`)
and your Guard so far this rally (`guardAtLeast`). Order matters: play the enabler first.

**Roles** (`CardDefinition.role`, shown on the card footer and counted in the hub's deck list) name the plan a card
serves. They are separate from the type, which still drives attribute bonuses and what the rivals read.

| Role | Plan | Cards |
|---|---|---|
| Net | pressure from the net; finish rivals who are deep | Bandeja, Poach, Globo, Remate |
| Glass | stack Guard, then counter | Off the Glass, ¡Mía!, Bloqueo, Bajada, Contrapared |
| Read | answers to the rivals' shot, hedges | Chiquita, Split Step, Dejada, Transición |
| Tempo | energy, Focus, fatigue, cards | Second Wind, Timeout, Respiro, Lectura |
| Power | raw pressure | Víbora, Por Tres, Rulo |

**Starter cards** (the 14-card starter deck is unchanged):

| Card | Type · Role | Cost | Effect | Copies |
|---|---|---|---|---|
| Bandeja | Attack · Net | 1 | +1 pressure, move to net · **answers a lob: +4 pressure** | 3 |
| Víbora | Attack · Power | 2 | +4 pressure, rivals Exposed 1 | 1 |
| Por Tres | Attack · Power | 3 | +8 pressure, +1 own fatigue | 1 |
| Poach | Attack · Net | 2 | +3 pressure, +3 more at the net | 1 |
| Globo | Position · Net | 1 | Rivals to baseline (+1 rival fatigue), you to net, +1 pressure | 2 |
| Chiquita | Tactic · Read | 1 | Rivals Exposed 1 · **answers a volley: +3 pressure** | 1 |
| Off the Glass | Defense · Glass | 1 | +1 guard, drop to baseline · **answers a smash or drive: +3 guard** | 2 |
| Split Step | Defense · Read | 1 | Draw 1 · **if they switch from the plan: +3 guard** | 1 |
| ¡Mía! | Tactic · Glass | 1 | Your partner receives instead (receiver swap), +1 guard | 1 |
| Second Wind | Tactic · Tempo | 0 | +2 **temporary** energy (never banked), +1 own fatigue | 1 |

**Reward-only cards** (offered between rounds from the whole library):

| Card | Type · Role | Cost | Effect | Built for |
|---|---|---|---|---|
| Bloqueo | Defense · Glass | 1 | +2 guard, draw 1 (replaces itself) | enables Bajada without thinning the deck |
| Bajada | Attack · Glass | 2 | +2 pressure, **+3 more if you already have guard** | the glass counter (after any guard card) |
| Contrapared | Defense · Glass | 1 | +1 guard · **answers a lob: +4 guard** | lobbing Defenders |
| Remate | Attack · Net | 2 | +3 pressure, **+3 more if the rivals are at the baseline** | after Globo, vs deep Defenders |
| Dejada | Attack · Read | 1 | +1 pressure · **answers a drive: +4 pressure** | safe-drive plans |
| Transición | Position · Read | 1 | move to **mid court** (no lob-over-the-net or volley trigger), +1 guard | a hedge between net and baseline |
| Timeout | Tactic · Tempo | 2 | Gain 2 Focus (next card costs up to 2 less; Focus stays until used) | saving for a big point beyond the bank cap |
| Respiro | Tactic · Tempo | 0 | recover 2 own fatigue | after Por Tres / Second Wind |
| Lectura | Tactic · Tempo | 1 | draw 2 | hand quality |
| Rulo | Attack · Power | 2 | +3 pressure, **rivals lose all Momentum** | breaking a run |

## Career (tournament run)

A run plays a tournament's rounds in order (`TournamentDef` in `data/tournaments/tournaments.ts`, logic in
`game/career/career.ts`, app state in `store/careerStore.ts`). One loss ends the run; winning the final makes you
champion. Each round's match seed derives from the run seed (reproducible). Energy, fatigue and statuses reset
each match; the **run deck** carries over.

**Tournament map.** Between two rounds the run travels a short map **leg**: two columns of stops, three lanes.

- Each column holds one stop of each kind, in a seeded order (`generateMap`).
- In the first column any lane can be taken. After that, only the same lane or a neighbouring one. The middle lane
  reaches everything; the edge lanes reach two stops.
- After a won round (not the final) the leg opens. The next match can't start until both stops are taken.
- Every stop can be skipped.
- The map, the match seeds and the Clinic offers derive from the run seed, so a run is reproducible.

| Stop | What it does | Rule |
|---|---|---|
| **Clinic** | Learn a shot: add one card | 3 distinct cards from `REWARD_POOL` (all 20). Pick one, or skip. |
| **Coach** | Cut a habit: remove one card | Any card in the deck. Not below `MIN_DECK` = 8 cards. |
| **Training** | Drill a shot: upgrade one card | Replaces one copy with its trained version (`data/cards/upgrades.ts`). |

**Trained cards** (ids end in "+", e.g. `bandeja+`, name "Bandeja+"):

- Each library card has one upgrade: the same shot, one step better. That is +1 on its main number (Bandeja +2,
  Víbora +5), a lower cost (¡Mía! 0, Timeout 1, Lectura 0), or a drawback removed (Por Tres+ has no fatigue).
- Type and role don't change, and a trained card can't be trained again.
- A test checks that every upgrade is never worse on any measure.
- The card face shows a "Trained" sticker.

The hub shows the map (`features/career/TournamentMap.tsx`), the pending stop (`StopPanel.tsx`) and the run deck
with copy counts.

| Round | Kind | Opponent | Format | Form |
|---|---|---|---|---|
| Quarterfinal | regular | drawn from the field | 1 set to 3 games | – |
| Semifinal | semifinal (big match) | drawn from the field | 1 set to 4 games | +1 |
| Final | final (big match) | Faro Kings (Aggressor, final boss) | 1 set to 4 games | +1 |

**The draw.** The field is Tide Breakers (Aggressor), Stone Wall (Defender) and Brisa Norte (Controller).

- The quarterfinal and semifinal opponents are drawn from the field (`TournamentRound.pool`). The draw is seeded per
  run with no repeats, so there are six orders (`drawOpponents`, stored in `career.draw`).
- The final is always Faro Kings.
- **First tournament** (per browser): the quarterfinal is the round's `debutOpponentId`, Tide Breakers
  (`createCareer(…, debut)`, `career.debut`).
- Quick matches keep Tide Breakers and Stone Wall.

**Form** (`TournamentRound.form`, applied in `matchSetup` by `inForm`) adds threat to every rival shot in that
round. It is round data: quick matches and the shared opponent profiles are unchanged. The hub shows "In form +1"
on the map and in the next-match panel.

The format is **round data** (`TournamentRound.format`, falling back to the tournament's): regular rounds are one set
to 3, semifinals, finals and rival matches one set to 4. The app opens on the tournament hub (map, results, the next
opponent's response tendencies and scouting). A `?seed=N` URL skips the career and opens a quick match against Tide
Breakers (even seed) or Stone Wall (odd), one set to 4 – the playtest and simulator baseline.

## Scoring

0–15–30–40 with **golden point** at 40–40, one set to 4 games (win by two), tiebreak at 4–4 to 7 (win by two).
Serve alternates every game (every two points in a tiebreak). The format is **content, not rules**: the scoring
code reads `state.tournament.format` (`MatchFormat` on `TournamentInfo`), so a tournament – and later a career
round – sets it as data (see "Career" above). Measured trade-offs per format: BALANCING.md → "Match format".
