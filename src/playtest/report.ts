import type { CareerState } from "@/game";
import type { TournamentDef } from "@/types/game";

/** One match of a run, as the playtest report records it (words and counts only). */
export interface MatchReport {
  round: string;
  opponent: string;
  seed: number;
  won: boolean;
  sets: [number, number][];
  /** Same shape as the per-match log (`exportLog`). */
  log: Record<string, unknown>;
}

export const FEEDBACK_QUESTIONS = [
  { id: "energy", text: "In your own words: what happens to energy you don't spend?" },
  { id: "noCards", text: "When is it a good idea not to play cards?" },
  { id: "lostWhy", text: "After a lost point, did you understand why you lost? Give an example." },
  { id: "rivals", text: "Did the rivals feel predictable, random or fair? Did they feel different from each other?" },
  { id: "map", text: "On the map: how did you choose between Clinic, Coach and Training?" },
  { id: "coach", text: "Which coach note helped? Which one was in the way?" },
  { id: "playback", text: "Did you watch the rally playback or skip it? Did your cards feel like they did something?" },
  { id: "confusing", text: "What was the most confusing moment?" },
] as const;

export type Feedback = Partial<Record<(typeof FEEDBACK_QUESTIONS)[number]["id"], string>>;

/** The run report a playtester sends: the career, every match log, coach notes and the answers. */
export function buildRunReport(input: {
  id: string;
  def: TournamentDef;
  career: CareerState;
  matches: readonly MatchReport[];
  startedAt: number;
  now: number;
  coach: { enabled: boolean; seen: readonly string[] };
  settings: { playback: string; speed: string };
  feedback: Feedback;
}) {
  const { career } = input;
  return {
    version: 1,
    id: input.id,
    tournament: input.def.info.name,
    startedAt: new Date(input.startedAt).toISOString(),
    sentAt: new Date(input.now).toISOString(),
    minutes: Math.round((input.now - input.startedAt) / 6000) / 10,
    run: {
      seed: career.seed,
      debut: career.debut,
      status: career.status,
      draw: career.draw,
      results: career.results,
      stops: career.journal,
      deck: career.deck,
    },
    matches: input.matches,
    coach: { enabled: input.coach.enabled, seen: [...input.coach.seen] },
    settings: input.settings,
    feedback: input.feedback,
  };
}
