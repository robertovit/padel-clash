/**
 * `npm run sim:audit -- [--parts learning,momentum,format,cards,feedback] [--matches N] [--seed S]`
 *
 * Match format, learning-curve, Momentum and card-readiness audit. Simulation
 * only: experiments are rally models / strategy profiles in this folder and
 * always resolve with the production engine. Seeds are fixed, so every table
 * is reproducible.
 */
import type { MatchFormat, MatchState, RallyResult } from "@/types/game";
import { OPPONENTS, OPPONENTS_BY_ID } from "@/data/opponents/rivals";
import { COSTA_LIMA_DRAW } from "@/data/tournaments/tournaments";
import { REWARD_OPTIONS, createCareer, matchSetup, recordResult } from "@/game";
import { STARTER_DECK } from "@/data/cards/starterDeck";
import { CARDS } from "@/data/cards/cards";
import { BANK_VALUE, GREEDY, OPTIMAL, PLAN_FOLLOWER, READER, RANDOM, saver, type Strategy } from "../strategies";
import { CURRENT_MODEL, type RallyModel } from "../models";
import { draftOnly } from "../careerPolicy";
import { runMatch, runSuite, type MatchRecord, type RallyRecord } from "../runner";
import { momentumSummary, summarize, type Summary } from "../metrics";
import { COACHED, LEARNING_STRATEGIES, UI_GREEDY, UI_GREEDY_BANK, shadowed, type RegretRow } from "./learning";
import { MOMENTUM_VARIANTS, shiftThreat } from "./momentum";
import { coverageAdvice, lossLesson } from "./coaching";
import { SAVER_V2, UI_GREEDY_OLD, UI_GREEDY_V1, UI_GREEDY_V1_TAGS, UI_GREEDY_V2_TAGS, observed, uiGreedyEnoughAt, type HintObservation } from "./feedback";
import { UI_GREEDY as UI_GREEDY_BASE } from "./learning";
import { roles } from "./roles";
import { map } from "./map";
import { quarterfinals, variety } from "./variety";
import { exchanges } from "./exchanges";

const pct = (x: number | null) => (x === null ? "  – " : `${(x * 100).toFixed(0)}%`.padStart(4));
const num = (x: number, d = 1) => x.toFixed(d);
const pad = (s: string, n: number) => s.padEnd(n);
const cardName = (id: string) => (CARDS as Record<string, { name: string }>)[id]?.name ?? id;

const SIX: Strategy[] = [RANDOM, GREEDY, saver(), READER, PLAN_FOLLOWER, OPTIMAL];

function args() {
  const a = new Map<string, string>();
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) if (argv[i]!.startsWith("--")) a.set(argv[i]!.slice(2), argv[i + 1] ?? "true");
  return a;
}

function table(title: string, rows: { label: string; opp: string; s: Summary }[]) {
  console.log(`\n── ${title}`);
  console.log(`${pad("Profile", 30)}${pad("Opponent", 14)}${pad("Match", 7)}${pad("Point", 7)}${pad("Rallies", 9)}${pad("Spent", 7)}${pad("Banked", 8)}${pad("Cards", 7)}${pad("Fcst<20", 8)}Diversity`);
  for (const { label, opp, s } of rows) {
    console.log(
      `${pad(label, 30)}${pad(opp, 14)}${pad(pct(s.matchWinRate), 7)}${pad(pct(s.pointWinRate), 7)}${pad(num(s.ralliesPerMatch.mean), 9)}${pad(num(s.energy.spentPerRally, 2), 7)}${pad(num(s.energy.bankedPerRally, 2), 8)}${pad(num(s.energy.cardsPerRally), 7)}${pad(pct(s.forecast.finalVeryLow), 8)}${num(s.cardDiversity, 2)}`,
    );
  }
}

