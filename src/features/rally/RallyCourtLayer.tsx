import { motion } from "framer-motion";
import { arcPoints, project, v, type Vec3 } from "@/features/court/projection";
import { SHOT_SHAPE, landingSpot, playerSpot } from "@/features/court/courtLayout";
import type { RallyScript, StageAt } from "./rallyScript";

const INK = "var(--ed-ink)";
const PAPER = "var(--ed-paper)";
const BLUE = "var(--color-lime)";
const RED = "var(--color-flare)";
const GREEN = "var(--color-teal)";
const BALL = "var(--ed-ball)";

interface Props {
  script: RallyScript;
  at: StageAt;
  /** Seconds of the current beat (0 at rest). */
  duration: number;
  reduced: boolean;
}

const d = (points: readonly Vec3[]) =>
  points
    .map(project)
    .map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");

/** World paths of the ball, from the actual shot and the actual result. */
export function ballPaths(script: RallyScript) {
  const { actual, final, decisive } = script;
  const shape = SHOT_SHAPE[actual.move.kind];
  const contact = { ...playerSpot("away", actual.hitter, final.positions.away), z: shape.contactHeight };
  const landing = landingSpot(actual.move.target, actual.hitter);
  const receiver = playerSpot("home", final.receiver, final.positions.home);

  if (decisive.kind === "winner") {
    const racket = { ...receiver, y: receiver.y - 0.4, z: decisive.stroke.contact };
    return {
      contact,
      meet: racket,
      rival: arcPoints(contact, racket, Math.max(0.3, shape.apex * 0.8), 14),
      finish: decisive.stroke.path(racket, Math.sign(racket.x) || 1),
    };
  }
  if (decisive.kind === "miss") {
    const tape = v(contact.x * 0.4, -0.08, 0.75);
    return { contact, meet: tape, rival: arcPoints(contact, tape, Math.max(0.3, shape.apex * 0.5), 12), finish: arcPoints(tape, v(tape.x, -0.5, 0), 0.05, 4) };
  }
  return {
    contact,
    meet: landing,
    rival: arcPoints(contact, landing, shape.apex, 14),
    finish: arcPoints(landing, v(landing.x * 1.5, 10.4, 1.2), 0.9, 10),
  };
}

/** A paper chip with ink text, anchored at a court point (bottom centre). */
function Chip({ at, lines, tone = INK, big }: { at: Vec3; lines: { text: string; color?: string }[]; tone?: string; big?: string }) {
  const p = project(at);
  const width = Math.max(big ? big.length * 13 + 24 : 0, ...lines.map((l) => l.text.length * 8.6 + 20), 70);
  const height = (big ? 30 : 6) + lines.length * 17 + 6;
  return (
    <g transform={`translate(${p.x - width / 2} ${p.y - height})`}>
      <rect x={4} y={4} width={width} height={height} fill={INK} />
      <rect width={width} height={height} fill={PAPER} stroke={INK} strokeWidth={2} />
      <rect width={6} height={height} fill={tone} />
      {big && (
        <text x={14} y={26} fill={tone} style={{ font: "400 24px var(--font-display)", textTransform: "uppercase" }}>
          {big}
        </text>
      )}
      {lines.map((l, i) => (
        <text key={i} x={14} y={(big ? 30 : 6) + 13 + i * 17} fill={l.color ?? INK} style={{ font: "700 13px var(--font-label)", textTransform: "uppercase" }}>
          {l.text}
        </text>
      ))}
    </g>
  );
}

const TONE = { lime: BLUE, teal: GREEN, flare: RED } as const;

/**
 * The rally presentation on the court (same SVG and projection as the court):
 * what each committed card did, the actual rival shot, the decisive moment and
 * the ball at rest. Everything is read from the script, which is read from
 * the engine result.
 */
