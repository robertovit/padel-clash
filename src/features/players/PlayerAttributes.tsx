import type { AttributeId, Player } from "@/types/game";

const ORDER: { id: AttributeId; short: string; hint: string }[] = [
  { id: "power", short: "PWR", hint: "Attack-card bonus · rival smashes and drives" },
  { id: "control", short: "CTL", hint: "Position/tactic-card bonus · rival lobs" },
  { id: "defense", short: "DEF", hint: "Receiving from the back" },
  { id: "movement", short: "MOV", hint: "Receiving at the net · rival volleys" },
  { id: "stamina", short: "STA", hint: "Fatigue the team carries without penalty" },
  { id: "mental", short: "MEN", hint: "Composure on big points" },
];

/** Compact attribute sheet: six 1–5 pip rows, 3 = neutral. */
export function PlayerAttributes({ player, color }: { player: Player; color: string }) {
  return (
    <div>
      <div className="flex items-baseline gap-2">
        <span className="h-3 w-1 rounded-sm" style={{ background: color }} />
        <span className="font-display text-sm font-semibold">{player.name}</span>
        <span className="font-label text-xs text-fog uppercase">{player.role === "drive" ? "Drive" : "Revés"}</span>
      </div>
      <p className="mt-0.5 text-xs text-fog">{player.style}</p>
      <dl className="mt-1.5 grid grid-cols-2 gap-x-4 gap-y-1">
        {ORDER.map(({ id, short, hint }) => {
          const value = player.attributes[id];
          return (
            <div key={id} className="flex items-center gap-2" title={`${id}: ${hint}`}>
              <dt className="w-7 font-label text-[0.65rem] font-bold tracking-wider text-fog">{short}</dt>
              <dd className="flex gap-0.5" aria-label={`${id} ${value} of 5`}>
                {Array.from({ length: 5 }, (_, i) => (
                  <span
                    key={i}
                    className="h-2 w-2.5 -skew-x-12 rounded-[2px]"
                    style={{ background: i < value ? (value >= 4 ? color : "var(--color-chalk)") : "rgb(16 24 32)", opacity: i < value ? (value <= 2 ? 0.45 : 1) : 1 }}
                  />
                ))}
              </dd>
            </div>
          );
        })}
      </dl>
    </div>
  );
}