function suite(strategies: Strategy[], matches: number, firstSeed: number, extra: { model?: RallyModel; format?: MatchFormat; opponents?: typeof OPPONENTS } = {}) {
  return runSuite({ strategies, opponents: extra.opponents ?? OPPONENTS, matches, firstSeed, model: extra.model, format: extra.format }).map((c) => ({
    label: c.strategy.label,
    id: c.strategy.id,
    opp: c.opponent.team.name,
    records: c.records,
    s: summarize(c.records),
  }));
}

// ───────────────────────────────────────── learning curve
function learning(matches: number, seed: number) {
  console.log("\n═══ LEARNING CURVE ═══");
  table("Profiles (one change per step, see sim/experiments/learning.ts)", suite([RANDOM, GREEDY, saver(), PLAN_FOLLOWER, READER, OPTIMAL, ...LEARNING_STRATEGIES], matches, seed));

  // Regret vs Optimal from the same state.
  const shadowMatches = Math.min(matches, 100);
  console.log(`\n── Gap to Optimal from the same state (${shadowMatches} matches per row; the game follows the profile)`);
  console.log(`${pad("Profile", 26)}${pad("Opponent", 14)}${pad("Gap", 7)}${pad("Gap+bank", 10)}${pad("Gap>10pt", 10)}${pad("Carry−Opt", 10)}Plays Optimal wouldn't (per 100 rallies) | misses Optimal would play`);
  for (const profile of [GREEDY, saver(), UI_GREEDY, UI_GREEDY_BANK, READER]) {
    for (const opponent of OPPONENTS) {
      const log: RegretRow[] = [];
      runSuite({ strategies: [shadowed(profile, log)], opponents: [opponent], matches: shadowMatches, firstSeed: seed });
      const count = (pick: (r: RegretRow) => string[]) => {
        const m = new Map<string, number>();
        for (const r of log) for (const id of pick(r)) m.set(id, (m.get(id) ?? 0) + 1);
        return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([id, n]) => `${cardName(id)} ${num((100 * n) / log.length, 0)}`).join(", ");
      };
      const mean = (f: (r: RegretRow) => number) => log.reduce((t, r) => t + f(r), 0) / log.length;
      console.log(
        `${pad(profile.label, 26)}${pad(opponent.team.name, 14)}${pad(`${num(mean((r) => r.chanceGap) * 100)}pt`, 7)}${pad(`${num(mean((r) => r.chanceGap - BANK_VALUE * r.carryGap) * 100)}pt`, 10)}${pad(pct(log.filter((r) => r.chanceGap > 0.1).length / log.length), 10)}${pad(num(mean((r) => r.carryGap), 2), 10)}${count((r) => r.onlyProfile)} | ${count((r) => r.onlyOptimal)}`,
      );
    }
  }

  // Prototype feedback coverage.
  console.log(`\n── Prototype feedback (sim/experiments/coaching.ts), ${shadowMatches} matches per row`);
  console.log(`${pad("Profile", 26)}${pad("Opponent", 14)}${pad("Advice", 8)}${pad("w/ card", 9)}${pad("Lost: card", 12)}${pad("bounce", 8)}outplayed`);
  for (const profile of [UI_GREEDY_BANK, COACHED, READER]) {
    for (const opponent of OPPONENTS) {
      let rallies = 0;
      let advised = 0;
      let withCard = 0;
      const lessons = { card: 0, bounce: 0, outplayed: 0 };
      const probe: RallyModel = {
        ...CURRENT_MODEL,
        resolve: (planned: MatchState) => {
          const out = CURRENT_MODEL.resolve(planned);
          const lesson = lossLesson(planned, out.result as RallyResult);
          if (lesson) lessons[lesson.kind]++;
          return out;
        },
      };
      const watching: Strategy = {
        ...profile,
        create: (s, model) => {
          const decide = profile.create(s, model);
          return (state) => {
            rallies++;
            const advice = coverageAdvice(state);
            if (advice) advised++;
            if (advice?.cards.length) withCard++;
            return decide(state);
          };
        },
      };
      runSuite({ strategies: [watching], opponents: [opponent], matches: shadowMatches, firstSeed: seed, model: probe });
      const lost = lessons.card + lessons.bounce + lessons.outplayed;
      console.log(
        `${pad(profile.label, 26)}${pad(opponent.team.name, 14)}${pad(pct(advised / rallies), 8)}${pad(pct(withCard / rallies), 9)}${pad(pct(lessons.card / lost), 12)}${pad(pct(lessons.bounce / lost), 8)}${pct(lessons.outplayed / lost)}`,
      );
    }
  }

  // Threat sensitivity: what an easier opponent would do to every profile.
  const rows: { label: string; opp: string; s: Summary }[] = [];
  for (const delta of [-1, -2]) {
    const opponents = OPPONENTS.map((o) => shiftThreat(o, delta));
    for (const r of suite([GREEDY, saver(), UI_GREEDY, READER, OPTIMAL], matches, seed, { opponents })) rows.push({ ...r, label: `${r.label} (threat ${delta})` });
  }
  table("Threat sensitivity (all rival shots −1 / −2 threat; experiment, not a proposal)", rows);
}

