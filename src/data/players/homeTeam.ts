import type { Team } from "@/types/game";
import { MARCO_VELEZ, SOFIA_REYES } from "./roster";

/** Current home pair: Reyes on the drive side, Velez on the backhand. */
export const HOME_TEAM: Team = {
  id: "home",
  name: "Lime Rockets",
  color: "#B8F34A",
  players: [SOFIA_REYES, MARCO_VELEZ],
};