export function RallyCourtLayer({ script, at, duration, reduced }: Props) {
  const { board } = at;
  const receiverSpot = playerSpot("home", board.receiver, board.positions.home);
  const paths = ballPaths(script);
  const rivalScreen = paths.rival.map(project);
  const finishScreen = paths.finish.map(project);
  const end = finishScreen.at(-1)!;
  const endGround = project({ ...paths.finish.at(-1)!, z: 0 });
  const won = script.winner === "home";
  const active = at.active !== null ? script.commits[at.active] : null;
  const hitter = playerSpot("away", script.actual.hitter, script.final.positions.away);
  const fly = (points: { x: number; y: number; scale: number }[], delay: number, length: number) => ({
    initial: { cx: points[0]!.x, cy: points[0]!.y, r: points[0]!.scale * 0.2 },
    animate: { cx: points.map((p) => p.x), cy: points.map((p) => p.y), r: points.map((p) => p.scale * 0.2) },
    transition: reduced ? { duration: 0 } : { duration: length, delay, ease: "linear" as const },
  });

  return (
    <g aria-hidden data-part="rally-layer">
      {/* Guard: a green arc in front of the receiver, as much as the cards built */}
      {at.guard > 0 && (
        <g transform={`translate(${project(receiverSpot).x} ${project(receiverSpot).y})`}>
          <motion.path
            key={`guard-${at.guard}`}
            d={`M${-project(receiverSpot).scale * 0.95} ${-project(receiverSpot).scale * 0.15} Q0 ${-project(receiverSpot).scale * 0.85} ${project(receiverSpot).scale * 0.95} ${-project(receiverSpot).scale * 0.15}`}
            fill="none"
            stroke={at.reached("decisive") && !won ? RED : GREEN}
            strokeWidth={6 + at.guard * 1.5}
            strokeLinecap="round"
            strokeDasharray={at.reached("decisive") && !won ? "10 8" : undefined}
            initial={{ opacity: 0, pathLength: 0 }}
            animate={{ opacity: 0.85, pathLength: 1 }}
            transition={{ duration: reduced ? 0 : 0.25 }}
          />
          <text x={project(receiverSpot).scale * 1.05} y={-project(receiverSpot).scale * 0.4} fill={GREEN} style={{ font: "400 18px var(--font-display)" }} stroke={PAPER} strokeWidth={4} paintOrder="stroke">
            GUARD {at.guard}
          </text>
        </g>
      )}

      {/* Read tags: what your cards read – checked or crossed at the decisive moment */}
      {script.readTags
        .slice(0, script.commits.slice(0, at.shown).filter((c) => c.reads.length > 0).length)
        .map((tag, i) => {
          const verdict = at.reached("decisive") ? (tag.paid ? "✓ " : "✗ ") : "";
          const color = at.reached("decisive") ? (tag.paid ? GREEN : RED) : INK;
          const p = project({ ...receiverSpot, x: receiverSpot.x - 2.3 * Math.sign(receiverSpot.x || 1), y: receiverSpot.y + 0.4 + i * 0.9 });
          return (
            <g key={tag.card + i} transform={`translate(${p.x} ${p.y})`}>
              <rect x={-4} y={-16} width={(tag.card.length + tag.reads.length) * 8.6 + 74} height={22} fill={PAPER} stroke={color} strokeWidth={2} strokeDasharray={at.reached("decisive") ? undefined : "5 3"} />
              <text x={4} y={0} fill={color} style={{ font: "700 12.5px var(--font-label)", textTransform: "uppercase", textDecoration: at.reached("decisive") && !tag.paid ? "line-through" : undefined }}>
                {verdict}
                {tag.card} reads {tag.reads}
              </text>
            </g>
          );
        })}

      {/* The card being committed, stamped over your receiver, with what it did */}
      {active && (
        <motion.g
          key={`commit-${at.active}`}
          initial={reduced ? false : { opacity: 0, y: -18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.14 }}
        >
          <Chip
            at={{ ...receiverSpot, z: 2.7 }}
            big={active.def.name}
            tone={BLUE}
            lines={active.callouts.filter((c) => c.anchor === "home").map((c) => ({ text: c.text, color: TONE[c.tone] }))}
          />
          {active.callouts.some((c) => c.anchor === "away") && (
            <Chip
              at={{ ...playerSpot("away", script.plan.hitter, active.to.positions.away), z: 3.3 }}
              tone={RED}
              lines={active.callouts.filter((c) => c.anchor === "away").map((c) => ({ text: c.text, color: TONE[c.tone] }))}
            />
          )}
        </motion.g>
      )}

      {/* The plan they showed, struck through when they switched */}
      {at.reached("response") && script.actual.switched && (
        <g opacity={0.75}>
          {(() => {
            const shape = SHOT_SHAPE[script.plan.move.kind];
            const from = { ...playerSpot("away", script.plan.hitter, script.final.positions.away), z: shape.contactHeight };
            const to = landingSpot(script.plan.move.target, script.plan.hitter);
            const pts = arcPoints(from, to, shape.apex, 16);
            const mid = project(pts[8]!);
            return (
              <>
                <path d={d(pts)} fill="none" stroke={INK} strokeWidth={2} strokeDasharray="3 6" opacity={0.6} />
                <path d={`M${mid.x - 12} ${mid.y - 12} L${mid.x + 12} ${mid.y + 12} M${mid.x + 12} ${mid.y - 12} L${mid.x - 12} ${mid.y + 12}`} stroke={RED} strokeWidth={5} strokeLinecap="round" />
              </>
            );
          })()}
        </g>
      )}

      {/* Response: the actual hitter strikes the actual shot */}
      {at.kind === "response" && (
        <g key="response">
          <g transform={`translate(${project(hitter).x} ${project(hitter).y}) scale(1 0.34)`}>
            <motion.circle
              fill="none"
              stroke={RED}
              strokeWidth={5}
              initial={{ r: project(hitter).scale * 0.4, opacity: 1 }}
              animate={{ r: project(hitter).scale * 1.8, opacity: 0 }}
              transition={{ duration: reduced ? 0 : 0.45 }}
            />
          </g>
          <path d={d(paths.rival)} fill="none" stroke={RED} strokeWidth={3} strokeDasharray="2 7" strokeLinecap="round" opacity={0.7} />
          <motion.circle fill={BALL} stroke={INK} strokeWidth={1.5} {...fly(rivalScreen, duration * 0.18, duration * 0.78)} />
        </g>
      )}

      {/* Decisive moment: your stroke wins it, or their shot beats you */}
      {at.kind === "decisive" && (
        <g key="decisive">
          <path d={d(paths.rival)} fill="none" stroke={RED} strokeWidth={2} strokeDasharray="2 7" opacity={0.45} />
          <path d={d(paths.finish)} fill="none" stroke={won ? PAPER : RED} strokeWidth={3.5} strokeDasharray="4 6" strokeLinecap="round" opacity={0.8} />
          {won && script.decisive.kind === "winner" && (
            <g transform={`translate(${project(paths.meet).x} ${project(paths.meet).y})`}>
              <motion.circle
                fill="none"
                stroke={PAPER}
                strokeWidth={4}
                initial={{ r: 4, opacity: 1 }}
                animate={{ r: 38, opacity: 0 }}
                transition={{ duration: reduced ? 0 : 0.35 }}
              />
            </g>
          )}
          <motion.circle fill={BALL} stroke={INK} strokeWidth={1.5} {...fly(finishScreen, duration * 0.15, duration * 0.6)} />
          <Impact at={endGround} won={won} delay={reduced ? 0 : duration * 0.75} />
        </g>
      )}

      {/* At rest (tally, result, resolved board): the whole point as a trail */}
      {at.reached("tally") && (
        <g key="rest">
          <path d={d(paths.rival)} fill="none" stroke={RED} strokeWidth={2} strokeDasharray="2 7" opacity={0.45} />
          <path d={d(paths.finish)} fill="none" stroke={won ? PAPER : RED} strokeWidth={3} strokeDasharray="4 6" opacity={0.65} />
          <ellipse cx={endGround.x} cy={endGround.y} rx={endGround.scale * 0.22} ry={endGround.scale * 0.07} fill="#000" opacity={0.4} />
          <g transform={`translate(${endGround.x} ${endGround.y}) scale(1 0.36)`}>
            <circle r={endGround.scale * 1.1} fill="none" stroke={won ? BALL : RED} strokeWidth={3} opacity={0.7} />
          </g>
          <circle cx={end.x} cy={end.y} r={end.scale * 0.2} fill={BALL} stroke={INK} strokeWidth={1.5} />
        </g>
      )}

      {/* A bounce flipped it: say so where the ball ended */}
      {script.bounce && at.reached("decisive") && (
        <g transform={`translate(${endGround.x} ${endGround.y - 26}) rotate(-6)`}>
          <rect x={-40} y={-16} width={80} height={22} fill={BALL} stroke={INK} strokeWidth={2} />
          <text x={0} y={0} textAnchor="middle" fill={INK} style={{ font: "400 16px var(--font-display)", letterSpacing: "0.05em" }}>
            BOUNCE
          </text>
        </g>
      )}
    </g>
  );
}

function Impact({ at, won, delay }: { at: { x: number; y: number; scale: number }; won: boolean; delay: number }) {
  return (
    <g transform={`translate(${at.x} ${at.y}) scale(1 0.36)`}>
      <motion.circle
        fill="none"
        stroke={won ? BALL : RED}
        strokeWidth={5}
        initial={{ r: 0, opacity: 0 }}
        animate={{ r: [0, at.scale * 2.6], opacity: [1, 0] }}
        transition={{ duration: 0.5, delay, ease: "easeOut" }}
      />
    </g>
  );
}