// ───────────────────────────────────────── momentum
function momentumBlock(label: string, records: MatchRecord[], cap = 3) {
  const m = momentumSummary(records, cap);
  const list = (xs: (number | null)[]) => xs.map((x) => pct(x).trim()).join(" / ");
  console.log(`  ${label}`);
  console.log(`    stacks at rally start 0/1/2/3 – you ${list(m.homeStacks)} · rivals ${list(m.awayStacks)}`);
  console.log(`    reached the cap in a match – you ${pct(m.homeReachedCap).trim()} · rivals ${pct(m.awayReachedCap).trim()}`);
  console.log(`    your point win by your stacks 0/1/2/3: ${list(m.winByHomeStacks)} · by rival stacks: ${list(m.winByAwayStacks)}`);
  console.log(`    momentum alone decided ${pct(m.decided).trim()} of points (for you ${pct(m.decidedForHome).trim()}, for rivals ${pct(m.decidedForAway).trim()})`);
  console.log(`    win after 1/2/3+ won points: ${list(m.afterWinStreak)} · after 1/2/3+ lost: ${list(m.afterLossStreak)}`);
  console.log(`    longest streak per match ${num(m.longestStreak.observed, 2)} vs ${num(m.longestStreak.shuffled, 2)} shuffled`);
  console.log(`    by match third |net momentum| / decided: ${m.byPhase.map((p) => `${num(p.absNet, 2)} / ${pct(p.decided).trim()}`).join(" · ")} · big points |net| ${num(m.absNetBig, 2)} vs normal ${num(m.absNetNormal, 2)}`);
}

function momentum(matches: number, seed: number) {
  console.log("\n═══ MOMENTUM ═══");
  const prod = suite(SIX, matches, seed);
  for (const r of prod) momentumBlock(`${r.label} vs ${r.opp} (match ${pct(r.s.matchWinRate).trim()}, point ${pct(r.s.pointWinRate).trim()})`, r.records);

  console.log(`\n── Alternatives (experiment models, ${matches} matches per row)`);
  console.log(`${pad("Model", 22)}${pad("Profile", 26)}${pad("Opponent", 14)}${pad("Match", 7)}${pad("Point", 7)}${pad("Rallies", 9)}${pad("Decided", 9)}${pad("Streak", 13)}${pad("After 3W", 10)}${pad("After 3L", 10)}2-down wins`);
  const show = (model: string, r: { label: string; opp: string; s: Summary; records: MatchRecord[] }) => {
    const m = momentumSummary(r.records);
    console.log(
      `${pad(model, 22)}${pad(r.label, 26)}${pad(r.opp, 14)}${pad(pct(r.s.matchWinRate), 7)}${pad(pct(r.s.pointWinRate), 7)}${pad(num(r.s.ralliesPerMatch.mean), 9)}${pad(pct(m.decided), 9)}${pad(`${num(m.longestStreak.observed, 2)}/${num(m.longestStreak.shuffled, 2)}`, 13)}${pad(pct(m.afterWinStreak[2]!), 10)}${pad(pct(m.afterLossStreak[2]!), 10)}${pct(r.s.comebacks.wonFromTwoDown)}`,
    );
  };
  for (const r of prod) show("Production", r);
  for (const model of MOMENTUM_VARIANTS) for (const r of suite(SIX, matches, seed, { model })) show(model.label, r);
}

