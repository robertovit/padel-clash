import { motion } from "framer-motion";
import type { StatusEffect, TeamId } from "@/types/game";
import { STATUSES } from "@/data/statuses";
import { popIn } from "@/animation/motion";

const GLYPHS: Record<StatusEffect["id"], string> = {
  momentum: "»",
  focus: "◎",
  exposed: "!",
};

/** Colored from the player's point of view: a rival buff is bad news (orange). */
export function StatusChip({ status, team }: { status: StatusEffect; team: TeamId }) {
  const def = STATUSES[status.id];
  const buff = (def.polarity === "buff") === (team === "home");
  return (
    <motion.div
      layout
      variants={popIn}
      initial="initial"
      animate="animate"
      exit="exit"
      title={`${def.name}: ${def.description}`}
      className={`flex items-center gap-1.5 rounded-md border px-2 py-1 font-label text-sm font-semibold tracking-wide uppercase ${
        buff ? "border-lime/30 bg-lime/10 text-lime" : "border-flare/35 bg-flare/10 text-flare"
      }`}
    >
      <span aria-hidden className="font-display text-xs">
        {GLYPHS[status.id]}
      </span>
      {def.name}
      <span className="rounded bg-night/60 px-1 tabular-nums text-chalk">{status.stacks}</span>
    </motion.div>
  );
}
