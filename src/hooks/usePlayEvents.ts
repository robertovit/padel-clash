import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CardInstance, RallyResult } from "@/types/game";
import { effectiveCost, type PlayFeedback } from "@/game";
import { useMatchStore } from "@/store/matchStore";
import { useSettingsStore } from "@/store/settingsStore";
import { replayTimeline, type ReplayTimeline } from "@/animation/motion";

/** A card that was just committed, with where it was on screen when it left the hand. */
export interface CommitEvent {
  id: number;
  card: CardInstance;
  cost: number;
  /** The hand card's rect at the moment of the play (null if it was not on screen). */
  from: DOMRect | null;
  /** The energy readout's rect. */
  energy: DOMRect | null;
  energyLeft: number;
  items: PlayFeedback[];
}

const rectOf = (selector: string): DOMRect | null => document.querySelector(selector)?.getBoundingClientRect() ?? null;

export const cardSelector = (uid: string) => `[data-card-uid="${CSS.escape(uid)}"]`;
export const commitSelector = (uid: string) => `[data-commit-uid="${CSS.escape(uid)}"]`;

/**
 * Commit events for effects. The store listener runs synchronously inside the
 * store update – before React re-renders – so the hand card is still in the
 * DOM and its rect can be measured.
 */
export function useCommitEvents(lifetimeMs: number): CommitEvent[] {
  const [events, setEvents] = useState<CommitEvent[]>([]);
  useEffect(() => {
    const timers: number[] = [];
    const unsubscribe = useMatchStore.subscribe((s, prev) => {
      if (!s.lastPlay || s.lastPlay.id === prev.lastPlay?.id) return;
      const card = s.match.rally.played[s.match.rally.played.length - 1];
      if (!card) return;
      const event: CommitEvent = {
        id: s.lastPlay.id,
        card,
        cost: effectiveCost(card, prev.match.statuses.home),
        from: rectOf(cardSelector(card.uid)),
        energy: rectOf("[data-energy-anchor]"),
        energyLeft: s.match.energy.current,
        items: s.lastPlay.items,
      };
      setEvents((list) => [...list, event]);
      timers.push(window.setTimeout(() => setEvents((list) => list.filter((e) => e.id !== event.id)), lifetimeMs));
    });
    return () => {
      unsubscribe();
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [lifetimeMs]);
  return events;
}

/** Rect of an element that appears in the same render (e.g. the committed card's slot). */
export function useRectAfterRender(selector: string): DOMRect | null {
  const [rect, setRect] = useState<DOMRect | null>(null);
  useLayoutEffect(() => setRect(rectOf(selector)), [selector]);
  return rect;
}

/** Centre-to-centre offset between two rects. */
export function offset(from: DOMRect, to: DOMRect) {
  return { x: to.left + to.width / 2 - (from.left + from.width / 2), y: to.top + to.height / 2 - (from.top + from.height / 2) };
}

export type ReplayBeat = "reaction" | "result";

/**
 * The rally replay split into the two beats a look stages: the rivals'
 * reaction (from End Rally to impact) and the result (impact onwards, a little
 * past the end of the replay). Cleared when the next rally is dealt.
 */
export function useReplayBeat(): { result: RallyResult; beat: ReplayBeat; timeline: ReplayTimeline } | null {
  const replay = useMatchStore((s) => s.replay);
  const lastResult = useMatchStore((s) => s.lastResult);
  const rallyNumber = useMatchStore((s) => s.match.rally.number);
  const speed = useSettingsStore((s) => s.speed);
  const [beat, setBeat] = useState<{ rally: number; beat: ReplayBeat } | null>(null);
  const timers = useRef<number[]>([]);
  const timeline = replayTimeline(speed);

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);
  useEffect(() => {
    if (!replay) return;
    // The schedule outlives the replay itself (the result beat runs past it), so it is only
    // replaced by the next replay or cleared on unmount – not when this replay ends.
    timers.current.forEach((t) => window.clearTimeout(t));
    const rally = replay.result.rally;
    const t = replayTimeline(useSettingsStore.getState().speed);
    setBeat({ rally, beat: "reaction" });
    timers.current = [
      window.setTimeout(() => setBeat({ rally, beat: "result" }), t.impact * 1000),
      window.setTimeout(() => setBeat((b) => (b?.rally === rally ? null : b)), (t.impact + (t.total < 1 ? 0.9 : 1.6)) * 1000),
    ];
  }, [replay]);

  if (!beat || !lastResult || lastResult.rally !== beat.rally || rallyNumber !== beat.rally) return null;
  return { result: lastResult, beat: beat.beat, timeline };
}
