import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { canPlayCard, playCard, previewRally, tacticalOutlook, type OutlookBand } from "@/game";
import { selectBoard, selectPreviewUid, useMatchStore } from "@/store/matchStore";
import { popIn, snappy, soft } from "@/animation/motion";
import { selectHoldVerdict, usePlayback } from "@/features/rally/playback";
import { GLOSSARY, meterChips, resultChips, type ChipKind, type MeterChip } from "./meterBreakdown";

/**
 * The core decision, front and centre: your pressure vs. the threat of the
 * rivals' *shown plan*, plus a qualitative outlook (favorable / neutral /
 * unfavorable) over everything they might actually do. No exact win
 * probability – that stays in `?dev` and the simulator. Hovering or selecting a
 * card previews its effect; after resolution it shows the real totals.
 */
export function ClashMeter() {
  const board = useMatchStore(selectBoard);
  const replay = useMatchStore((s) => s.replay);
  const previewUid = useMatchStore(selectPreviewUid);

  const base = useMemo(() => previewRally(board), [board]);
  const outlook = useMemo(() => tacticalOutlook(board), [board]);
  const ghostState = useMemo(
    () => (previewUid && board.rally.phase === "planning" && !replay && canPlayCard(board, previewUid).ok ? playCard(board, previewUid) : null),
    [board, previewUid, replay],
  );
  const ghost = useMemo(() => (ghostState ? previewRally(ghostState) : null), [ghostState]);
  const ghostBand = useMemo(() => (ghostState ? tacticalOutlook(ghostState).band : null), [ghostState]);

  // During the replay and while the resolved rally is on the table, show the actual totals –
  // except while the full presentation is still playing the rally out (the tally reveals them).
  const hold = usePlayback(selectHoldVerdict);
  const result = hold ? null : (replay?.result ?? board.rally.outcome);
  const home = result ? result.home.total : base.home;
  const away = result ? result.away.total : base.away;
  const shownHome = ghost?.home ?? home;
  const split = (h: number, a: number) => (h + a === 0 ? 50 : (h / (h + a)) * 100);
  const delta = ghost ? ghost.home - base.home : 0;
  const threatDelta = ghost ? ghost.away - base.away : 0;
  const chips = useMemo(() => (result ? resultChips(result) : meterChips(ghostState ?? board)), [result, ghostState, board]);
  const [explain, setExplain] = useState<ChipKind | null>(null);

  return (
    <div className="w-full" aria-label="Rally forecast" data-part="clash">
      <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-3">
        {/* Home side */}
        <div className="flex items-end justify-end gap-2 text-right">
          <div className="min-w-0">
            <div className="label text-[0.62rem] text-lime/80">{delta !== 0 ? "Your pressure · preview" : "Your pressure"}</div>
            <Chips chips={chips.home} align="end" active={explain} onExplain={setExplain} />
          </div>
          <BigNumber value={shownHome} tone="lime" ghost={delta !== 0} />
          <AnimatePresence>
            {delta !== 0 && (
              <motion.span
                variants={popIn}
                initial="initial"
                animate="animate"
                exit="exit"
                className="mb-1 rounded bg-lime px-1.5 font-display text-xs font-bold text-night"
              >
                {delta > 0 ? "+" : ""}
                {delta}
              </motion.span>
            )}
          </AnimatePresence>
        </div>

        <OutlookDial
          band={ghostBand ?? outlook.band}
          changedFrom={ghostBand && ghostBand !== outlook.band ? outlook.band : null}
          verdict={result ? (result.winner === "home" ? "won" : "lost") : null}
        />

        {/* Rival side */}
        <div className="flex items-end gap-2">
          <AnimatePresence>
            {threatDelta !== 0 && (
              <motion.span
                variants={popIn}
                initial="initial"
                animate="animate"
                exit="exit"
                className="mb-1 rounded bg-teal px-1.5 font-display text-xs font-bold text-night"
              >
                {threatDelta > 0 ? "+" : ""}
                {threatDelta}
              </motion.span>
            )}
          </AnimatePresence>
          <BigNumber value={ghost?.away ?? away} tone="flare" ghost={threatDelta !== 0} />
          <div className="min-w-0">
            <div className="label text-[0.62rem] text-flare/90">
              {result ? `Their threat · ${result.response.actualName}${result.response.switched ? " (switched)" : ""}` : "Their threat"}
            </div>
            <Chips chips={chips.away} align="start" active={explain} onExplain={setExplain} />
          </div>
        </div>
      </div>

      {/* Tug of war bar with a ghost segment for the previewed card */}
      <div data-part="clash-bar" className="relative mt-1.5 h-2 overflow-hidden rounded-full bg-flare/80 ring-1 ring-night">
        {ghost && (
          <motion.div
            className="absolute inset-y-0 left-0 bg-[repeating-linear-gradient(-45deg,var(--color-lime)_0_4px,transparent_4px_8px)] opacity-70"
            initial={{ width: `${split(home, away)}%` }}
            animate={{ width: `${split(ghost.home, ghost.away)}%` }}
            transition={soft}
          />
        )}
        <motion.div
          className="absolute inset-y-0 left-0 bg-gradient-to-r from-lime/70 to-lime"
          animate={{ width: `${split(home, away)}%` }}
          transition={soft}
        />
        <div className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-night/80" />
      </div>
      <p data-part="clash-goal" className="mt-1 text-center text-xs text-fog" aria-live="polite">
        {explain ? (
          <>
            <b className="text-chalk">{GLOSSARY[explain].term}:</b> {GLOSSARY[explain].text}
          </>
        ) : result ? (
          "Higher number won the point."
        ) : (
          "Get your pressure above their threat to win the point. Both sides add a 0–3 roll."
        )}
      </p>
    </div>
  );
}

