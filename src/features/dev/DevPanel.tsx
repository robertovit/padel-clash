import { useEffect, useMemo, useState, type ReactNode } from "react";
import { bestReachableChance, previewRally, tacticalOutlook } from "@/game";
import { useMatchStore } from "@/store/matchStore";
import { useRallyTimeline } from "./useRallyTimeline";

const pct = (x: number) => `${Math.round(x * 100)}%`;

/**
 * Developer-only inspector, loaded only with `?dev`. Shows the live engine
 * state (not the frozen replay board), the step-by-step rally timeline and the
 * full factor breakdown of the last resolved rally.
 */
export default function DevPanel() {
  const match = useMatchStore((s) => s.match);
  const replaying = useMatchStore((s) => s.replay !== null);
  const timeline = useRallyTimeline();
  const [open, setOpen] = useState(true);
  // Backquote toggles the panel so it never blocks play.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "`") setOpen((o) => !o);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const preview = useMemo(() => previewRally(match), [match]);
  const outlook = useMemo(() => tacticalOutlook(match), [match]);
  const reachable = useMemo(() => (match.rally.phase === "planning" ? bestReachableChance(match) : null), [match]);
  const { rally, energy, fatigue, statuses, opponent } = match;
  const outcome = rally.outcome ?? match.history.at(-1) ?? null;

  return (
    <aside
      aria-label="Developer statistics"
      className="fixed top-24 left-2 z-[70] max-h-[70dvh] w-[min(420px,calc(100vw-1rem))] overflow-y-auto rounded-lg border border-teal/40 bg-night/95 font-mono text-[11px] leading-snug text-chalk shadow-2xl backdrop-blur"
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="sticky top-0 flex w-full items-center justify-between bg-deep px-3 py-1.5 text-left font-bold text-teal"
      >
        <span>
          DEV · rally {rally.number} · {rally.phase}
          {replaying ? " (replaying)" : ""} · rng {match.rngState}
        </span>
        <span>{open ? "▾" : "▸"} `</span>
      </button>
      {open && (
        <div className="space-y-3 p-3">
          <Block title="Rally state">
            <KV k="Opponent" v={`${opponent.team.name} (${opponent.archetype})`} />
            <KV k="Stakes" v={rally.stakes.label ?? "normal"} />
            <KV k="Plan" v={`${rally.plan.move.name} · ${rally.plan.hitter} · threat ${rally.plan.move.pressure}${rally.plan.reasons.length ? ` · ${rally.plan.reasons.join(" / ")}` : ""}`} />
            {rally.phase === "resolved" && <KV k="Played" v={`${rally.intent.move.name} · ${rally.intent.hitter} · threat ${rally.threat}`} />}
            <KV k="Positions" v={`home ${rally.positions.home} · rivals ${rally.positions.away} · receiver ${rally.receiver}`} />
            <KV k="Energy" v={`${energy.current} (max ${energy.max}, banked ${energy.banked})`} />
            <KV k="Pressure / guard" v={`${rally.pressure} / ${rally.guard}`} />
            <KV k="Vs plan" v={`${preview.home} vs ${preview.away} · win ${pct(preview.winChance)}`} />
            <KV
              k="Expected"
              v={`win ${pct(outlook.winChance)} (${outlook.band}) · margin ${outlook.margin.toFixed(1)}${reachable !== null ? ` · best reachable ${pct(reachable)}` : ""}`}
            />
            <KV k="Fatigue" v={`home ${fatigue.home} · rivals ${fatigue.away}`} />
            <KV
              k="Statuses"
              v={`home ${statuses.home.map((s) => `${s.id}×${s.stacks}`).join(" ") || "–"} · rivals ${statuses.away.map((s) => `${s.id}×${s.stacks}`).join(" ") || "–"}`}
            />
            <KV k="Played" v={rally.played.map((c) => c.def.name).join(", ") || "–"} />
          </Block>

          {rally.phase === "planning" && (
            <Block title="Response distribution (exact)">
              <table className="w-full">
                <tbody>
                  {outlook.rows.map((r) => (
                    <tr key={r.move.id}>
                      <td>
                        {r.move.name}
                        {r.isPlan ? " *" : ""}
                      </td>
                      <td className="text-right">{pct(r.probability)}</td>
                      <td className="text-right">
                        {r.home}–{r.away}
                      </td>
                      <td className="text-right">{pct(r.winChance)}</td>
                      <td className="text-right text-fog">
                        {r.likelihood}/{r.coverage}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Block>
          )}

          <Block title="Timeline (this rally)">
            <table className="w-full">
              <thead className="text-fog">
                <tr>
                  <th className="text-left font-normal">step</th>
                  <th className="text-right font-normal">energy</th>
                  <th className="text-right font-normal">P/G</th>
                  <th className="text-right font-normal">fcst</th>
                  <th className="text-right font-normal">plan</th>
                  <th className="text-right font-normal">exp</th>
                  <th className="text-right font-normal">zones</th>
                </tr>
              </thead>
              <tbody>
                {timeline.map((r, i) => (
                  <tr key={i}>
                    <td>{r.label}</td>
                    <td className="text-right">
                      {r.energyBefore}→{r.energyAfter}
                    </td>
                    <td className="text-right">
                      {r.pressure}/{r.guard}
                    </td>
                    <td className="text-right">
                      {r.home}–{r.away}
                    </td>
                    <td className="text-right">{pct(r.winChance)}</td>
                    <td className="text-right">{pct(r.expected)}</td>
                    <td className="text-right">
                      {r.zones.home[0]}/{r.zones.away[0]}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Block>

          {outcome && (
            <Block title={`Outcome · rally ${outcome.rally}`}>
              <KV
                k="Result"
                v={`${outcome.winner} wins ${outcome.home.total}–${outcome.away.total} · rolls ${outcome.home.variance}/${outcome.away.variance}${outcome.decidedByLuck ? " · decided by rolls" : ""}`}
              />
              <KV
                k="Response"
                v={`plan ${outcome.response.plan} → played ${outcome.response.actual} (p ${pct(outcome.response.probability)})${outcome.response.switched ? " · switched" : ""}`}
              />
              <ul className="mt-1 space-y-0.5">
                {outcome.factors.map((f) => (
                  <li key={`${f.team}-${f.label}`} className="flex justify-between gap-2">
                    <span className={f.team === "home" ? "text-lime" : "text-flare"}>
                      {f.team === "home" ? "H" : "R"} {f.label}
                    </span>
                    <span className="text-right text-fog">
                      {f.amount > 0 ? "+" : ""}
                      {f.amount} · {f.reason}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-1 text-fog">
                [{outcome.cause.kind}] {outcome.cause.text} {outcome.explanation}
              </p>
            </Block>
          )}

          <Block title={`History (${match.history.length} rallies)`}>
            <p className="break-all text-fog">
              {match.history.map((h) => (h.winner === "home" ? "W" : "L") + (h.decidedByLuck ? "*" : "")).join(" ") || "–"}
            </p>
          </Block>
        </div>
      )}
    </aside>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-1 font-bold tracking-wider text-teal uppercase">{title}</h3>
      {children}
    </section>
  );
}

function KV({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex gap-2">
      <span className="w-28 shrink-0 text-fog">{k}</span>
      <span className="min-w-0">{v}</span>
    </div>
  );
}
