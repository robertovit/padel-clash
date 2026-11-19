import { create } from "zustand";

/** Player settings, kept in this browser only (a per-viewer convenience, never game state). */
export type ReplaySpeed = "normal" | "fast";
/** full: the rally is staged beat by beat (docs/RALLY_PRESENTATION.md) · quick: the short ball-flight replay. */
export type RallyPlayback = "full" | "quick";

export interface Settings {
  sound: boolean;
  /** 0..1 */
  volume: number;
  speed: ReplaySpeed;
  playback: RallyPlayback;
}

export const DEFAULT_SETTINGS: Settings = { sound: true, volume: 0.6, speed: "normal", playback: "full" };
const KEY = "padel-clash:settings";

/** Parse stored settings; anything missing or invalid falls back to the default. */
export function parseSettings(raw: string | null): Settings {
  if (!raw) return DEFAULT_SETTINGS;
  try {
    const data = JSON.parse(raw) as Partial<Record<keyof Settings, unknown>>;
    return {
      sound: typeof data.sound === "boolean" ? data.sound : DEFAULT_SETTINGS.sound,
      volume: typeof data.volume === "number" && data.volume >= 0 && data.volume <= 1 ? data.volume : DEFAULT_SETTINGS.volume,
      speed: data.speed === "fast" || data.speed === "normal" ? data.speed : DEFAULT_SETTINGS.speed,
      playback: data.playback === "full" || data.playback === "quick" ? data.playback : DEFAULT_SETTINGS.playback,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function load(): Settings {
  try {
    return parseSettings(typeof localStorage !== "undefined" ? localStorage.getItem(KEY) : null);
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function save(settings: Settings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Private windows or blocked storage: settings just don't persist.
  }
}

export interface SettingsStore extends Settings {
  /** Settings / shortcuts panel open. */
  open: boolean;
  setOpen: (open: boolean) => void;
  update: (patch: Partial<Settings>) => void;
}

export const useSettingsStore = create<SettingsStore>()((set, get) => ({
  ...load(),
  open: false,
  setOpen: (open) => set({ open }),
  update: (patch) => {
    set(patch);
    const { sound, volume, speed, playback } = get();
    save({ sound, volume, speed, playback });
  },
}));
