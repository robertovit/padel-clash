/**
 * Core game types. Everything the engine reads or writes is plain,
 * serialisable data so a match can later be saved, replayed or tested.
 */

/** `home` is always the player's team, `away` the rival team. */
export type TeamId = "home" | "away";

/** Depth zone on a team's own half of the court. */
export type CourtZone = "net" | "mid" | "baseline";

/** Padel court side: drive = forehand (right), reves = backhand (left). */
export type PlayerRole = "drive" | "reves";

/**
 * 1–5 skill ratings (3 = neutral). Each has exactly one job in rally
 * resolution – see `rules/rallyConfig.ts` and docs/GAMEPLAY_SYSTEMS.md.
 */
export interface PlayerAttributes {
  /** Finishing: attack-card bonus; rival smashes and drives. */
  power: number;
  /** Placement: position/tactic-card bonus; rival lobs. */
  control: number;
  /** Receiving from the back of the court. */
  defense: number;
  /** Receiving at the net (court coverage); rival volleys. */
  movement: number;
  /** How much fatigue the team carries before it costs pressure. */
  stamina: number;
  /** Composure on big points. */
  mental: number;
}

export type AttributeId = keyof PlayerAttributes;

export interface Player {
  id: string;
  name: string;
  shortName: string;
  role: PlayerRole;
  hand: "right" | "left";
  /** One-line playing style shown in tooltips and panels. */
  style: string;
  attributes: PlayerAttributes;
}

export interface Team {
  id: TeamId;
  name: string;
  /** Main team color used on court and in the HUD. */
  color: string;
  players: readonly [Player, Player];
}

// ---------------------------------------------------------------------------
// Cards
// ---------------------------------------------------------------------------

export type CardType = "attack" | "defense" | "position" | "tactic";

/** Per-rally/short-lived effects. Fatigue is a team meter instead (`MatchState.fatigue`). */
export type StatusId = "momentum" | "focus" | "exposed";

/** Which side an effect targets, relative to the card's owner. */
export type EffectTarget = "self" | "rival";

/** All set conditions must hold when the card is played (read from the board at that moment). */
export interface EffectCondition {
  /** Effect only applies while the owner stands in this zone. */
  selfAt?: CourtZone;
  /** …while the rivals stand in this zone. */
  rivalAt?: CourtZone;
  /** …once your Guard this rally is at least this high (cards played before this one). */
  guardAtLeast?: number;
}

/**
 * A card's role in a deck – the plan it serves, independent of its type (which drives attributes and rival reads).
 * net: pressure from the net · glass: defend, then counter · read: answers to the rivals' shot ·
 * tempo: energy, Focus, fatigue, cards · power: raw pressure.
 */
export type CardRole = "net" | "glass" | "read" | "tempo" | "power";

/** What an answer effect reacts to: specific rival shots, or "switch" = any shot other than the shown plan. */
export type AnswerTarget = RivalShotKind | "switch";

export type CardEffect =
  | { kind: "pressure"; amount: number; condition?: EffectCondition }
  | { kind: "guard"; amount: number; condition?: EffectCondition }
  /** `temporary` energy only lasts this rally and is never banked. */
  | { kind: "energy"; amount: number; temporary?: boolean }
  /**
   * Counterplay: applied at resolution, and only if the rivals' actual shot matches `vs`.
   * The card is a read on the rival – it pays off when the read is right.
   */
  | { kind: "answer"; vs: readonly AnswerTarget[]; pressure?: number; guard?: number }
  /** Your partner takes the incoming ball instead (calling "¡Mía!"). */
  | { kind: "switchReceiver" }
  | { kind: "fatigue"; target: EffectTarget; amount: number }
  | { kind: "draw"; amount: number }
  | { kind: "move"; target: EffectTarget; zone: CourtZone }
  | { kind: "status"; target: EffectTarget; status: StatusId; stacks: number };

export interface CardDefinition {
  id: string;
  name: string;
  type: CardType;
  role: CardRole;
  cost: number;
  /** Rules text shown on the card. Keep in sync with `effects`. */
  description: string;
  flavor?: string;
  effects: readonly CardEffect[];
}

/** A concrete copy of a card in a deck. */
export interface CardInstance {
  uid: string;
  def: CardDefinition;
}

export interface DeckState {
  draw: CardInstance[];
  hand: CardInstance[];
  discard: CardInstance[];
}

// ---------------------------------------------------------------------------
// Status effects
// ---------------------------------------------------------------------------

export interface StatusEffect {
  id: StatusId;
  stacks: number;
}

