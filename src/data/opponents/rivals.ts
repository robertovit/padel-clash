import type { OpponentProfile } from "@/types/game";

export const TIDE_BREAKERS: OpponentProfile = {
  id: "tide-breakers",
  team: {
    id: "away",
    name: "Tide Breakers",
    color: "#FF925C",
    players: [
      {
        id: "lucia",
        name: "Lucía Ferro",
        shortName: "FERRO",
        role: "drive",
        hand: "right",
        style: "Relentless net rusher",
        attributes: { power: 3, control: 3, defense: 2, movement: 5, stamina: 4, mental: 3 },
      },
      {
        id: "kai",
        name: "Kai Halme",
        shortName: "HALME",
        role: "reves",
        hand: "right",
        style: "Heavy smash, impatient",
        attributes: { power: 5, control: 2, defense: 3, movement: 3, stamina: 3, mental: 2 },
      },
    ],
  },
  archetype: "aggressor",
  tendencies: {
    aggression: 0.75,
    netControl: 0.65,
    lobbing: 0.35,
    consistency: 0.45,
  },
  moves: [
    {
      id: "smash",
      name: "Overhead Smash",
      kind: "smash",
      pressure: 13,
      zone: "net",
      target: "mid",
      weight: "aggression",
      description: "Big overhead aimed through the middle.",
    },
    {
      id: "volley",
      name: "Net Volley",
      kind: "volley",
      pressure: 11,
      zone: "net",
      target: "net",
      weight: "netControl",
      description: "Quick hands at the net, short and sharp.",
    },
    {
      id: "lob",
      name: "Deep Lob",
      kind: "lob",
      pressure: 9,
      zone: "baseline",
      target: "baseline",
      weight: "lobbing",
      description: "Lifts the ball over a team that crowds the net.",
    },
    {
      id: "drive",
      name: "Baseline Drive",
      kind: "drive",
      pressure: 9,
      zone: "baseline",
      target: "baseline",
      weight: "consistency",
      description: "Flat, safe groundstroke into the back corner.",
    },
  ],
  scouting: [
    "Rush the net after every serve.",
    "Halme goes for the smash when he gets a high ball.",
    "Rarely lob — punish them from the net.",
  ],
};

export const STONE_WALL: OpponentProfile = {
  id: "stone-wall",
  team: {
    id: "away",
    name: "Stone Wall",
    color: "#FF925C",
    players: [
      {
        id: "nora",
        name: "Nora Lind",
        shortName: "LIND",
        role: "drive",
        hand: "left",
        style: "Endless lobs, never misses",
        attributes: { power: 2, control: 5, defense: 4, movement: 3, stamina: 5, mental: 4 },
      },
      {
        id: "iker",
        name: "Iker Sanz",
        shortName: "SANZ",
        role: "reves",
        hand: "right",
        style: "Lives at the back glass",
        attributes: { power: 3, control: 4, defense: 5, movement: 2, stamina: 4, mental: 3 },
      },
    ],
  },
  archetype: "defender",
  tendencies: {
    aggression: 0.3,
    netControl: 0.3,
    lobbing: 0.75,
    consistency: 0.8,
  },
  moves: [
    {
      id: "smash",
      name: "Counter Smash",
      kind: "smash",
      pressure: 9,
      zone: "net",
      target: "mid",
      weight: "aggression",
      description: "Rare, but they punish a short ball.",
    },
    {
      id: "volley",
      name: "Block Volley",
      kind: "volley",
      pressure: 8,
      zone: "net",
      target: "net",
      weight: "netControl",
      description: "Soft block that dies at your feet.",
    },
    {
      id: "lob",
      name: "Defensive Lob",
      kind: "lob",
      pressure: 10,
      zone: "baseline",
      target: "baseline",
      weight: "lobbing",
      description: "High and deep – pushes you back every time.",
    },
    {
      id: "drive",
      name: "Wall Exit",
      kind: "drive",
      pressure: 10,
      zone: "baseline",
      target: "baseline",
      weight: "consistency",
      description: "Patient return off the back glass.",
    },
  ],
  scouting: [
    "They live at the back – make them come forward.",
    "On big points they only play safe lobs and drives.",
    "If you build momentum they slow the game down with lobs.",
  ],
};

/**
 * Final boss of the Costa Lima Open: an Aggressor team a level above Tide Breakers –
 * one more threat on the drive, better nerves on big points (mental 4: composure),
 * more stamina and a stronger all-round drive player. Tuned so the final is the
 * hardest round of the run (BALANCING.md → career).
 */
