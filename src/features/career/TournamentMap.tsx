import type { CareerState, MapStop, StopKind, StopRecord } from "@/game";
import { MAP_LANES, reachableLanes } from "@/game";
import type { TournamentDef, TournamentRound } from "@/types/game";
import { OPPONENTS_BY_ID } from "@/data/opponents/rivals";
import { cardDef, isDeckCardId } from "@/data/cards/upgrades";

export const STOP_STYLE: Record<StopKind, { label: string; mark: string; blurb: string; tone: string }> = {
  clinic: { label: "Clinic", mark: "+", blurb: "Learn a shot: add 1 of 3 cards", tone: "blue" },
  coach: { label: "Coach", mark: "−", blurb: "Cut a habit: remove a card", tone: "red" },
  training: { label: "Training", mark: "↑", blurb: "Drill a shot: upgrade a card", tone: "green" },
};

type Column = { kind: "round"; round: TournamentRound; index: number } | { kind: "stops"; leg: number; column: number; stops: MapStop[] };

/** The run as columns: round, two stop columns, round, two stop columns, final. */
function columnsOf(def: TournamentDef, career: CareerState): Column[] {
  return def.rounds.flatMap((round, index): Column[] => [
    { kind: "round", round, index },
    ...(career.map[index]?.columns.map((stops, column) => ({ kind: "stops" as const, leg: index, column, stops })) ?? []),
  ]);
}

const nameOf = (id: string | null) => (id && isDeckCardId(id) ? cardDef(id).name : null);

function recordText(r: StopRecord): string {
  const card = nameOf(r.card);
  if (!card) return "Skipped";
  return r.kind === "clinic" ? `+ ${card}` : r.kind === "coach" ? `− ${card}` : `↑ ${card}+`;
}

/**
 * The tournament as a map (Editorial poster): matches as blocks, stops as
 * stamped tiles in three lanes, the lines you can travel between them. Click a
 * reachable stop to take it.
 */
