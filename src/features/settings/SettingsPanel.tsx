import { useEffect, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useCoachStore } from "@/store/coachStore";
import { useSettingsStore, type RallyPlayback, type ReplaySpeed } from "@/store/settingsStore";
import { sfx } from "@/audio/sfx";
import { snappy } from "@/animation/motion";

const SHORTCUTS: [string, string][] = [
  ["1 – 5", "Select a card"],
  ["Enter / Space", "Play the selected card"],
  ["E", "End the rally"],
  ["Space / Esc / click", "Skip the rally playback"],
  ["Enter / E", "Next rally (after the result)"],
  ["Esc", "Clear the selection / close this panel"],
  ["?", "Settings and shortcuts"],
];

/** Gear button that opens the settings panel; place it wherever the screen has room. */
export function SettingsButton({ className = "" }: { className?: string }) {
  const setOpen = useSettingsStore((s) => s.setOpen);
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      aria-label="Settings and shortcuts"
      title="Settings and shortcuts (?)"
      className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-night/80 text-fog ring-1 ring-chalk/10 transition hover:text-chalk ${className}`}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
        <circle cx="12" cy="12" r="3.2" />
        <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" strokeLinecap="round" />
      </svg>
    </button>
  );
}

/** "?" toggles the panel anywhere in the app; Esc closes it. */
export function useSettingsHotkey() {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, [contenteditable]")) return;
      const { open, setOpen } = useSettingsStore.getState();
      if (event.key === "?") {
        event.preventDefault();
        setOpen(!open);
      } else if (event.key === "Escape" && open) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

/** Sound, volume, replay speed and the keyboard shortcuts. Settings stay in this browser. */
export function SettingsPanel() {
  const open = useSettingsStore((s) => s.open);
  const setOpen = useSettingsStore((s) => s.setOpen);
  const sound = useSettingsStore((s) => s.sound);
  const volume = useSettingsStore((s) => s.volume);
  const speed = useSettingsStore((s) => s.speed);
  const playback = useSettingsStore((s) => s.playback);
  const coachOn = useCoachStore((s) => s.enabled);
  const setCoach = useCoachStore((s) => s.setEnabled);
  const resetCoach = useCoachStore((s) => s.reset);
  const update = useSettingsStore((s) => s.update);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[60] grid place-items-center bg-night/70 p-4 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setOpen(false)}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Settings"
            className="panel max-h-[92dvh] w-full max-w-sm overflow-y-auto p-5"
            initial={{ scale: 0.92, y: 16 }}
            animate={{ scale: 1, y: 0, transition: snappy }}
            exit={{ scale: 0.95, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-xl font-bold tracking-tight">Settings</h2>
              <button type="button" onClick={() => setOpen(false)} className="font-label text-sm text-fog uppercase hover:text-chalk" autoFocus>
                Close
              </button>
            </div>

            <Row label="Sound">
              <Toggle
                pressed={sound}
                onChange={(on) => {
                  update({ sound: on });
                  if (on) sfx.click();
                }}
                label="Sound"
              />
            </Row>
            <Row label="Volume">
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(volume * 100)}
                disabled={!sound}
                onChange={(e) => update({ volume: Number(e.target.value) / 100 })}
                onPointerUp={() => sfx.hit()}
                aria-label="Volume"
                className="w-36 accent-lime disabled:opacity-40"
              />
            </Row>
            <Row label="Coach notes">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  role="switch"
                  aria-checked={coachOn}
                  aria-label="Coach notes"
                  onClick={() => setCoach(!coachOn)}
                  className={`rounded-md px-3 py-1.5 font-label text-xs font-bold tracking-wider uppercase ring-1 ring-chalk/15 ${coachOn ? "bg-chalk text-night" : "text-fog"}`}
                >
                  {coachOn ? "On" : "Off"}
                </button>
                <button type="button" onClick={resetCoach} className="font-label text-xs text-fog underline hover:text-chalk">
                  Show all again
                </button>
              </div>
            </Row>
            <Row label="Rally playback">
              <div className="flex overflow-hidden rounded-md ring-1 ring-chalk/15" role="group" aria-label="Rally playback">
                {(["full", "quick"] as RallyPlayback[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    aria-pressed={playback === p}
                    onClick={() => update({ playback: p })}
                    className={`px-3 py-1.5 font-label text-xs font-bold tracking-wider uppercase ${playback === p ? "bg-chalk text-night" : "text-fog hover:text-chalk"}`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </Row>
            <Row label="Rally replay">
              <div className="flex overflow-hidden rounded-md ring-1 ring-chalk/15" role="group" aria-label="Rally replay speed">
                {(["normal", "fast"] as ReplaySpeed[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={speed === s}
                    onClick={() => update({ speed: s })}
                    className={`px-3 py-1.5 font-label text-xs font-bold tracking-wider uppercase ${speed === s ? "bg-chalk text-night" : "text-fog hover:text-chalk"}`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </Row>

            <h3 className="label mt-5 mb-2 text-[0.62rem]">Keyboard</h3>
            <dl className="space-y-1.5 text-sm">
              {SHORTCUTS.map(([keys, what]) => (
                <div key={keys} className="flex gap-3">
                  <dt className="w-28 shrink-0">
                    <kbd className="rounded bg-night px-1.5 py-0.5 font-label text-xs text-chalk ring-1 ring-chalk/15">{keys}</kbd>
                  </dt>
                  <dd className="text-chalk/85">{what}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-xs text-fog">Settings are saved in this browser.</p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-4 border-b border-chalk/8 py-2">
      <span className="text-sm text-chalk">{label}</span>
      {children}
    </div>
  );
}

function Toggle({ pressed, onChange, label }: { pressed: boolean; onChange: (on: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={pressed}
      aria-label={label}
      onClick={() => onChange(!pressed)}
      className={`relative h-6 w-11 rounded-full transition-colors ${pressed ? "bg-lime" : "bg-night ring-1 ring-chalk/20"}`}
    >
      <span
        aria-hidden
        className={`absolute top-0.5 left-0 h-5 w-5 rounded-full shadow transition-transform ${pressed ? "translate-x-[1.375rem] bg-night" : "translate-x-0.5 bg-chalk"}`}
      />
    </button>
  );
}
