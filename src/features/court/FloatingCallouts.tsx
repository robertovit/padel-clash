import type { MatchState, TeamId } from "@/types/game";
import type { FeedbackTone, PlayFeedback } from "@/game";
import { project } from "./projection";
import { playerSpot } from "./courtLayout";

const TONES: Record<FeedbackTone, string> = {
  lime: "var(--color-lime)",
  teal: "var(--color-teal)",
  flare: "var(--color-flare)",
};

/** "+3 Pressure"-style text that pops above a team when a card is played. */
export function FloatingCallouts({ match, items }: { match: MatchState; items: PlayFeedback[] }) {
  const anchors = (["home", "away"] as const).map((team: TeamId) => {
    const zone = match.rally.positions[team];
    const a = playerSpot(team, "drive", zone);
    const b = playerSpot(team, "reves", zone);
    return { team, point: project({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: team === "home" ? 1.5 : 3.2 }) };
  });

  return (
    <g aria-hidden pointerEvents="none">
      {anchors.map(({ team, point }) =>
        items
          .filter((item) => item.anchor === team)
          .map((item, i) => (
            <g key={`${team}-${i}`} transform={`translate(${point.x} ${point.y - i * 30})`}>
              <text
                className="float-callout"
                style={{ animationDelay: `${i * 120}ms` }}
                textAnchor="middle"
                fontFamily="var(--font-display)"
                fontWeight={800}
                fontSize={22}
                fill={TONES[item.tone]}
                stroke="#101820"
                strokeWidth={6}
                paintOrder="stroke"
                strokeLinejoin="round"
              >
                {item.text.toUpperCase()}
              </text>
            </g>
          )),
      )}
    </g>
  );
}
