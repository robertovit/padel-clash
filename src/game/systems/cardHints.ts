import type { CardEffect, MatchState } from "@/types/game";
import { canPlayCard, playCard } from "@/game/engine/match";
import { tacticalOutlook } from "./outlook";

/**
 * Conditional card feedback: a short tag on a hand card whose answer effect
 * matches a rival shot that is *likely* once the card is played. Built only
 * from the shown plan and the qualitative likelihood words (the same rows the
 * player sees), never from the hidden response. It says what the card is good
 * against, not that it is the right play.
 */
export function answerHints(state: MatchState): Record<string, string> {
  const hints: Record<string, string> = {};
  if (state.rally.phase !== "planning") return hints;
  for (const card of state.deck.hand) {
    const answers = card.def.effects.filter((e): e is Extract<CardEffect, { kind: "answer" }> => e.kind === "answer");
    if (!answers.length || !canPlayCard(state, card.uid).ok) continue;
    // Likelihood after the card is played: playing it can change what they read (e.g. moving to the net).
    const likely = tacticalOutlook(playCard(state, card.uid)).rows.filter((r) => r.likelihood === "likely");
    for (const answer of answers) {
      const text = answer.vs
        .map((target) => {
          if (target === "switch") return likely.some((r) => !r.isPlan) ? "Useful if they switch" : null;
          if (!likely.some((r) => r.move.kind === target)) return null;
          return answer.pressure ? `Answers the likely ${target}` : `Counters the likely ${target}`;
        })
        .find((t) => t !== null);
      if (text) {
        hints[card.uid] = text;
        break;
      }
    }
  }
  return hints;
}
