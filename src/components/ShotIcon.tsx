import type { RivalShotKind } from "@/types/game";

/** Small original glyphs for rival shot types. */
export function ShotIcon({ kind, size = 26 }: { kind: RivalShotKind; size?: number }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 2.4, strokeLinecap: "round" as const };
  return (
    <svg viewBox="0 0 28 28" width={size} height={size} aria-hidden>
      {kind === "smash" && (
        <>
          <path d="M6 4 L20 22" {...common} />
          <path d="M14 22 L21 23 L20 16" {...common} strokeLinejoin="round" />
        </>
      )}
      {kind === "lob" && (
        <>
          <path d="M4 22 Q14 -4 24 20" {...common} strokeDasharray="3 3" />
          <circle cx="24" cy="21" r="2.5" fill="currentColor" />
        </>
      )}
      {kind === "volley" && (
        <>
          <path d="M4 14 L22 14" {...common} />
          <path d="M17 9 L23 14 L17 19" {...common} strokeLinejoin="round" />
          <path d="M8 6 L8 22" {...common} strokeWidth={1.4} opacity={0.6} />
        </>
      )}
      {kind === "drive" && (
        <>
          <path d="M4 18 Q14 10 24 16" {...common} />
          <circle cx="24" cy="16" r="2.5" fill="currentColor" />
        </>
      )}
    </svg>
  );
}
