import { useMatchHotkeys } from "@/hooks/useMatchHotkeys";
import { CourtStage } from "@/features/court/CourtStage";
import { CardHand } from "@/features/cards/CardHand";
import { TopHud } from "./TopHud";
import { TacticalPanel } from "./TacticalPanel";
import { ActionArea } from "./ActionArea";
import { MatchEndOverlay } from "./MatchEndOverlay";
import { CourtOverlays } from "@/features/court/CourtOverlays";

export function MatchScreen() {
  useMatchHotkeys();
  return (
    <div className="match-layout">
      <TopHud />
      <CourtStage />
      <CourtOverlays />
      <TacticalPanel />
      <div className="area-hand min-w-0">
        <CardHand />
      </div>
      <ActionArea />
      <MatchEndOverlay />
    </div>
  );
}
