// Public game API used by the store and UI.
export { createMatch, playCard, canPlayCard, endRally, canEndRally, nextRally, canStartNextRally } from "./engine/match";
export type { PlayCheck, RallyOutcome, NewMatchOptions } from "./engine/match";
export { previewPlay, searchBestPlay, bestReachableChance, expectedWinChance } from "./engine/forecast";
export { tacticalOutlook, outlookBand, likelihoodOf, coverageOf } from "./systems/outlook";
export type { Outlook, OutlookBand, ResponseRow, Likelihood, Coverage } from "./systems/outlook";
export { responseDistribution, responseSignals, withRivalShot, drawResponse } from "./systems/rivalResponse";
export type { ResponseOption } from "./systems/rivalResponse";
export { RESPONSE_CONFIG } from "./rules/responseConfig";
export type { ResponseConfig } from "./rules/responseConfig";
export type { PlaySearch } from "./engine/forecast";
export { previewRally, rallyModifiers, resolveRally, explainOutcome, totalsWithRolls, VARIANCE_MAX } from "./systems/resolution";
export type { RallyPreview, RallyModifier } from "./systems/resolution";
export { describeSituation, savingHint, enoughHint, HOPELESS, SAVE_GAIN, ENERGY_WORTH, SAVE_TIP, SAVE_TIP_DRAW } from "./systems/situation";
export type { RallySituation, TipKind } from "./systems/situation";
export { answerHints } from "./systems/cardHints";
export { rallyCause } from "./systems/outcomeCause";
export { describePlay } from "./systems/feedback";
export type { PlayFeedback, FeedbackTone } from "./systems/feedback";
export { formatPoints, isGamePoint, pointStakes } from "./rules/scoring";
export { effectiveCost, energyForRally, bankedEnergy, carriedEnergy, nextRallyEnergy, BASE_ENERGY, ENERGY_BANK_MAX } from "./rules/energy";
export { getStacks } from "./rules/statuses";
export { habitsOf, recordHabits, HABIT_WORDS, HABIT_MIN_RALLIES, HABIT_SHARE } from "./rules/habits";
export { RALLY_CONFIG } from "./rules/rallyConfig";
export type { RallyConfig, Matchup } from "./rules/rallyConfig";
export {
  chooseStop,
  createCareer,
  currentRound,
  drawOpponents,
  generateMap,
  opponentIdOf,
  inForm,
  matchSetup,
  nextRound,
  reachableLanes,
  recordResult,
  removable,
  resolveStop,
  rewardOptions,
  roundInfo,
  roundSeed,
  stopAt,
  trainable,
  MAP_COLUMNS,
  MAP_LANES,
  MIN_DECK,
  REWARD_OPTIONS,
} from "./career/career";
export type { CareerState, CareerStatus, MapLeg, MapStop, MatchSetup, PendingStop, RoundResult, StopKind, StopRecord } from "./career/career";
