import type { MatchState } from "@/types/game";
import { ENERGY_BANK_MAX, carriedEnergy, nextRallyEnergy } from "@/game/rules/energy";
import { RALLY_CONFIG } from "@/game/rules/rallyConfig";
import { RESPONSE_CONFIG } from "@/game/rules/responseConfig";
import { bestReachableChance, expectedWinChance, searchBestPlay } from "@/game/engine/forecast";
import { canPlayCard } from "@/game/engine/match";
import { tacticalOutlook, type ResponseRow } from "./outlook";

/** Which rule produced the tip (UI styling, tests and simulation). */
export type TipKind = "tough" | "save" | "enough" | "watch" | "plan";

export interface RallySituation {
  headline: string;
  detail: string;
  tip: string;
  tipKind: TipKind;
  /** What this point is worth and what that means, or null on a normal point. */
  stakes: string | null;
}

/** Below this best-reachable win chance a normal point is usually better conceded to bank energy. */
export const HOPELESS = 0.25;
/**
 * Energy-saving hint: shown after cards are committed when the outlook is
 * unfavorable and the best the hand can still reach stays unfavorable and
 * gains less than this. Roughly the value of one banked energy, so the hint
 * only fires when spending more buys almost nothing.
 */
export const SAVE_GAIN = 0.1;

/**
 * What one energy carried into the next rally is worth, in win chance, for the
 * "enough" hint: a further play must buy more than this per energy it costs.
 * Tuned for the hint (sweep 0–0.2 in BALANCING.md): 0.12 is the only value that
 * helped a hint-following player against both rivals; the simulator's search
 * profiles keep their own `BANK_VALUE` (0.08).
 */
export const ENERGY_WORTH = 0.12;

export const SAVE_TIP = "Your current plan is unlikely to turn this point. Unspent energy carries over.";
export const SAVE_TIP_DRAW = "Your current plan is unlikely to turn this point unless a draw helps. Unspent energy carries over.";

const RANK = { exposed: 0, contested: 1, covered: 2 } as const;
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/**
 * The energy-saving hint, or null. Uses only the current state and the cards
 * in hand (never the draw pile), never on big points, and only when there is
 * energy left to save.
 */
export function savingHint(state: MatchState): string | null {
  const { rally } = state;
  if (rally.phase !== "planning" || rally.stakes.level !== "normal" || rally.played.length === 0) return null;
  if (carriedEnergy(state.energy) <= 0) return null;
  const { unfavorableBelow } = RESPONSE_CONFIG.outlook;
  const now = expectedWinChance(state);
  if (now >= unfavorableBelow) return null;
  const best = bestReachableChance(state);
  if (best >= unfavorableBelow || best - now >= SAVE_GAIN) return null;
  // A draw card could change the hand; the engine can't know how, so it says so.
  const canDraw = state.deck.hand.some((c) => c.def.effects.some((e) => e.kind === "draw") && canPlayCard(state, c.uid).ok);
  return canDraw ? SAVE_TIP_DRAW : SAVE_TIP;
}

/**
 * After a commitment on a normal point that is not unfavorable: no further
 * play with the cards in hand is worth the energy it costs, compared with
 * carrying that energy over (draws count as nothing, so it never peeks).
 * Teaches concentration: commit what the point needs, keep the rest.
 */
export function enoughHint(state: MatchState): string | null {
  const { rally } = state;
  if (rally.phase !== "planning" || rally.stakes.level !== "normal" || rally.played.length === 0) return null;
  if (carriedEnergy(state.energy) <= 0) return null;
  const now = expectedWinChance(state);
  if (now < RESPONSE_CONFIG.outlook.unfavorableBelow) return null;
  const value = (s: MatchState) => expectedWinChance(s) + ENERGY_WORTH * nextRallyEnergy(s.fatigue.home, s.energy);
  const blind: MatchState = { ...state, deck: { ...state.deck, draw: [], discard: [] } };
  if (searchBestPlay(blind, 6, value).cards.length > 0) return null;
  const next = nextRallyEnergy(state.fatigue.home, state.energy);
  const lead = now > RESPONSE_CONFIG.outlook.favorableAbove ? "You're favored already – more" : "More";
  return `${lead} cards add little here. What you don't spend carries over: ${next} energy next rally.`;
}

