import { describe, expect, it } from "vitest";
import { COSTA_LIMA_DRAW, BIG_MATCH_FORMAT, REGULAR_FORMAT } from "@/data/tournaments/tournaments";
import { OPPONENTS_BY_ID } from "@/data/opponents/rivals";
import {
  MAP_COLUMNS,
  MAP_LANES,
  MIN_DECK,
  REWARD_OPTIONS,
  chooseStop,
  createCareer,
  currentRound,
  drawOpponents,
  inForm,
  opponentIdOf,
  matchSetup,
  nextRound,
  reachableLanes,
  recordResult,
  removable,
  resolveStop,
  rewardOptions,
  roundSeed,
  stopAt,
  type CareerState,
  type StopKind,
} from "./career";
import { REWARD_POOL, STARTER_DECK } from "@/data/cards/starterDeck";
import { canUpgrade, upgradedId } from "@/data/cards/upgrades";

const def = COSTA_LIMA_DRAW;
const upgrade = (id: string) => (canUpgrade(id) ? upgradedId(id) : null);

/** Walk the current map leg, skipping every stop (lane 1 reaches everything). */
function travel(c: CareerState): CareerState {
  while (c.leg) c = resolveStop(chooseStop(c, reachableLanes(c)[0]!, REWARD_POOL), null);
  return c;
}

describe("tournament data", () => {
  it("every round has a known opponent, ids are unique and the run ends with the final", () => {
    expect(new Set(def.rounds.map((r) => r.id)).size).toBe(def.rounds.length);
    for (const r of def.rounds) for (const id of [r.opponentId, ...(r.pool ?? [])]) expect(OPPONENTS_BY_ID[id]).toBeDefined();
    expect(drawOpponents(def, 1)).toHaveLength(def.rounds.length);
    expect(def.rounds.at(-1)!.kind).toBe("final");
  });

  it("regular rounds are one set to 3, big matches one set to 4 (format is round data)", () => {
    for (const r of def.rounds) expect(r.format).toEqual(r.kind === "regular" ? REGULAR_FORMAT : BIG_MATCH_FORMAT);
  });
});

