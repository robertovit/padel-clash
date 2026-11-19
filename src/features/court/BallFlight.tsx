import { motion } from "framer-motion";
import type { MatchState, RallyResult } from "@/types/game";
import { replayTimeline } from "@/animation/motion";
import { useSettingsStore } from "@/store/settingsStore";
import { arcPoints, project, v, type Vec3 } from "./projection";
import { SHOT_SHAPE, landingSpot, playerSpot } from "./courtLayout";

interface BallFlightProps {
  match: MatchState;
  result: RallyResult;
  /** false: draw the ball where the point ended, without the flight. */
  animate: boolean;
}

/**
 * Plays back a resolved rally: the rival shot flies in, then either a home
 * player answers it into the far court or it skids past them.
 */
export function BallFlight({ match, result, animate }: BallFlightProps) {
  const { rally } = match;
  const REPLAY = replayTimeline(useSettingsStore((s) => s.speed));
  // Fly the shot the rivals actually played (the board may still show their plan during the replay).
  const move = match.opponent.moves.find((m) => m.kind === result.response.actual) ?? rally.intent.move;
  const hitter = result.response.hitter;
  const shape = SHOT_SHAPE[move.kind];
  const contact = { ...playerSpot("away", hitter, rally.positions.away), z: shape.contactHeight };
  const landing = landingSpot(move.target, hitter);

  let shot: Vec3[];
  let answer: Vec3[];
  if (result.winner === "home") {
    // The home player on that side intercepts and drives it back.
    const role = landing.x >= 0 ? "drive" : "reves";
    const racket = { ...playerSpot("home", role, rally.positions.home), z: 1.3 };
    shot = arcPoints(contact, racket, shape.apex * 0.8, 14);
    answer = arcPoints(racket, v(-racket.x * 1.4, -7 - (rally.number % 3)), rally.positions.home === "net" ? 0.5 : 1.6, 12);
  } else {
    shot = arcPoints(contact, landing, shape.apex, 14);
    answer = arcPoints(landing, v(landing.x * 1.5, 10.4, 1.2), 0.9, 10);
  }

  const points = [...shot, ...answer.slice(1)];
  const screen = points.map(project);
  const ground = points.map((p) => project({ ...p, z: 0 }));
  const shotShare = REPLAY.shot / (REPLAY.shot + REPLAY.answer);
  const times = points.map((_, i) =>
    i < shot.length
      ? (i / (shot.length - 1)) * shotShare
      : shotShare + ((i - shot.length + 1) / (answer.length - 1)) * (1 - shotShare),
  );
  const transition = { duration: REPLAY.shot + REPLAY.answer, times, ease: "linear" as const };
  const end = ground.at(-1) ?? ground[0];
  const first = screen[0];
  if (!end || !first) return null;
  const won = result.winner === "home";
  const last = screen.at(-1) ?? first;

  if (!animate) {
    // Resolved rally at rest: ball where the point ended, with its trail.
    return (
      <g aria-hidden>
        <path
          d={screen.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ")}
          fill="none"
          stroke={won ? "var(--color-lime)" : "var(--color-flare)"}
          strokeOpacity={0.45}
          strokeWidth={2}
          strokeDasharray="3 6"
        />
        <ellipse cx={end.x} cy={end.y} rx={end.scale * 0.22} ry={end.scale * 0.07} fill="#000" opacity={0.45} />
        <circle cx={last.x} cy={last.y} r={last.scale * 0.2} fill="var(--color-lime)" filter="url(#glow)" />
        <g transform={`translate(${end.x} ${end.y}) scale(1 0.36)`}>
          <circle r={end.scale * 1.1} fill="none" stroke={won ? "var(--color-lime)" : "var(--color-flare)"} strokeWidth={3} opacity={0.7} />
        </g>
      </g>
    );
  }

  return (
    <g aria-hidden>
      <motion.ellipse
        fill="#000"
        opacity={0.45}
        initial={{ cx: ground[0]?.x, cy: ground[0]?.y, rx: 0 }}
        animate={{ cx: ground.map((p) => p.x), cy: ground.map((p) => p.y), rx: ground.map((p) => p.scale * 0.22) }}
        ry={first.scale * 0.07}
        transition={transition}
      />
      <motion.circle
        fill="var(--color-lime)"
        filter="url(#glow)"
        initial={{ cx: first.x, cy: first.y, r: first.scale * 0.2 }}
        animate={{ cx: screen.map((p) => p.x), cy: screen.map((p) => p.y), r: screen.map((p) => p.scale * 0.2) }}
        transition={transition}
      />
      {/* Impact burst where the point ends */}
      <g transform={`translate(${end.x} ${end.y}) scale(1 0.36)`}>
        <motion.circle
          fill="none"
          stroke={won ? "var(--color-lime)" : "var(--color-flare)"}
          strokeWidth={4}
          initial={{ r: 0, opacity: 0 }}
          animate={{ r: [0, end.scale * 2.4], opacity: [1, 0] }}
          transition={{ duration: 0.6, delay: REPLAY.impact - 0.05, ease: "easeOut" }}
        />
      </g>
    </g>
  );
}