export function TournamentMap({ def, career, onChoose }: { def: TournamentDef; career: CareerState; onChoose: (lane: number) => void }) {
  const columns = columnsOf(def, career);
  const reachable = reachableLanes(career);
  const n = columns.length;
  // Columns sit inside a margin so the end blocks are never clipped.
  const x = (c: number) => 5 + ((c + 0.5) / n) * 90;
  const y = (lane: number) => ((lane + 0.5) / MAP_LANES) * 100;
  const taken = (leg: number, column: number) => career.journal.find((r) => r.leg === leg && r.column === column) ?? null;
  const current = (leg: number, column: number) => career.leg?.index === leg && career.leg.lanes.length === column && !career.stop;
  const pending = (leg: number, column: number) => career.leg?.index === leg && career.stop !== null && career.leg.lanes.length - 1 === column;
  const pendingLane = career.leg?.lanes.at(-1);

  // Lines: round → every lane, lane → same/neighbour lane, lane → next round.
  const lines: { x1: number; y1: number; x2: number; y2: number; state: "path" | "open" | "idle" }[] = [];
  columns.forEach((col, c) => {
    const next = columns[c + 1];
    if (!next) return;
    const lanesOf = (k: Column) => (k.kind === "round" ? [1] : k.stops.map((s) => s.lane));
    for (const a of lanesOf(col)) {
      for (const b of lanesOf(next)) {
        if (col.kind === "stops" && next.kind === "stops" && Math.abs(a - b) > 1) continue;
        const fromLane = col.kind === "stops" ? (taken(col.leg, col.column)?.lane ?? (pending(col.leg, col.column) ? pendingLane : undefined)) : undefined;
        const toLane = next.kind === "stops" ? (taken(next.leg, next.column)?.lane ?? (pending(next.leg, next.column) ? pendingLane : undefined)) : undefined;
        const onPath =
          (col.kind === "round" ? career.results[col.index]?.won === true : fromLane === a) &&
          (next.kind === "round" ? col.kind === "stops" && fromLane === a && career.roundIndex >= next.index : toLane === b);
        const open = next.kind === "stops" && current(next.leg, next.column) && reachable.includes(b) && (col.kind === "round" || fromLane === a);
        lines.push({ x1: x(c), y1: col.kind === "round" ? 50 : y(a), x2: x(c + 1), y2: next.kind === "round" ? 50 : y(b), state: onPath ? "path" : open ? "open" : "idle" });
      }
    }
  });

  return (
    <section className="panel p-4" aria-label="Tournament map">
      <h2 className="label mb-1">The draw · your road to the final</h2>
      <p className="mb-2 text-sm text-chalk/85">
        Three matches stand between you and the title. Between them you make two stops on the road to shape your deck
        {career.leg ? " – pick a yellow stop, in the same lane or the one next to it." : ". The road opens when you win a match."}
      </p>
      <ul className="tm-legend mb-3" aria-label="Map key">
        {(Object.keys(STOP_STYLE) as StopKind[]).map((k) => (
          <li key={k} data-kind={k}>
            <span className="tm-mark" aria-hidden>
              {STOP_STYLE[k].mark}
            </span>
            <b>{STOP_STYLE[k].label}</b> {STOP_STYLE[k].blurb.split(": ")[1]}
          </li>
        ))}
      </ul>
      <div className="tm-scroll">
        <div className="tm-board" style={{ ["--cols" as string]: n }}>
          <svg className="tm-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
            {lines.map((l, i) => (
              <line key={i} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} data-state={l.state} vectorEffect="non-scaling-stroke" />
            ))}
          </svg>
          {columns.map((col, c) =>
            col.kind === "round" ? (
              <RoundNode key={col.round.id} round={col.round} career={career} index={col.index} left={x(c)} />
            ) : (
              col.stops.map((stop) => {
                const record = taken(col.leg, col.column);
                const isPending = pending(col.leg, col.column) && pendingLane === stop.lane;
                const state = record
                  ? record.lane === stop.lane
                    ? "taken"
                    : "passed"
                  : isPending
                    ? "pending"
                    : current(col.leg, col.column)
                      ? reachable.includes(stop.lane)
                        ? "open"
                        : "locked"
                      : pending(col.leg, col.column)
                        ? "passed"
                        : "ahead";
                const style = STOP_STYLE[stop.kind];
                const key = `${col.leg}-${col.column}-${stop.lane}`;
                const place = { left: `${x(c)}%`, top: `${y(stop.lane)}%` };
                const body = (
                  <>
                    <span className="tm-mark" aria-hidden>
                      {style.mark}
                    </span>
                    <span className="tm-label">{style.label}</span>
                    {record && record.lane === stop.lane && <span className="tm-note">{recordText(record)}</span>}
                  </>
                );
                // Only a stop you can take now is a button; the rest are places on the map.
                return state === "open" ? (
                  <button
                    key={key}
                    type="button"
                    className="tm-stop"
                    data-kind={stop.kind}
                    data-state={state}
                    style={place}
                    onClick={() => onChoose(stop.lane)}
                    aria-label={`${style.label}: ${style.blurb}`}
                    title={style.blurb}
                  >
                    {body}
                  </button>
                ) : (
                  <div key={key} className="tm-stop" data-kind={stop.kind} data-state={state} style={place} title={style.blurb} aria-label={`${style.label} (${state})`} role="img">
                    {body}
                  </div>
                );
              })
            ),
          )}
        </div>
      </div>
    </section>
  );
}

function RoundNode({ round, career, index, left }: { round: TournamentRound; career: CareerState; index: number; left: number }) {
  const opponent = OPPONENTS_BY_ID[career.draw[index] ?? round.opponentId];
  const result = career.results[index];
  const state = result ? (result.won ? "won" : "lost") : career.status === "playing" && career.roundIndex === index ? (career.leg ? "ahead" : "next") : "ahead";
  return (
    <div className="tm-round" data-state={state} style={{ left: `${left}%` }}>
      <span className="tm-round-name">{round.name}</span>
      <span className="tm-round-opp">{opponent?.team.name ?? round.opponentId}</span>
      {round.form ? <span className="tm-round-form">In form +{round.form}</span> : null}
      <span className="tm-round-chip">
        {result ? `${result.won ? "Won" : "Lost"} ${result.sets.map(([h, a]) => `${h}–${a}`).join(" ")}` : `${state === "next" ? "Next · " : ""}Set to ${round.format?.gamesPerSet ?? ""}`}
      </span>
    </div>
  );
}
