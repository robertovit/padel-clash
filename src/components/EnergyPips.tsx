import { AnimatePresence, motion } from "framer-motion";
import { snappy } from "@/animation/motion";

interface EnergyPipsProps {
  current: number;
  max: number;
  /** Energy the selected card would spend – shown as "about to drain" pips. */
  pending?: number;
  size?: "sm" | "lg";
}

/** Energy as skewed pips. Extra energy above max shows as bonus pips. */
export function EnergyPips({ current, max, pending = 0, size = "sm" }: EnergyPipsProps) {
  const slots = Math.max(max, current);
  const dims = size === "lg" ? "h-7 w-4" : "h-3.5 w-2.5";
  return (
    <div className="flex items-center gap-1.5" aria-label={`${current} of ${max} energy`}>
      {Array.from({ length: slots }, (_, i) => {
        const filled = i < current;
        const draining = filled && i >= current - pending;
        const bonus = i >= max;
        return (
          <div key={i} className={`relative ${dims} -skew-x-12 rounded-[3px] bg-night/90 ring-1 ring-chalk/10`}>
            <AnimatePresence>
              {filled && (
                <motion.div
                  className={`absolute inset-0 rounded-[3px] ${bonus ? "bg-teal" : "bg-lime"} ${draining ? "animate-pulse opacity-50" : ""}`}
                  style={{ boxShadow: bonus ? "0 0 12px var(--color-teal)" : "0 0 12px rgb(184 243 74 / 0.6)" }}
                  initial={{ scaleY: 0, opacity: 0 }}
                  animate={{ scaleY: 1, opacity: draining ? 0.45 : 1 }}
                  exit={{ scaleY: 0, opacity: 0 }}
                  transition={{ ...snappy, delay: i * 0.03 }}
                />
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}
