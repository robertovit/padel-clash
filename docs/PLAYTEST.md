# Playtest protocol

## Playtest kit – 2026-11 (current game)

**What it tests.** The first playtest of the whole game:

- the career run: three matches with the tournament map between them
- the drawn field, including the Controller
- the coach notes and the rally playback

The questions that matter:

- Do new players learn the loop from the coach notes alone?
- Do they understand the energy economy and why points are won or lost?
- Do the map choices feel like decisions?
- Is a run too long?

**Where to play.** No install is needed: the playable build is published as a claude.ai artifact.

- Link: https://claude.ai/artifact/NJ5GmdJDUU2xJtXy7m9EMa
- It is private until you share it from its Share menu.
- To update it: `npm run build:artifact`, then republish `dist-artifact/padel-clash.html` (Claude does this).
- It runs in a desktop browser. Use a fresh browser profile or a private window for every new player, so the coach
  notes and the first-tournament draw start from zero.

**Two ways to run a session:**

| | In person (recommended) | Remote |
|---|---|---|
| Who plays | The tester, at **your** computer, signed in as you | The tester, on their own computer, through the shared link |
| Coach notes | Start fresh: Settings → Coach notes → "Show all again" | Fresh by default |
| Report | **Send playtest report** on the hub saves it into the artifact; Claude reads it with `ArtifactData` (`playtests/<you>/runs/…`) | The same button saves a JSON file; the tester sends it to you |
| Observer notes | You write them (table below) | Ask the tester to fill in the questions in the report |

**Session (about 40 min):**

1. **Briefing (1 min).** Say only: "It's a padel card game. Think aloud." The coach notes do the teaching. Don't
   explain anything they explain.
2. **One career run** from the hub, until knocked out or champion. Most first runs end in the quarterfinal or
   semifinal.
   - If it ends within 10 minutes, start a second run. The first-tournament draw is gone by then, so the second run
     meets the full field.
3. **Report.** On the hub, open **Playtest report**. The tester answers in their own words, then presses Send. In
   person, you may type their spoken answers.
4. **Observer notes:** the table below, plus the coach-note questions.

**What to watch, in addition to O1–O10 below:**

| # | Question |
|---|---|
| C1 | Which coach notes do they read? Which do they dismiss unread? Do they act on one right after reading it? |
| C2 | Do they skip the rally playback? From which rally on? |
| C3 | On the map: do they compare stops, or click the first yellow one? Do they read the Training "Was:" line? |
| C4 | Against Brisa Norte: do they notice "Their read of you"? Do they change their game? |
| C5 | Minutes per match and per run (in the report). |

**Success criteria for this round:**

| Measure | Target | Source |
|---|---|---|
| Explains the energy bank correctly | ≥ 4 of 5 | report answer "energy" |
| Explains one loss correctly | ≥ 4 of 5 | report answer "lostWhy" |
| Takes a deliberate map choice (not the first stop every time) | ≥ 3 of 5 | C3, report "map" |
| Coach notes read rather than dismissed | most notes, most players | C1 |
| Run length | ≤ 35 min | report `minutes` |

The older protocol below (quick matches A and B with `?seed=`) still works for comparing with the simulator. Turn
the coach notes off for it.

---

## Playtest results

### Session 1 – 2026-11-03

One first-time player who knew nothing about the game, in person. The owner wrote up their remarks; the
quotes are the tester's, translated.

| Where | Remark | What it means |
|---|---|---|
| Hub, map | "Looks like buttons." The map's stops read as buttons, and on the first run it doesn't come across what the map shows. | Map nodes are styled like controls. Nothing explains the map. |
| Start | No landing page or intro: the player doesn't know what the game is. | We need a title screen or intro: what this is and what you aim for. |
| Hub, next match | "Completely lost": the next-match box (archetype, how they respond, scouting) doesn't explain itself. | The text is jargon without context. |
| Match, meter | "I don't understand the yellow number." The poster's yellow threat (9) differs from the red Plan threat (11). | Two numbers for one idea (move pressure vs. the total with modifiers). |
| Match, overall | "I feel stupid." The player doesn't see what the game is, what to aim for, or what the cards do. | The goal of a point isn't stated anywhere on screen. |
| Cards | "The cards aren't as simple as they could be." | Card text is dense, and conditions and answers are mixed together. |
| Match, statuses | Guard, Exposed and similar terms don't register. The player only watched Pressure. | Guard and Exposed vanish into the totals; the UI barely shows them. |

Open question: were coach notes on? A first run starts with them on, so most likely yes. If so, text notes alone don't carry the basics.

## Earlier protocol (quick matches, 2026-11-02)

Goal of the first human playtest: check whether real players learn the **energy economy** (commit what a point
needs, carry the rest) and **reading the rival**, and how long a match really takes. The simulator answers "what
do the rules allow"; this answers "what do people actually do and understand".

## Setup

