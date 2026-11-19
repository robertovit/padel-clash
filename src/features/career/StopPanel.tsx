import { motion } from "framer-motion";
import type { CardDefinition } from "@/types/game";
import type { CareerState } from "@/game";
import { MIN_DECK, removable, trainable } from "@/game";
import { CardFace } from "@/features/cards/GameCard";
import { canUpgrade, cardDef, isDeckCardId, upgradedId } from "@/data/cards/upgrades";
import { fadeUp } from "@/animation/motion";
import { STOP_STYLE } from "./TournamentMap";

const count = (deck: readonly string[], id: string) => deck.filter((d) => d === id).length;

/**
 * The stop being resolved: a Clinic offers three cards, the Coach removes one
 * from your deck, Training upgrades one. Every stop can be skipped.
 */
export function StopPanel({ career, onResolve }: { career: CareerState; onResolve: (cardId: string | null) => void }) {
  const stop = career.stop;
  if (!stop) return null;
  const style = STOP_STYLE[stop.kind];
  const ids =
    stop.kind === "clinic" ? stop.options.filter(isDeckCardId) : stop.kind === "coach" ? removable(career).filter(isDeckCardId) : trainable(career, canUpgrade).filter(isDeckCardId);
  const skipText = {
    clinic: "Skip – keep the deck as it is",
    coach: "Skip – keep every card",
    training: "Skip – no training",
  }[stop.kind];
  const intro = {
    clinic: "Add one card to your deck for the rest of the tournament. Or skip: a thinner deck draws your best cards more often.",
    coach:
      ids.length > 0
        ? "Remove one card from your deck for the rest of the tournament. Fewer weak cards means your best ones come up more often."
        : `Your deck is down to ${MIN_DECK} cards – the coach won't cut any more.`,
    training: "Upgrade one card in your deck. The trained version replaces one copy for the rest of the tournament.",
  }[stop.kind];

  return (
    <motion.section key={`${career.journal.length}-${stop.kind}`} variants={fadeUp} initial="initial" animate="animate" className="panel panel-stripes p-4" aria-label={style.label} data-part="stop-panel">
      <h2 className="tm-stop-title" data-kind={stop.kind}>
        <span aria-hidden>{style.mark}</span> {style.label} · {style.blurb.split(": ")[1]}
      </h2>
      <p className="mb-3 text-sm text-fog">{intro}</p>
      <div className="flex flex-wrap justify-center gap-5 pt-1">
        {ids.map((id) =>
          stop.kind === "training" ? (
            <Pick
              key={id}
              def={cardDef(upgradedId(id as Parameters<typeof upgradedId>[0]))}
              action={`Train ${cardDef(id).name}`}
              note={`replaces 1 of ${count(career.deck, id)}`}
              was={cardDef(id).description}
              onPick={() => onResolve(id)}
            />
          ) : (
            <Pick
              key={id}
              def={cardDef(id)}
              action={stop.kind === "clinic" ? "Add to deck" : "Remove"}
              note={stop.kind === "coach" ? `${count(career.deck, id)} in deck` : undefined}
              danger={stop.kind === "coach"}
              onPick={() => onResolve(id)}
            />
          ),
        )}
      </div>
      <button
        type="button"
        onClick={() => onResolve(null)}
        className="mt-4 w-full rounded-lg px-4 py-2.5 font-label text-sm font-semibold tracking-wider text-fog uppercase ring-1 ring-chalk/15 hover:text-chalk"
      >
        {skipText}
      </button>
    </motion.section>
  );
}

/** One choice: the printed card exactly as it will read in hand. */
function Pick({ def, action, note, was, danger, onPick }: { def: CardDefinition; action: string; note?: string; was?: string; danger?: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      onClick={onPick}
      aria-label={`${action}: ${def.name}, cost ${def.cost}. ${def.description}`}
      className="ed-card-button group flex flex-col items-center gap-2 text-left transition hover:-translate-y-1 focus-visible:-translate-y-1"
    >
      <CardFace def={def} />
      <span className={`font-label text-xs font-bold tracking-wider uppercase group-hover:underline ${danger ? "text-flare" : "text-lime"}`}>
        {action}
        {note && <span className="ml-1 font-normal text-fog normal-case">· {note}</span>}
      </span>
      {was && <span className="tm-was">Was: {was}</span>}
    </button>
  );
}
