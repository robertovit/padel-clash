import type { MatchState } from "@/types/game";
import type { CareerState } from "@/game";
import { answerHints, getStacks } from "@/game";
import type { TournamentDef } from "@/types/game";

/**
 * Coach notes: one short lesson the first time a concept matters, pointing at
 * the part of the screen it is about. Lessons teach what to look at, never what
 * to play (decision 32: words from the current state only).
 */
export interface CoachContext {
  screen: "hub" | "match";
  match: MatchState;
  /** A rally is playing back (no lessons over the playback). */
  replaying: boolean;
  career: CareerState;
  def: TournamentDef;
  seen: readonly string[];
  tipKind: string;
}

export interface Lesson {
  id: string;
  title: string;
  body: string;
  /** CSS selector of the element the note points at; the note sits in a corner if it is missing. */
  anchor: string;
  /** Preferred side of the anchor. */
  side: "below" | "above" | "left" | "right";
  when: (c: CoachContext) => boolean;
}

const planning = (c: CoachContext) => c.screen === "match" && !c.replaying && c.match.rally.phase === "planning" && !c.match.score.winner;
const after = (c: CoachContext, id: string) => c.seen.includes(id);

/** In priority order: the first unseen lesson whose condition holds is shown. */
export const LESSONS: readonly Lesson[] = [
  {
    id: "plan",
    title: "Read their plan",
    body: "The poster is the shot they plan this rally. The yellow sticker is its threat: the number your cards have to beat. Once you commit, they may switch.",
    anchor: ".ed-plan",
    side: "right",
    when: planning,
  },
  {
    id: "play",
    title: "Commit cards",
    body: "Click a card, then Play – or double-click it (keys 1–5 and Enter). Cards add Pressure or Guard, move you, or read a shot.",
    anchor: "[data-part=hand-row]",
    side: "above",
    when: (c) => planning(c) && after(c, "plan") && c.match.rally.played.length === 0,
  },
  {
    id: "meter",
    title: "Your pressure vs their threat",
    body: "Blue is your pressure, red their threat: the higher number wins. The chips show what each number is made of – tap one. The middle word is your outlook against everything they might do.",
    anchor: "[data-part=clash]",
    side: "below",
    when: (c) => planning(c) && c.match.rally.played.length > 0,
  },
  {
    id: "guard",
    title: "Guard and Exposed",
    body: "Guard (green) takes points off their threat. Exposed means a team is out of position: +2 for the other side. Watch the chips change as you play.",
    anchor: "[data-part=clash-chips]",
    side: "below",
    when: (c) =>
      planning(c) && (c.match.rally.guard > 0 || getStacks(c.match.statuses.away, "exposed") > 0 || getStacks(c.match.statuses.home, "exposed") > 0),
  },
  {
    id: "end",
    title: "End the rally",
    body: "Done? End rally. They stick to the plan or switch, and the point plays out. Tap the court to skip the playback.",
    anchor: "[data-part=end-btn]",
    side: "left",
    when: (c) => planning(c) && after(c, "meter"),
  },
  {
    id: "result",
    title: "Why the point went that way",
    body: "The chip names the main cause: a bounce, their read, your answer, your commitment or a saved point. It is how you learn a rival.",
    anchor: "[aria-label=Actions]",
    side: "left",
    when: (c) => c.screen === "match" && !c.replaying && c.match.rally.phase === "resolved" && !c.match.score.winner,
  },
  {
    id: "save",
    title: "Energy carries over",
    body: "Energy you don't spend carries into the next rally (up to 2 more). Giving up a point you can't win, to win the next one, is a real tactic.",
    anchor: "[data-part=energy]",
    side: "left",
    when: (c) => planning(c) && c.match.rally.number >= 2 && (c.match.energy.banked > 0 || c.tipKind === "save" || c.tipKind === "enough"),
  },
  {
    id: "bigpoint",
    title: "Big point",
    body: "On game, set and match points they raise their level – and so do the stakes. This is where your energy matters most.",
    anchor: "[data-part=stakes]",
    side: "below",
    when: (c) => planning(c) && c.match.rally.stakes.label !== null,
  },
  {
    id: "tags",
    title: "Tape on a card",
    body: "A black tape means the card answers the shot they are likely to play. It is a read, not an order.",
    anchor: ".ed-tape",
    side: "above",
    when: (c) => planning(c) && Object.keys(answerHints(c.match)).length > 0,
  },
  {
    id: "controller",
    title: "They read your habits",
    body: "This team watches earlier rallies. Do the same thing again and again and they will have an answer. This line shows what they have read.",
    anchor: "[data-part=habit-read]",
    side: "left",
    when: (c) => planning(c) && c.match.opponent.archetype === "controller" && c.match.rally.number >= 2,
  },
  {
    id: "map",
    title: "The road to the final",
    body: "Between matches you take two stops: a Clinic adds a card, the Coach removes one, Training upgrades one. Pick a yellow stop – you can move to the same lane or the next one.",
    anchor: ".tm-board",
    side: "below",
    when: (c) => c.screen === "hub" && c.career.leg !== null && c.career.stop === null,
  },
  {
    id: "stop",
    title: "Pick, or skip",
    body: "Every stop can be skipped. Think about who you play next – the best card depends on the rival.",
    anchor: "[data-part=stop-panel]",
    side: "above",
    when: (c) => c.screen === "hub" && c.career.stop !== null,
  },
  {
    id: "form",
    title: "Rivals in form",
    body: "From the semifinal on they raise their level: +1 threat on every shot. Use the map to get stronger first.",
    anchor: "[data-part=form-note]",
    side: "above",
    when: (c) => c.screen === "hub" && c.career.leg === null && c.career.stop === null && (c.def.rounds[c.career.roundIndex]?.form ?? 0) > 0,
  },
];

/** The lesson to show now, if any. */
export function currentLesson(c: CoachContext, lessons: readonly Lesson[] = LESSONS): Lesson | null {
  return lessons.find((l) => !c.seen.includes(l.id) && l.when(c)) ?? null;
}
