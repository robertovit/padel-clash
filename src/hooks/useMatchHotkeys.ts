import { useEffect } from "react";
import { useMatchStore } from "@/store/matchStore";
import { useSettingsStore } from "@/store/settingsStore";
import { skipPlayback } from "@/features/rally/playback";

/** Keyboard play: 1–8 select a card, Enter/Space play it, E ends the rally, Esc clears; during the playback they skip it. */
export function useMatchHotkeys() {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, [contenteditable]")) return;
      // The settings panel owns the keyboard while it is open.
      if (useSettingsStore.getState().open) return;

      const store = useMatchStore.getState();
      // Rally playback: Space / Enter / E / Esc skip to the result.
      if (store.replay) {
        if ([" ", "Enter", "Escape", "e", "E"].includes(event.key)) {
          event.preventDefault();
          skipPlayback();
        }
        return;
      }
      // Resolved rally: Enter / Space / E / N deal the next one.
      if (store.match.rally.phase === "resolved" && !store.replay) {
        const confirm = event.key === "Enter" || event.key === " ";
        // Enter/Space on a focused button belong to that button.
        if (["e", "E", "n", "N"].includes(event.key) || (confirm && target?.tagName !== "BUTTON")) {
          event.preventDefault();
          store.nextRally();
        }
        return;
      }
      const index = Number(event.key) - 1;
      if (Number.isInteger(index) && index >= 0 && index < 8) {
        const card = store.match.deck.hand[index];
        if (card) store.toggleSelect(card.uid);
        return;
      }
      if ((event.key === "Enter" || event.key === " ") && store.selectedUid) {
        // Let a focused button handle its own activation.
        if (target?.tagName === "BUTTON") return;
        event.preventDefault();
        store.playSelected();
      } else if (event.key.toLowerCase() === "e") {
        store.endRally();
      } else if (event.key === "Escape") {
        store.select(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