/** The weakest realistic switch against the current commitment: exposed before contested, then most likely. */
export function coverageWarningRow(rows: readonly ResponseRow[], committed: boolean): ResponseRow | undefined {
  // Likely responses always count. A merely possible one only once you have committed something
  // and it is still fully exposed – otherwise the warning would be on nearly every rally.
  const realistic = (r: ResponseRow) => r.likelihood === "likely" || (committed && r.likelihood === "possible" && r.coverage === "exposed");
  return rows
    .filter((r) => !r.isPlan && realistic(r) && r.coverage !== "covered")
    .sort((a, b) => RANK[a.coverage] - RANK[b.coverage] || b.probability - a.probability)[0];
}

/** Plain-language read of the current rally for the tactical panel. */
export function describeSituation(state: MatchState): RallySituation {
  const { positions, played } = state.rally;
  const serving = state.score.server === "home";

  const headline =
    positions.home === "net" && positions.away === "net"
      ? "Net battle"
      : positions.home === "net"
        ? "You own the net"
        : positions.away === "net"
          ? "Rivals own the net"
          : "Baseline exchange";

  const at = (zone: string) => (zone === "mid" ? "at mid court" : `at the ${zone}`);
  const detail = `${serving ? "You serve" : "Rivals serve"}. You are ${at(positions.home)}, rivals ${at(positions.away)}.`;

  const { stakes } = state.rally;
  const ours = stakes.teams.includes("home");
  const theirs = stakes.teams.includes("away");
  const stakesText = stakes.label
    ? `${stakes.label}${ours && theirs ? "" : ours ? " for you" : " for the rivals"}: rivals +${RALLY_CONFIG.bigPoint.rivalThreat} threat, the winner gains ${RALLY_CONFIG.bigPoint.momentumGain} Momentum.`
    : null;
  const result = (tip: string, tipKind: TipKind): RallySituation => ({ headline, detail, tip, tipKind, stakes: stakesText });

  if (state.rally.phase !== "planning") return result(planTip(state), "plan");

  // 1. Before any card: suggest saving only when even the best play with this hand stays hopeless.
  if (!stakes.label && played.length === 0 && bestReachableChance(state) < HOPELESS) {
    return result(
      `Tough point – even your best play here stays under ${Math.round(HOPELESS * 100)} %. Unspent energy carries over (max ${ENERGY_BANK_MAX}); saving it for a big point is a valid play.`,
      "tough",
    );
  }
  // 2. After cards: the commitment so far can't be turned into a fair chance.
  const save = savingHint(state);
  if (save) return result(save, "save");
  // 2b. After cards: the point is in reasonable shape and nothing left is worth its energy (concentration).
  const enough = enoughHint(state);
  if (enough) return result(enough, "enough");

  // 3. Coverage: a realistic *response* the current commitment leaves open (the plan's own
  //    coverage is already on the Clash meter and the outlook rows).
  const row = coverageWarningRow(tacticalOutlook(state).rows, played.length > 0);
  if (row) {
    const why = lower(row.reads[0] ?? "They may switch to it.");
    const verdict = row.coverage === "exposed" ? "What you've committed leaves it exposed." : "What you've committed only contests it.";
    return result(`Watch the ${row.move.name.toLowerCase()}: ${why} ${verdict}`, "watch");
  }
  return result(planTip(state), "plan");
}

/** Advice about the shown plan. Names a card only if it is in hand. */
function planTip(state: MatchState): string {
  const { positions, plan } = state.rally;
  const inHand = (pred: (e: MatchState["deck"]["hand"][number]["def"]["effects"][number]) => boolean) =>
    state.deck.hand.find((c) => c.def.effects.some(pred))?.def.name;
  switch (plan.move.kind) {
    case "lob":
      return positions.home === "net"
        ? "Lob incoming – drop back or stack Guard."
        : positions.home === "mid"
          ? "Lob incoming – mid court already covers it."
          : "Lob incoming – you are already deep.";
    case "smash": {
      if (positions.away !== "net") return "Their smash has lost its bite.";
      const push = inHand((e) => e.kind === "move" && e.target === "rival" && e.zone === "baseline");
      return push ? `Smash coming – ${push} pushes them off the net.` : "Smash coming – stack Guard or take it off the glass.";
    }
    case "volley":
      return positions.home === "net" ? "Meet the volley at the net." : "Short volley – step in or out-press it.";
    case "drive": {
      // What attacking triggers depends on who they are (scouting reads, not numbers).
      const attackRead = RESPONSE_CONFIG.archetypes[state.opponent.archetype].rules.find((r) => r.when.attackCardsAtLeast !== undefined)?.read;
      return attackRead ? `Safe drive planned – but ${lower(attackRead)}` : "Safe drive – a good rally to attack.";
    }
  }
}
