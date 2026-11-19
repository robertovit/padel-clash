import type { CardDefinition } from "@/types/game";
import { CARDS, type CardId } from "./cards";

/**
 * Trained cards (the map's Training stop). Each card has one upgrade: the same
 * shot, a little better – one step on its main number, a lower cost, or a
 * drawback removed. Upgraded ids end in "+" ("bandeja+"); an upgraded card
 * can't be trained again. Content is data: the engine reads `effects` only.
 */
type Upgrade = Pick<CardDefinition, "description" | "effects"> & { cost?: number };

const U: Record<CardId, Upgrade> = {
  bandeja: {
    description: "+2 Pressure. Hold the net. Answers a lob: +5 Pressure.",
    effects: [
      { kind: "pressure", amount: 2 },
      { kind: "move", target: "self", zone: "net" },
      { kind: "answer", vs: ["lob"], pressure: 5 },
    ],
  },
  vibora: {
    description: "+5 Pressure. Rivals gain 1 Exposed.",
    effects: [
      { kind: "pressure", amount: 5 },
      { kind: "status", target: "rival", status: "exposed", stacks: 1 },
    ],
  },
  porTres: {
    description: "+8 Pressure.",
    effects: [{ kind: "pressure", amount: 8 }],
  },
  poach: {
    description: "+4 Pressure. +3 more if you hold the net.",
    effects: [
      { kind: "pressure", amount: 4 },
      { kind: "pressure", amount: 3, condition: { selfAt: "net" } },
    ],
  },
  globo: {
    description: "Push rivals to the baseline, they gain 2 Fatigue. Take the net. +1 Pressure.",
    effects: [
      { kind: "move", target: "rival", zone: "baseline" },
      { kind: "fatigue", target: "rival", amount: 2 },
      { kind: "move", target: "self", zone: "net" },
      { kind: "pressure", amount: 1 },
    ],
  },
  chiquita: {
    description: "Rivals gain 1 Exposed. Answers a volley: +5 Pressure.",
    effects: [
      { kind: "status", target: "rival", status: "exposed", stacks: 1 },
      { kind: "answer", vs: ["volley"], pressure: 5 },
    ],
  },
  wallRebound: {
    description: "+2 Guard. Drop back to the baseline. Answers a smash or drive: +3 Guard.",
    effects: [
      { kind: "guard", amount: 2 },
      { kind: "move", target: "self", zone: "baseline" },
      { kind: "answer", vs: ["smash", "drive"], guard: 3 },
    ],
  },
  splitStep: {
    description: "Draw 1 card. If the rivals switch from their plan: +5 Guard.",
    effects: [
      { kind: "draw", amount: 1 },
      { kind: "answer", vs: ["switch"], guard: 5 },
    ],
  },
  callIt: {
    cost: 0,
    description: "Your partner takes the ball instead. +1 Guard.",
    effects: [{ kind: "switchReceiver" }, { kind: "guard", amount: 1 }],
  },
  secondWind: {
    description: "Gain 3 Energy for this rally only (it can't be banked). Gain 1 Fatigue.",
    effects: [
      { kind: "energy", amount: 3, temporary: true },
      { kind: "fatigue", target: "self", amount: 1 },
    ],
  },
  bloqueo: {
    description: "+3 Guard. Draw 1 card.",
    effects: [
      { kind: "guard", amount: 3 },
      { kind: "draw", amount: 1 },
    ],
  },
  bajada: {
    description: "+3 Pressure. +3 more if you already have Guard.",
    effects: [
      { kind: "pressure", amount: 3 },
      { kind: "pressure", amount: 3, condition: { guardAtLeast: 1 } },
    ],
  },
  contrapared: {
    description: "+2 Guard. Answers a lob: +4 Guard.",
    effects: [
      { kind: "guard", amount: 2 },
      { kind: "answer", vs: ["lob"], guard: 4 },
    ],
  },
  remate: {
    description: "+4 Pressure. +3 more if the rivals are at the baseline.",
    effects: [
      { kind: "pressure", amount: 4 },
      { kind: "pressure", amount: 3, condition: { rivalAt: "baseline" } },
    ],
  },
  dejada: {
    description: "+2 Pressure. Answers a drive: +4 Pressure.",
    effects: [
      { kind: "pressure", amount: 2 },
      { kind: "answer", vs: ["drive"], pressure: 4 },
    ],
  },
  transicion: {
    description: "Move to mid court, where the lob can't beat you. +2 Guard.",
    effects: [
      { kind: "move", target: "self", zone: "mid" },
      { kind: "guard", amount: 2 },
    ],
  },
  timeout: {
    // Not cheaper: at 1 energy Timeout is a same-rally discount engine again (decision 52).
    description: "Gain 2 Focus: your next card costs up to 2 less. Draw 1 card.",
    effects: [
      { kind: "status", target: "self", status: "focus", stacks: 2 },
      { kind: "draw", amount: 1 },
    ],
  },
  respiro: {
    description: "Recover 2 Fatigue. Draw 1 card.",
    effects: [
      { kind: "fatigue", target: "self", amount: -2 },
      { kind: "draw", amount: 1 },
    ],
  },
  lectura: {
    cost: 0,
    description: "Draw 2 cards.",
    effects: [{ kind: "draw", amount: 2 }],
  },
  rulo: {
    description: "+4 Pressure. The rivals lose all Momentum.",
    effects: [
      { kind: "pressure", amount: 4 },
      { kind: "status", target: "rival", status: "momentum", stacks: -3 },
    ],
  },
};

export type UpgradedId = `${CardId}+`;
/** A card in a run deck: a library card or its trained version. */
export type DeckCardId = CardId | UpgradedId;

export const upgradedId = (id: CardId): UpgradedId => `${id}+`;
export const isUpgradedId = (id: string): id is UpgradedId => id.endsWith("+") && id.slice(0, -1) in CARDS;
/** The library card an id is (or was trained from). */
export const baseId = (id: string): string => (id.endsWith("+") ? id.slice(0, -1) : id);

/** Upgraded definitions, keyed by their "+" id. */
export const UPGRADES = Object.fromEntries(
  (Object.keys(CARDS) as CardId[]).map((id) => {
    const base: CardDefinition = CARDS[id];
    const u = U[id];
    const def: CardDefinition = { ...base, id: upgradedId(id), name: `${base.name}+`, cost: u.cost ?? base.cost, description: u.description, effects: u.effects };
    return [upgradedId(id), def];
  }),
) as Record<UpgradedId, CardDefinition>;

export const isDeckCardId = (id: string): id is DeckCardId => id in CARDS || id in UPGRADES;

/** Definition of a deck card id (library or trained). */
export function cardDef(id: DeckCardId): CardDefinition {
  return isUpgradedId(id) ? UPGRADES[id] : CARDS[id as CardId];
}

/** Can this deck card still be trained? */
export const canUpgrade = (id: string): id is CardId => id in CARDS;