/** The parts of one big number, as small chips; tap one to explain it. */
function Chips({ chips, align, active, onExplain }: { chips: MeterChip[]; align: "start" | "end"; active: ChipKind | null; onExplain: (k: ChipKind | null) => void }) {
  return (
    <div data-part="clash-chips" className={`mt-0.5 flex flex-wrap gap-1 ${align === "end" ? "justify-end" : "justify-start"}`}>
      {chips.map((c) => (
        <button
          key={c.kind}
          type="button"
          className="clash-chip"
          data-kind={c.kind}
          data-team={c.team}
          aria-pressed={active === c.kind}
          title={`${GLOSSARY[c.kind].term}: ${GLOSSARY[c.kind].text}`}
          onClick={() => onExplain(active === c.kind ? null : c.kind)}
          onMouseEnter={() => onExplain(c.kind)}
          onMouseLeave={() => onExplain(null)}
        >
          {c.label} <b>{c.kind === "shot" || c.kind === "cards" ? c.amount : `${c.amount > 0 ? "+" : "−"}${Math.abs(c.amount)}`}</b>
        </button>
      ))}
    </div>
  );
}

function BigNumber({ value, tone, ghost }: { value: number; tone: "lime" | "flare"; ghost: boolean }) {
  return (
    <div data-part="clash-num" className="relative h-10 min-w-[2.5ch] overflow-hidden sm:h-11">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={value}
          initial={{ y: 24, opacity: 0, scale: 1.3 }}
          animate={{ y: 0, opacity: 1, scale: 1, transition: snappy }}
          exit={{ y: -24, opacity: 0, transition: { duration: 0.15 } }}
          className={`block font-display text-4xl leading-none font-black tabular-nums sm:text-[2.75rem] ${
            tone === "lime" ? "text-lime" : "text-flare"
          } ${ghost ? "opacity-80 [text-shadow:0_0_18px_currentColor]" : ""}`}
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </div>
  );
}

const R = 22;
const C = 2 * Math.PI * R;

const BAND: Record<OutlookBand, { label: string; short: string; fill: number; color: string }> = {
  favorable: { label: "Favorable", short: "FAV", fill: 1, color: "var(--color-lime)" },
  neutral: { label: "Neutral", short: "EVEN", fill: 2 / 3, color: "var(--color-chalk)" },
  unfavorable: { label: "Unfavorable", short: "TOUGH", fill: 1 / 3, color: "var(--color-flare)" },
};

/** Qualitative outlook: three steps, never a percentage. */
function OutlookDial({ band, changedFrom, verdict }: { band: OutlookBand; changedFrom: OutlookBand | null; verdict: "won" | "lost" | null }) {
  const b = BAND[band];
  const color = verdict ? (verdict === "won" ? "var(--color-lime)" : "var(--color-flare)") : b.color;
  return (
    <div
      data-part="outlook"
      className="relative grid h-14 w-14 place-items-center"
      title={verdict ? undefined : `Outlook: ${b.label}${changedFrom ? ` (was ${BAND[changedFrom].label})` : ""} – over everything the rivals might play`}
    >
      <svg viewBox="0 0 56 56" className="absolute inset-0 -rotate-90">
        <circle cx="28" cy="28" r={R} fill="var(--color-night)" stroke="rgb(244 246 243 / 0.1)" strokeWidth="5" />
        <motion.circle
          cx="28"
          cy="28"
          r={R}
          fill="none"
          stroke={color}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={C}
          animate={{ strokeDashoffset: C * (1 - (verdict ? 1 : b.fill)) }}
          transition={soft}
          style={changedFrom ? { filter: `drop-shadow(0 0 6px ${color})` } : undefined}
        />
      </svg>
      <div className="relative text-center leading-none">
        {verdict ? (
          <span className="font-display text-[0.7rem] font-black uppercase" style={{ color }}>
            {verdict === "won" ? "Won" : "Lost"}
          </span>
        ) : (
          <>
            <span className="font-display text-[0.62rem] font-black" style={{ color }}>
              {b.short}
            </span>
            <span className="block font-label text-[0.5rem] tracking-widest text-fog">{changedFrom ? `← ${BAND[changedFrom].short}` : "OUTLOOK"}</span>
          </>
        )}
      </div>
    </div>
  );
}
