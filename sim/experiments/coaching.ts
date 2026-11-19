import type { MatchState, RallyResult } from "@/types/game";
import { canPlayCard, coverageOf, playCard, previewRally, tacticalOutlook, withRivalShot, type Coverage, type ResponseRow } from "@/game";

/**
 * PROTOTYPE player feedback (not wired into the UI, no rule changes).
 * Words only: never a number, never "the best play". Measured in the
 * simulator (`COACHED` profile, lesson coverage) before any UI work.
 */

const RANK: Record<Coverage, number> = { exposed: 0, contested: 1, covered: 2 };
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

export interface Advice {
  /** The likely rival shot the advice is about. */
  shot: string;
  /** Why the rivals may play it (their plan reasons or a scouted read). */
  why: string;
  /** Names of hand cards that would raise its coverage by at least one word. */
  cards: string[];
  text: string;
}

/** The most dangerous realistic shot: exposed before contested, then most likely. */
export function weakestLikelyRow(state: MatchState): ResponseRow | undefined {
  return tacticalOutlook(state)
    .rows.filter((r) => r.likelihood !== "unlikely" && r.coverage !== "covered")
    .sort((a, b) => RANK[a.coverage] - RANK[b.coverage] || b.probability - a.probability)[0];
}

/** Planning-time advice: which likely shot your commit leaves open, why they'd play it, what in hand covers it. */
export function coverageAdvice(state: MatchState): Advice | null {
  if (state.rally.phase !== "planning") return null;
  const row = weakestLikelyRow(state);
  if (!row) return null;
  const why = row.isPlan ? (state.rally.plan.reasons[0] ?? "It's their plan.") : (row.reads[0] ?? "They may switch to it.");
  const cards: string[] = [];
  for (const card of state.deck.hand) {
    if (cards.includes(card.def.name) || !canPlayCard(state, card.uid).ok) continue;
    const after = tacticalOutlook(playCard(state, card.uid)).rows.find((r) => r.move.id === row.move.id);
    if (after && RANK[after.coverage] > RANK[row.coverage]) cards.push(card.def.name);
  }
  const shot = row.move.name;
  const text =
    `${shot} is ${row.likelihood} – ${lower(why)} Your plan leaves it ${row.coverage}. ` +
    (cards.length ? `${cards.join(" or ")} would cover it better.` : "Nothing in hand covers it – keep the energy for a better point.");
  return { shot, why, cards, text };
}

export interface Lesson {
  kind: "card" | "bounce" | "outplayed";
  text: string;
}

/**
 * After a lost rally: with the shot they actually played, would a card still
 * in hand have changed the coverage word? `planned` is the state at End Rally.
 */
export function lossLesson(planned: MatchState, result: RallyResult): Lesson | null {
  if (result.winner === "home") return null;
  const move = planned.opponent.moves.find((m) => m.kind === result.response.actual);
  if (!move) return null;
  const vs = (s: MatchState) => coverageOf(previewRally(withRivalShot(s, move, result.response.hitter)).winChance);
  const had = vs(planned);
  const better: string[] = [];
  for (const card of planned.deck.hand) {
    if (better.includes(card.def.name) || !canPlayCard(planned, card.uid).ok) continue;
    if (RANK[vs(playCard(planned, card.uid))] > RANK[had]) better.push(card.def.name);
  }
  const shot = lower(move.name);
  if (better.length) return { kind: "card", text: `${better.join(" or ")} was still in hand – against their ${shot} it would have left you ${vs(playCard(planned, planned.deck.hand.find((c) => c.def.name === better[0])!.uid))}, not ${had}.` };
  if (had === "covered") return { kind: "bounce", text: `Your plan covered their ${shot} – that one was the bounce.` };
  return { kind: "outplayed", text: `Nothing left in hand covered their ${shot}.` };
}