export interface StatusDefinition {
  id: StatusId;
  name: string;
  polarity: "buff" | "debuff";
  description: string;
}

// ---------------------------------------------------------------------------
// Opponents
// ---------------------------------------------------------------------------

/** 0..1 weights describing how a rival team likes to play. */
export interface OpponentTendencies {
  aggression: number;
  netControl: number;
  lobbing: number;
  consistency: number;
}

export type RivalShotKind = "smash" | "lob" | "volley" | "drive";

export interface RivalMove {
  id: string;
  name: string;
  kind: RivalShotKind;
  /** Base threat of the shot before guard and variance. */
  pressure: number;
  /** Where the rivals stand while playing it. */
  zone: CourtZone;
  /** Where the ball lands on the player's half. */
  target: CourtZone;
  /** Tendency that makes this move more likely. */
  weight: keyof OpponentTendencies;
  description: string;
}

/**
 * How a rival team reacts to the situation (see `systems/rivalAI.ts`).
 * Controller, risk taker and balanced archetypes are planned.
 */
export type OpponentArchetype = "aggressor" | "defender" | "controller";

/** A habit the rivals can read from what the player visibly did in earlier rallies. */
export type HabitId = "net" | "attack" | "guard";

/**
 * What the player has visibly done this match, counted at End Rally: came to
 * the net on a rally they did not serve, two or more attack cards, any Guard.
 * Read by the Controller.
 */
export interface PlayHabits {
  rallies: number;
  /** Rallies the rivals served (the only ones where being at the net is a choice). */
  receiving: number;
  net: number;
  attack: number;
  guard: number;
}

export interface OpponentProfile {
  /** Stable id used by tournament data (e.g. "tide-breakers"). */
  id: string;
  team: Team;
  archetype: OpponentArchetype;
  tendencies: OpponentTendencies;
  moves: readonly RivalMove[];
  scouting: readonly string[];
}

/** What the rivals plan (or, after resolution, actually played). */
export interface RivalIntent {
  move: RivalMove;
  hitter: PlayerRole;
  /** Why they picked this shot, in plain language (empty = just their habit). */
  reasons: string[];
}

// ---------------------------------------------------------------------------
// Scoring
// ---------------------------------------------------------------------------

export type PerTeam<T> = Record<TeamId, T>;

export interface MatchFormat {
  setsToWin: number;
  gamesPerSet: number;
  /** Deciding point at deuce (punto de oro) instead of advantage. */
  goldenPoint: boolean;
  tiebreakTo: number;
}

/** How big a match is; bigger rounds may use a longer format. */
export type RoundKind = "regular" | "rival" | "semifinal" | "final";

export interface TournamentRound {
  id: string;
  /** Shown in the HUD and the hub, e.g. "Quarterfinal". */
  name: string;
  kind: RoundKind;
  /** The opponent; with a `pool`, the fallback when the pool is exhausted. */
  opponentId: string;
  /** Drawn per run: the opponent is picked from these ids (seeded), never one already met in the run. */
  pool?: readonly string[];
  /** The player's first tournament meets this opponent here instead of a drawn one (a gentler start). */
  debutOpponentId?: string;
  /** Overrides the tournament's format for this round (content, not rules). */
  format?: MatchFormat;
  /** Rivals in form: threat added to every shot they play in this round (deeper rounds are harder). */
  form?: number;
}

/** A tournament as content: its info plus the rounds a run plays in order. */
export interface TournamentDef {
  info: TournamentInfo;
  rounds: readonly TournamentRound[];
}

export interface ScoreState {
  /** Raw points in the current game (0,1,2,3… → 0,15,30,40). */
  points: PerTeam<number>;
  games: PerTeam<number>;
  sets: PerTeam<number>;
  /** Final game scores of finished sets, for the scoreboard. */
  setHistory: PerTeam<number>[];
  tiebreak: boolean;
  server: TeamId;
  winner: TeamId | null;
}

// ---------------------------------------------------------------------------
// Match & rally
// ---------------------------------------------------------------------------

export interface TournamentInfo {
  id: string;
  name: string;
  tier: string;
  round: string;
  venue: string;
  format: MatchFormat;
}

/** One labelled contribution to a team's rally total, with the reason in plain language. */
export interface RallyFactor {
  team: TeamId;
  label: string;
  amount: number;
  /** Clause used in the outcome explanation, e.g. "you controlled the net". */
  reason: string;
}

