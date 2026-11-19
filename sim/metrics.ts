import type { CourtZone, RivalShotKind } from "@/types/game";
import type { MatchRecord, RallyRecord } from "./runner";

/** Share helpers: values are 0..1. */
type Share = number;

export interface CardUsage {
  /** Copies of the card that were in hand during a rally (start hand or drawn). */
  inHand: number;
  played: number;
  /** Share of copies in hand that were played. */
  playRate: Share;
  perHundredRallies: number;
}

export interface Summary {
  matches: number;
  rallies: number;
  matchWinRate: Share;
  pointWinRate: Share;
  ralliesPerMatch: { mean: number; p10: number; p50: number; p90: number; min: number; max: number };
  /** Won matches that were ≥ 2 games behind at some point / lost matches that were ≥ 2 games ahead. */
  comebacks: { wonFromTwoDown: Share; lostFromTwoUp: Share };
  energy: {
    availablePerRally: number;
    spentPerRally: number;
    /** Energy carried into the next rally (bank, capped). */
    bankedPerRally: number;
    fullySpent: Share;
    saved: Share;
    noCardsPlayed: Share;
    cardsPerRally: number;
  };
  bigPoints: { share: Share; winRate: Share; normalWinRate: Share };
  luck: { decidedByRolls: Share; ties: Share };
  forecast: {
    /** Average forecast before any card, after the 1st, 2nd … card (only rallies that reached that card). */
    beforeCards: number;
    afterCard: number[];
    final: number;
    /** Share of rallies by final forecast. */
    finalVeryLow: Share; // < 20 %
    finalVeryHigh: Share; // > 80 %
    finalCertain: Share; // ≥ 95 %
    beforeZero: Share;
  };
  zones: {
    homeStart: Record<CourtZone, Share>;
    homeEnd: Record<CourtZone, Share>;
    awayEnd: Record<CourtZone, Share>;
  };
  intents: Record<RivalShotKind, Share>;
  cards: Record<string, CardUsage>;
  /** Effective number of distinct cards played: exp(entropy) of the play distribution. */
  cardDiversity: number;
  /** Win rate by the final forecast band (is the forecast honest?). */
  calibration: Record<"unfavorable" | "neutral" | "favorable", { share: Share; winRate: Share }>;
  /** Rival response stats (response models only). */
  response: { switched: Share; actual: Record<RivalShotKind, Share> } | null;
  /** Most frequent deciding factors, counted per rally. */
  winReasons: [string, Share][];
  lossReasons: [string, Share][];
}

const ZONES: CourtZone[] = ["net", "mid", "baseline"];
const SHOTS: RivalShotKind[] = ["smash", "volley", "lob", "drive"];
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const share = (xs: RallyRecord[], pred: (r: RallyRecord) => boolean) => (xs.length ? xs.filter(pred).length / xs.length : 0);
function quantile(xs: number[], q: number): number {
  const sorted = [...xs].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? 0;
}
function distribution<K extends string>(keys: K[], values: K[]): Record<K, Share> {
  const out = Object.fromEntries(keys.map((k) => [k, 0])) as Record<K, Share>;
  for (const v of values) out[v] += 1 / Math.max(1, values.length);
  return out;
}
function topReasons(rallies: RallyRecord[], n = 6): [string, Share][] {
  const counts = new Map<string, number>();
  for (const r of rallies) for (const reason of r.reasons) counts.set(reason, (counts.get(reason) ?? 0) + 1);
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([k, v]) => [k, v / Math.max(1, rallies.length)]);
}

