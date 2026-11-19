import { useState } from "react";
import { useCareerStore } from "@/store/careerStore";
import { useCoachStore } from "@/store/coachStore";
import { useSettingsStore } from "@/store/settingsStore";
import { FEEDBACK_QUESTIONS, buildRunReport, type Feedback } from "@/playtest/report";
import { sendReport, type SaveOutcome } from "@/playtest/save";

const OUTCOME: Record<SaveOutcome, string> = {
  stored: "Sent. Thank you – the report is saved with the game.",
  saved: "Saved as a file. Send it to whoever asked you to playtest.",
  declined: "Not saved. Press Send again when you're ready.",
  failed: "Couldn't save the report. Try again.",
};

/**
 * Playtest report (docs/PLAYTEST.md): a few questions and one Send that bundles
 * the answers with this run's logs. Shown on the hub once a match is played.
 */
export function PlaytestPanel() {
  const def = useCareerStore((s) => s.def);
  const career = useCareerStore((s) => s.career);
  const matches = useCareerStore((s) => s.runMatches);
  const startedAt = useCareerStore((s) => s.runStartedAt);
  const [answers, setAnswers] = useState<Feedback>({});
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<SaveOutcome | null>(null);
  if (matches.length === 0) return null;

  const send = async () => {
    setBusy(true);
    const coach = useCoachStore.getState();
    const settings = useSettingsStore.getState();
    const id = `${career.seed}-${matches.length}-${Date.now().toString(36)}`;
    const report = buildRunReport({
      id,
      def,
      career,
      matches,
      startedAt,
      now: Date.now(),
      coach: { enabled: coach.enabled, seen: coach.seen },
      settings: { playback: settings.playback, speed: settings.speed },
      feedback: answers,
    });
    setOutcome(await sendReport(id, report));
    setBusy(false);
  };

  return (
    <details className="panel p-4" aria-label="Playtest report" open={career.status !== "playing"}>
      <summary className="label cursor-pointer">Playtest report · {matches.length} match{matches.length === 1 ? "" : "es"} logged</summary>
      <p className="mt-2 max-w-[65ch] text-sm text-fog">
        Testing the game for us? Answer what you can in your own words, then send. The report holds your answers, the
        matches of this run and the map stops you took – no personal data.
      </p>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        {FEEDBACK_QUESTIONS.map((q) => (
          <label key={q.id} className="flex min-w-0 flex-col gap-1 text-sm">
            <span className="text-chalk/90">{q.text}</span>
            <textarea
              id={`playtest-${q.id}`}
              rows={2}
              value={answers[q.id] ?? ""}
              onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
              className="rounded-md bg-night/60 px-2 py-1.5 text-sm text-chalk ring-1 ring-chalk/15 focus:ring-2 focus:ring-lime focus:outline-none"
            />
          </label>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => void send()}
          disabled={busy}
          className="rounded-lg bg-lime px-4 py-2.5 font-display text-sm font-black tracking-tight text-night uppercase disabled:opacity-50"
        >
          {busy ? "Sending…" : "Send playtest report"}
        </button>
        {outcome && (
          <p role="status" className={`text-sm ${outcome === "stored" || outcome === "saved" ? "text-teal" : "text-flare"}`}>
            {OUTCOME[outcome]}
          </p>
        )}
      </div>
    </details>
  );
}
