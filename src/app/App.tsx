import { Suspense, lazy } from "react";
import { MotionConfig } from "framer-motion";
import { MatchScreen } from "@/features/match/MatchScreen";
import { TournamentHub } from "@/features/career/TournamentHub";
import { useCareerStore } from "@/store/careerStore";
import { SettingsPanel, useSettingsHotkey } from "@/features/settings/SettingsPanel";
import { useSoundEffects } from "@/audio/useSoundEffects";
import { PlayFx } from "@/features/cards/PlayFx";
import { CoachNote } from "@/features/coach/CoachNote";
import { Intro } from "@/features/intro/Intro";
import { selectIntroVisible, useCoachStore } from "@/store/coachStore";
import { HOME_TEAM } from "@/data/players/homeTeam";

/** Developer inspector: only loaded (separate chunk) when the URL has `?dev`. */
const DevPanel = lazy(() => import("@/features/dev/DevPanel"));
const devMode = typeof window !== "undefined" && new URLSearchParams(window.location.search).has("dev");

/** App shell: the tournament hub or a match. A `?seed=` URL is a quick match without the career. */
export function App() {
  const screen = useCareerStore((s) => s.screen);
  const tournament = useCareerStore((s) => s.def.info.name);
  const introVisible = useCoachStore(selectIntroVisible) && screen === "hub";
  const introAgain = useCoachStore((s) => s.introOpen);
  const closeIntro = useCoachStore((s) => s.closeIntro);
  useSoundEffects();
  useSettingsHotkey();
  return (
    <MotionConfig reducedMotion="user">
      <SettingsPanel />
      {introVisible ? (
        <Intro onStart={closeIntro} again={introAgain} team={HOME_TEAM.name} tournament={tournament} />
      ) : screen === "hub" ? (
        <TournamentHub />
      ) : (
        <MatchScreen />
      )}
      {screen === "match" && <PlayFx />}
      {!introVisible && <CoachNote />}
      {devMode && screen === "match" && (
        <Suspense fallback={null}>
          <DevPanel />
        </Suspense>
      )}
    </MotionConfig>
  );
}
