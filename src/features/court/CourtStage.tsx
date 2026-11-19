import { AnimatePresence, motion } from "framer-motion";
import { selectBoard, useMatchStore } from "@/store/matchStore";
import { snappy } from "@/animation/motion";
import { skipPlayback, usePlayback, useRallyPlaybackController } from "@/features/rally/playback";
import { stageAt } from "@/features/rally/rallyScript";
import { RallyCourtLayer } from "@/features/rally/RallyCourtLayer";
import { RallyTheater } from "@/features/rally/RallyTheater";
import { Court } from "./Court";

/**
 * The arena: the court and the big-point marker. Owns the rally playback –
 * the store starts a replay on End Rally; `useRallyPlaybackController` stages
 * it (full presentation or the quick replay) and ends it. Tap to skip.
 */
export function CourtStage() {
  const board = useMatchStore(selectBoard);
  const replay = useMatchStore((s) => s.replay);
  const lastPlay = useMatchStore((s) => s.lastPlay);
  const script = usePlayback((s) => s.script);
  const index = usePlayback((s) => s.index);
  const done = usePlayback((s) => s.done);
  const reduced = usePlayback((s) => s.reduced);
  useRallyPlaybackController();

  // The full presentation owns the court for its rally, and leaves the last frame at rest.
  const staged = script && script.rally === board.rally.number && (replay !== null || board.rally.phase === "resolved") ? script : null;
  const at = staged ? stageAt(staged, index, done || !replay) : null;
  const beat = staged && at && !done ? staged.beats[index] : undefined;

  return (
    <section
      aria-label="Court"
      className="area-court arena relative isolate overflow-hidden max-lg:aspect-[1000/600] lg:min-h-0"
      onClick={replay ? skipPlayback : undefined}
      data-playing={replay ? "" : undefined}
    >
      <div className="absolute inset-0">
        <Court
          match={board}
          result={replay?.result ?? board.rally.outcome}
          animateResult={replay !== null}
          lastPlay={lastPlay}
          stage={
            staged && at
              ? {
                  positions: at.board.positions,
                  receiver: at.board.receiver,
                  showPlan: at.showPlan,
                  layer: <RallyCourtLayer script={staged} at={at} duration={beat?.duration ?? 0} reduced={reduced} />,
                }
              : null
          }
        />
      </div>
      <RallyTheater />

      {/* Big point marker */}
      <AnimatePresence>
        {board.rally.phase === "planning" && board.rally.stakes.label && (
          <motion.div
            key={`stakes-${board.rally.number}`}
            data-part="stakes"
            className="pointer-events-none absolute top-3 left-1/2 z-10 -translate-x-1/2"
            initial={{ opacity: 0, y: -12, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1, transition: snappy }}
            exit={{ opacity: 0, y: -12 }}
          >
            <div className="-skew-x-6 rounded-md bg-flare px-3 py-1 font-display text-sm font-black tracking-tight text-night uppercase shadow-[0_0_24px_-2px_var(--color-flare)]">
              {board.rally.stakes.label}
              {board.rally.stakes.teams.length === 1 && (
                <span className="ml-2 font-label text-xs font-bold tracking-widest opacity-80">
                  {board.rally.stakes.teams[0] === "home" ? "for you" : "for rivals"}
                </span>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

    </section>
  );
}
