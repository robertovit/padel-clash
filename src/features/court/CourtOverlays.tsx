import { useMemo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { previewRally } from "@/game";
import { selectBoard, useMatchStore } from "@/store/matchStore";
import { useReplayBeat } from "@/hooks/usePlayEvents";
import { CardArt } from "@/features/cards/CardArt";
import { nameColor } from "@/features/cards/cardStyle";
import { jolt, stampIn } from "@/animation/juice";
import { usePlayback } from "@/features/rally/playback";

const cut = [0.7, 0, 0.2, 1] as const;

/**
 * Overlays on the court (same grid cell): the rival plan as a poster headline,
 * the strip of committed cards, the reaction band and the result stamp.
 * Shows only what the board and the replay already reveal.
 */
export function CourtOverlays() {
  const board = useMatchStore(selectBoard);
  const beat = useReplayBeat();
  // The full rally presentation stages its own response and result (features/rally).
  const staged = usePlayback((s) => s.script?.rally);
  const replay = beat && staged !== beat.result.rally ? beat : null;
  const { plan, outcome, played } = board.rally;
  const hitter = board.opponent.team.players.find((p) => p.role === plan.hitter);
  const response = outcome?.response;
  // The same threat the clash meter shows (shot + modifiers), so the sticker and the meter never disagree.
  const threat = useMemo(() => previewRally(board).away, [board]);

  return (
    <div className="ed-stage pointer-events-none relative z-10 overflow-hidden" style={{ gridArea: "court" }}>
      {/* Rival plan: the headline of the rally */}
      <AnimatePresence mode="wait">
        <motion.div
          key={`${board.rally.number}-${plan.move.id}`}
          className="ed-plan"
          initial={{ clipPath: "inset(0 100% 0 0)" }}
          animate={{ clipPath: "inset(0 0% 0 0)", transition: { duration: 0.5, ease: cut } }}
          exit={{ clipPath: "inset(0 0 0 100%)", transition: { duration: 0.25, ease: cut } }}
        >
          <div className="ed-plan-kicker">
            Rival plan · {hitter?.shortName ?? "Rival"} <span className="ed-plan-no">R{String(board.rally.number).padStart(2, "0")}</span>
          </div>
          <div className={`ed-plan-name ${response?.switched ? "ed-plan-name--struck" : ""}`}>{plan.move.name}</div>
          {response ? (
            <div className="ed-plan-response">{response.switched ? `→ ${response.actualName}` : "As planned"}</div>
          ) : (
            plan.reasons[0] && <div className="ed-plan-why">{plan.reasons[0]}</div>
          )}
          {!outcome && (
            <div className="ed-threat" title="Their threat: the shot plus their players and situation – the same number as in the meter">
              <span>{threat}</span>
              <small>threat</small>
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* What you have committed this rally */}
      <div className="ed-lane">
        <div className="ed-lane-label">{played.length ? "Committed" : "Nothing committed"}</div>
        <div className="ed-lane-cards">
          {played.map((c, i) => (
            <motion.div
              key={c.uid}
              data-commit-uid={c.uid}
              className="ed-mini"
              style={{ rotate: (i % 2 ? 1 : -1) * (2 + (i % 3)) }}
              initial={{ opacity: 0, scale: 1.25 }}
              animate={{ opacity: 1, scale: [1.25, 0.94, 1], transition: { delay: 0.32, duration: 0.2, opacity: { delay: 0.32, duration: 0.01 } } }}
            >
              <div className="ed-mini-art">
                <CardArt cardId={c.def.id} type={c.def.type} />
              </div>
              <div className="ed-mini-name" style={{ color: nameColor(c.def.type) }}>
                {c.def.name}
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Reaction: the band sweeps in, the verdict is stamped onto it */}
      <AnimatePresence>
        {replay?.beat === "reaction" && (
          <motion.div
            key={`react-${replay.result.rally}`}
            className={`ed-band ${replay.result.response.switched ? "ed-band--switch" : ""}`}
            initial={{ x: "-110%", skewX: -12 }}
            animate={{ x: "0%", skewX: -12, transition: { duration: 0.18, ease: cut } }}
            exit={{ x: "110%", skewX: -12, transition: { duration: 0.16, ease: cut } }}
            onAnimationComplete={() => replay.result.response.switched && jolt("hit")}
          >
            <span className="ed-band-small">{replay.result.response.planName}</span>
            <motion.span className="ed-band-big" {...stampIn(0, 0.1)}>
              {replay.result.response.switched ? `Switch – ${replay.result.response.actualName}` : "They stick to it"}
            </motion.span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Result: a rubber stamp on the court – slam, overshoot, hold */}
      <AnimatePresence>
        {replay?.beat === "result" && (
          <motion.div
            key={`result-${replay.result.rally}`}
            className={`ed-result ${replay.result.winner === "home" ? "ed-result--won" : "ed-result--lost"}`}
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.16 } }}
          >
            <motion.div className="ed-result-stamp" {...stampIn(replay.result.winner === "home" ? -4 : -7)} onAnimationComplete={() => jolt(replay.result.winner === "home" ? "hit" : "slam")}>
              <span className="ed-result-word">{replay.result.winner === "home" ? "Point" : "Lost"}</span>
              <span className="ed-result-line">
                {replay.result.home.total} – {replay.result.away.total} · {replay.result.summary}
              </span>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
