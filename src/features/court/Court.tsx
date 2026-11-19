import type { ReactNode } from "react";
import type { CourtZone, MatchState, PerTeam, Player, PlayerRole, RallyResult, TeamId } from "@/types/game";
import type { PlayFeedback } from "@/game";
import { PlayerToken } from "@/features/players/PlayerToken";
import { COURT, VIEW, arcPath, pathOf, project, v } from "./projection";
import { SHOT_SHAPE, landingSpot, playerSpot } from "./courtLayout";
import { BallFlight } from "./BallFlight";
import { FloatingCallouts } from "./FloatingCallouts";

const { half: H, width: W } = COURT;
const X = W / 2;

// Static geometry is computed once – the camera never moves.
const GEO = {
  surround: pathOf([v(-X - 3, -H - 2), v(X + 3, -H - 2), v(X + 3, H + 3), v(-X - 3, H + 3)]),
  court: pathOf([v(-X, -H), v(X, -H), v(X, H), v(-X, H)]),
  stripes: Array.from({ length: 10 }, (_, i) => {
    const y0 = -H + i * 2;
    return pathOf([v(-X, y0), v(X, y0), v(X, y0 + 1), v(-X, y0 + 1)]);
  }),
  zones: {
    home: {
      net: pathOf([v(-X, 0.05), v(X, 0.05), v(X, COURT.serviceLine), v(-X, COURT.serviceLine)]),
      mid: pathOf([v(-X, 3.5), v(X, 3.5), v(X, 8), v(-X, 8)]),
      baseline: pathOf([v(-X, COURT.serviceLine), v(X, COURT.serviceLine), v(X, H), v(-X, H)]),
    },
    away: {
      net: pathOf([v(-X, -COURT.serviceLine), v(X, -COURT.serviceLine), v(X, -0.05), v(-X, -0.05)]),
      mid: pathOf([v(-X, -8), v(X, -8), v(X, -3.5), v(-X, -3.5)]),
      baseline: pathOf([v(-X, -H), v(X, -H), v(X, -COURT.serviceLine), v(-X, -COURT.serviceLine)]),
    },
  } satisfies Record<TeamId, Record<CourtZone, string>>,
  lines: [
    pathOf([v(-X, -COURT.serviceLine), v(X, -COURT.serviceLine)], false),
    pathOf([v(-X, COURT.serviceLine), v(X, COURT.serviceLine)], false),
    pathOf([v(0, -COURT.serviceLine - 0.2), v(0, COURT.serviceLine + 0.2)], false),
  ],
  farWall: pathOf([v(-X, -H), v(X, -H), v(X, -H, COURT.glassHeight), v(-X, -H, COURT.glassHeight)]),
  farMesh: pathOf([v(-X, -H, COURT.glassHeight), v(X, -H, COURT.glassHeight), v(X, -H, 4), v(-X, -H, 4)]),
  farSideGlass: [-1, 1].map((side) =>
    pathOf([
      v(side * X, -H),
      v(side * X, -H + COURT.sideGlassLength),
      v(side * X, -H + COURT.sideGlassLength, 2),
      v(side * X, -H + COURT.sideGlassStep, 2),
      v(side * X, -H + COURT.sideGlassStep, COURT.glassHeight),
      v(side * X, -H, COURT.glassHeight),
    ]),
  ),
  nearSideGlass: [-1, 1].map((side) =>
    pathOf([
      v(side * X, H),
      v(side * X, H - COURT.sideGlassLength),
      v(side * X, H - COURT.sideGlassLength, 2),
      v(side * X, H - COURT.sideGlassStep, 2),
      v(side * X, H - COURT.sideGlassStep, COURT.glassHeight),
      v(side * X, H, COURT.glassHeight),
    ]),
  ),
  sideMesh: [-1, 1].map((side) =>
    pathOf([v(side * X, -H + 4), v(side * X, H - 4), v(side * X, H - 4, 3), v(side * X, -H + 4, 3)]),
  ),
  nearWallTop: pathOf([v(-X, H, COURT.glassHeight), v(X, H, COURT.glassHeight)], false),
  posts: [-X, -X / 2, 0, X / 2, X].map((x) => pathOf([v(x, -H), v(x, -H, 4)], false)),
  net: pathOf([v(-X, 0), v(X, 0), v(X, 0, 0.92), v(0, 0, COURT.netHeight), v(-X, 0, 0.92)]),
  netTape: pathOf([v(-X, 0, 0.92), v(0, 0, COURT.netHeight), v(X, 0, 0.92)], false),
  netShadow: pathOf([v(-X, 0.05), v(X, 0.05), v(X, 0.9), v(-X, 0.9)]),
  netPosts: [-X, X].map((x) => pathOf([v(x, 0), v(x, 0, 1.05)], false)),
  reflections: [-3.6, 0.4].map((x) =>
    pathOf([v(x, -H, 0.2), v(x + 1.1, -H, 0.2), v(x + 2.3, -H, 2.8), v(x + 1.9, -H, 2.8)]),
  ),
};

