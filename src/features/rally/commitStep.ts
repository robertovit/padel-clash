import type { AnswerTarget, CardDefinition, CourtZone, MatchState, PerTeam, PlayerRole, RallyCallout } from "@/types/game";

/**
 * What one card play actually did to the board – the diff of the engine state
 * before and after `playCard`. Recorded by the store for the rally
 * presentation; never read by the engine.
 */
export interface CommitStep {
  uid: string;
  def: CardDefinition;
  cost: number;
  from: { positions: PerTeam<CourtZone>; receiver: PlayerRole };
  to: { positions: PerTeam<CourtZone>; receiver: PlayerRole };
  /** Pressure and Guard this card added (conditions already applied by the engine). */
  pressure: number;
  guard: number;
  /** Shots this card reads (its answer effects, resolved later against the actual shot). */
  reads: AnswerTarget[];
  /** The engine's own callouts for this play ("+3 Pressure", "To the net", "+1 Exposed"). */
  callouts: RallyCallout[];
}

export function commitStep(before: MatchState, after: MatchState, uid: string): CommitStep | null {
  const card = after.rally.played.find((c) => c.uid === uid);
  if (!card) return null;
  const event = after.rally.log.at(-1);
  const reads = card.def.effects.flatMap((e) => (e.kind === "answer" ? [...e.vs] : []));
  return {
    uid,
    def: card.def,
    cost: before.energy.current - after.energy.current + energyGained(card.def),
    from: { positions: before.rally.positions, receiver: before.rally.receiver },
    to: { positions: after.rally.positions, receiver: after.rally.receiver },
    pressure: after.rally.pressure - before.rally.pressure,
    guard: after.rally.guard - before.rally.guard,
    reads: reads.filter((r, i) => reads.indexOf(r) === i),
    callouts: event?.kind === "card" ? (event.callouts ?? []) : [],
  };
}

const energyGained = (def: CardDefinition) => def.effects.reduce((n, e) => n + (e.kind === "energy" ? e.amount : 0), 0);
