import { useEffect, useLayoutEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { selectBoard, useMatchStore } from "@/store/matchStore";
import { useCareerStore } from "@/store/careerStore";
import { useCoachStore } from "@/store/coachStore";
import { useSettingsStore } from "@/store/settingsStore";
import { situationOf } from "@/features/match/situation";
import { currentLesson, type Lesson } from "./lessons";

const WIDTH = 304;
const GAP = 14;

interface Place {
  left: number;
  top: number;
  /** Arrow side (pointing at the anchor), or null in the corner fallback. */
  arrow: "top" | "bottom" | "left" | "right" | null;
  arrowAt: number;
}

/** Position the note next to its anchor, inside the viewport. */
function place(lesson: Lesson, height: number): Place {
  const el = document.querySelector(lesson.anchor);
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const clampX = (x: number) => Math.min(Math.max(12, x), vw - WIDTH - 12);
  const clampY = (y: number) => Math.min(Math.max(12, y), vh - height - 12);
  const r = el?.getBoundingClientRect();
  if (!r || r.width === 0 || r.bottom < 0 || r.top > vh) return { left: vw - WIDTH - 20, top: vh - height - 20, arrow: null, arrowAt: 0 };
  const cx = r.left + r.width / 2;
  const cy = r.top + Math.min(r.height, 220) / 2;
  const fits = {
    below: r.bottom + GAP + height < vh,
    above: r.top - GAP - height > 0,
    left: r.left - GAP - WIDTH > 0,
    right: r.right + GAP + WIDTH < vw,
  };
  const order = [lesson.side, "below", "above", "left", "right"] as const;
  const side = order.find((s) => fits[s]) ?? "below";
  if (side === "below" || side === "above") {
    const left = clampX(cx - WIDTH / 2);
    return { left, top: side === "below" ? r.bottom + GAP : r.top - GAP - height, arrow: side === "below" ? "top" : "bottom", arrowAt: cx - left };
  }
  const top = clampY(cy - height / 2);
  return { left: side === "left" ? r.left - GAP - WIDTH : r.right + GAP, top, arrow: side === "left" ? "right" : "left", arrowAt: cy - top };
}

/**
 * The coach's sticky note: one first-time lesson at a time, pointing at what it
 * is about. Never blocks input; "Got it" files it away for good.
 */
export function CoachNote() {
  const screen = useCareerStore((s) => s.screen);
  const career = useCareerStore((s) => s.career);
  const def = useCareerStore((s) => s.def);
  const match = useMatchStore(selectBoard);
  const replaying = useMatchStore((s) => s.replay !== null);
  const enabled = useCoachStore((s) => s.enabled);
  const seen = useCoachStore((s) => s.seen);
  const markSeen = useCoachStore((s) => s.markSeen);
  const setEnabled = useCoachStore((s) => s.setEnabled);
  const settingsOpen = useSettingsStore((s) => s.open);

  const lesson =
    enabled && !settingsOpen ? currentLesson({ screen, match, replaying, career, def, seen, tipKind: screen === "match" ? situationOf(match).tipKind : "" }) : null;

  const [height, setHeight] = useState(150);
  const [pos, setPos] = useState<Place | null>(null);
  useLayoutEffect(() => {
    if (lesson) setPos(place(lesson, height));
  }, [lesson, height, match, career]);
  useEffect(() => {
    if (!lesson) return;
    const update = () => setPos(place(lesson, height));
    // Layout settles after cards deal in; re-place shortly after, and on resize/scroll.
    const t = window.setTimeout(update, 400);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [lesson, height]);

  return (
    <AnimatePresence>
      {lesson && pos && (
        <motion.aside
          key={lesson.id}
          role="note"
          aria-label={`Coach: ${lesson.title}`}
          className="coach-note"
          data-arrow={pos.arrow ?? undefined}
          style={{ left: pos.left, top: pos.top, width: WIDTH, ["--arrow-at" as string]: `${pos.arrowAt}px` }}
          ref={(el) => {
            if (el && Math.abs(el.offsetHeight - height) > 2) setHeight(el.offsetHeight);
          }}
          initial={{ opacity: 0, scale: 0.92, rotate: -2 }}
          animate={{ opacity: 1, scale: 1, rotate: -0.6, transition: { duration: 0.16 } }}
          exit={{ opacity: 0, transition: { duration: 0.1 } }}
        >
          <div className="coach-kicker">Coach</div>
          <h2 className="coach-title">{lesson.title}</h2>
          <p className="coach-body">{lesson.body}</p>
          <div className="coach-actions">
            <button type="button" className="coach-ok" onClick={() => markSeen(lesson.id)}>
              Got it
            </button>
            <button type="button" className="coach-off" onClick={() => setEnabled(false)}>
              Turn off coach notes
            </button>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