// ───────────────────────────────────────── format
function format(matches: number, seed: number) {
  console.log("\n═══ MATCH FORMAT ═══");
  const formats: [string, MatchFormat][] = [
    ["1 set to 3", { setsToWin: 1, gamesPerSet: 3, goldenPoint: true, tiebreakTo: 7 }],
    ["1 set to 4 (current)", { setsToWin: 1, gamesPerSet: 4, goldenPoint: true, tiebreakTo: 7 }],
    ["1 set to 5", { setsToWin: 1, gamesPerSet: 5, goldenPoint: true, tiebreakTo: 7 }],
    ["Best of 3 sets to 3", { setsToWin: 2, gamesPerSet: 3, goldenPoint: true, tiebreakTo: 7 }],
  ];
  console.log(`${pad("Format", 22)}${pad("Profile", 26)}${pad("Opponent", 14)}${pad("Match", 7)}${pad("Rallies p10/p50/p90", 22)}${pad("2-down wins", 12)}2-up losses`);
  for (const [label, f] of formats) {
    for (const r of suite(SIX, matches, seed, { format: f })) {
      const q = r.s.ralliesPerMatch;
      console.log(
        `${pad(label, 22)}${pad(r.label, 26)}${pad(r.opp, 14)}${pad(pct(r.s.matchWinRate), 7)}${pad(`${num(q.mean)} (${q.p10}/${q.p50}/${q.p90})`, 22)}${pad(pct(r.s.comebacks.wonFromTwoDown), 12)}${pct(r.s.comebacks.lostFromTwoUp)}`,
      );
    }
  }
}

// ───────────────────────────────────────── cards
const ANSWERS: Record<string, (r: RallyRecord) => boolean> = {
  bandeja: (r) => r.response?.actual === "lob",
  chiquita: (r) => r.response?.actual === "volley",
  wallRebound: (r) => r.response?.actual === "smash" || r.response?.actual === "drive",
  splitStep: (r) => !!r.response?.switched,
};

function cards(matches: number, seed: number) {
  console.log("\n═══ CARD READINESS ═══");
  const SHOTS = ["smash", "volley", "lob", "drive"] as const;
  for (const r of suite([saver(), READER, OPTIMAL], matches, seed)) {
    const rallies = r.records.flatMap((m) => m.rallies);
    console.log(`\n── ${r.label} vs ${r.opp}`);
    console.log(`${pad("Card", 15)}${pad("Play", 6)}${SHOTS.map((k) => pad(`vs ${k}`, 10)).join("")}${pad("@net", 6)}${pad("@base", 7)}${pad("Spread", 8)}${pad("ΔFcst", 8)}Answer hit`);
    for (const id of Object.keys(CARDS)) {
      const inHand = (xs: RallyRecord[]) => xs.reduce((t, x) => t + x.handIds.filter((h) => h === id).length, 0);
      const played = (xs: RallyRecord[]) => xs.reduce((t, x) => t + x.cards.filter((c) => c.id === id).length, 0);
      const rateIn = (xs: RallyRecord[]) => (inHand(xs) >= 20 ? played(xs) / inHand(xs) : null);
      const byShot = SHOTS.map((k) => rateIn(rallies.filter((x) => x.intent === k)));
      const byZone = (["net", "baseline"] as const).map((z) => rateIn(rallies.filter((x) => x.zonesStart.home === z)));
      const known = [...byShot, ...byZone].filter((x): x is number => x !== null);
      const deltas: number[] = [];
      for (const x of rallies) {
        x.cards.forEach((c, i) => {
          if (c.id === id) deltas.push(x.chanceAfterCard[i]! - (i === 0 ? x.chanceBefore : x.chanceAfterCard[i - 1]!));
        });
      }
      const hitTest = ANSWERS[id];
      const withCard = rallies.filter((x) => x.cards.some((c) => c.id === id));
      console.log(
        `${pad(cardName(id), 15)}${pad(pct(rateIn(rallies)), 6)}${byShot.map((x) => pad(pct(x), 10)).join("")}${pad(pct(byZone[0]!), 6)}${pad(pct(byZone[1]!), 7)}${pad(known.length ? pct(Math.max(...known) - Math.min(...known)) : "  – ", 8)}${pad(deltas.length ? `${num((deltas.reduce((a, b) => a + b, 0) / deltas.length) * 100)}pt` : "–", 8)}${hitTest && withCard.length ? pct(withCard.filter(hitTest).length / withCard.length) : "  – "}`,
      );
    }
  }
}

