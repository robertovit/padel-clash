import { AnimatePresence, motion } from "framer-motion";
import { useMatchStore } from "@/store/matchStore";
import { snappy } from "@/animation/motion";
import type { RallyCauseKind } from "@/types/game";
import { CARDS } from "@/data/cards/cards";
import { exportLog, matchStats, type MatchStats } from "@/store/playtestLog";
import { CAUSE_LABEL } from "./TacticalPanel";
import { currentRound, nextRound } from "@/game";
import { useCareerStore } from "@/store/careerStore";
import { saveFile } from "@/playtest/save";

/** Save this match's playtest log as JSON (docs/PLAYTEST.md); in an artifact through the viewer's save dialog. */
function downloadLog() {
  const { seed, log, match } = useMatchStore.getState();
  void saveFile(`padel-clash-match-${seed}.json`, JSON.stringify(exportLog(seed, match, log), null, 2));
}

export function MatchEndOverlay() {
  const match = useMatchStore((s) => s.match);
  const log = useMatchStore((s) => s.log);
  const replaying = useMatchStore((s) => s.replay !== null);
  const newMatch = useMatchStore((s) => s.newMatch);
  const mode = useCareerStore((s) => s.mode);
  const def = useCareerStore((s) => s.def);
  const career = useCareerStore((s) => s.career);
  const finishMatch = useCareerStore((s) => s.finishMatch);
  // Wait for the final rally to play out before announcing the result.
  const winner = replaying ? null : match.score.winner;
  const won = winner === "home";
  const finalSet = match.score.setHistory.at(-1);
  const round = mode === "career" ? currentRound(def, career) : null;
  const following = round ? nextRound(def, round) : null;
  const verdict = won
    ? round && !following
      ? `${match.home.name} win the ${match.tournament.name}!`
      : `${match.home.name} advance to the ${(following?.name ?? "next round").toLowerCase()}.`
    : `${match.opponent.team.name} knock you out${round ? ` in the ${round.name.toLowerCase()}` : ""}.`;
  const sets = match.score.setHistory.map((s): [number, number] => [s.home, s.away]);

  return (
    <AnimatePresence>
      {winner && (
        <motion.div
          className="fixed inset-0 z-50 grid place-items-center bg-night/80 p-4 backdrop-blur-md"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { delay: 0.6 } }}
          exit={{ opacity: 0 }}
          role="dialog"
          aria-modal="true"
          aria-label={won ? "Match won" : "Match lost"}
        >
          <motion.div
            className="panel panel-stripes max-h-[92dvh] w-full max-w-md overflow-y-auto p-6 text-center sm:p-8"
            initial={{ scale: 0.85, y: 30 }}
            animate={{ scale: 1, y: 0, transition: { ...snappy, delay: 0.65 } }}
          >
            <div className="label text-teal">
              {match.tournament.name} · {match.tournament.round}
            </div>
            <h2 className={`mt-2 font-display text-5xl font-black tracking-tight italic ${won ? "text-lime" : "text-flare"}`}>
              {won ? "VICTORY" : "DEFEAT"}
            </h2>
            {finalSet && (
              <p className="mt-3 font-display text-2xl tabular-nums">
                {finalSet.home} – {finalSet.away}
              </p>
            )}
            <p className="mt-2 text-fog">
              {verdict}{" "}
              {match.history.length} rallies played.
            </p>
            <StatsList stats={matchStats(log)} />
            <button
              type="button"
              onClick={() => (mode === "career" ? finishMatch(won, sets) : newMatch())}
              className="mt-6 rounded-lg bg-flare px-6 py-3 font-display text-sm font-black text-night uppercase"
              style={{ boxShadow: "var(--shadow-glow-flare)" }}
            >
              {mode === "career" ? "Continue" : "Play again"}
            </button>
            <button type="button" onClick={downloadLog} className="mt-3 block w-full font-label text-xs font-semibold tracking-wider text-fog uppercase underline-offset-4 hover:text-chalk hover:underline">
              Download match log (playtest)
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

const cardName = (id: string) => (CARDS as Record<string, { name: string }>)[id]?.name ?? id;
const causes = (counts: MatchStats["lostTo"]) =>
  (Object.entries(counts) as [RallyCauseKind, number][])
    .sort((a, b) => b[1] - a[1])
    .map(([k, n]) => `${CAUSE_LABEL[k]} ${n}`)
    .join(" · ") || "–";

/** End-of-match numbers that teach: where points went, how energy was used. Counts only, no probabilities. */
function StatsList({ stats }: { stats: MatchStats }) {
  const rows: [string, string][] = [
    ["Points", `${stats.pointsWon} – ${stats.pointsLost}`],
    ["Big points won", `${stats.bigWon} of ${stats.bigPlayed}`],
    ["Energy", `saved on ${stats.savedRallies} rallies · ${stats.carriedPerRally.toFixed(1)} carried per rally`],
    ["Points lost to", causes(stats.lostTo)],
    ["Points won by", causes(stats.wonBy)],
    ["Most played", stats.mostPlayed.map(([id, n]) => `${cardName(id)} ×${n}`).join(" · ") || "–"],
  ];
  return (
    <dl className="mt-5 space-y-1.5 rounded-lg bg-night/50 p-3 text-left text-sm ring-1 ring-chalk/10" aria-label="Match statistics">
      {rows.map(([label, value]) => (
        <div key={label} className="flex gap-3">
          <dt className="w-28 shrink-0 font-label text-xs font-semibold tracking-wider text-fog uppercase">{label}</dt>
          <dd className="text-chalk/90">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
