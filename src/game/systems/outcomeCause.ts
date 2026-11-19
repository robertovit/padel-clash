import type { MatchState, RallyCause, RallyResult } from "@/types/game";
import { carriedEnergy } from "@/game/rules/energy";
import { totalsWithRolls } from "./resolution";
import { withRivalShot } from "./rivalResponse";

const lower = (s: string) => s.toLowerCase();

/** Card names whose answer effect contributed to this result. */
function answeredBy(result: Pick<RallyResult, "factors">): string[] {
  return result.factors
    .filter((f) => (f.team === "home" && f.label.endsWith(" answers") && f.amount > 0) || (f.team === "away" && f.label.endsWith(" reads it") && f.amount < 0))
    .map((f) => f.label.replace(/ (answers|reads it)$/, ""))
    .filter((name, i, all) => all.indexOf(name) === i);
}

/**
 * Classify the result from the actual resolution only. `planned` is the state
 * at End Rally (cards committed, plan shown); `result` is the resolved rally.
 * Order matters: a deliberate save first, then the rolls (never blame the
 * player for a bounce), then a read that actually cost the point.
 */
export function rallyCause(planned: MatchState, result: Omit<RallyResult, "cause" | "summary" | "explanation">): RallyCause {
  const { response } = result;
  const shot = lower(response.actualName);
  const played = planned.rally.played.length;
  const won = result.winner === "home";

  if (!won) {
    if (played === 0) {
      return carriedEnergy(planned.energy) > 0
        ? { kind: "saved", text: "You saved your energy on this point – it carries over." }
        : { kind: "saved", text: "No cards played on this point." };
    }
    if (result.decidedByLuck) return { kind: "bounce", text: "Bad bounce – your commitment had the edge before the rolls." };
    if (response.switched) {
      const plan = planned.rally.plan;
      const vsPlan = totalsWithRolls(withRivalShot(planned, plan.move, plan.hitter), result.home.variance, result.away.variance);
      if (vsPlan.home > vsPlan.away) {
        return { kind: "read", text: `They read you – your commitment beat the ${lower(plan.move.name)}, not the ${shot}.` };
      }
    }
    return { kind: "commitment", text: `Their ${shot} outweighed what you committed.` };
  }

  if (result.decidedByLuck) return { kind: "bounce", text: "Lucky bounce – the rolls turned this one." };
  const answers = answeredBy(result);
  if (answers.length) return { kind: "answered", text: `${answers.join(" and ")} answered their ${shot}.` };
  if (played === 0) return { kind: "commitment", text: "They missed – you won it without a card." };
  return {
    kind: "commitment",
    text: response.switched ? `They switched to the ${shot}, but your commitment held.` : "Your commitment carried it.",
  };
}
