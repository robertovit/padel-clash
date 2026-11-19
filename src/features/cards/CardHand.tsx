import { useMemo } from "react";
import { AnimatePresence } from "framer-motion";
import { answerHints, effectiveCost } from "@/game";
import { selectBoard, useMatchStore } from "@/store/matchStore";
import { GameCard } from "./GameCard";

/** The player's hand: click to select, click again to deselect, double-click to play. */
export function CardHand() {
  const board = useMatchStore(selectBoard);
  const replaying = useMatchStore((s) => s.replay !== null);
  // Cards are only playable while the rally is being planned.
  const resolved = board.rally.phase === "resolved";
  const locked = replaying || resolved;
  const hover = useMatchStore((s) => s.hover);
  const { hand, draw, discard } = board.deck;
  const energy = board.energy.current;
  const homeStatuses = board.statuses.home;
  const selectedUid = useMatchStore((s) => s.selectedUid);
  const toggleSelect = useMatchStore((s) => s.toggleSelect);
  const play = useMatchStore((s) => s.play);

  const mid = (hand.length - 1) / 2;
  // "Answers the likely lob" tags: shown plan + likelihood words only, never the hidden response.
  const hints = useMemo(() => (locked ? {} : answerHints(board)), [board, locked]);

  return (
    <section aria-label="Your hand" className="relative">
      <div className="mb-1 flex items-center gap-3 px-1">
        <h2 className="label">Hand</h2>
        <span className="font-label text-sm text-fog">
          Draw <b className="text-chalk">{draw.length}</b> · Discard <b className="text-chalk">{discard.length}</b>
        </span>
        <span className="ml-auto font-label text-xs text-fog max-lg:hidden">
          {resolved ? "Rally over – unused cards are discarded on the next rally" : "Hover to preview · click to select · double-click to play"}
        </span>
      </div>
      <div data-part="hand-row" style={{ ["--hand-count" as string]: Math.max(hand.length, 1) }} className="no-scrollbar -mx-3.5 flex snap-x items-end gap-2.5 overflow-x-auto px-3.5 pt-10 pb-2 short:pt-8 lg:mx-0 lg:justify-center lg:gap-3 lg:overflow-visible lg:px-0">
        <AnimatePresence mode="popLayout">
          {hand.map((card, i) => {
            const cost = effectiveCost(card, homeStatuses);
            return (
              <GameCard
                key={card.uid}
                locked={locked}
                onPreview={(active) => hover(active ? card.uid : null)}
                card={card}
                index={i}
                fan={mid === 0 ? 0 : (i - mid) / mid}
                cost={cost}
                affordable={!locked && cost <= energy}
                selected={selectedUid === card.uid}
                hotkey={i + 1}
                hint={hints[card.uid]}
                onSelect={() => toggleSelect(card.uid)}
                onPlay={() => play(card.uid)}
              />
            );
          })}
        </AnimatePresence>
        {hand.length === 0 && (
          <div className="grid h-40 w-full place-items-center rounded-xl border border-dashed border-chalk/15 font-label text-fog">
            Hand empty – end the rally to draw a new hand.
          </div>
        )}
      </div>
    </section>
  );
}