// ───────────────────────────────────────── energy-economy feedback
function feedback(matches: number, seed: number, only?: string[]) {
  console.log("\n═══ ENERGY-ECONOMY FEEDBACK ═══");
  const rows: [Strategy, Strategy | undefined][] = [
    [UI_GREEDY_BASE, undefined],
    [UI_GREEDY_OLD, UI_GREEDY_BASE],
    [UI_GREEDY_V1, UI_GREEDY_BASE],
    [UI_GREEDY_V1_TAGS, UI_GREEDY_BASE],
    [UI_GREEDY_V2_TAGS, UI_GREEDY_BASE],
    [saver(), undefined],
    [SAVER_V2, saver()],
    [READER, undefined],
    [OPTIMAL, undefined],
  ].filter(([p]) => !only || only.includes(p!.id)) as [Strategy, Strategy | undefined][];
  console.log(
    `${pad("Profile", 30)}${pad("Opponent", 14)}${pad("Match", 7)}${pad("Point", 7)}${pad("Banked", 8)}${pad("Tough", 7)}${pad("Enough", 8)}${pad("EnAgree", 9)}${pad("Save", 6)}${pad("SaveEnd", 9)}${pad("Cont.", 7)}${pad("WinIfSave", 11)}${pad("Watch", 7)}${pad("Tags", 6)}${pad("TagPlay", 9)}${pad("TagHit", 8)}${pad("Differs", 9)}Calib fav/neu/unf`,
  );
  const causeLines: string[] = [];
  for (const opponent of OPPONENTS) {
    for (const [profile, base] of rows) {
      const log: HintObservation[] = [];
      const { strategy, model } = observed(profile, log, base);
      const [cell] = runSuite({ strategies: [strategy], opponents: [opponent], matches, firstSeed: seed, model });
      const s = summarize(cell!.records);
      const n = log.length;
      const frac = (f: (o: HintObservation) => boolean, of: HintObservation[] = log) => (of.length ? of.filter(f).length / of.length : null);
      const saveEnd = log.filter((o) => o.tips.at(-1) === "save");
      const tagged = log.filter((o) => o.taggedAnswerHit !== null);
      const c = s.calibration;
      console.log(
        `${pad(profile.label, 30)}${pad(opponent.team.name, 14)}${pad(pct(s.matchWinRate), 7)}${pad(pct(s.pointWinRate), 7)}${pad(num(s.energy.bankedPerRally, 2), 8)}${pad(pct(frac((o) => o.tips[0] === "tough")), 7)}${pad(pct(frac((o) => o.tips.includes("enough"))), 8)}${pad(pct(frac((o) => o.tips.at(-1) === "enough", log.filter((o) => o.tips.includes("enough")))), 9)}${pad(pct(frac((o) => o.tips.includes("save"))), 6)}${pad(pct(saveEnd.length / n), 9)}${pad(pct(frac((o) => o.continuedAfterSave, log.filter((o) => o.tips.includes("save")))), 7)}${pad(pct(frac((o) => o.won, saveEnd)), 11)}${pad(pct(frac((o) => o.tips.includes("watch"))), 7)}${pad(pct(frac((o) => o.tagsAtStart > 0)), 6)}${pad(num((100 * log.reduce((t, o) => t + o.playedTagged.length, 0)) / n, 0), 9)}${pad(pct(frac((o) => o.taggedAnswerHit === true, tagged)), 8)}${pad(base ? pct(frac((o) => o.differs === true)) : "  – ", 9)}${pct(c.favorable.winRate).trim()}/${pct(c.neutral.winRate).trim()}/${pct(c.unfavorable.winRate).trim()}`,
      );
      const lost = log.filter((o) => !o.won);
      const won = log.filter((o) => o.won);
      const kinds = (xs: HintObservation[], ks: string[]) => ks.map((k) => `${k} ${pct(frac((o) => o.cause === k, xs)).trim()}`).join(", ");
      causeLines.push(`  ${pad(profile.label, 30)}${pad(opponent.team.name, 14)}lost: ${kinds(lost, ["saved", "bounce", "read", "commitment"])} | won: ${kinds(won, ["bounce", "answered", "commitment"])}`);
    }
  }
  console.log("\nTough = 'Tough point' before the first card · Enough = 'more cards add little' at any point · EnAgree = stopped playing when it showed · Save = energy-saving hint at any point · SaveEnd = still showing at End Rally ·");
  console.log("Cont. = kept playing after the save hint appeared · WinIfSave = rally win rate when the save hint was showing at End Rally ·");
  console.log("Watch = coverage warning at any point · Tags = rallies starting with ≥1 answer tag · TagPlay = tagged cards played per 100 rallies ·");
  console.log("TagHit = tagged plays whose answer actually triggered · Differs = decision differs from the same profile without hints (same state).");
  console.log("\n── Outcome causes shown to the player");
  for (const l of causeLines) console.log(l);
}

