import { create } from "zustand";

/**
 * Coach notes (first-time lessons) and the first-tournament flag. Kept in this
 * browser only – a per-viewer convenience, like the settings. Storage can be
 * blocked: everything falls back to "nothing seen yet".
 */
export interface CoachState {
  enabled: boolean;
  /** Lesson ids already acknowledged. */
  seen: string[];
  /** Tournament runs finished in this browser (the first one gets a gentler draw). */
  runsFinished: number;
}

const KEY = "padel-clash:coach";
/** The intro screen is remembered like a lesson ("Show all again" brings it back). */
export const INTRO_ID = "intro";

/** The intro shows on the hub until it has been seen, and whenever it is reopened. */
export const selectIntroVisible = (s: Pick<CoachState, "seen"> & { introOpen: boolean }) => s.introOpen || !s.seen.includes(INTRO_ID);
export const DEFAULT_COACH: CoachState = { enabled: true, seen: [], runsFinished: 0 };

export function parseCoach(raw: string | null): CoachState {
  if (!raw) return DEFAULT_COACH;
  try {
    const d = JSON.parse(raw) as Partial<Record<keyof CoachState, unknown>>;
    return {
      enabled: typeof d.enabled === "boolean" ? d.enabled : DEFAULT_COACH.enabled,
      seen: Array.isArray(d.seen) ? d.seen.filter((x): x is string => typeof x === "string") : [],
      runsFinished: typeof d.runsFinished === "number" && d.runsFinished >= 0 ? Math.floor(d.runsFinished) : 0,
    };
  } catch {
    return DEFAULT_COACH;
  }
}

function load(): CoachState {
  try {
    return parseCoach(typeof localStorage !== "undefined" ? localStorage.getItem(KEY) : null);
  } catch {
    return DEFAULT_COACH;
  }
}

function save(s: CoachState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Blocked storage: lessons just show again next time.
  }
}

export interface CoachStore extends CoachState {
  /** "How to play" reopened from the hub (not saved). */
  introOpen: boolean;
  openIntro: () => void;
  /** Close the intro and remember it was seen. */
  closeIntro: () => void;
  markSeen: (id: string) => void;
  setEnabled: (enabled: boolean) => void;
  /** Show every lesson again. */
  reset: () => void;
  finishRun: () => void;
}

export const useCoachStore = create<CoachStore>()((set, get) => {
  const persist = (patch: Partial<CoachState>) => {
    set(patch);
    const { enabled, seen, runsFinished } = get();
    save({ enabled, seen, runsFinished });
  };
  return {
    ...load(),
    introOpen: false,
    openIntro: () => set({ introOpen: true }),
    closeIntro: () => {
      set({ introOpen: false });
      if (!get().seen.includes(INTRO_ID)) persist({ seen: [...get().seen, INTRO_ID] });
    },
    markSeen: (id) => {
      if (!get().seen.includes(id)) persist({ seen: [...get().seen, id] });
    },
    setEnabled: (enabled) => persist({ enabled }),
    reset: () => persist({ seen: [], enabled: true }),
    finishRun: () => persist({ runsFinished: get().runsFinished + 1 }),
  };
});
