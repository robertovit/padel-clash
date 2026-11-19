/** Game logo with an optional tournament caption (hidden on very wide screens, where the HUD shows tier and venue). */
export function Logo({ caption }: { caption: string }) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <svg viewBox="0 0 40 40" className="h-9 w-9" aria-hidden>
        <path d="M6 32 L18 6 L34 6 L22 32 Z" fill="var(--color-teal)" opacity="0.9" />
        <path d="M14 32 L22 14" stroke="var(--color-night)" strokeWidth="2.5" />
        <circle cx="29" cy="28" r="7" fill="var(--color-lime)" />
        <path d="M23.5 25 Q29 29 34.5 25" stroke="var(--color-night)" strokeWidth="1.4" fill="none" />
      </svg>
      <div className="leading-none">
        <div className="font-display text-xl font-black tracking-tight whitespace-nowrap italic">
          PADEL<span className="text-lime"> CLASH</span>
        </div>
        {/* Tournament context; the wide-screen block next to the logo adds tier and venue. */}
        <div className="label mt-1 text-[0.58rem] tracking-[0.2em] text-teal max-sm:hidden min-[1500px]:hidden">{caption}</div>
        <div className="label mt-1 hidden text-[0.55rem] tracking-[0.3em] min-[1500px]:block">Tactical rally roguelite</div>
      </div>
    </div>
  );
}