// ───────────────────────────────────────── career (tournament runs)
/** How a simulated player picks a card reward (career runs). */
export type DraftPolicy = { id: string; label: string; pick: (options: string[], seed: number) => string | null };
/** Most to least useful by the card-readiness audit (play rate and forecast gain for Reader/Optimal). */
const PRIORITY = ["vibora", "poach", "wallRebound", "chiquita", "bandeja", "globo", "secondWind", "splitStep", "porTres", "callIt"];
const rankOf = (id: string) => (PRIORITY.includes(id) ? PRIORITY.indexOf(id) : PRIORITY.length);
export const DRAFTS: DraftPolicy[] = [
  { id: "skip", label: "skip", pick: () => null },
  { id: "random", label: "random", pick: (options, seed) => options[seed % options.length] ?? null },
  // Cards outside the list (the reward-only cards) come last.
  { id: "priority", label: "priority", pick: (options) => [...options].sort((x, y) => rankOf(x) - rankOf(y))[0] ?? null },
];

function career(runs: number, seed: number, only?: string[], drafts: DraftPolicy[] = DRAFTS) {
  console.log("\n═══ CAREER: COSTA LIMA OPEN RUNS ═══");
  const profiles: Strategy[] = [saver(), UI_GREEDY_V2_TAGS, PLAN_FOLLOWER, READER, OPTIMAL].filter((p) => !only || only.includes(p.id));
  const rounds = COSTA_LIMA_DRAW.rounds;
  console.log(
    `${pad("Profile", 30)}${pad("Rewards", 10)}${rounds.map((r) => pad(`${r.name} (to ${r.format?.gamesPerSet})`, 20)).join("")}${pad("Champion", 10)}${pad("Rallies/run", 13)}${pad("≈ min/run", 11)}Cards taken`,
  );
  for (const profile of profiles) {
    for (const draft of drafts) {
      const reached = rounds.map(() => 0);
      const won = rounds.map(() => 0);
      const taken = new Map<string, number>();
      let champions = 0;
      let rallies = 0;
      for (let i = 0; i < runs; i++) {
        let state = createCareer(COSTA_LIMA_DRAW, seed + i, STARTER_DECK);
        for (;;) {
          state = draftOnly(state, (options) => {
            const pick = draft.pick(options, seed + i + state.roundIndex);
            if (pick) taken.set(pick, (taken.get(pick) ?? 0) + 1);
            return pick;
          });
          const setup = matchSetup(COSTA_LIMA_DRAW, state, OPPONENTS_BY_ID);
          if (!setup) break;
          reached[state.roundIndex]!++;
          const record = runMatch(profile, setup.opponent, setup.seed, CURRENT_MODEL, setup.tournament.format, setup.deck);
          rallies += record.rallies.length;
          if (record.won) won[state.roundIndex]!++;
          state = recordResult(COSTA_LIMA_DRAW, state, record.won, []);
        }
        if (state.status === "champion") champions++;
      }
      const top = [...taken.entries()].sort((x, y) => y[1] - x[1]).slice(0, 3).map(([id, n]) => `${cardName(id)} ${n}`).join(", ");
      console.log(
        `${pad(profile.label, 30)}${pad(draft.label, 10)}${rounds.map((_, r) => pad(`${pct(reached[r] ? won[r]! / reached[r]! : null)} of ${reached[r]}`, 20)).join("")}${pad(pct(champions / runs), 10)}${pad(num(rallies / runs), 13)}${pad(num((rallies / runs) * 25 / 60), 11)}${top || "–"}`,
      );
    }
  }
  console.log("Round columns: matches won / matches played in that round. ≈ minutes assume 25 s per rally.");
  console.log(`Rewards: after each won round except the final, ${REWARD_OPTIONS} distinct cards from the library; skip / random / priority (${PRIORITY.join(" > ")}).`);
}

