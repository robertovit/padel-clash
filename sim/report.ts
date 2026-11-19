import { CARDS } from "@/data/cards/cards";
import type { SuiteCell } from "./runner";
import { summarize, type Summary } from "./metrics";

const pct = (x: number) => `${(x * 100).toFixed(0)}%`.padStart(4);
const num = (x: number, d = 1) => x.toFixed(d);
const pad = (s: string, n: number) => s.padEnd(n);
const cardName = (id: string) => (CARDS as Record<string, { name: string }>)[id]?.name ?? id;

export interface SummarizedCell extends SuiteCell {
  summary: Summary;
}

export function summarizeSuite(cells: SuiteCell[]): SummarizedCell[] {
  return cells.map((cell) => ({ ...cell, summary: summarize(cell.records) }));
}

/** Readable terminal report: one comparison table per opponent, then details. */
export function formatReport(
  cells: SummarizedCell[],
  meta: { matches: number; firstSeed: number; details: boolean; model?: string },
): string {
  const lines: string[] = [];
  const opponents = [...new Set(cells.map((c) => c.opponent))];
  lines.push(`PADEL CLASH simulation · ${meta.model ?? "Current rules"} · ${meta.matches} matches per row · seeds ${meta.firstSeed}–${meta.firstSeed + meta.matches - 1}`);
  lines.push("Optimal is an upper-bound benchmark (exhaustive search, exact odds, sees draws) – not a human model.");

  for (const opponent of opponents) {
    const rows = cells.filter((c) => c.opponent === opponent);
    lines.push("");
    lines.push(`═══ vs ${opponent.team.name} (${opponent.archetype}) ═══`);
    lines.push(
      `${pad("Strategy", 22)}${pad("Match", 7)}${pad("Point", 7)}${pad("Rallies p10/p50/p90", 22)}${pad("Spent", 7)}${pad("Banked", 8)}${pad("AllIn", 7)}${pad("Saved", 7)}${pad("Cards", 7)}${pad("Fcst≥95", 9)}Fcst<20`,
    );
    for (const { strategy, summary: s } of rows) {
      const r = s.ralliesPerMatch;
      lines.push(
        `${pad(strategy.label, 22)}${pad(pct(s.matchWinRate), 7)}${pad(pct(s.pointWinRate), 7)}${pad(`${num(r.mean)} (${r.p10}/${r.p50}/${r.p90})`, 22)}${pad(num(s.energy.spentPerRally, 2), 7)}${pad(num(s.energy.bankedPerRally, 2), 8)}${pad(pct(s.energy.fullySpent), 7)}${pad(pct(s.energy.saved), 7)}${pad(num(s.energy.cardsPerRally), 7)}${pad(pct(s.forecast.finalCertain), 9)}${pct(s.forecast.finalVeryLow)}`,
      );
    }

    // Card usage across strategies for this opponent.
    const ids = Object.keys(rows[0]?.summary.cards ?? {}).sort((a, b) => cardName(a).localeCompare(cardName(b)));
    lines.push("");
    lines.push(`Card play rate when in hand · ${rows.map((r) => r.strategy.id).join(" / ")}`);
    for (const id of ids) {
      lines.push(`  ${pad(cardName(id), 15)}${rows.map((r) => pct(r.summary.cards[id]?.playRate ?? 0)).join("  ")}`);
    }

    if (!meta.details) continue;
    for (const { strategy, summary: s } of rows) {
      lines.push("");
      lines.push(`── ${strategy.label}`);
      lines.push(
        `  Big points ${pct(s.bigPoints.share)} of rallies · won ${pct(s.bigPoints.winRate)} (normal points ${pct(s.bigPoints.normalWinRate)}) · decided by rolls ${pct(s.luck.decidedByRolls)} · ties ${pct(s.luck.ties)}`,
      );
      lines.push(
        `  Comebacks: won from 2 games down ${pct(s.comebacks.wonFromTwoDown).trim()} of wins · lost from 2 games up ${pct(s.comebacks.lostFromTwoUp).trim()} of losses`,
      );
      lines.push(
        `  Energy: available ${num(s.energy.availablePerRally, 2)} · spent ${num(s.energy.spentPerRally, 2)} · banked ${num(s.energy.bankedPerRally, 2)} · no cards ${pct(s.energy.noCardsPlayed)}`,
      );
      lines.push(
        `  Forecast: before cards ${pct(s.forecast.beforeCards)} (0 % in ${pct(s.forecast.beforeZero)}) · after card ${s.forecast.afterCard.map((x, i) => `${i + 1}:${pct(x).trim()}`).join(" ")} · final ${pct(s.forecast.final)}`,
      );
      const z = (d: Record<string, number>) => Object.entries(d).map(([k, v]) => `${k} ${pct(v).trim()}`).join(", ");
      lines.push(`  Zones: home start ${z(s.zones.homeStart)} | home end ${z(s.zones.homeEnd)} | rivals end ${z(s.zones.awayEnd)}`);
      lines.push(`  Rival intents (shown plan): ${z(s.intents)}`);
      if (s.response) lines.push(`  Rival response: switched from the plan ${pct(s.response.switched).trim()} · actual shots ${z(s.response.actual)}`);
      lines.push(
        `  Forecast honesty (final band → share / won): ${(["unfavorable", "neutral", "favorable"] as const).map((b) => `${b} ${pct(s.calibration[b].share).trim()} / ${pct(s.calibration[b].winRate).trim()}`).join(" · ")} · card diversity ${num(s.cardDiversity, 2)}`,
      );
      const reasons = (rs: [string, number][]) => rs.map(([k, v]) => `${k} ${pct(v).trim()}`).join(", ");
      lines.push(`  Won because: ${reasons(s.winReasons)}`);
      lines.push(`  Lost because: ${reasons(s.lossReasons)}`);
    }
  }
  return lines.join("\n");
}

/** One compact row per model × opponent × strategy for comparing rally models. */
export function formatComparison(runs: { model: string; cells: SummarizedCell[] }[]): string {
  const lines: string[] = [];
  lines.push(
    `${pad("Model", 34)}${pad("Opponent", 15)}${pad("Strategy", 22)}${pad("Match", 7)}${pad("Point", 7)}${pad("Rallies", 9)}${pad("Fcst≥95", 9)}${pad("Spent", 7)}${pad("Saved", 7)}${pad("Cards", 7)}${pad("Diversity", 10)}Switched`,
  );
  for (const run of runs) {
    for (const { opponent, strategy, summary: s } of run.cells) {
      lines.push(
        `${pad(run.model, 34)}${pad(opponent.team.name, 15)}${pad(strategy.label, 22)}${pad(pct(s.matchWinRate), 7)}${pad(pct(s.pointWinRate), 7)}${pad(num(s.ralliesPerMatch.mean), 9)}${pad(pct(s.forecast.finalCertain), 9)}${pad(num(s.energy.spentPerRally, 2), 7)}${pad(pct(s.energy.saved), 7)}${pad(num(s.energy.cardsPerRally), 7)}${pad(num(s.cardDiversity, 2), 10)}${s.response ? pct(s.response.switched) : "   –"}`,
      );
    }
  }
  return lines.join("\n");
}
