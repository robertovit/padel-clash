import { motion } from "framer-motion";
import { commitSelector, offset, useCommitEvents, useRectAfterRender, type CommitEvent } from "@/hooks/usePlayEvents";
import { jolt } from "@/animation/juice";
import { CardFace } from "./GameCard";

const FLIGHT = 0.34;

/** Played card: the printed card is thrown onto the commitment strip and stamped. */
function Flight({ event }: { event: CommitEvent }) {
  const to = useRectAfterRender(commitSelector(event.card.uid));
  const from = event.from;
  if (!from || !to) return null;
  const d = offset(from, to);
  const scale = to.width / from.width;
  return (
    <>
      <motion.div
        className="pointer-events-none fixed z-50 origin-center"
        style={{ left: from.left, top: from.top, width: from.width }}
        initial={{ x: 0, y: 0, scale: 1.06, rotate: -2 }}
        animate={{
          x: [0, d.x * 0.35, d.x],
          y: [0, Math.min(-60, d.y * 0.3 - 80), d.y],
          scale: [1.06, 1.12, scale],
          rotate: [-2, 9, -3],
          opacity: [1, 1, 1, 0],
        }}
        transition={{ duration: FLIGHT, ease: [0.6, 0, 0.25, 1], opacity: { duration: FLIGHT + 0.06, times: [0, 0.5, 0.9, 1] } }}
        onAnimationComplete={() => jolt("tap")}
      >
        <CardFace def={event.card.def} cost={event.cost} />
      </motion.div>
      {/* Rubber stamp on landing */}
      <motion.div
        className="ed-stamp pointer-events-none fixed z-50"
        style={{ left: to.left + to.width / 2, top: to.top + to.height / 2 }}
        initial={{ opacity: 0, scale: 2.4, rotate: -24 }}
        animate={{ opacity: [0, 1, 1, 0], scale: [2.4, 0.9, 1, 1], rotate: -12 }}
        transition={{ delay: FLIGHT - 0.04, duration: 0.9, times: [0, 0.14, 0.24, 1] }}
      >
        Played
      </motion.div>
    </>
  );
}

/** Energy spent: the number is printed big next to the readout, then lifts away. */
function Spend({ event }: { event: CommitEvent }) {
  const at = event.energy;
  if (!at) return null;
  return (
    <motion.div
      className="ed-spend pointer-events-none fixed z-50"
      style={{ left: at.right + 6, top: at.top + at.height / 2 }}
      initial={{ opacity: 0, scale: 2, y: 0 }}
      animate={{ opacity: [0, 1, 1, 1, 0], scale: [2, 0.88, 1, 1, 1], y: [0, 0, 0, -8, -34] }}
      transition={{ duration: 0.95, times: [0, 0.12, 0.2, 0.6, 1] }}
    >
      {event.cost > 0 ? `−${event.cost}` : "Free"}
    </motion.div>
  );
}

/** Card-play effects (fixed layer): the played card flies to the strip on court, the energy spent is printed. */
export function PlayFx() {
  const events = useCommitEvents(1500);
  return (
    <>
      {events.map((e) => (
        <div key={e.id}>
          <Flight event={e} />
          <Spend event={e} />
        </div>
      ))}
    </>
  );
}
