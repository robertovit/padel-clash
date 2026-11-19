import { useEffect } from "react";
import { useMatchStore } from "@/store/matchStore";
import { useSettingsStore } from "@/store/settingsStore";
import { replayTimeline } from "@/animation/motion";
import { usePlayback } from "@/features/rally/playback";
import { sfx } from "./sfx";

/**
 * Plays sound effects from store changes, so game code and components stay
 * silent: card plays, the replay (shot, answer, point), big points and the
 * match result. Mounted once in the app shell.
 */
export function useSoundEffects() {
  // Full rally playback: sounds on its beats (rival hit, your stroke, the point).
  useEffect(
    () =>
      usePlayback.subscribe((s, prev) => {
        if (!s.script || s.done || (s.index === prev.index && s.script === prev.script)) return;
        const beat = s.script.beats[s.index];
        if (!beat) return;
        if (beat.kind === "commit") sfx.card();
        if (beat.kind === "response") sfx.hit(beat.duration * 0.25);
        if (beat.kind === "decisive" && s.script.decisive.kind === "winner") sfx.hit(0);
        if (beat.kind === "result") {
          if (s.script.winner === "home") sfx.pointWon(0);
          else sfx.pointLost(0);
        }
      }),
    [],
  );
  useEffect(
    () =>
      useMatchStore.subscribe((s, prev) => {
        if (s.lastPlay && s.lastPlay.id !== prev.lastPlay?.id) sfx.card();
        // The full rally playback plays its own sounds on its beats (features/rally/playback.ts).
        if (s.replay && s.replay !== prev.replay && useSettingsStore.getState().playback === "quick") {
          const t = replayTimeline(useSettingsStore.getState().speed);
          sfx.hit(0);
          sfx.hit(t.shot);
          if (s.replay.result.winner === "home") sfx.pointWon(t.impact);
          else sfx.pointLost(t.impact);
        }
        // Match result once the final replay has played out.
        if (!s.replay && prev.replay && s.match.score.winner) {
          if (s.match.score.winner === "home") sfx.matchWon();
          else sfx.matchLost();
        }
        // A newly dealt big point.
        const rally = s.match.rally;
        if (rally.number !== prev.match.rally.number && rally.phase === "planning" && rally.stakes.label) sfx.bigPoint();
      }),
    [],
  );
}
