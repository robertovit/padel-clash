import { useEffect, useState } from "react";
import type { CourtZone, MatchState } from "@/types/game";
import { previewRally, tacticalOutlook } from "@/game";
import { useMatchStore } from "@/store/matchStore";

/** One step of the current rally as seen by the dev panel. */
export interface TimelineRow {
  label: string;
  energyBefore: number;
  energyAfter: number;
  pressure: number;
  guard: number;
  home: number;
  away: number;
  /** Exact win chance vs the shown plan and expected over all responses. */
  winChance: number;
  expected: number;
  zones: { home: CourtZone; away: CourtZone };
}

function row(label: string, before: MatchState, after: MatchState): TimelineRow {
  const p = previewRally(after);
  return {
    label,
    energyBefore: before.energy.current,
    energyAfter: after.energy.current,
    pressure: after.rally.pressure,
    guard: after.rally.guard,
    home: p.home,
    away: p.away,
    winChance: p.winChance,
    expected: tacticalOutlook(after).winChance,
    zones: { ...after.rally.positions },
  };
}

/**
 * Dev-only: watches the store and records every step of the current rally
 * (start, each card, resolution). Pure observation – changes nothing.
 */
export function useRallyTimeline(): TimelineRow[] {
  const [rows, setRows] = useState<TimelineRow[]>(() => {
    const m = useMatchStore.getState().match;
    return [row("Rally start", m, m)];
  });

  useEffect(
    () =>
      useMatchStore.subscribe((state, prev) => {
        const next = state.match;
        const last = prev.match;
        if (next === last) return;
        if (next.rally.number !== last.rally.number || next.history.length < last.history.length) {
          setRows([row(`Rally ${next.rally.number} start`, next, next)]);
          return;
        }
        if (next.rally.played.length > last.rally.played.length) {
          const card = next.rally.played.at(-1);
          setRows((r) => [...r, row(card?.def.name ?? "Card", last, next)]);
        } else if (next.rally.phase === "resolved" && last.rally.phase === "planning") {
          // Forecast from the moment of resolution (after it, momentum/exposed have already changed).
          const o = next.rally.outcome;
          const label = o ? `Resolved ${o.home.total}–${o.away.total} (rolls ${o.home.variance}/${o.away.variance})` : "Resolved";
          setRows((r) => [...r, row(label, last, last)]);
        }
      }),
    [],
  );
  return rows;
}
