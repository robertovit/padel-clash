import type { MatchState, RallyFactor, RallyResult, TeamId } from "@/types/game";
import { RALLY_CONFIG, previewRally } from "@/game";

/**
 * What the two big numbers in the clash meter are made of, grouped into a few
 * plain chips (Cards, Guard, Exposed, Players …) so a first-time player sees why
 * the threat is 11 and not the shot's 9. Built from the same factors the
 * resolver uses – never invented.
 */
export type ChipKind =
  | "cards"
  | "shot"
  | "guard"
  | "exposed"
  | "momentum"
  | "net"
  | "players"
  | "bigpoint"
  | "fatigue"
  | "court"
  | "answer"
  | "roll";

export interface MeterChip {
  kind: ChipKind;
  team: TeamId;
  label: string;
  amount: number;
}

export const GLOSSARY: Record<ChipKind, { term: string; text: string }> = {
  cards: { term: "Cards", text: "Pressure from the cards you have committed this rally." },
  shot: { term: "Their shot", text: "The shot the rivals plan, and how dangerous it is on its own." },
  guard: { term: "Guard", text: "Defence from your cards. Each point of Guard takes 1 off their threat." },
  exposed: { term: "Exposed", text: "A team caught out of position. Each stack gives the other side +2." },
  momentum: { term: "Momentum", text: "Points won in a row: +1 per stack. Losing a point wipes it." },
  net: { term: "Holding the net", text: "+1 pressure while you stand at the net." },
  players: { term: "Players", text: "The players on this shot. Attributes above 3 help, below 3 hurt." },
  bigpoint: { term: "Big point", text: "On game, set and match points the rivals raise their level." },
  fatigue: { term: "Fatigue", text: "Tired legs cost pressure once fatigue passes what stamina can carry." },
  court: { term: "Court position", text: "Their shot against where you stand: some shots beat the net, others die on the glass." },
  answer: { term: "Answer", text: "A card that reads this exact shot pays off." },
  roll: { term: "Roll", text: "When the point is played, each side adds 0–3." },
};

const MATCHUP_LABELS = new Set(RALLY_CONFIG.matchups.map((m) => m.label));
const ATTRIBUTE = / (power|control|defense|movement|stamina|mental)$/;

function kindOf(f: RallyFactor, shotLabel: string): ChipKind {
  if (f.label === "Card pressure") return "cards";
  if (f.team === "away" && f.label === shotLabel) return "shot";
  if (f.label === "Your guard" || f.label.endsWith(" reads it")) return f.label === "Your guard" ? "guard" : "answer";
  if (f.label.endsWith(" answers")) return "answer";
  if (f.label === "Rivals exposed" || f.label === "You are exposed") return "exposed";
  if (f.label === "Momentum" || f.label === "Rival momentum") return "momentum";
  if (f.label === "Holding the net") return "net";
  if (f.label === "Fatigue" || f.label === "Rival fatigue") return "fatigue";
  if (MATCHUP_LABELS.has(f.label)) return "court";
  if (ATTRIBUTE.test(f.label) || f.label === "Composure" || f.label === "Rival composure") return "players";
  return "bigpoint";
}

const CHIP_LABEL: Record<ChipKind, string> = {
  cards: "Cards",
  shot: "Shot",
  guard: "Guard",
  exposed: "Exposed",
  momentum: "Momentum",
  net: "Net",
  players: "Players",
  bigpoint: "Big point",
  fatigue: "Fatigue",
  court: "Court",
  answer: "Answer",
  roll: "Roll",
};

/** Group factors into chips per side; zero chips are dropped (the shot and cards always stay). */
export function chipsFrom(factors: readonly RallyFactor[], shotLabel: string): Record<TeamId, MeterChip[]> {
  const out: Record<TeamId, MeterChip[]> = { home: [], away: [] };
  for (const f of factors) {
    const kind = kindOf(f, shotLabel);
    const list = out[f.team];
    const chip = list.find((c) => c.kind === kind);
    if (chip) chip.amount += f.amount;
    else list.push({ kind, team: f.team, label: kind === "shot" ? shotLabel : CHIP_LABEL[kind], amount: f.amount });
  }
  for (const team of ["home", "away"] as const) out[team] = out[team].filter((c) => c.amount !== 0 || c.kind === "cards" || c.kind === "shot");
  return out;
}

/** Chips for the board as it stands (planning: against the rivals' plan). */
export function meterChips(state: MatchState): Record<TeamId, MeterChip[]> {
  const { pressure, threat, intent } = state.rally;
  const base: RallyFactor[] = [
    { team: "home", label: "Card pressure", amount: pressure, reason: "" },
    { team: "away", label: intent.move.name, amount: threat, reason: "" },
  ];
  return chipsFrom([...base, ...previewRally(state).modifiers], intent.move.name);
}

/** Chips for a resolved rally: the factors that were used, plus each side's roll. */
export function resultChips(result: RallyResult): Record<TeamId, MeterChip[]> {
  const chips = chipsFrom(result.factors, result.response.actualName);
  if (result.home.variance) chips.home.push({ kind: "roll", team: "home", label: "Roll", amount: result.home.variance });
  if (result.away.variance) chips.away.push({ kind: "roll", team: "away", label: "Roll", amount: result.away.variance });
  return chips;
}
