/**
 * `npm run sim -- [options]` – reproducible gameplay simulation on the production engine.
 *
 *   --matches N         matches per strategy × opponent (default 200)
 *   --seed S            first seed; matches use S … S+N-1 (default 1)
 *   --opponents a,b     opponent ids or "all" (ids: tide-breakers, stone-wall, brisa-norte, faro-kings; default: the quick-match pair)
 *   --strategies a,b    random, greedy, saver, optimal, plan-solver, plan-follower, reader or "all"
 *   --model m           current (default) – production rules; design experiments can be added in sim/experiments/
 *   --games N --sets N --tiebreak N   match format override (simulation only; default: the tournament's format)
 *   --saver-threshold X saver concedes normal points below this win chance (default 0.35)
 *   --details           per-strategy details (zones, intents, reasons, forecasts, responses)
 *   --json              print the summaries as JSON instead of the text report
 */
import { OPPONENTS, OPPONENTS_BY_ID } from "@/data/opponents/rivals";
import { GREEDY, OPTIMAL, PLAN_FOLLOWER, PLAN_SOLVER, READER, RANDOM, saver, type Strategy } from "./strategies";
import { CURRENT_MODEL, type RallyModel } from "./models";
import { runSuite } from "./runner";
import { formatComparison, formatReport, summarizeSuite } from "./report";

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");

function parseArgs(argv: string[]) {
  const args = new Map<string, string>();
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i]!;
    if (!key.startsWith("--")) continue;
    const value = argv[i + 1];
    if (value && !value.startsWith("--")) {
      args.set(key.slice(2), value);
      i++;
    } else args.set(key.slice(2), "true");
  }
  return args;
}

function pick<T>(all: readonly T[], id: (t: T) => string, wanted: string | undefined, what: string, defaults = all): T[] {
  if (!wanted) return [...defaults];
  if (wanted === "all") return [...all];
  return wanted.split(",").map((w) => {
    const found = all.find((t) => id(t) === w.trim());
    if (!found) throw new Error(`Unknown ${what} "${w}". Options: ${all.map(id).join(", ")}`);
    return found;
  });
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const matches = Number(args.get("matches") ?? 200);
  const firstSeed = Number(args.get("seed") ?? 1);
  const threshold = Number(args.get("saver-threshold") ?? 0.35);
  if (!Number.isInteger(matches) || matches < 1) throw new Error("--matches must be a positive integer");
  if (!Number.isInteger(firstSeed)) throw new Error("--seed must be an integer");

  const models = pick<RallyModel>(
    [CURRENT_MODEL],
    (m) => m.id,
    args.get("model"),
    "model",
    [CURRENT_MODEL],
  );
  const base = { setsToWin: 1, gamesPerSet: 4, goldenPoint: true, tiebreakTo: 7 };
  const format =
    args.has("games") || args.has("sets") || args.has("tiebreak")
      ? {
          ...base,
          gamesPerSet: Number(args.get("games") ?? base.gamesPerSet),
          setsToWin: Number(args.get("sets") ?? base.setsToWin),
          tiebreakTo: Number(args.get("tiebreak") ?? base.tiebreakTo),
        }
      : undefined;
  const opponents = pick(Object.values(OPPONENTS_BY_ID), (o) => slug(o.team.name), args.get("opponents"), "opponent", OPPONENTS);
  const allStrategies: Strategy[] = [RANDOM, GREEDY, saver(threshold), OPTIMAL, PLAN_SOLVER, PLAN_FOLLOWER, READER];
  const started = performance.now();

  const runs = models.map((model) => {
    const strategies = pick(allStrategies, (s) => s.id, args.get("strategies"), "strategy");
    return { model, cells: summarizeSuite(runSuite({ model, format, strategies, opponents, matches, firstSeed })) };
  });

  if (args.has("json")) {
    console.log(
      JSON.stringify(
        {
          matches,
          firstSeed,
          results: runs.flatMap(({ model, cells }) =>
            cells.map((c) => ({ model: model.id, strategy: c.strategy.id, opponent: slug(c.opponent.team.name), ...c.summary })),
          ),
        },
        null,
        2,
      ),
    );
    return;
  }

  for (const { model, cells } of runs) {
    const formatLabel = format ? ` · format: ${format.setsToWin} set(s) to ${format.gamesPerSet}, tiebreak to ${format.tiebreakTo}` : "";
    console.log(formatReport(cells, { matches, firstSeed, details: args.has("details"), model: model.label + formatLabel }));
    console.log("");
  }
  if (runs.length > 1) {
    console.log("═══ Model comparison ═══");
    console.log(formatComparison(runs.map((r) => ({ model: r.model.label, cells: r.cells }))));
    console.log("");
  }
  console.log("Models:");
  for (const { model } of runs) console.log(`  ${model.label}: ${model.description}`);
  console.log("Strategies:");
  for (const s of allStrategies) console.log(`  ${s.label}: ${s.description}`);
  console.log(`\nDone in ${((performance.now() - started) / 1000).toFixed(1)} s.`);
}

try {
  main();
} catch (error) {
  console.error(`sim: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
