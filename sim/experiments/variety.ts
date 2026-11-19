/**
 * Run variety milestone: does the Controller (Brisa Norte) actually read
 * habits, and how do the drawn opponents change a run? Production engine only.
 *
 *   npm run sim:audit -- --parts variety
 */
import type { HabitId } from "@/types/game";
import { OPPONENTS_BY_ID } from "@/data/opponents/rivals";
import { BIG_MATCH_FORMAT, REGULAR_FORMAT } from "@/data/tournaments/tournaments";
import { SAVER_V2, UI_GREEDY_V2_TAGS } from "./feedback";
import { PLAN_FOLLOWER, READER } from "../strategies";
import { CURRENT_MODEL } from "../models";
import { runMatch, type RallyRecord } from "../runner";

const pad = (s: string, n: number) => s.padEnd(n);
const pct = (x: number | null) => (x === null ? "  – " : `${Math.round(x * 100)} %`.padStart(4));
const HABITS: HabitId[] = ["net", "attack", "guard"];

/** How often habits are established, and what the rivals play when they are. */
export function variety(matches: number, seed: number) {
  console.log(`\n── Habits: how often each is established at rally start, and the rival response mix (${matches} matches, 1 set to 4)`);
  console.log(`${pad("Profile", 24)}${pad("Opponent", 15)}${pad("Match", 7)}${pad("Any habit", 11)}${HABITS.map((h) => pad(h, 8)).join("")}${pad("Lob | net habit", 17)}${pad("Lob | none", 12)}${pad("Net shots | guard", 19)}Net shots | none`);
  for (const profile of [PLAN_FOLLOWER, READER]) {
    for (const id of ["tide-breakers", "stone-wall", "brisa-norte"]) {
      const opp = OPPONENTS_BY_ID[id]!;
      const rallies: RallyRecord[] = [];
      let won = 0;
      for (let i = 0; i < matches; i++) {
        const r = runMatch(profile, opp, seed + i, CURRENT_MODEL, BIG_MATCH_FORMAT);
        rallies.push(...r.rallies);
        if (r.won) won++;
      }
      const share = (xs: RallyRecord[], f: (r: RallyRecord) => boolean) => (xs.length >= 20 ? xs.filter(f).length / xs.length : null);
      const actual = (r: RallyRecord) => r.response?.actual;
      const withHabit = (h: HabitId) => rallies.filter((r) => r.habits.includes(h));
      const none = rallies.filter((r) => r.habits.length === 0);
      console.log(
        `${pad(profile.label, 24)}${pad(opp.team.name, 15)}${pad(pct(won / matches), 7)}${pad(pct(share(rallies, (r) => r.habits.length > 0)), 11)}${HABITS.map((h) => pad(pct(share(rallies, (r) => r.habits.includes(h))), 8)).join("")}${pad(pct(share(withHabit("net"), (r) => actual(r) === "lob")), 17)}${pad(pct(share(none, (r) => actual(r) === "lob")), 12)}${pad(pct(share(withHabit("guard"), (r) => actual(r) === "smash" || actual(r) === "volley")), 19)}${pct(share(none, (r) => actual(r) === "smash" || actual(r) === "volley"))}`,
      );
    }
  }
  console.log("Habits count once a signal shows in at least half the rallies (after 3). Only the Controller (Brisa Norte) reacts to them; the other rows are the control.");
}

/** The quarterfinal (1 set to 3, no form) against each field team: who gets through? */
export function quarterfinals(matches: number, seed: number) {
  console.log(`\n── Quarterfinal win rate, 1 set to 3, starter deck (${matches} matches)`);
  const ids = ["tide-breakers", "brisa-norte", "stone-wall"];
  console.log(`${pad("Profile", 26)}${ids.map((id) => pad(OPPONENTS_BY_ID[id]!.team.name, 15)).join("")}`);
  for (const profile of [UI_GREEDY_V2_TAGS, SAVER_V2, PLAN_FOLLOWER, READER]) {
    const rates = ids.map((id) => {
      let w = 0;
      for (let i = 0; i < matches; i++) if (runMatch(profile, OPPONENTS_BY_ID[id]!, seed + i, CURRENT_MODEL, REGULAR_FORMAT).won) w++;
      return w / matches;
    });
    console.log(`${pad(profile.label, 26)}${rates.map((r) => pad(pct(r), 15)).join("")}`);
  }
}