- **Playtest build:** commit `f2323b1` (`git checkout f2323b1`, the state of PR #29). Later builds add the career
  hub, but `?seed=` still opens the same quick match (one set to 4), so later builds stay comparable.
- Before the session: `npm run e2e` (smoke tests: rally, full match, log download, phone layout) must pass.
- Build: `npm run build && npm run preview`, or `npm run dev`. Use a desktop browser; the tactical panel is
  fullest there.
- Fixed matches so results compare across players and with the simulator:
  - **Match A:** `http://localhost:5173/?seed=1002` (Tide Breakers, Aggressor)
  - **Match B:** `http://localhost:5173/?seed=1001` (Stone Wall, Defender)
  - (`?seed=` fixes the first match; the opponent alternates with the seed: even → Tide Breakers, odd → Stone Wall.)
- **Never** open `?dev` during a playtest: it shows exact probabilities.
- Later builds have sound and a settings panel; keep the defaults (sound on, normal replay) so sessions compare.
- Builds with the rally presentation play each rally out (Full playback, default). Note whether players watch it or
  skip it, and when they start skipping. Ask after the session:
  - "Did your cards feel like they did something?"
  - "Was it clear why you won or lost the point?"
- Builds from the Editorial UI on (2026-11-03) look different: the coaching tip sits next to the energy and
  "Their options vs your plan" is under **Details** in the side panel. Don't mix builds within one round of sessions.
- **Builds with coach notes** (2026-11-03 on) teach the loop in the first match. To check whether the notes work,
  give new players a **fresh browser profile** (notes on, first tournament) and play the career, not `?seed=`. For
  the comparable quick matches A and B, turn notes off in the settings. Note which lessons the player reads, which
  they dismiss unread, and whether they act on them. Ask: "Which note helped? Which was in the way?"
- 3–5 players, at least one who has never seen the game. One observer per session. ~45 minutes.

## Session

1. **Briefing (2 min).** Say only: "It's a padel card game. Win points by playing cards; the rivals react to what
   you do. Think aloud." Do not explain energy banking, the outlook words or the tags.
2. **Match A, then Match B.** The player thinks aloud. The observer writes notes, does not help, and answers rules
   questions only with "what do you think it means?".
3. **After each match:** the result screen shows match statistics (points, big points, energy saved, what points were
   lost to and won by, most played cards). Ask the player to read them aloud, then click **Download match log
   (playtest)**. This saves
   `padel-clash-match-<seed>.json`.
4. **Interview (10 min)** – questions below.

## What to observe (tick and note the rally number)

| # | Question | Notes |
|---|---|---|
| O1 | Does the player ever end a rally with energy left *on purpose*? From which rally on? | |
| O2 | Do they notice the energy carried over ("+2 banked")? Do they mention it? | |
| O3 | Do they read the tip box? Which tip made them change a decision? (Tough point / "unlikely to turn this point" / "more cards add little" / Watch the …) | |
| O4 | Do they notice the card tags ("Answers the likely lob")? Do they play the card *because* of the tag? | |
| O5 | Do they look at "Their options vs your plan" before committing? | |
| O6 | After a lost point, do they read the cause line (Bounce / Read / Commitment / Saved)? Do they agree with it? | |
| O7 | Do they ever feel cheated by a loss? When? (rolls, a switch, Momentum) | |
| O8 | Where do they hesitate longest? | |
| O9 | Anything they misread (a word, a number, a card)? | |
| O10 | Reading the match statistics: what do they conclude ("I lost a lot to Commitment…")? | |

## Interview

1. In your own words: what happens to energy you don't spend?
2. When is it a good idea to *not* play cards?
3. How did you decide which cards to play? Did the tags or tips change that?
4. What does "likely / exposed / contested" mean to you?
5. After a lost point, did you understand why you lost? Give an example.
6. Did the rivals feel predictable, random or fair? Were Tide Breakers and Stone Wall different?
7. Was the match too short, right or too long?
8. What was the most confusing moment?

## Success criteria for this milestone

| Measure | Target | Source |
|---|---|---|
| Player explains the bank correctly (Q1) | ≥ 4 of 5 | interview |
| Energy carried per rally, second match | ≥ 0.3 (sim: stepwise player with hints 0.38–0.44, Reader 0.43–0.58, Optimal 0.30–0.34) | log `summary.carriedPerRally` |
| Player can explain at least one loss cause correctly (Q5) | ≥ 4 of 5 | interview |
| Feels cheated at most once per match (O7) | most players | notes |
| Minutes per match | 10–15 (sim estimate assumed ~25 s per rally) | log `summary.minutes` |

## Sending results back

Put the JSON logs and the observer notes in one folder (e.g. `playtest-2026-11/`, **outside the repo** – logs are
outputs, not source) and share it. The logs contain no personal data: per rally, the plan, the tip kinds at deal and
at End Rally, cards played, tagged cards played, energy, outlook band (word), the rival's actual shot, the result
cause and seconds spent.
