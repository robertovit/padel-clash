import { AnimatePresence, motion } from "framer-motion";
import { ENERGY_BANK_MAX, canPlayCard, carriedEnergy, energyForRally } from "@/game";
import { selectBoard, useMatchStore } from "@/store/matchStore";
import { situationOf } from "./situation";
import { EnergyPips } from "@/components/EnergyPips";
import { fadeUp, popIn } from "@/animation/motion";
import { CauseLine } from "./TacticalPanel";

/**
 * Phase-aware controls. Planning: energy, Play, End rally.
 * Resolved: the outcome with its explanation and Next rally.
 */
export function ActionArea() {
  const match = useMatchStore(selectBoard);
  const resolving = useMatchStore((s) => s.replay !== null);
  const selectedUid = useMatchStore((s) => s.selectedUid);
  const notice = useMatchStore((s) => s.notice);
  const playSelected = useMatchStore((s) => s.playSelected);
  const endRally = useMatchStore((s) => s.endRally);
  const nextRally = useMatchStore((s) => s.nextRally);

  const selected = match.deck.hand.find((c) => c.uid === selectedUid);
  const check = selectedUid ? canPlayCard(match, selectedUid) : null;
  const pending = check?.ok ? check.cost : 0;
  const over = Boolean(match.score.winner);
  const outcome = match.rally.phase === "resolved" ? match.rally.outcome : null;
  const situation = situationOf(match);

  return (
    <section
      aria-label="Actions"
      className="area-actions panel panel-stripes flex gap-3 p-3 max-lg:sticky max-lg:bottom-2 max-lg:z-30 max-lg:items-center max-lg:bg-deep/95 max-lg:backdrop-blur lg:flex-col lg:p-4"
    >
      <PhaseTrack phase={resolving ? "resolving" : outcome ? "resolved" : "planning"} />

      <AnimatePresence mode="wait" initial={false}>
        {outcome ? (
          <motion.div
            key={`result-${outcome.rally}`}
            variants={fadeUp}
            initial="initial"
            animate="animate"
            exit="exit"
            className="flex min-w-0 flex-1 flex-col gap-3 max-lg:flex-row max-lg:items-center"
          >
            <div className="min-w-0 flex-1">
              <div className={`font-display text-lg font-black whitespace-nowrap uppercase italic lg:text-xl ${outcome.winner === "home" ? "text-lime" : "text-flare"}`}>
                {outcome.winner === "home" ? "Point won" : "Point lost"}
                <span className="ml-2 font-label text-sm font-semibold text-fog not-italic max-lg:block max-lg:ml-0">
                  {outcome.home.total} – {outcome.away.total}
                </span>
              </div>
              <div className="max-lg:hidden">
                <CauseLine cause={outcome.cause} won={outcome.winner === "home"} />
              </div>
              <p className="mt-1 text-[0.85rem] leading-snug text-chalk/85 max-lg:hidden">{outcome.explanation}</p>
            </div>
            {!over && (
              <motion.button
                type="button"
                onClick={nextRally}
                disabled={resolving}
                whileTap={{ scale: 0.96 }}
                className="relative overflow-hidden rounded-lg bg-flare px-4 py-3 font-display text-sm font-black tracking-tight text-night uppercase disabled:opacity-40 max-lg:shrink-0"
                style={{ boxShadow: "var(--shadow-glow-flare)" }}
              >
                <span className="relative z-10">Next rally →</span>
                <span className="absolute inset-y-0 -left-1/2 w-1/3 -skew-x-12 animate-[sheen_2.8s_ease-in-out_infinite] bg-white/30" />
              </motion.button>
            )}
          </motion.div>
        ) : (
          <motion.div
            key="planning"
            variants={fadeUp}
            initial="initial"
            animate="animate"
            exit="exit"
            className="flex min-w-0 flex-1 flex-col gap-3 max-lg:flex-row max-lg:items-center"
          >
            <div className="flex shrink-0 items-center justify-between gap-3">
              <div data-part="energy" data-energy-anchor>
                <div className="label max-lg:text-[0.6rem]">Energy</div>
                <div data-part="energy-num" className="flex items-baseline gap-1 font-display">
                  <AnimatePresence mode="popLayout">
                    <motion.span
                      key={match.energy.current}
                      variants={popIn}
                      initial="initial"
                      animate="animate"
                      exit="exit"
                      className="text-3xl leading-none font-black text-lime tabular-nums lg:text-4xl"
                      aria-live="polite"
                    >
                      {match.energy.current}
                    </motion.span>
                  </AnimatePresence>
                  <span className="text-lg text-fog">/{match.energy.max}</span>
                  {match.energy.banked > 0 && (
                    <span className="ml-1 font-label text-xs font-semibold text-teal uppercase" title="Energy saved from the last rally">
                      +{match.energy.banked} banked
                    </span>
                  )}
                </div>
              </div>
              <div className="max-lg:hidden">
                <EnergyPips current={match.energy.current} max={match.energy.max} pending={pending} size="lg" />
              </div>
            </div>

            {/* What carries over, and the coaching tip (energy economy, coverage) */}
            <div className="space-y-2 max-lg:hidden">
              <p className="font-label text-xs font-semibold text-fog" title={`Up to ${ENERGY_BANK_MAX} unspent energy carries over`}>
                If you stop now, next rally: <b className="text-lime">{energyForRally(match.fatigue.home)}</b>
                {carriedEnergy(match.energy) > 0 && <b className="text-teal"> +{carriedEnergy(match.energy)} carried</b>}
                {match.fatigue.home > 0 && <span className="text-flare"> (fatigue {match.fatigue.home})</span>}
              </p>
              <AnimatePresence mode="wait" initial={false}>
                <motion.p
                  key={situation.tip}
                  variants={fadeUp}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  data-part="tip"
                  data-tip={situation.tipKind}
                  className="flex gap-2 rounded-md bg-teal/10 px-3 py-2 text-sm leading-snug text-chalk ring-1 ring-teal/25"
                >
                  <span aria-hidden className="text-teal">◆</span>
                  {situation.tip}
                </motion.p>
              </AnimatePresence>
            </div>

            <div className="grid flex-1 grid-cols-2 gap-2 lg:flex-none lg:grid-cols-1 xl:grid-cols-2">
              <button
                type="button"
                data-part="play-btn"
                onClick={playSelected}
                disabled={!selected || over || resolving}
                className="rounded-lg bg-lime px-3 py-3 font-display text-sm font-bold tracking-tight text-night uppercase transition hover:brightness-110 active:scale-[0.98] disabled:bg-night/70 disabled:text-fog disabled:ring-1 disabled:ring-chalk/10"
              >
                {selected ? `Play · ${check?.ok ? check.cost : selected.def.cost}` : "Play card"}
              </button>
              <motion.button
                type="button"
                onClick={endRally}
                data-part="end-btn"
                disabled={over || resolving}
                whileTap={{ scale: 0.96 }}
                className="relative overflow-hidden rounded-lg bg-flare px-3 py-3 font-display text-sm font-black tracking-tight text-night uppercase disabled:opacity-40"
                style={{ boxShadow: "var(--shadow-glow-flare)" }}
              >
                <span className="relative z-10">{resolving ? "Resolving…" : "End rally"}</span>
                <span className="absolute inset-y-0 -left-1/2 w-1/3 -skew-x-12 animate-[sheen_2.8s_ease-in-out_infinite] bg-white/30" />
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="min-h-5 max-lg:absolute max-lg:-top-7 max-lg:left-3">
        <AnimatePresence mode="wait">
          {notice ? (
            <motion.p key={notice.id} variants={fadeUp} initial="initial" animate="animate" exit="exit" className="font-label text-sm font-semibold text-flare">
              {notice.text}
            </motion.p>
          ) : (
            <motion.p key="hint" variants={fadeUp} initial="initial" animate="animate" exit="exit" className="font-label text-xs text-fog max-lg:hidden">
              {outcome ? "Enter or E: next rally" : "1–5 select · Enter play · E end rally · ? all keys"}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}

const STEPS = [
  { id: "planning", label: "Play cards" },
  { id: "resolving", label: "Resolve" },
  { id: "resolved", label: "Result" },
] as const;

/** Tiny phase indicator so it's always clear what the game expects next. */
function PhaseTrack({ phase }: { phase: (typeof STEPS)[number]["id"] }) {
  const current = STEPS.findIndex((s) => s.id === phase);
  return (
    <ol data-part="phase" className="flex items-center gap-1.5 max-lg:hidden" aria-label="Rally phase">
      {STEPS.map((step, i) => (
        <li key={step.id} className="flex items-center gap-1.5">
          <span
            className={`rounded px-1.5 py-0.5 font-label text-[0.65rem] font-bold tracking-widest uppercase transition-colors ${
              i === current ? "bg-chalk text-night" : i < current ? "text-chalk/60" : "text-fog/50"
            }`}
            aria-current={i === current ? "step" : undefined}
          >
            {step.label}
          </span>
          {i < STEPS.length - 1 && <span className="text-fog/40">›</span>}
        </li>
      ))}
    </ol>
  );
}