describe("career progression", () => {
  it("starts at the first round and advances on wins", () => {
    let c = createCareer(def, 7);
    expect(currentRound(def, c)?.id).toBe("qf");
    c = recordResult(def, c, true, [[3, 1]]);
    expect(c.status).toBe("playing");
    expect(currentRound(def, c)?.id).toBe("sf");
    expect(c.results).toEqual([{ roundId: "qf", won: true, sets: [[3, 1]] }]);
  });

  it("one loss ends the run; winning the final makes you champion", () => {
    const lost = recordResult(def, travel(recordResult(def, createCareer(def, 1), true, [[3, 2]])), false, [[2, 4]]);
    expect(lost.status).toBe("eliminated");
    expect(currentRound(def, lost)).toBeNull();
    expect(matchSetup(def, lost, OPPONENTS_BY_ID)).toBeNull();
    // Nothing changes after the run is over.
    expect(recordResult(def, lost, true, [])).toBe(lost);

    let c = createCareer(def, 1);
    for (let i = 0; i < def.rounds.length; i++) c = travel(recordResult(def, c, true, [[4, 2]]));
    expect(c.status).toBe("champion");
    expect(c.results).toHaveLength(def.rounds.length);
  });

  it("match setups carry the round's name, format and opponent, with a reproducible seed per round", () => {
    let c = createCareer(def, 42);
    const seeds = new Set<number>();
    for (const [i, round] of def.rounds.entries()) {
      const setup = matchSetup(def, c, OPPONENTS_BY_ID)!;
      expect(setup.tournament.round).toBe(round.name);
      expect(setup.tournament.format).toEqual(round.format);
      expect(setup.opponent.id).toBe(opponentIdOf(def, c, i));
      expect(setup.seed).toBe(roundSeed(c));
      expect(setup.seed).toBeGreaterThan(0);
      seeds.add(setup.seed);
      c = travel(recordResult(def, c, true, []));
    }
    expect(seeds.size).toBe(def.rounds.length);
    expect(roundSeed(createCareer(def, 42))).toBe(roundSeed(createCareer(def, 42)));
    expect(roundSeed(createCareer(def, 42))).not.toBe(roundSeed(createCareer(def, 43)));
  });

  it("rivals in form add threat to every shot of that round only", () => {
    const formed = { ...def, rounds: def.rounds.map((r, i) => ({ ...r, form: i })) };
    let c = createCareer(formed, 5);
    for (const i of formed.rounds.keys()) {
      const setup = matchSetup(formed, c, OPPONENTS_BY_ID)!;
      const base = OPPONENTS_BY_ID[opponentIdOf(formed, c, i)]!;
      expect(setup.opponent.moves.map((m) => m.pressure)).toEqual(base.moves.map((m) => m.pressure + i));
      c = travel(recordResult(formed, c, true, []));
    }
    // The shared profile is never changed.
    expect(inForm(OPPONENTS_BY_ID["stone-wall"]!, 0)).toBe(OPPONENTS_BY_ID["stone-wall"]);
  });

  it("draws the field rounds from their pools without repeats; the final boss is fixed", () => {
    const draws = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) {
      const { draw } = createCareer(def, seed);
      expect(new Set(draw).size).toBe(draw.length);
      draw.forEach((id, i) => {
        expect(OPPONENTS_BY_ID[id]).toBeDefined();
        const pool = def.rounds[i]!.pool;
        if (pool) expect(pool).toContain(id);
        else expect(id).toBe(def.rounds[i]!.opponentId);
      });
      expect(draw.at(-1)).toBe("faro-kings");
      draws.add(draw.join());
      expect(createCareer(def, seed).draw).toEqual(draw);
    }
    // Every order of two field teams shows up.
    expect(draws.size).toBe(6);
  });

  it("the debut run opens against the debut opponent; later runs draw from the field", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const debut = createCareer(def, seed, [], true);
      expect(debut.debut).toBe(true);
      expect(debut.draw[0]).toBe(def.rounds[0]!.debutOpponentId);
      expect(new Set(debut.draw).size).toBe(debut.draw.length);
    }
    expect(new Set(Array.from({ length: 20 }, (_, i) => createCareer(def, i + 1).draw[0])).size).toBeGreaterThan(1);
  });

  it("knows which round follows", () => {
    expect(nextRound(def, def.rounds[0]!)?.id).toBe("sf");
    expect(nextRound(def, def.rounds.at(-1)!)).toBeNull();
  });

  it("an unknown opponent id is a data error", () => {
    const broken = { ...def, rounds: [{ ...def.rounds[0]!, opponentId: "nobody", pool: undefined }] };
    expect(() => matchSetup(broken, createCareer(broken, 1), OPPONENTS_BY_ID)).toThrow(/Unknown opponent/);
  });
});