export function summarize(records: MatchRecord[]): Summary {
  const rallies = records.flatMap((m) => m.rallies);
  const counts = records.map((m) => m.rallies.length);
  const big = rallies.filter((r) => r.stakes !== "normal");
  const normal = rallies.filter((r) => r.stakes === "normal");

  const cards: Record<string, CardUsage> = {};
  const card = (id: string) => (cards[id] ??= { inHand: 0, played: 0, playRate: 0, perHundredRallies: 0 });
  for (const r of rallies) {
    for (const id of r.handIds) card(id).inHand++;
    for (const c of r.cards) card(c.id).played++;
  }
  for (const usage of Object.values(cards)) {
    usage.playRate = usage.inHand ? usage.played / usage.inHand : 0;
    usage.perHundredRallies = (usage.played / Math.max(1, rallies.length)) * 100;
  }

  const maxCards = Math.max(0, ...rallies.map((r) => r.chanceAfterCard.length));
  const afterCard = Array.from({ length: Math.min(maxCards, 6) }, (_, i) =>
    mean(rallies.filter((r) => r.chanceAfterCard.length > i).map((r) => r.chanceAfterCard[i]!)),
  );

  const totalPlays = Object.values(cards).reduce((t, c) => t + c.played, 0);
  const entropy = Object.values(cards).reduce((h, c) => {
    const p = c.played / Math.max(1, totalPlays);
    return p > 0 ? h - p * Math.log(p) : h;
  }, 0);
  const bandOf = (c: number) => (c < 0.35 ? "unfavorable" : c <= 0.65 ? "neutral" : "favorable");
  const calibration = Object.fromEntries(
    (["unfavorable", "neutral", "favorable"] as const).map((b) => {
      const inBand = rallies.filter((r) => bandOf(r.chanceFinal) === b);
      return [b, { share: inBand.length / Math.max(1, rallies.length), winRate: share(inBand, (r) => r.won) }];
    }),
  ) as Summary["calibration"];
  const responded = rallies.filter((r) => r.response);

  return {
    matches: records.length,
    rallies: rallies.length,
    matchWinRate: records.length ? records.filter((m) => m.won).length / records.length : 0,
    pointWinRate: share(rallies, (r) => r.won),
    comebacks: {
      wonFromTwoDown: records.filter((m) => m.won && m.maxGameDeficit >= 2).length / Math.max(1, records.filter((m) => m.won).length),
      lostFromTwoUp: records.filter((m) => !m.won && m.maxGameLead >= 2).length / Math.max(1, records.filter((m) => !m.won).length),
    },
    ralliesPerMatch: {
      mean: mean(counts),
      p10: quantile(counts, 0.1),
      p50: quantile(counts, 0.5),
      p90: quantile(counts, 0.9),
      min: Math.min(...counts),
      max: Math.max(...counts),
    },
    energy: {
      availablePerRally: mean(rallies.map((r) => r.energyStart)),
      spentPerRally: mean(rallies.map((r) => Math.max(0, r.energyStart - r.energyEnd))),
      bankedPerRally: mean(rallies.map((r) => r.carried)),
      fullySpent: share(rallies, (r) => r.energyEnd === 0),
      saved: share(rallies, (r) => r.carried > 0),
      noCardsPlayed: share(rallies, (r) => r.cards.length === 0),
      cardsPerRally: mean(rallies.map((r) => r.cards.length)),
    },
    bigPoints: {
      share: big.length / Math.max(1, rallies.length),
      winRate: share(big, (r) => r.won),
      normalWinRate: share(normal, (r) => r.won),
    },
    luck: { decidedByRolls: share(rallies, (r) => r.decidedByLuck), ties: share(rallies, (r) => r.tie) },
    forecast: {
      beforeCards: mean(rallies.map((r) => r.chanceBefore)),
      afterCard,
      final: mean(rallies.map((r) => r.chanceFinal)),
      finalVeryLow: share(rallies, (r) => r.chanceFinal < 0.2),
      finalVeryHigh: share(rallies, (r) => r.chanceFinal > 0.8),
      finalCertain: share(rallies, (r) => r.chanceFinal >= 0.95),
      beforeZero: share(rallies, (r) => r.chanceBefore === 0),
    },
    zones: {
      homeStart: distribution(ZONES, rallies.map((r) => r.zonesStart.home)),
      homeEnd: distribution(ZONES, rallies.map((r) => r.zonesEnd.home)),
      awayEnd: distribution(ZONES, rallies.map((r) => r.zonesEnd.away)),
    },
    intents: distribution(SHOTS, rallies.map((r) => r.intent)),
    cards,
    cardDiversity: Math.exp(entropy),
    calibration,
    response: responded.length
      ? {
          switched: share(responded, (r) => r.response!.switched),
          actual: distribution(SHOTS, responded.map((r) => r.response!.actual)),
        }
      : null,
    winReasons: topReasons(rallies.filter((r) => r.won)),
    lossReasons: topReasons(rallies.filter((r) => !r.won)),
  };
}