export const FARO_KINGS: OpponentProfile = {
  id: "faro-kings",
  team: {
    id: "away",
    name: "Faro Kings",
    color: "#FF925C",
    players: [
      {
        id: "dario",
        name: "Darío Faro",
        shortName: "FARO",
        role: "drive",
        hand: "left",
        style: "Two-time champion, reads the net",
        attributes: { power: 4, control: 3, defense: 3, movement: 5, stamina: 4, mental: 4 },
      },
      {
        id: "mateo",
        name: "Mateo Faro",
        shortName: "MATEO",
        role: "reves",
        hand: "right",
        style: "Brutal smash, rarely misses on big points",
        attributes: { power: 5, control: 3, defense: 3, movement: 3, stamina: 4, mental: 4 },
      },
    ],
  },
  archetype: "aggressor",
  tendencies: {
    aggression: 0.75,
    netControl: 0.7,
    lobbing: 0.4,
    consistency: 0.55,
  },
  moves: [
    {
      id: "smash",
      name: "Champion's Smash",
      kind: "smash",
      pressure: 13,
      zone: "net",
      target: "mid",
      weight: "aggression",
      description: "Heavy overhead, out over the side wall when it can.",
    },
    {
      id: "volley",
      name: "Brothers' Volley",
      kind: "volley",
      pressure: 11,
      zone: "net",
      target: "net",
      weight: "netControl",
      description: "Both at the net, closing every angle.",
    },
    {
      id: "lob",
      name: "Disguised Lob",
      kind: "lob",
      pressure: 9,
      zone: "baseline",
      target: "baseline",
      weight: "lobbing",
      description: "Looks like a drive until it sails over you.",
    },
    {
      id: "drive",
      name: "Heavy Drive",
      kind: "drive",
      pressure: 10,
      zone: "baseline",
      target: "baseline",
      weight: "consistency",
      description: "Deep and heavy into the corner.",
    },
  ],
  scouting: [
    "Aggressors like Tide Breakers, but steadier from the back.",
    "On big points they raise their level – composure matters.",
    "Mateo Faro wants the smash; Darío covers the net.",
  ],
};

/**
 * Controller: no favourite shot. They watch what you did in earlier rallies
 * (net, two-card attacks, Guard) and plan against your habits.
 */
export const BRISA_NORTE: OpponentProfile = {
  id: "brisa-norte",
  team: {
    id: "away",
    name: "Brisa Norte",
    color: "#FF925C",
    players: [
      {
        id: "ines",
        name: "Inés Calvo",
        shortName: "CALVO",
        role: "drive",
        hand: "right",
        style: "Patient, takes notes between points",
        attributes: { power: 3, control: 5, defense: 4, movement: 3, stamina: 4, mental: 4 },
      },
      {
        id: "tomas",
        name: "Tomás Rey",
        shortName: "REY",
        role: "reves",
        hand: "left",
        style: "Changes pace whenever you settle",
        attributes: { power: 4, control: 3, defense: 3, movement: 4, stamina: 3, mental: 3 },
      },
    ],
  },
  archetype: "controller",
  tendencies: {
    aggression: 0.5,
    netControl: 0.5,
    lobbing: 0.5,
    consistency: 0.5,
  },
  moves: [
    {
      id: "smash",
      name: "Timed Smash",
      kind: "smash",
      pressure: 11,
      zone: "net",
      target: "mid",
      weight: "aggression",
      description: "Saved for the moment you leave the middle open.",
    },
    {
      id: "volley",
      name: "Angle Volley",
      kind: "volley",
      pressure: 10,
      zone: "net",
      target: "net",
      weight: "netControl",
      description: "Short and wide, away from where you stand.",
    },
    {
      id: "lob",
      name: "Read Lob",
      kind: "lob",
      pressure: 10,
      zone: "baseline",
      target: "baseline",
      weight: "lobbing",
      description: "Over the player who came in once too often.",
    },
    {
      id: "drive",
      name: "Change-up Drive",
      kind: "drive",
      pressure: 9,
      zone: "baseline",
      target: "baseline",
      weight: "consistency",
      description: "Pace off, then pace on – deep into the corner.",
    },
  ],
  scouting: [
    "No favourite shot – they play against your habits.",
    "Do the same thing three rallies running and they'll have an answer.",
    "Vary where you stand and how you commit to stay ahead of them.",
  ],
};

/** Opponents of a quick match (`?seed=` picks one) and of the balance guard. */
export const OPPONENTS: readonly OpponentProfile[] = [TIDE_BREAKERS, STONE_WALL];

/** Every opponent by id, for tournament data. */
export const OPPONENTS_BY_ID: Readonly<Record<string, OpponentProfile>> = Object.fromEntries(
  [TIDE_BREAKERS, STONE_WALL, BRISA_NORTE, FARO_KINGS].map((o) => [o.id, o]),
);
