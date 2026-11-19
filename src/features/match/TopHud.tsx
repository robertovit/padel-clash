import { AnimatePresence, motion } from "framer-motion";
import type { TeamId } from "@/types/game";
import { formatPoints } from "@/game";
import { selectBoard, useMatchStore } from "@/store/matchStore";
import { popIn } from "@/animation/motion";
import { ClashMeter } from "./ClashMeter";
import { Logo } from "@/components/Logo";
import { SettingsButton } from "@/features/settings/SettingsPanel";

export function TopHud() {
  // The board freezes during a rally replay, so the score updates on impact.
  const match = useMatchStore(selectBoard);
  const { tournament, score, home, opponent, rally } = match;
  const labels = formatPoints(score);
  // Big point label from the rally (game/break/golden/set/match point).
  const bigPoint = match.rally.phase === "planning" ? match.rally.stakes.label : null;

  const rows: { id: TeamId; name: string; color: string; short: string }[] = [
    { id: "home", name: home.name, color: home.color, short: home.players.map((p) => p.shortName).join(" / ") },
    {
      id: "away",
      name: opponent.team.name,
      color: opponent.team.color,
      short: opponent.team.players.map((p) => p.shortName).join(" / "),
    },
  ];

  return (
    <header className="area-hud flex flex-wrap items-center gap-x-6 gap-y-3 px-1 lg:flex-nowrap">
      <div className="flex min-w-0 items-center gap-4">
        <Logo caption={`${tournament.name} · ${tournament.round}`} />
        <div className="min-w-0 border-l border-chalk/10 pl-4 max-[1499px]:hidden">
          <div className="label text-[0.62rem] text-teal">
            {tournament.tier} · {tournament.venue}
          </div>
          <div className="truncate font-display text-sm font-semibold tracking-tight">
            {tournament.name} <span className="text-fog">· {tournament.round}</span>
          </div>
        </div>
      </div>

      {/* The rally forecast is the most important readout – centre stage. */}
      <div className="order-last mx-auto w-full basis-full lg:order-none lg:max-w-[34rem] lg:flex-1 lg:basis-auto">
        <ClashMeter />
      </div>

      <div className="ml-auto flex items-stretch gap-2">
      {/* TV-style scorebug */}
      <div className="flex items-stretch overflow-hidden rounded-lg bg-night/80 shadow-[0_10px_30px_-12px_black] ring-1 ring-chalk/10" aria-label="Match score" data-part="scorebug">
        <div className="flex flex-col justify-center divide-y divide-chalk/8">
          {rows.map((row) => (
            <div key={row.id} className="flex h-8 items-center gap-2 pr-3 pl-2">
              <span className="h-4 w-1 rounded-sm" style={{ background: row.color }} />
              <span className="w-2 text-center text-[0.6rem]" style={{ color: "var(--color-lime)" }} title="Serving">
                {score.server === row.id ? "●" : ""}
              </span>
              <span className="font-label text-sm font-semibold tracking-wide whitespace-nowrap uppercase" title={row.short}>
                <span className="max-sm:hidden">{row.name}</span>
                <span className="sm:hidden">{row.name.split(" ").map((w) => w[0]).join("")}</span>
              </span>
            </div>
          ))}
        </div>
        {score.setHistory.map((set, i) => (
          <ScoreColumn key={i} values={[set.home, set.away]} muted />
        ))}
        <ScoreColumn values={[score.games.home, score.games.away]} label={score.tiebreak ? "TB" : "G"} />
        <div className="flex flex-col bg-lime/10">
          {(["home", "away"] as const).map((id) => (
            <div key={id} className="grid h-8 w-12 place-items-center font-display text-base font-bold text-lime tabular-nums">
              <AnimatePresence mode="popLayout">
                <motion.span key={labels[id]} variants={popIn} initial="initial" animate="animate" exit="exit">
                  {labels[id]}
                </motion.span>
              </AnimatePresence>
            </div>
          ))}
        </div>
      </div>

      <div
        className={`flex flex-col items-center justify-center rounded-lg px-3 py-1 ring-1 ${
          bigPoint ? "bg-flare/15 ring-flare/50" : "bg-night/80 ring-chalk/10"
        }`}
      >
        <span className="label text-[0.62rem]">Rally</span>
        <AnimatePresence mode="popLayout">
          <motion.span
            key={rally.number}
            variants={popIn}
            initial="initial"
            animate="animate"
            exit="exit"
            className="font-display text-2xl leading-none font-bold tabular-nums"
          >
            {String(rally.number).padStart(2, "0")}
          </motion.span>
        </AnimatePresence>
        {bigPoint && <span className="mt-0.5 font-label text-[0.6rem] font-bold tracking-widest whitespace-nowrap text-flare uppercase">{bigPoint}</span>}
      </div>
      <SettingsButton className="self-center" />
      </div>
    </header>
  );
}

function ScoreColumn({ values, label, muted }: { values: [number, number]; label?: string; muted?: boolean }) {
  return (
    <div className="relative flex flex-col border-l border-chalk/8" title={label === "TB" ? "Tiebreak" : undefined}>
      {values.map((value, i) => (
        <div
          key={i}
          className={`grid h-8 w-8 place-items-center font-display text-sm font-semibold tabular-nums ${muted ? "text-fog" : "text-chalk"}`}
        >
          {value}
        </div>
      ))}
    </div>
  );
}
