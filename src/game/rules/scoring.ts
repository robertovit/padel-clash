import type { MatchFormat, PerTeam, PointStakes, ScoreState, StakesLevel, TeamId } from "@/types/game";

export const other = (team: TeamId): TeamId => (team === "home" ? "away" : "home");

const zero = (): PerTeam<number> => ({ home: 0, away: 0 });

export function createScore(server: TeamId = "home"): ScoreState {
  return {
    points: zero(),
    games: zero(),
    sets: zero(),
    setHistory: [],
    tiebreak: false,
    server,
    winner: null,
  };
}

/** Award one point and roll it up into games, sets and the match. */
export function awardPoint(score: ScoreState, format: MatchFormat, winner: TeamId): ScoreState {
  if (score.winner) return score;
  const loser = other(winner);
  const points = { ...score.points, [winner]: score.points[winner] + 1 };
  const p = points[winner];
  const o = points[loser];

  if (score.tiebreak) {
    if (p >= format.tiebreakTo && p - o >= 2) return winGame({ ...score, points }, format, winner);
    // Serve changes after the first point, then every two points.
    const total = p + o;
    const server = total % 2 === 1 ? other(score.server) : score.server;
    return { ...score, points, server };
  }

  const gameWon = format.goldenPoint ? p >= 4 : p >= 4 && p - o >= 2;
  if (gameWon) return winGame({ ...score, points }, format, winner);
  return { ...score, points };
}

function winGame(score: ScoreState, format: MatchFormat, winner: TeamId): ScoreState {
  const loser = other(winner);
  const games = { ...score.games, [winner]: score.games[winner] + 1 };
  const next: ScoreState = {
    ...score,
    games,
    points: zero(),
    server: other(score.server),
  };

  const g = games[winner];
  const o = games[loser];
  const n = format.gamesPerSet;
  if (score.tiebreak || (g >= n && g - o >= 2)) return winSet(next, format, winner);
  if (g === n && o === n) return { ...next, tiebreak: true };
  return next;
}

function winSet(score: ScoreState, format: MatchFormat, winner: TeamId): ScoreState {
  const sets = { ...score.sets, [winner]: score.sets[winner] + 1 };
  return {
    ...score,
    sets,
    setHistory: [...score.setHistory, score.games],
    games: zero(),
    tiebreak: false,
    winner: sets[winner] >= format.setsToWin ? winner : null,
  };
}

const POINT_LABELS = ["0", "15", "30", "40"] as const;

/** Scoreboard labels for the current game, e.g. 30–40, 40–40, AD–40. */
export function formatPoints(score: ScoreState): PerTeam<string> {
  const { home, away } = score.points;
  if (score.tiebreak) return { home: String(home), away: String(away) };
  if (home >= 3 && away >= 3) {
    if (home === away) return { home: "40", away: "40" };
    return home > away ? { home: "AD", away: "40" } : { home: "40", away: "AD" };
  }
  return { home: POINT_LABELS[Math.min(home, 3)] ?? "40", away: POINT_LABELS[Math.min(away, 3)] ?? "40" };
}

/** True when the next point can win the current game for either side. */
export function isGamePoint(score: ScoreState, format: MatchFormat): boolean {
  if (score.winner) return false;
  const wins = (p: number, o: number) =>
    score.tiebreak
      ? p + 1 >= format.tiebreakTo && p + 1 - o >= 2
      : format.goldenPoint
        ? p + 1 >= 4
        : p + 1 >= 4 && p + 1 - o >= 2;
  const { home, away } = score.points;
  return wins(home, away) || wins(away, home);
}

const RANK: Record<StakesLevel, number> = { normal: 0, game: 1, set: 2, match: 3 };

/**
 * What the next point is worth, worked out by playing it both ways with
 * `awardPoint` – so it always agrees with the scoring rules.
 */
export function pointStakes(score: ScoreState, format: MatchFormat): PointStakes {
  if (score.winner) return { level: "normal", label: null, teams: [] };
  const levelFor = (team: TeamId): StakesLevel => {
    const next = awardPoint(score, format, team);
    if (next.winner) return "match";
    if (next.sets[team] > score.sets[team]) return "set";
    if (next.games[team] > score.games[team]) return "game";
    return "normal";
  };
  const home = levelFor("home");
  const away = levelFor("away");
  const level = RANK[home] >= RANK[away] ? home : away;
  const teams = (["home", "away"] as const).filter((t) => (t === "home" ? home : away) !== "normal");
  return { level, label: stakesLabel(score, format, level, teams), teams };
}

function stakesLabel(score: ScoreState, format: MatchFormat, level: StakesLevel, teams: TeamId[]): string | null {
  if (level === "normal") return null;
  if (level === "match") return "Match point";
  if (level === "set") return "Set point";
  if (teams.length === 2 && format.goldenPoint && !score.tiebreak) return "Golden point";
  // A game point for the receiving team is a break point.
  if (teams.length === 1 && teams[0] !== score.server) return "Break point";
  return "Game point";
}
