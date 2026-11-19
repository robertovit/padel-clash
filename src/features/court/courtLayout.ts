import type { CourtZone, PlayerRole, RivalShotKind, TeamId } from "@/types/game";
import { v, type Vec3 } from "./projection";

/** Distance from the net for each zone, in metres. */
const ZONE_DEPTH: Record<CourtZone, number> = { net: 3.2, mid: 5.6, baseline: 8.4 };
const LANE = 2.4;

/**
 * World position of a player. Home faces the far wall, so its drive player
 * (right side) is at +x; the rivals face the camera, so theirs is at −x.
 */
export function playerSpot(team: TeamId, role: PlayerRole, zone: CourtZone): Vec3 {
  const lateral = role === "drive" ? LANE : -LANE;
  return team === "home" ? v(lateral, ZONE_DEPTH[zone]) : v(-lateral, -ZONE_DEPTH[zone]);
}

/** Where a rival shot lands on the home half, aimed between the home players. */
export function landingSpot(zone: CourtZone, hitter: PlayerRole): Vec3 {
  // Cross-court: a rival drive player hits toward the home drive lane.
  const x = hitter === "drive" ? 1.2 : -1.2;
  return v(x, ZONE_DEPTH[zone] + (zone === "baseline" ? 0.8 : 0));
}

export const SHOT_SHAPE: Record<RivalShotKind, { contactHeight: number; apex: number }> = {
  smash: { contactHeight: 2.9, apex: 0.3 },
  volley: { contactHeight: 1.1, apex: 0.35 },
  lob: { contactHeight: 0.9, apex: 4 },
  drive: { contactHeight: 1.0, apex: 1.1 },
};
