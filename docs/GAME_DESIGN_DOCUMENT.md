# PADEL CLASH – Game Design Document

> Persistent design memory. Rules and numbers live in [GAMEPLAY_SYSTEMS.md](GAMEPLAY_SYSTEMS.md) and
> [BALANCING.md](BALANCING.md); this file holds the vision. Status markers: **[done]**, **[partial]**, **[planned]**.

## Pitch

A padel-themed tactical deckbuilding roguelite. You manage a two-player padel team through a tournament career.
Every point is a rally you play with cards: read the court, spend limited energy, out-think the rival pair.
Between matches you shape your deck and your players.

## Design pillars

1. **Tactical depth** – every card is a decision with a reason to play it *now* and a reason not to.
2. **Readable gameplay** – the player can always see why a point is favourable, and why it was won or lost.
3. **Padel identity** – net control, lobs, bandeja, víbora, chiquita, wall play, partner coverage. Real padel,
   simplified where that makes a better game.
4. **Roguelite replayability** – runs differ through rewards, players, opponents and events.
5. **Strong audiovisual identity** – a recognisable stylised 2.5D look with satisfying, purposeful feedback.

Fixed decisions: rally-based matches, stylised 2.5D court, career theme, desktop-first 16:9, SVG/CSS rendering,
hobby scope. See [DECISIONS.md](DECISIONS.md).

## Core loop

**Rally (the unit of play) [done]**
1. The rally opens with a situation: who serves, both teams' zones, what the point is worth, and the rival
   **intent** (their next shot, its threat, who hits it and why).
2. You get a hand of 5 cards and energy (3 + up to 2 banked from the last rally).
3. You play cards: they add pressure or guard, move teams, apply statuses, cost fatigue.
4. **End rally** resolves the point: your pressure vs. their threat, adjusted by position, players, statuses,
   fatigue and a small seeded roll. The result explains itself.
5. **Next rally.** Unspent energy carries over, so conceding a hopeless point to win a big one is a real choice.

**Match [done]** – padel scoring with golden point; one set to four games, tiebreak at 4–4. Big points
(game, break, golden, set, match point) raise the stakes.

**Run [planned]** – a branching tournament path: matches, training, shop, recovery, coach, rival encounters,
final. Rewards: cards, card upgrades/removal, attribute growth, equipment.

## Characters

Six attributes, 1–5, 3 is neutral. Each has one mechanical job (details in GAMEPLAY_SYSTEMS):
**Power** (finishing), **Control** (placement), **Defense** (receiving at the back), **Movement** (receiving at
the net), **Stamina** (carrying fatigue), **Mental** (composure on big points). **[done]**

| Character | Lead attribute | Side | Status |
|---|---|---|---|
| Sofia Reyes | Defense | Drive | Home team **[done]** |
| Marco Velez | Power | Revés | Home team **[done]** |
| Leo Costa | Movement | Drive | In roster, selectable later **[planned]** |
| André Moreau | Control | Revés | In roster, selectable later **[planned]** |

Special abilities, visual identity per character and character selection: **[planned]** (Phase 5).

## Cards

Categories: Attack, Defense, Position, Tactic **[done]**; Skill, Mental, Equipment **[planned]**.
Ten starter cards exist (see GAMEPLAY_SYSTEMS). Rarity, traits and synergy families (Power, Control,
Wall Master, Counter – thresholds at 2 and 4) are **[planned]**. Rule for new cards: each needs a distinct
situation where it is the best play; no card that only "adds more of the same number".

## Opponents

Rival pairs have an **archetype** that decides how they read the situation **[partial]**:

| Archetype | Behaviour | Example |
|---|---|---|
| Aggressor | Seeks the net, attacks big points and tired teams, backs off when tired | Tide Breakers **[done]** |
| Defender | Lives at the back, safe shots on big points, lobs to kill your momentum | Stone Wall **[done]** |
| Controller | Manipulates position and tempo, punishes predictable play | **[planned]** |
| Risk taker | High-threat, high-variance shots | **[planned]** |
| Balanced | Adapts to the score and your deck | **[planned]** |

Opponent behaviour must stay readable: every situational choice carries a reason shown to the player.

## Visual identity

Dark navy layered panels, lime (you, energy), orange (rival threat, primary action), turquoise (defense,
information), strong display typography (Unbounded), stylised 2.5D SVG court with visible zones, ball flight and
intent arcs. Avoid generic dashboard aesthetics. Palette in `src/styles/index.css`.

## Tactical uncertainty – Read → Commit → Response **[done]**

The rivals show a **plan** and readable tendencies; you commit cards; after End Rally
they stick to the plan or react to what you *visibly* committed (zone, aggression, guard, their position, fatigue,
big point), per archetype, with seeded randomness. They never see exact numbers, so they are learnable, not
omniscient. The player sees a band (favorable / neutral / unfavorable) and, for each possible rival shot, how
likely it is and whether the plan covers it – no exact percentages (those stay in `?dev` and the simulator).
Cards shift from generic numbers toward **answers** (Bandeja vs lob, Off the Glass vs hard shots, Chiquita vs
volley, Split Step vs a switch). Learning loop: the scouting panel lists each archetype's reactions; outcomes
explain when the rivals switched and why. Evidence: BALANCING.md.

## Known design risks

- **Solved-puzzle risk – reduced (2026-11-03).** With the response system, optimal play reaches ≥ 95 % win chance
  in 25–28 % of rallies (was 72–74 %) and no longer wins every match. Keep measuring as cards are added.
- **Match length** – with closer rallies a skilled player needs ~30 rallies per match; see BALANCING.md for the
  format recommendation.
- **Aggressor reading value is small** – the Aggressor sticks to its plan 60 % of the time, so reading it adds little
  over covering the plan. Acceptable as an archetype identity; revisit if Aggressor matches feel flat.
- **Single resolution per rally** – may feel thin later; multi-exchange rallies are a candidate for Phase 3+.
