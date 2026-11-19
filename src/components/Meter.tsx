import { motion } from "framer-motion";
import { soft } from "@/animation/motion";

interface MeterProps {
  label: string;
  /** 0..1 */
  value: number;
  color?: string;
  hint?: string;
}

export function Meter({ label, value, color = "var(--color-teal)", hint }: MeterProps) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div title={hint}>
      <div className="mb-1 flex items-baseline justify-between font-label text-[0.8rem] tracking-wide text-fog uppercase">
        <span>{label}</span>
        <span className="text-chalk tabular-nums">{pct}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-night/80">
        <motion.div
          className="h-full rounded-full"
          style={{ background: `linear-gradient(90deg, ${color}66, ${color})` }}
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={soft}
        />
      </div>
    </div>
  );
}
