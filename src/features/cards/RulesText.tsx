import type { ReactNode } from "react";

/** Keyword → color, so card effects scan at a glance. Matches the clash meter colors. */
const KEYWORDS: Record<string, string> = {
  pressure: "var(--color-lime)",
  energy: "var(--color-lime)",
  guard: "var(--color-teal)",
  focus: "var(--color-teal)",
  exposed: "var(--color-flare)",
  momentum: "var(--color-flare)",
  fatigue: "var(--color-flare)",
};

const PATTERN = /([+−-]?\d+\s+)?\b(Pressure|Guard|Energy|Exposed|Fatigue|Focus|Momentum|net|baseline|mid court)\b/g;

/** Rules text with highlighted numbers and keywords. */
export function RulesText({ text }: { text: string }) {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(PATTERN)) {
    const index = match.index ?? 0;
    if (index > last) parts.push(text.slice(last, index));
    const [whole, amount, word = ""] = match;
    const color = KEYWORDS[word.toLowerCase()];
    parts.push(
      <b key={index} className="font-semibold whitespace-nowrap" style={{ color: color ?? "var(--color-chalk)" }}>
        {amount && <span className="font-display text-[0.95em]">{amount}</span>}
        {word}
      </b>,
    );
    last = index + whole.length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
}
