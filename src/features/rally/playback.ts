import { useEffect } from "react";
import { create } from "zustand";
import { useReducedMotion } from "framer-motion";
import { useMatchStore } from "@/store/matchStore";
import { useSettingsStore } from "@/store/settingsStore";
import { replayTimeline } from "@/animation/motion";
import { jolt } from "@/animation/juice";
import { buildRallyScript, type Beat, type RallyScript } from "./rallyScript";

/**
 * The playback clock of the rally presentation. One controller (in
 * `CourtStage`) starts it when the store opens a replay; components read the
 * current beat from here. Purely visual: it only ever calls `finishReplay`.
 */
export interface PlaybackState {
  script: RallyScript | null;
  /** Index of the current beat in `script.beats`. */
  index: number;
  /** Played out or skipped – the resolved rally is on the table. */
  done: boolean;
  /** Reduced motion: beats are cut, not animated. */
  reduced: boolean;
}

export const usePlayback = create<PlaybackState>()(() => ({ script: null, index: 0, done: false, reduced: false }));

let timers: number[] = [];
const clear = () => {
  timers.forEach((t) => window.clearTimeout(t));
  timers = [];
};

/** The current beat, or null when no full playback is running for the shown rally. */
export const currentBeat = (s: PlaybackState): Beat | null => (s.script && !s.done ? (s.script.beats[s.index] ?? null) : null);

/**
 * True while the full playback hasn't reached the tally yet – the HUD keeps
 * the planning numbers so the verdict isn't read before it is played.
 */
export const selectHoldVerdict = (s: PlaybackState): boolean => {
  const beat = currentBeat(s);
  return beat !== null && beat.kind !== "tally" && beat.kind !== "result";
};

/** Skip to the resolved rally (full or quick playback). Safe to call any time. */
export function skipPlayback() {
  clear();
  const { script } = usePlayback.getState();
  if (script) usePlayback.setState({ done: true, index: script.beats.length - 1 });
  if (useMatchStore.getState().replay) useMatchStore.getState().finishReplay();
}

/** Starts the playback for each new replay; mount once (CourtStage). */
export function useRallyPlaybackController() {
  const replay = useMatchStore((s) => s.replay);
  const reduceMotion = useReducedMotion() ?? false;

  useEffect(() => {
    if (!replay) return;
    clear();
    const { playback, speed } = useSettingsStore.getState();
    const finish = () => useMatchStore.getState().finishReplay();

    if (playback === "quick") {
      usePlayback.setState({ script: null, index: 0, done: true, reduced: reduceMotion });
      timers.push(window.setTimeout(finish, reduceMotion ? 250 : replayTimeline(speed).total * 1000));
      return clear;
    }

    const pace = (speed === "fast" ? 0.5 : 1) * (reduceMotion ? 0.6 : 1);
    const script = buildRallyScript(replay, pace);
    usePlayback.setState({ script, index: 0, done: false, reduced: reduceMotion });
    script.beats.forEach((beat, i) => {
      timers.push(
        window.setTimeout(() => {
          usePlayback.setState({ index: i });
          if (beat.kind === "response" && script.actual.switched) jolt("tap");
        }, beat.start * 1000),
      );
    });
    timers.push(
      window.setTimeout(() => {
        usePlayback.setState({ done: true });
        finish();
      }, script.total * 1000),
    );
    return clear;
    // One playback per replay object (reduced motion is read when it starts).
  }, [replay]);
}
