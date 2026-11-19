import type { MatchFormat, TournamentDef, TournamentInfo } from "@/types/game";

/** Regular rounds: one set to 3 games (~23 rallies, ~10 min; BALANCING.md → match format). */
export const REGULAR_FORMAT: MatchFormat = { setsToWin: 1, gamesPerSet: 3, goldenPoint: true, tiebreakTo: 7 };
/** Semifinals, finals and rival matches: one set to 4 games (~30 rallies, ~13 min, more room for comebacks). */
export const BIG_MATCH_FORMAT: MatchFormat = { setsToWin: 1, gamesPerSet: 4, goldenPoint: true, tiebreakTo: 7 };

export const COSTA_LIMA_OPEN: TournamentInfo = {
  id: "costa-lima-open",
  name: "Costa Lima Open",
  tier: "Challenger",
  round: "Quarterfinal",
  venue: "Glasshouse Arena",
  // Quick matches (`?seed=`) keep the big-match format the playtests and simulator baselines use.
  format: BIG_MATCH_FORMAT,
};

/** Teams a run can meet before the final. */
const FIELD = ["tide-breakers", "stone-wall", "brisa-norte"] as const;

/** The first tournament run: three rounds, the format grows with the stakes. */
export const COSTA_LIMA_DRAW: TournamentDef = {
  info: COSTA_LIMA_OPEN,
  rounds: [
    // The first two rounds are drawn from the field each run; the final boss is fixed.
    { id: "qf", name: "Quarterfinal", kind: "regular", opponentId: "tide-breakers", pool: FIELD, debutOpponentId: "tide-breakers", format: REGULAR_FORMAT },
    // Rivals in form (+1 threat per shot) from the semifinal: the map's stops make the run stronger (BALANCING).
    { id: "sf", name: "Semifinal", kind: "semifinal", opponentId: "stone-wall", pool: FIELD, format: BIG_MATCH_FORMAT, form: 1 },
    { id: "final", name: "Final", kind: "final", opponentId: "faro-kings", format: BIG_MATCH_FORMAT, form: 1 },
  ],
};
