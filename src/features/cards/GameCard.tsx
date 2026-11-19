import { useEffect, useMemo, useState, type Ref } from "react";
import { AnimatePresence, motion, useAnimationControls, type Variants } from "framer-motion";
import type { CardDefinition, CardInstance } from "@/types/game";
import { CARDS } from "@/data/cards/cards";
import { baseId, isUpgradedId } from "@/data/cards/upgrades";
import { useMatchStore } from "@/store/matchStore";
import { shake } from "@/animation/motion";
import { CARD_ROLE, CARD_TYPE_STYLE, nameColor } from "./cardStyle";
import { CardArt } from "./CardArt";
import { RulesText } from "./RulesText";

const LIBRARY = Object.keys(CARDS);
const ink = [0.65, 0, 0.35, 1] as const;

/** Collector-style number: position in the card library, e.g. "03". */
export function collectorNumber(def: CardDefinition, library: readonly string[] = LIBRARY): string {
  return String(library.indexOf(baseId(def.id)) + 1).padStart(2, "0");
}

/**
 * The printed card face: cost in a playing-card index, the name up the spine,
 * the trajectory diagram, rules text, the tag tape and a footer. Shared by the
 * hand card, the flying copy and the reward picks on the hub.
 */
export function CardFace({
  def,
  cost = def.cost,
  affordable = true,
  hint,
  hotkey,
}: {
  def: CardDefinition;
  cost?: number;
  affordable?: boolean;
  hint?: string;
  hotkey?: number;
}) {
  const type = CARD_TYPE_STYLE[def.type];
  const discounted = cost < def.cost;
  return (
    <div className="ed-card" data-unaffordable={!affordable || undefined}>
      <div className="ed-index">
        <span className={`ed-cost ${discounted ? "ed-cost--discount" : ""}`} title={discounted ? `Focus: ${def.cost} → ${cost} energy` : undefined}>
          {cost}
        </span>
        <span className="ed-cost-unit">EN</span>
        {discounted && <span className="ed-cost-base">{def.cost}</span>}
      </div>
      <div className="ed-vname" style={{ color: nameColor(def.type), ["--name-len" as string]: Math.max(def.name.length, 6) }}>
        {def.name}
      </div>
      <div className="ed-art">
        <CardArt cardId={def.id} type={def.type} />
        {isUpgradedId(def.id) && <span className="ed-trained">Trained</span>}
      </div>
      <div className="ed-rules">
        <RulesText text={def.description} />
      </div>
      {hint && <div className="ed-tape">{hint}</div>}
      <div className="ed-foot">
        <span className="ed-role" title={`${CARD_ROLE[def.role].label}: ${CARD_ROLE[def.role].blurb} · ${type.label}`}>
          {CARD_ROLE[def.role].label}
        </span>
        <span>No.{collectorNumber(def)}</span>
        {hotkey !== undefined && <span className="ed-key">{hotkey}</span>}
      </div>
    </div>
  );
}

export interface GameCardProps {
  card: CardInstance;
  index: number;
  /** -1..1, position in the fan. */
  fan: number;
  cost: number;
  affordable: boolean;
  selected: boolean;
  hotkey: number;
  /** Conditional feedback, e.g. "Answers the likely lob" (not a recommendation). */
  hint?: string;
  locked: boolean;
  onSelect: () => void;
  onPlay: () => void;
  onPreview: (active: boolean) => void;
  /** Forwarded so AnimatePresence popLayout can measure the card. */
  ref?: Ref<HTMLButtonElement>;
}

/** Desktop pointer layout: cards lift and grow into a reading size; phones keep a scroll strip. */
function useWide() {
  const query = "(min-width: 1024px)";
  const [wide, setWide] = useState(() => typeof window !== "undefined" && window.matchMedia(query).matches);
  useEffect(() => {
    const m = window.matchMedia(query);
    const on = () => setWide(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return wide;
}

/**
 * Hand card: printed stock with a hard ink shadow. At rest the hand overlaps
 * like cards held in a hand; hover or pick lifts the card and grows it to
 * reading size from its bottom edge, above its neighbours. Click selects,
 * double-click plays (or shakes when unaffordable), hover/focus previews.
 */
export function GameCard({ card, index, fan, cost, affordable, selected, hotkey, hint, locked, onSelect, onPlay, onPreview, ref }: GameCardProps) {
  const shakeControls = useAnimationControls();
  const wide = useWide();
  const [hovered, setHovered] = useState(false);
  const style = CARD_TYPE_STYLE[card.def.type];

  const variants = useMemo<Variants>(
    () => ({
      initial: { opacity: 0, y: 90, rotate: -8 },
      idle: (f: number) => ({ opacity: 1, y: Math.abs(f) * 6, rotate: f * 2, scale: 1 }),
      hover: wide ? { opacity: 1, y: -18, rotate: 0, scale: 1.22 } : { opacity: 1, y: -6, rotate: 0, scale: 1.02 },
      selected: wide ? { opacity: 1, y: -30, rotate: -1.5, scale: 1.26 } : { opacity: 1, y: -14, rotate: -1.5, scale: 1.04 },
      // A played card hands over to its flying copy (PlayFx); discards slide away.
      exit: () =>
        useMatchStore.getState().match.rally.played.some((c) => c.uid === card.uid)
          ? { opacity: 0, transition: { duration: 0.01 } }
          : { opacity: 0, y: 60, transition: { duration: 0.22, ease: ink } },
    }),
    [card.uid, wide],
  );

  return (
    <motion.button
      ref={ref}
      type="button"
      layout
      custom={fan}
      variants={variants}
      initial="initial"
      animate={selected ? "selected" : "idle"}
      whileHover={selected || locked ? undefined : "hover"}
      exit="exit"
      transition={{ type: "spring", stiffness: 520, damping: 32, delay: index * 0.03 }}
      onClick={onSelect}
      onDoubleClick={() => (affordable ? onPlay() : void shakeControls.start(shake))}
      onHoverStart={() => {
        setHovered(true);
        onPreview(true);
      }}
      onHoverEnd={() => {
        setHovered(false);
        onPreview(false);
      }}
      onFocus={() => onPreview(true)}
      onBlur={() => onPreview(false)}
      aria-pressed={selected}
      aria-label={`${card.def.name}, ${style.label}, ${CARD_ROLE[card.def.role].label} role, cost ${cost}. ${card.def.description}${hint ? ` ${hint}.` : ""}`}
      data-card-uid={card.uid}
      data-selected={selected || undefined}
      className="ed-card-button group relative shrink-0 snap-center text-left outline-none"
      style={{ zIndex: hovered && !locked ? 40 : selected ? 30 : 10 - Math.abs(Math.round(fan * 4)), transformOrigin: "50% 100%" }}
    >
      <motion.div animate={shakeControls}>
        <CardFace def={card.def} cost={cost} affordable={affordable} hint={hint} hotkey={hotkey} />
      </motion.div>
      <AnimatePresence>
        {selected && (
          <motion.span
            className="ed-picked"
            initial={{ opacity: 0, scale: 1.8, rotate: -14 }}
            animate={{ opacity: 1, scale: 1, rotate: -6, transition: { type: "spring", stiffness: 600, damping: 22 } }}
            exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.12 } }}
          >
            Picked
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}
