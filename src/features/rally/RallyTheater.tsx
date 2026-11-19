import { AnimatePresence, motion } from "framer-motion";
import { selectBoard, useMatchStore } from "@/store/matchStore";
import { jolt, stampIn } from "@/animation/juice";
import { skipPlayback, usePlayback } from "./playback";
import type { RallyScript, TallySide } from "./rallyScript";

const cut = [0.7, 0, 0.2, 1] as const;
const CAUSE_LABEL = { bounce: "Bounce", read: "Read", answered: "Answered", commitment: "Commitment", saved: "Saved" } as const;

/**
 * HTML half of the rally presentation, over the court: the beat ticker, the
 * tally, the result stamp and Skip. Only shown while a full playback runs.
 */
export function RallyTheater() {
  const script = usePlayback((s) => s.script);
  const index = usePlayback((s) => s.index);
  const done = usePlayback((s) => s.done);
  const reduced = usePlayback((s) => s.reduced);
  const rally = useMatchStore((s) => selectBoard(s).rally.number);
  if (!script || done || script.rally !== rally) return null;
  const beat = script.beats[index];
  if (!beat) return null;

  const caption =
    beat.kind === "commit" ? script.captions.commit[beat.step ?? 0] : beat.kind === "result" ? null : script.captions[beat.kind];
  const tone =
    beat.kind === "response"
      ? script.actual.switched
        ? "red"
        : "ink"
      : beat.kind === "decisive"
        ? script.winner === "home"
          ? "blue"
          : "red"
        : beat.kind === "commit"
          ? "blue"
          : "ink";

  return (
    <div className="rp-theater" data-part="rally-theater" data-beat={beat.kind}>
      <button type="button" className="rp-skip pointer-events-auto" onClick={(e) => (e.stopPropagation(), skipPlayback())}>
        Skip ›
      </button>

      {/* Ticker: one line per beat, stamped in */}
      <AnimatePresence mode="popLayout" initial={false}>
        {caption && (
          <motion.div
            key={`${beat.kind}-${beat.step ?? 0}`}
            className={`rp-ticker rp-ticker--${tone}`}
            initial={reduced ? false : { x: "-8%", opacity: 0 }}
            animate={{ x: "0%", opacity: 1, transition: { duration: 0.16, ease: cut } }}
            exit={{ opacity: 0, transition: { duration: 0.08 } }}
          >
            <span className="rp-ticker-kicker">{KICKER[beat.kind]}</span>
            <span className="rp-ticker-big">{caption.big}</span>
            <span className="rp-ticker-small">{caption.small}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <ol className="rp-progress" aria-label="Rally playback">
        {script.beats.map((b, i) => (
          <li key={i} data-on={i <= index || undefined} data-kind={b.kind} />
        ))}
      </ol>

      <AnimatePresence>{beat.kind === "tally" && <Tally key="tally" script={script} reduced={reduced} />}</AnimatePresence>

      <AnimatePresence>
        {beat.kind === "result" && (
          <motion.div key="result" className={`ed-result ${script.winner === "home" ? "ed-result--won" : "ed-result--lost"}`} initial={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div
              className="ed-result-stamp"
              {...stampIn(script.winner === "home" ? -4 : -7)}
              onAnimationComplete={() => jolt(script.winner === "home" ? "hit" : "slam")}
            >
              <span className="ed-result-word">{script.captions.result.big}</span>
              <span className="ed-result-line">
                <b className="rp-cause">{CAUSE_LABEL[script.cause.kind]}</b> {script.captions.result.small}
              </span>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const KICKER = { read: "The read", commit: "You commit", response: "Their response", decisive: "The point", tally: "The tally", result: "" } as const;

function Tally({ script, reduced }: { script: RallyScript; reduced: boolean }) {
  const won = script.winner === "home";
  return (
    <motion.div
      className="rp-tally"
      initial={reduced ? false : { opacity: 0, y: 14, rotate: -1.5 }}
      animate={{ opacity: 1, y: 0, rotate: -1, transition: { duration: 0.18, ease: cut } }}
      exit={{ opacity: 0, transition: { duration: 0.1 } }}
    >
      <TallyColumn title="You" side={script.tally.home} tone="blue" winner={won} reduced={reduced} />
      <span className="rp-tally-vs">vs</span>
      <TallyColumn title="Them" side={script.tally.away} tone="red" winner={!won} reduced={reduced} />
    </motion.div>
  );
}

function TallyColumn({ title, side, tone, winner, reduced }: { title: string; side: TallySide; tone: "blue" | "red"; winner: boolean; reduced: boolean }) {
  return (
    <div className={`rp-col rp-col--${tone}`} data-winner={winner || undefined}>
      <div className="rp-col-title">{title}</div>
      <ul>
        {side.rows.map((row, i) => (
          <motion.li
            key={`${row.label}-${i}`}
            data-tone={row.tone}
            initial={reduced ? false : { opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0, transition: { delay: reduced ? 0 : 0.08 + i * 0.07, duration: 0.12 } }}
          >
            <span>{row.label}</span>
            <b>
              {row.amount > 0 && row.tone !== "base" ? "+" : ""}
              {row.amount}
            </b>
          </motion.li>
        ))}
      </ul>
      <motion.div
        className="rp-col-total"
        initial={reduced ? false : { opacity: 0, scale: 1.6 }}
        animate={{ opacity: 1, scale: 1, transition: { delay: reduced ? 0 : 0.12 + side.rows.length * 0.07, duration: 0.18 } }}
      >
        {side.total}
      </motion.div>
    </div>
  );
}