interface CourtProps {
  match: MatchState;
  /** Outcome of the rally once it is resolved (ball flight + rest position). */
  result?: RallyResult | null;
  /** Play the ball flight back (true right after End Rally). */
  animateResult?: boolean;
  lastPlay?: { id: number; items: PlayFeedback[] } | null;
  /**
   * Rally presentation: players stand where the current beat says, the plan
   * is drawn only while it is still the plan, and `layer` replaces the ball
   * flight (features/rally/RallyCourtLayer).
   */
  stage?: { positions: PerTeam<CourtZone>; receiver: PlayerRole; showPlan: boolean; layer: ReactNode } | null;
}

export function Court({ match, result: resultProp, animateResult = false, lastPlay, stage }: CourtProps) {
  const { home, opponent } = match;
  const rally = stage ? { ...match.rally, positions: stage.positions, receiver: stage.receiver } : match.rally;
  // While staged, the plan stays up until the response beat; the layer draws the ball.
  const result = stage ? (stage.showPlan ? null : resultProp) : resultProp;
  const intent = rally.intent;
  const shape = SHOT_SHAPE[intent.move.kind];
  const hitterSpot = playerSpot("away", intent.hitter, rally.positions.away);
  const contact = { ...hitterSpot, z: shape.contactHeight };
  const landing = landingSpot(intent.move.target, intent.hitter);
  const ball = project(contact);
  const ballShadow = project({ ...contact, z: 0 });
  const bounce = project(landing);
  const flight = arcPath(contact, landing, shape.apex);

  const token = (team: TeamId, player: Player, color: string) => (
    <PlayerToken
      key={player.id}
      player={player}
      team={team}
      color={color}
      position={playerSpot(team, player.role, rally.positions[team])}
      callout={
        team === "away" && player.role === intent.hitter && !result
          ? `${intent.move.kind.toUpperCase()} ${rally.threat}`
          : undefined
      }
      receiving={team === "home" && player.role === rally.receiver && !result}
    />
  );

  return (
    <svg
      viewBox={`0 0 ${VIEW.width} ${VIEW.height}`}
      className="h-full w-full overflow-visible"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={`Court: ${home.name} at the ${rally.positions.home}, ${opponent.team.name} at the ${rally.positions.away}`}
    >
      <defs>
        <linearGradient id="court-surface" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--court-far, #2c6853)" />
          <stop offset="0.55" stopColor="var(--color-court)" />
          <stop offset="1" stopColor="var(--color-court-hi)" />
        </linearGradient>
        <radialGradient id="court-light" cx="0.5" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.16" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="floor" cx="0.5" cy="0.45" r="0.65">
          <stop offset="0" stopColor="var(--court-floor-hi, #1f3140)" />
          <stop offset="1" stopColor="var(--court-floor, #101820)" />
        </radialGradient>
        <linearGradient id="glass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7fe3d6" stopOpacity="0.2" />
          <stop offset="1" stopColor="#39B7A5" stopOpacity="0.06" />
        </linearGradient>
        <pattern id="mesh" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M0 0 L0 7" stroke="#8D9BA5" strokeWidth="0.7" opacity="0.35" />
        </pattern>
        <pattern id="net-mesh" width="5" height="5" patternUnits="userSpaceOnUse">
          <path d="M0 0 L5 5 M5 0 L0 5" stroke="#F4F6F3" strokeWidth="0.5" opacity="0.35" />
        </pattern>
        <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="4" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id="soft-shadow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="14" />
        </filter>
      </defs>

      {/* Arena floor and floodlight pools */}
      <path d={GEO.surround} fill="url(#floor)" />
      <ellipse cx={500} cy={90} rx={420} ry={60} fill="#39B7A5" opacity={0.08} filter="url(#soft-shadow)" />
      <path d={GEO.court} fill="#000" opacity={0.5} filter="url(#soft-shadow)" transform="translate(0 18)" />

      {/* Court surface */}
      <path d={GEO.court} fill="url(#court-surface)" />
      {GEO.stripes.map((d, i) => (
        <path key={i} d={d} fill="#ffffff" opacity={0.025} />
      ))}
      <path d={GEO.court} fill="url(#court-light)" />
      {/* Each team's current zone, so positioning reads at a glance */}
      <path d={GEO.zones.away[rally.positions.away]} fill="var(--color-flare)" opacity={0.1} />
      <path d={GEO.zones.home[rally.positions.home]} fill="var(--color-lime)" opacity={0.1} />

      {/* Lines */}
      <g stroke="#F4F6F3" strokeOpacity={0.82} strokeWidth={2.2} fill="none" strokeLinecap="round">
        <path d={GEO.court} />
        {GEO.lines.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>

      {/* Far walls: glass with mesh above, steel posts, reflections */}
      <path d={GEO.farWall} fill="url(#glass)" stroke="#7fe3d6" strokeOpacity={0.35} strokeWidth={1.2} />
      {GEO.reflections.map((d, i) => (
        <path key={i} d={d} fill="#ffffff" opacity={0.05} />
      ))}
      <path d={GEO.farMesh} fill="url(#mesh)" />
      {GEO.farSideGlass.map((d, i) => (
        <path key={i} d={d} fill="url(#glass)" stroke="#7fe3d6" strokeOpacity={0.3} strokeWidth={1.2} />
      ))}
      {GEO.sideMesh.map((d, i) => (
        <path key={i} d={d} fill="url(#mesh)" opacity={0.6} />
      ))}
      <g stroke="#2a3a48" strokeWidth={3}>
        {GEO.posts.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>

      {/* Far team, then the net, then the near team for correct overlap */}
      {opponent.team.players.map((p) => token("away", p, opponent.team.color))}

      <path d={GEO.netShadow} fill="#000" opacity={0.18} />
      <path d={GEO.net} fill="url(#net-mesh)" />
      <path d={GEO.net} fill="#101820" opacity={0.25} />
      <path d={GEO.netTape} stroke="#F4F6F3" strokeWidth={2.5} fill="none" />
      <g stroke="#2a3a48" strokeWidth={4} strokeLinecap="round">
        {GEO.netPosts.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>

      {/* Rival intent: the predicted ball flight and where it lands */}
      {!result && (
        <g key={`${rally.number}-${intent.move.id}`}>
          <g transform={`translate(${bounce.x} ${bounce.y}) scale(1 0.34)`}>
            <circle r={bounce.scale * 0.8} fill="var(--color-flare)" opacity={0.18} />
            <circle r={bounce.scale * 0.8} fill="none" stroke="var(--color-flare)" strokeWidth={3}>
              <animate attributeName="r" values={`${bounce.scale * 0.4};${bounce.scale * 1.3}`} dur="1.4s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="1;0" dur="1.4s" repeatCount="indefinite" />
            </circle>
            <circle r={bounce.scale * 0.8} fill="none" stroke="var(--color-flare)" strokeWidth={2.5} strokeDasharray="6 5" />
          </g>
          <path d={flight} fill="none" stroke="var(--color-flare)" strokeWidth={7} opacity={0.14} strokeLinecap="round" />
          <path d={flight} fill="none" stroke="var(--color-flare)" strokeWidth={2.4} strokeDasharray="2 7" strokeLinecap="round" opacity={0.95}>
            <animate attributeName="stroke-dashoffset" from="18" to="0" dur="0.8s" repeatCount="indefinite" />
          </path>
        </g>
      )}

      {home.players.map((p) => token("home", p, home.color))}

      {stage && !stage.showPlan ? (
        stage.layer
      ) : result ? (
        <BallFlight key={result.rally} match={match} result={result} animate={animateResult} />
      ) : (
        <g key="ball">
          {/* Ground shadow sells the ball's height */}
          <ellipse cx={ballShadow.x} cy={ballShadow.y} rx={ball.scale * 0.22} ry={ball.scale * 0.08} fill="#000" opacity={0.45} />
          <path d={`M${ballShadow.x} ${ballShadow.y} L${ball.x} ${ball.y}`} stroke="var(--color-lime)" strokeOpacity={0.25} strokeDasharray="2 4" />
          <g className="court-move" style={{ transform: `translate(${ball.x}px, ${ball.y}px)` }}>
            <circle r={ball.scale * 0.2} fill="var(--color-lime)" filter="url(#glow)" />
            <circle r={ball.scale * 0.2} fill="none" stroke="#101820" strokeOpacity={0.35} strokeWidth={1} />
          </g>
        </g>
      )}

      {stage?.showPlan && stage.layer}

      {lastPlay && !result && !stage && <FloatingCallouts key={lastPlay.id} match={match} items={lastPlay.items} />}

      {/* Near walls stay faint so they never hide the home team */}
      {GEO.nearSideGlass.map((d, i) => (
        <path key={i} d={d} fill="#7fe3d6" fillOpacity={0.03} stroke="#7fe3d6" strokeOpacity={0.18} strokeWidth={1.2} />
      ))}
      <path d={GEO.nearWallTop} stroke="#7fe3d6" strokeOpacity={0.12} strokeWidth={1.5} />
    </svg>
  );
}