const a = args();
const matches = Number(a.get("matches") ?? 200);
const seed = Number(a.get("seed") ?? 1);
const parts = (a.get("parts") ?? "learning,momentum,format,cards").split(",");
const started = performance.now();
console.log(`PADEL CLASH audit · ${matches} matches per row · seeds ${seed}–${seed + matches - 1} · Optimal is a benchmark, not a human model`);
if (parts.includes("learning")) learning(matches, seed);
if (parts.includes("momentum")) momentum(matches, seed);
if (parts.includes("format")) format(matches, seed);
if (parts.includes("cards")) cards(matches, seed);
if (parts.includes("variety")) variety(matches, seed);
if (parts.includes("qf")) quarterfinals(matches, seed);
if (parts.includes("exchanges")) exchanges(matches, seed, a.get("variants")?.split(","));
if (parts.includes("map")) map(matches, seed, (a.get("map") ?? "values,career").split(","), (a.get("opp") ?? "stone-wall,faro-kings").split(","), a.get("forms")?.split(","));
if (parts.includes("roles")) roles(matches, seed, (a.get("roles") ?? "readiness,context,career").split(","));
if (parts.includes("feedback")) feedback(matches, seed, a.get("profiles")?.split(","));
if (parts.includes("career")) {
  const wanted = a.get("drafts")?.split(",");
  career(matches, seed, a.get("profiles")?.split(","), wanted ? DRAFTS.filter((d) => wanted.includes(d.id)) : DRAFTS);
}
if (parts.includes("enough")) {
  // Sweep the energy worth of the "enough" hint for a hint-following stepwise player.
  const worths = (a.get("worths") ?? "0.08,0.12,0.16,0.2").split(",").map(Number);
  table(
    "'Enough' hint energy-worth sweep (UI greedy + hints v1 + tags + enough@worth)",
    worths.flatMap((w) => suite([uiGreedyEnoughAt(w)], matches, seed)),
  );
}
console.log(`\nDone in ${((performance.now() - started) / 1000).toFixed(0)} s.`);