/** Momentum instrumentation (see docs/BALANCING.md "Momentum audit"). */
export interface MomentumSummary {
  /** Share of rallies starting with 0…3 stacks. */
  homeStacks: Share[];
  awayStacks: Share[];
  /** Share of matches in which the team reached the cap at least once. */
  homeReachedCap: Share;
  awayReachedCap: Share;
  /** Home point win rate by home stacks / by rival stacks at rally start (null = no sample). */
  winByHomeStacks: (number | null)[];
  winByAwayStacks: (number | null)[];
  /** Share of rallies where the momentum difference alone decided the point, and who it helped. */
  decided: Share;
  decidedForHome: Share;
  decidedForAway: Share;
  /** Home win rate after winning / losing the previous 1, 2, 3+ points in a row (index 0 = 1). */
  afterWinStreak: (number | null)[];
  afterLossStreak: (number | null)[];
  /** Mean longest home and rival point streak per match, observed vs. the same points in shuffled order. */
  longestStreak: { observed: number; shuffled: number };
  /** By match phase (thirds of the rallies): mean |net momentum| and share decided by momentum. */
  byPhase: { absNet: number; decided: Share }[];
  /** Mean |net momentum| on big points / normal points. */
  absNetBig: number;
  absNetNormal: number;
}

const rate = (xs: RallyRecord[]) => (xs.length >= 30 ? xs.filter((r) => r.won).length / xs.length : null);
function longestRun(won: boolean[]): number {
  let best = 0;
  let run = 0;
  let last: boolean | null = null;
  for (const w of won) {
    run = w === last ? run + 1 : 1;
    last = w;
    best = Math.max(best, run);
  }
  return best;
}
/** Deterministic Fisher–Yates shuffle (seeded per match) for the independence baseline. */
function shuffled<T>(xs: T[], seed: number): T[] {
  const out = [...xs];
  let s = (seed * 2654435761) >>> 0 || 1;
  for (let i = out.length - 1; i > 0; i--) {
    s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

export function momentumSummary(records: MatchRecord[], cap = 3): MomentumSummary {
  const rallies = records.flatMap((m) => m.rallies);
  const stacks = (pick: (r: RallyRecord) => number) =>
    Array.from({ length: cap + 1 }, (_, k) => share(rallies, (r) => pick(r) === k));
  const streakRates = (wantWin: boolean) =>
    [1, 2, 3].map((n) => {
      const sample: RallyRecord[] = [];
      for (const m of records) {
        for (let i = 0; i < m.rallies.length; i++) {
          let run = 0;
          for (let j = i - 1; j >= 0 && m.rallies[j]!.won === wantWin; j--) run++;
          if (n < 3 ? run === n : run >= 3) sample.push(m.rallies[i]!);
        }
      }
      return rate(sample);
    });
  const phases = [0, 1, 2].map((p) => {
    const inPhase = records.flatMap((m) => m.rallies.filter((_, i) => Math.min(2, Math.floor((3 * i) / m.rallies.length)) === p));
    return { absNet: mean(inPhase.map((r) => Math.abs(r.momentumStart.home - r.momentumStart.away))), decided: share(inPhase, (r) => r.decidedByMomentum) };
  });
  const absNet = (xs: RallyRecord[]) => mean(xs.map((r) => Math.abs(r.momentumStart.home - r.momentumStart.away)));
  return {
    homeStacks: stacks((r) => r.momentumStart.home),
    awayStacks: stacks((r) => r.momentumStart.away),
    homeReachedCap: records.filter((m) => m.rallies.some((r) => r.momentumStart.home >= cap)).length / Math.max(1, records.length),
    awayReachedCap: records.filter((m) => m.rallies.some((r) => r.momentumStart.away >= cap)).length / Math.max(1, records.length),
    winByHomeStacks: Array.from({ length: cap + 1 }, (_, k) => rate(rallies.filter((r) => r.momentumStart.home === k))),
    winByAwayStacks: Array.from({ length: cap + 1 }, (_, k) => rate(rallies.filter((r) => r.momentumStart.away === k))),
    decided: share(rallies, (r) => r.decidedByMomentum),
    decidedForHome: share(rallies, (r) => r.decidedByMomentum && r.won),
    decidedForAway: share(rallies, (r) => r.decidedByMomentum && !r.won),
    afterWinStreak: streakRates(true),
    afterLossStreak: streakRates(false),
    longestStreak: {
      observed: mean(records.map((m) => longestRun(m.rallies.map((r) => r.won)))),
      shuffled: mean(records.map((m) => longestRun(shuffled(m.rallies.map((r) => r.won), m.seed)))),
    },
    byPhase: phases,
    absNetBig: absNet(rallies.filter((r) => r.stakes !== "normal")),
    absNetNormal: absNet(rallies.filter((r) => r.stakes === "normal")),
  };
}
