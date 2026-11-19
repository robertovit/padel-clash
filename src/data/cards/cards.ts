import type { CardDefinition } from "@/types/game";

/**
 * Card library. Rules text (`description`) is written by hand and must match
 * the `effects` list – the engine only ever reads `effects`. The first ten are
 * the starter cards; the rest come only from rewards (`REWARD_POOL`).
 */
export const CARDS = {
  // ── Starter cards ───────────────────────────────────────────
  bandeja: {
    id: "bandeja",
    name: "Bandeja",
    type: "attack",
    role: "net",
    cost: 1,
    description: "+1 Pressure. Hold the net. Answers a lob: +4 Pressure.",
    flavor: "The overhead that keeps the net when they lob you.",
    effects: [
      { kind: "pressure", amount: 1 },
      { kind: "move", target: "self", zone: "net" },
      { kind: "answer", vs: ["lob"], pressure: 4 },
    ],
  },
  vibora: {
    id: "vibora",
    name: "Víbora",
    type: "attack",
    role: "power",
    cost: 2,
    description: "+4 Pressure. Rivals gain 1 Exposed.",
    flavor: "Sidespin that dies against the glass.",
    effects: [
      { kind: "pressure", amount: 4 },
      { kind: "status", target: "rival", status: "exposed", stacks: 1 },
    ],
  },
  porTres: {
    id: "porTres",
    name: "Por Tres",
    type: "attack",
    role: "power",
    cost: 3,
    description: "+8 Pressure. Gain 1 Fatigue.",
    flavor: "Flat smash, out over the side wall.",
    effects: [
      { kind: "pressure", amount: 8 },
      { kind: "fatigue", target: "self", amount: 1 },
    ],
  },
  poach: {
    id: "poach",
    name: "Poach",
    type: "attack",
    role: "net",
    cost: 2,
    description: "+3 Pressure. +3 more if you hold the net.",
    flavor: "Cut across. Steal the volley.",
    effects: [
      { kind: "pressure", amount: 3 },
      { kind: "pressure", amount: 3, condition: { selfAt: "net" } },
    ],
  },
  globo: {
    id: "globo",
    name: "Globo",
    type: "position",
    role: "net",
    cost: 1,
    description: "Push rivals to the baseline, they gain 1 Fatigue. Take the net. +1 Pressure.",
    flavor: "High, deep, patient.",
    effects: [
      { kind: "move", target: "rival", zone: "baseline" },
      { kind: "fatigue", target: "rival", amount: 1 },
      { kind: "move", target: "self", zone: "net" },
      { kind: "pressure", amount: 1 },
    ],
  },
  chiquita: {
    id: "chiquita",
    name: "Chiquita",
    type: "tactic",
    role: "read",
    cost: 1,
    description: "Rivals gain 1 Exposed. Answers a volley: +3 Pressure.",
    flavor: "Soft and low, right at the feet of net players.",
    effects: [
      { kind: "status", target: "rival", status: "exposed", stacks: 1 },
      { kind: "answer", vs: ["volley"], pressure: 3 },
    ],
  },
  wallRebound: {
    id: "wallRebound",
    name: "Off the Glass",
    type: "defense",
    role: "glass",
    cost: 1,
    description: "+1 Guard. Drop back to the baseline. Answers a smash or drive: +3 Guard.",
    flavor: "Let the wall take the pace out of their power.",
    effects: [
      { kind: "guard", amount: 1 },
      { kind: "move", target: "self", zone: "baseline" },
      { kind: "answer", vs: ["smash", "drive"], guard: 3 },
    ],
  },
  splitStep: {
    id: "splitStep",
    name: "Split Step",
    type: "defense",
    role: "read",
    cost: 1,
    description: "Draw 1 card. If the rivals switch from their plan: +3 Guard.",
    flavor: "Light feet, ready for whatever comes.",
    effects: [
      { kind: "draw", amount: 1 },
      { kind: "answer", vs: ["switch"], guard: 3 },
    ],
  },
  callIt: {
    id: "callIt",
    name: "¡Mía!",
    type: "tactic",
    role: "glass",
    cost: 1,
    description: "Your partner takes the ball instead. +1 Guard.",
    flavor: "Call it early. The right player, the right ball.",
    effects: [
      { kind: "switchReceiver" },
      { kind: "guard", amount: 1 },
    ],
  },
  secondWind: {
    id: "secondWind",
    name: "Second Wind",
    type: "tactic",
    role: "tempo",
    cost: 0,
    description: "Gain 2 Energy for this rally only (it can't be banked). Gain 1 Fatigue.",
    flavor: "Everything now. Pay for it later.",
    effects: [
      { kind: "energy", amount: 2, temporary: true },
      { kind: "fatigue", target: "self", amount: 1 },
    ],
  },
  // ── Glass: defend, then counter ──────────────────────────────
  bloqueo: {
    id: "bloqueo",
    name: "Bloqueo",
    type: "defense",
    role: "glass",
    cost: 1,
    description: "+2 Guard. Draw 1 card.",
    flavor: "Soft hands. The ball dies on the racket.",
    effects: [
      { kind: "guard", amount: 2 },
      { kind: "draw", amount: 1 },
    ],
  },
  bajada: {
    id: "bajada",
    name: "Bajada",
    type: "attack",
    role: "glass",
    cost: 2,
    description: "+2 Pressure. +3 more if you already have Guard.",
    flavor: "Let it come off the back glass, then hit down through it.",
    effects: [
      { kind: "pressure", amount: 2 },
      { kind: "pressure", amount: 3, condition: { guardAtLeast: 1 } },
    ],
  },
  contrapared: {
    id: "contrapared",
    name: "Contrapared",
    type: "defense",
    role: "glass",
    cost: 1,
    description: "+1 Guard. Answers a lob: +4 Guard.",
    flavor: "Into your own back wall – and back over them.",
    effects: [
      { kind: "guard", amount: 1 },
      { kind: "answer", vs: ["lob"], guard: 4 },
    ],
  },
  // ── Net: pressure from the front ─────────────────────────────
  remate: {
    id: "remate",
    name: "Remate",
    type: "attack",
    role: "net",
    cost: 2,
    description: "+3 Pressure. +3 more if the rivals are at the baseline.",
    flavor: "They are deep. Finish it.",
    effects: [
      { kind: "pressure", amount: 3 },
      { kind: "pressure", amount: 3, condition: { rivalAt: "baseline" } },
    ],
  },
  // ── Read: answers to the rivals' shot ────────────────────────
  dejada: {
    id: "dejada",
    name: "Dejada",
    type: "attack",
    role: "read",
    cost: 1,
    description: "+1 Pressure. Answers a drive: +4 Pressure.",
    flavor: "Drop it short while they wait deep.",
    effects: [
      { kind: "pressure", amount: 1 },
      { kind: "answer", vs: ["drive"], pressure: 4 },
    ],
  },
  transicion: {
    id: "transicion",
    name: "Transición",
    type: "position",
    role: "read",
    cost: 1,
    description: "Move to mid court, where the lob can't beat you. +1 Guard.",
    flavor: "Not in, not out. Ready for both.",
    effects: [
      { kind: "move", target: "self", zone: "mid" },
      { kind: "guard", amount: 1 },
    ],
  },
  // ── Tempo: energy, Focus, fatigue, cards ─────────────────────
  timeout: {
    id: "timeout",
    name: "Timeout",
    type: "tactic",
    role: "tempo",
    cost: 2,
    description: "Gain 2 Focus: your next card costs up to 2 less – best saved for a later rally.",
    flavor: "Thirty seconds. Breathe. Plan.",
    effects: [{ kind: "status", target: "self", status: "focus", stacks: 2 }],
  },
  respiro: {
    id: "respiro",
    name: "Respiro",
    type: "tactic",
    role: "tempo",
    cost: 0,
    description: "Recover 2 Fatigue.",
    flavor: "Towel, water, reset.",
    effects: [{ kind: "fatigue", target: "self", amount: -2 }],
  },
  lectura: {
    id: "lectura",
    name: "Lectura",
    type: "tactic",
    role: "tempo",
    cost: 1,
    description: "Draw 2 cards.",
    flavor: "Watch their feet, not the ball.",
    effects: [{ kind: "draw", amount: 2 }],
  },
  // ── Power: raw pressure ──────────────────────────────────────
  rulo: {
    id: "rulo",
    name: "Rulo",
    type: "attack",
    role: "power",
    cost: 2,
    description: "+3 Pressure. The rivals lose all Momentum.",
    flavor: "Heavy topspin. It kicks out – and kills their run.",
    effects: [
      { kind: "pressure", amount: 3 },
      { kind: "status", target: "rival", status: "momentum", stacks: -3 },
    ],
  },
} as const satisfies Record<string, CardDefinition>;

export type CardId = keyof typeof CARDS;