export interface RallyBreakdown {
  /** Card pressure (home) or shot threat (away). */
  pressure: number;
  /** Sum of all modifiers for this side. */
  bonuses: number;
  /** Seeded random roll, 0..varianceMax. */
  variance: number;
  total: number;
}

export interface RallyResult {
  rally: number;
  winner: TeamId;
  home: RallyBreakdown;
  away: RallyBreakdown;
  /** Every contribution, including the base pressure and threat. */
  factors: RallyFactor[];
  /** True when the random rolls flipped the result. */
  decidedByLuck: boolean;
  /** The rivals' plan vs. what they actually played. */
  response: RivalResponse;
  /** The main cause of the result in one line (bounce, read, commitment …). */
  cause: RallyCause;
  /** Short banner line. */
  summary: string;
  /** Why the point was won, built from the factors. */
  explanation: string;
}

/**
 * Why the point went the way it did, classified from the actual resolution:
 * - `bounce`: the rolls flipped the result
 * - `read`: the rivals switched, and the player's commitment would have beaten their plan with the same rolls
 * - `answered`: a card's answer effect paid off (wins)
 * - `commitment`: the committed cards decided it (won or not enough)
 * - `saved`: no card was played (a deliberate save is not a mistake)
 */
export type RallyCauseKind = "bounce" | "read" | "answered" | "commitment" | "saved";

export interface RallyCause {
  kind: RallyCauseKind;
  text: string;
}

/** How the rivals answered the player's commitment. */
export interface RivalResponse {
  plan: RivalShotKind;
  planName: string;
  actual: RivalShotKind;
  actualName: string;
  hitter: PlayerRole;
  switched: boolean;
  /** Probability this response had when it was drawn. */
  probability: number;
  /** The tendencies that pushed them toward it. */
  reads: string[];
}

/** planning: home plays cards · resolved: outcome is shown, waiting for the next rally. */
export type RallyPhase = "planning" | "resolved";

export type CalloutTone = "lime" | "teal" | "flare";

/** A short "+3 Pressure"-style note about a card's effect. */
export interface RallyCallout {
  text: string;
  tone: CalloutTone;
  /** Which team the note is about (where it floats on court). */
  anchor: TeamId;
}

export interface RallyEvent {
  id: number;
  kind: "start" | "card" | "resolve";
  team: TeamId;
  text: string;
  callouts?: RallyCallout[];
}

export type StakesLevel = "normal" | "game" | "set" | "match";

/** What the next point is worth. Big points (level ≠ normal) raise the stakes. */
export interface PointStakes {
  level: StakesLevel;
  /** "Game point", "Break point", "Golden point", "Set point", "Match point" or null. */
  label: string | null;
  /** Teams that would win something by winning this point. */
  teams: TeamId[];
}

export interface RallyState {
  number: number;
  /** Worth of this point, fixed when the rally starts. */
  stakes: PointStakes;
  phase: RallyPhase;
  /** Team that may act now; null once the rally is resolved. */
  turn: TeamId | null;
  /** Home pressure built by cards this rally. */
  pressure: number;
  /** Home guard reducing the rival threat this rally. */
  guard: number;
  /** Base threat of the rival shot this rally. */
  threat: number;
  positions: PerTeam<CourtZone>;
  /** The rivals' shown plan for this rally (never changes after the rally starts). */
  plan: RivalIntent;
  /** The shot being evaluated: the plan while planning, the actual response once resolved. */
  intent: RivalIntent;
  /** Home player who has to deal with the rival shot (cross-court from the hitter). */
  receiver: PlayerRole;
  /** ¡Mía!: the partner takes the ball instead of the cross-court player. */
  receiverSwapped: boolean;
  played: CardInstance[];
  log: RallyEvent[];
  outcome: RallyResult | null;
}

export interface EnergyState {
  current: number;
  /** Energy granted this rally (base minus fatigue), excluding banked energy. */
  max: number;
  /** Unspent energy carried over from the previous rally. */
  banked: number;
  /** Temporary energy gained this rally (Second Wind); never banked. */
  borrowed: number;
}

export interface MatchState {
  /** Current RNG state; every random roll advances it. */
  rngState: number;
  tournament: TournamentInfo;
  home: Team;
  opponent: OpponentProfile;
  score: ScoreState;
  rally: RallyState;
  energy: EnergyState;
  /** Team fatigue meters: cost energy next rally and pressure when high. */
  fatigue: PerTeam<number>;
  deck: DeckState;
  statuses: PerTeam<StatusEffect[]>;
  history: RallyResult[];
  /** The player's visible habits this match (rivals in the Controller archetype read them). */
  habits: PlayHabits;
}