describe("tournament map", () => {
  const start = () => createCareer(def, 11, STARTER_DECK);
  const win = (c: CareerState) => recordResult(def, c, true, [[3, 1]]);
  /** Take the first reachable stop of `kind` in the current column. */
  const take = (c: CareerState, kind: StopKind) => {
    const lane = reachableLanes(c).find((l) => stopAt(c, l)?.kind === kind);
    expect(lane).toBeDefined();
    return chooseStop(c, lane!, REWARD_POOL);
  };

  it("has one leg per gap between rounds; one Training per leg, a Clinic and a Coach in every column", () => {
    const { map } = start();
    expect(map.map((leg) => leg.afterRoundId)).toEqual(def.rounds.slice(0, -1).map((r) => r.id));
    for (let seed = 1; seed <= 30; seed++) {
      for (const leg of createCareer(def, seed).map) {
        expect(leg.columns).toHaveLength(MAP_COLUMNS);
        expect(leg.columns.flat().filter((s) => s.kind === "training")).toHaveLength(1);
        for (const column of leg.columns) {
          expect(column.map((s) => s.lane)).toEqual([0, 1, 2]);
          expect(column.some((s) => s.kind === "clinic")).toBe(true);
          expect(column.some((s) => s.kind === "coach")).toBe(true);
        }
      }
    }
    // Reproducible per run seed, and runs differ.
    expect(createCareer(def, 11).map).toEqual(start().map);
    const shapes = new Set(Array.from({ length: 12 }, (_, i) => JSON.stringify(createCareer(def, i + 1).map)));
    expect(shapes.size).toBeGreaterThan(1);
  });

  it("a won round (not the final) opens the leg; the next match waits until both stops are taken", () => {
    const c = win(start());
    expect(c.leg).toEqual({ index: 0, lanes: [] });
    expect(matchSetup(def, c, OPPONENTS_BY_ID)).toBeNull();
    expect(recordResult(def, c, true, [])).toBe(c);
    expect(reachableLanes(c)).toEqual([0, 1, 2]);
    const one = resolveStop(chooseStop(c, 0, REWARD_POOL), null);
    // From lane 0 only lanes 0 and 1 are reachable.
    expect(reachableLanes(one)).toEqual([0, 1]);
    expect(chooseStop(one, 2, REWARD_POOL)).toBe(one);
    const done = resolveStop(chooseStop(one, 1, REWARD_POOL), null);
    expect(done.leg).toBeNull();
    expect(matchSetup(def, done, OPPONENTS_BY_ID)?.opponent.id).toBe(done.draw[1]);
    expect(reachableLanes(createCareer(def, 1))).toEqual([]);
    expect(MAP_LANES).toBe(3);
  });

  it("Clinic: pick one of three distinct pool cards, or skip", () => {
    const c = take(win(start()), "clinic");
    expect(c.stop?.kind).toBe("clinic");
    const options = c.stop?.kind === "clinic" ? c.stop.options : [];
    expect(options).toHaveLength(REWARD_OPTIONS);
    expect(new Set(options).size).toBe(REWARD_OPTIONS);
    for (const id of options) expect(REWARD_POOL).toContain(id);
    expect(resolveStop(c, options[1]!).deck).toEqual([...STARTER_DECK, options[1]]);
    expect(resolveStop(c, null).deck).toEqual([...STARTER_DECK]);
    const notOffered = REWARD_POOL.find((id) => !options.includes(id))!;
    expect(resolveStop(c, notOffered)).toBe(c);
    // Offers are reproducible per run, round and stop.
    expect(take(win(start()), "clinic").stop).toEqual(c.stop);
    expect(rewardOptions(start(), REWARD_POOL, 3, 0)).not.toEqual(rewardOptions(start(), REWARD_POOL, 3, 1));
  });

  it("Coach: removes one copy, never below the minimum deck", () => {
    const c = take(win(start()), "coach");
    const removed = resolveStop(c, "bandeja");
    expect(removed.deck.filter((id) => id === "bandeja")).toHaveLength(STARTER_DECK.filter((id) => id === "bandeja").length - 1);
    expect(removed.deck).toHaveLength(STARTER_DECK.length - 1);
    expect(resolveStop(c, "remate")).toBe(c);
    const thin = { ...c, deck: STARTER_DECK.slice(0, MIN_DECK) };
    expect(removable(thin)).toEqual([]);
    expect(resolveStop(thin, thin.deck[0]!)).toBe(thin);
  });

  it("Training: replaces one copy with its trained version; trained cards can't be trained again", () => {
    const c = take(win(start()), "training");
    const trained = resolveStop(c, "globo", upgrade);
    expect(trained.deck).toContain("globo+");
    expect(trained.deck.filter((id) => id === "globo")).toHaveLength(1);
    expect(trained.deck).toHaveLength(STARTER_DECK.length);
    expect(resolveStop({ ...c, deck: ["globo+", ...STARTER_DECK.slice(1)] }, "globo+", upgrade).deck).not.toContain("globo++");
    // Without an upgrade mapping nothing happens.
    expect(resolveStop(c, "globo")).toBe(c);
  });

  it("no leg after a loss or after the final", () => {
    expect(recordResult(def, start(), false, []).leg).toBeNull();
    let c = start();
    for (let i = 0; i < def.rounds.length; i++) c = travel(win(c));
    expect(c.status).toBe("champion");
    expect(c.leg).toBeNull();
  });
});
