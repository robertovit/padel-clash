import type { Player, TeamId } from "@/types/game";
import { project, type Vec3 } from "@/features/court/projection";

interface PlayerTokenProps {
  player: Player;
  team: TeamId;
  color: string;
  position: Vec3;
  /** Rival about to hit: orange ring plus an intent callout above the plate. */
  callout?: string;
  /** Home player who has to answer the rival shot. */
  receiving?: boolean;
}

/** Figures are drawn a bit larger than life so they read at small sizes. */
const HERO_SCALE = 1.22;

/**
 * Original placeholder athlete drawn in metres around the feet (0,0) and
 * scaled by the projection. CSS transitions move it between court spots.
 */
export function PlayerToken({ player, team, color, position, callout, receiving }: PlayerTokenProps) {
  const s = project(position);
  const facingCamera = team === "away";
  // Racket on the hitting side; mirrored for players facing the camera.
  const handSide = (player.hand === "right" ? 1 : -1) * (facingCamera ? -1 : 1);
  const scale = s.scale * HERO_SCALE;

  return (
    <g>
      <g className="court-move" style={{ transform: `translate(${s.x}px, ${s.y}px) scale(${scale})` }}>
        {/* Contact shadow and team ring */}
        <ellipse cx={0} cy={0} rx={0.62} ry={0.2} fill="#06100c" opacity={0.6} />
        {callout && (
          <ellipse cx={0} cy={0} rx={0.9} ry={0.3} fill="none" stroke="var(--color-flare)" strokeWidth={0.07}>
            <animate attributeName="opacity" values="1;0.25;1" dur="1.4s" repeatCount="indefinite" />
          </ellipse>
        )}
        {receiving && (
          <ellipse cx={0} cy={0} rx={0.85} ry={0.28} fill="none" stroke={color} strokeWidth={0.06} strokeDasharray="0.18 0.12">
            <animate attributeName="opacity" values="1;0.35;1" dur="1.4s" repeatCount="indefinite" />
          </ellipse>
        )}
        <ellipse cx={0} cy={0} rx={0.52} ry={0.17} fill={color} fillOpacity={0.18} stroke={color} strokeWidth={0.06} />

        {/* Legs */}
        <path d="M-0.16 -0.02 L-0.12 -0.75 M0.16 -0.02 L0.12 -0.75" stroke="#0d1620" strokeWidth={0.17} strokeLinecap="round" />
        {/* Torso: team colored capsule with a dark side panel for volume and a rim light */}
        <rect x={-0.31} y={-1.5} width={0.62} height={0.86} rx={0.27} fill={color} />
        <rect x={0.06 * handSide} y={-1.5} width={0.25} height={0.86} rx={0.12} fill="#000" opacity={0.2} />
        <rect x={-0.31} y={-1.5} width={0.62} height={0.86} rx={0.27} fill="none" stroke="#101820" strokeWidth={0.05} />
        <path d="M-0.31 -1.12 L0.31 -1.12" stroke="#101820" strokeWidth={0.05} opacity={0.35} />
        {/* Arm and racket */}
        <path
          d={`M${0.26 * handSide} -1.32 L${0.55 * handSide} -1.0`}
          stroke={color}
          strokeWidth={0.14}
          strokeLinecap="round"
        />
        <g transform={`translate(${0.66 * handSide} -1.14) rotate(${-28 * handSide})`}>
          <rect x={-0.03} y={0} width={0.06} height={0.24} rx={0.03} fill="#0d1620" />
          <ellipse cx={0} cy={-0.16} rx={0.17} ry={0.21} fill="#101820" stroke="#F4F6F3" strokeWidth={0.04} />
        </g>
        {/* Head with visor */}
        <circle cx={0} cy={-1.74} r={0.2} fill="#e9d2bd" stroke="#101820" strokeWidth={0.04} />
        <path d="M-0.21 -1.8 Q0 -2.02 0.21 -1.8 Z" fill={facingCamera ? color : "#101820"} />
      </g>

      {/* Plates stay crisp (not scaled). Home plates sit under the feet so they never cover the far team. */}
      <NamePlate
        player={player}
        color={color}
        anchor={team === "home" ? position : { ...position, z: 2.45 }}
        below={team === "home"}
        callout={callout}
      />
    </g>
  );
}

interface NamePlateProps {
  player: Player;
  color: string;
  anchor: Vec3;
  below: boolean;
  callout?: string;
}

function NamePlate({ player, color, anchor, below, callout }: NamePlateProps) {
  const p = project(anchor);
  const width = player.shortName.length * 11.2 + 40;
  const calloutWidth = callout ? callout.length * 11 + 28 : 0;
  return (
    <g className="court-move" style={{ transform: `translate(${p.x}px, ${p.y}px)` }}>
      <g transform={`translate(${-width / 2} ${below ? 12 : -30})`}>
        <rect width={width} height={25} rx={5} fill="#101820" opacity={0.9} />
        <rect width={5} height={25} rx={2.5} fill={color} />
        <text x={14} y={18} fill="#F4F6F3" fontFamily="var(--font-label)" fontWeight={700} fontSize={17} letterSpacing="0.05em">
          {player.shortName}
          <tspan fill={color} dx={7} fontSize={13}>
            {player.role === "drive" ? "D" : "R"}
          </tspan>
        </text>
      </g>
      {callout && (
        <g transform={`translate(${-calloutWidth / 2} -70)`}>
          <rect width={calloutWidth} height={28} rx={6} fill="var(--color-flare)" />
          <path d={`M${calloutWidth / 2 - 7} 28 L${calloutWidth / 2} 36 L${calloutWidth / 2 + 7} 28 Z`} fill="var(--color-flare)" />
          <text
            x={calloutWidth / 2}
            y={20}
            textAnchor="middle"
            fill="#101820"
            fontFamily="var(--font-display)"
            fontWeight={800}
            fontSize={15}
          >
            {callout}
          </text>
          <animateTransform attributeName="transform" type="translate" additive="sum" values="0 0;0 -4;0 0" dur="1.6s" repeatCount="indefinite" />
        </g>
      )}
    </g>
  );
}
