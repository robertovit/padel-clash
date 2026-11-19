import { useMemo, type ReactNode } from "react";
import type { RallyCause, RallyFactor, StatusEffect, TeamId } from "@/types/game";
import { AnimatePresence, motion } from "framer-motion";
import { HABIT_WORDS, RALLY_CONFIG, RESPONSE_CONFIG, habitsOf, previewRally, tacticalOutlook } from "@/game";
import { selectBoard, useMatchStore } from "@/store/matchStore";
import { situationOf } from "./situation";
import { FATIGUE_DESCRIPTION } from "@/data/statuses";
import { Meter } from "@/components/Meter";
import { StatusChip } from "@/components/StatusChip";
import { ShotIcon } from "@/components/ShotIcon";
import { PlayerAttributes } from "@/features/players/PlayerAttributes";
import { fadeUp } from "@/animation/motion";

/**
 * Coach's board: one panel, read top to bottom in priority order –
 * what's happening (or what happened), what they will do, why the numbers
 * are what they are, team condition and the rally log.
 */
export function TacticalPanel() {
  const match = useMatchStore(selectBoard);
  const preview = useMemo(() => previewRally(match), [match]);
  const situation = situationOf(match);
  const { intent, plan, outcome, receiver: receiverRole } = match.rally;
  const outlook = useMemo(() => tacticalOutlook(match), [match]);
  const planHitter = match.opponent.team.players.find((p) => p.role === plan.hitter);
  const tendencies_ = RESPONSE_CONFIG.archetypes[match.opponent.archetype];
  const { tendencies, scouting } = match.opponent;
  const receiver = match.home.players.find((p) => p.role === receiverRole);
  const receiveAttr = RALLY_CONFIG.receiveAttribute[match.rally.positions.home];

  // Before resolution: base values + live modifiers. After: the factors that were actually used.
  const factors: RallyFactor[] = outcome
    ? outcome.factors
    : [
        { team: "home", label: "Card pressure", amount: match.rally.pressure, reason: "" },
        { team: "away", label: intent.move.name, amount: match.rally.threat, reason: "" },
        ...preview.modifiers,
      ];

  return (
    <aside
      className="area-panel panel flex min-h-0 flex-col divide-y divide-chalk/8 lg:overflow-y-auto"
      aria-label="Tactical information"
    >
      {outcome ? (
        <Section title={`Rally ${outcome.rally} result`} accent={outcome.winner === "home" ? "bg-lime" : "bg-flare"} className="lg:hidden">
          <motion.div key={outcome.rally} variants={fadeUp} initial="initial" animate="animate">
            <div className={`font-display text-lg leading-tight font-semibold ${outcome.winner === "home" ? "text-lime" : "text-flare"}`}>
              {outcome.winner === "home" ? "Point to you" : "Point to the rivals"} · {outcome.home.total}–{outcome.away.total}
            </div>
            <CauseLine cause={outcome.cause} won={outcome.winner === "home"} />
            {/* On desktop the explanation sits next to the Next rally button instead. */}
            <p className="mt-1 text-sm text-chalk/90 lg:hidden">{outcome.explanation}</p>
          </motion.div>
        </Section>
      ) : null}

      <Section title="Rival plan" accent="bg-flare">
        <AnimatePresence mode="wait">
          <motion.div
            key={`${match.rally.number}-${plan.move.id}`}
            variants={fadeUp}
            initial="initial"
            animate="animate"
            exit="exit"
            className="flex items-center gap-3"
          >
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-flare/12 text-flare ring-1 ring-flare/40">
              <ShotIcon kind={plan.move.kind} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-display text-base leading-tight font-semibold">{plan.move.name}</div>
              <div className="font-label text-sm text-fog uppercase">
                {planHitter?.name ?? "Rival"}
                {!outcome && (
                  <>
                    {" "}
                    · threat <b className="text-flare">{preview.away}</b>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
        <p className="mt-2 text-sm text-chalk/75">{plan.move.description}</p>
        {plan.reasons.length > 0 && (
          <ul className="mt-1.5 space-y-0.5">
            {plan.reasons.map((r) => (
              <li key={r} className="flex gap-2 text-sm text-flare">
                <span aria-hidden>◆</span>
                {r}
              </li>
            ))}
          </ul>
        )}
        {outcome ? (
          <p className={`mt-2 rounded-md px-3 py-1.5 text-sm ring-1 ${outcome.response.switched ? "bg-flare/10 ring-flare/40" : "bg-teal/10 ring-teal/30"}`}>
            {outcome.response.switched ? (
              <>
                They switched to <b>{outcome.response.actualName}</b>
                {outcome.response.reads[0] ? <span className="text-fog"> – {outcome.response.reads[0]}</span> : null}
              </>
            ) : (
              <>They stuck to the plan.</>
            )}
          </p>
        ) : (
          receiver && (
            <p className="mt-1.5 font-label text-sm text-fog">
              <span className="text-lime">▸ {receiver.name}</span> takes it{match.rally.receiverSwapped ? " (¡Mía!)" : ""} · {receiveAttr}{" "}
              <b className="text-chalk">{receiver.attributes[receiveAttr]}</b>/5
            </p>
          )
        )}
        {/* A Controller plays against your habits: say what they have read so far (words, from earlier rallies). */}
        {match.opponent.archetype === "controller" && (
          <p data-part="habit-read" className="mt-2 font-label text-xs text-fog">
            <span className="text-flare">Their read of you:</span>{" "}
            {habitsOf(match.habits).length
              ? habitsOf(match.habits).map((h) => HABIT_WORDS[h]).join(" · ")
              : "nothing yet – vary your game to keep it that way"}
          </p>
        )}
        {!outcome && situation.stakes && (
          <p className="mt-3 flex gap-2 rounded-md bg-flare/10 px-3 py-2 text-sm text-chalk ring-1 ring-flare/40">
            <span aria-hidden className="text-flare">★</span>
            {situation.stakes}
          </p>
        )}
        {/* On phones the action bar is compact, so the coaching tip lives here. */}
        {!outcome && (
          <p className="mt-3 flex gap-2 rounded-md bg-teal/10 px-3 py-2 text-sm text-chalk ring-1 ring-teal/25 lg:hidden">
            <span aria-hidden className="text-teal">◆</span>
            {situation.tip}
          </p>
        )}
      </Section>

      {/* Everything else is one click away: the essentials stay readable at a glance. */}
      <details className="group/details border-t border-chalk/8" data-part="panel-details">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 select-none">
          <span className="h-3 w-1 -skew-x-12 rounded-sm bg-fog/60" />
          <span className="label">Details · options, numbers, condition, log</span>
          <span className="ml-auto text-fog transition group-open/details:rotate-90">›</span>
        </summary>
        <div className="divide-y divide-chalk/8 border-t border-chalk/8">
      {!outcome && (
        <Section title="Read of the rally" accent="bg-lime">
          <div className="font-display text-lg leading-tight font-semibold tracking-tight">{situation.headline}</div>
          <p className="mt-1 text-sm text-fog">{situation.detail}</p>
        </Section>
      )}

      {!outcome && (
        <Section title="Their options vs your plan" accent="bg-flare">
          <ul className="space-y-1.5">
            {outlook.rows.map((row) => (
              <li key={row.move.id} className="text-[0.85rem]">
                <div className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate">
                    {row.move.name}
                    {row.isPlan && <span className="ml-1 font-label text-[0.65rem] tracking-wider text-fog uppercase">plan</span>}
                  </span>
                  <Chip tone={row.likelihood === "likely" ? "chalk" : "fog"}>{row.likelihood}</Chip>
                  <Chip tone={row.coverage === "covered" ? "lime" : row.coverage === "contested" ? "chalk" : "flare"}>{row.coverage}</Chip>
                </div>
                {!row.isPlan && row.reads[0] && row.likelihood !== "unlikely" && <p className="mt-0.5 text-xs text-fog">{row.reads[0]}</p>}
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title={outcome ? "How it was decided" : "Why these numbers (vs their plan)"} accent="bg-teal">
        <ul className="space-y-1 text-[0.85rem]">
          {factors.map((f, i) => (
            <Row key={`${f.team}-${f.label}`} label={f.label} value={f.amount} tone={f.team === "home" ? "lime" : "flare"} signed={i > 1} />
          ))}
          {outcome && (
            <>
              <Row label="Your roll" value={outcome.home.variance} tone="lime" signed />
              <Row label="Rival roll" value={outcome.away.variance} tone="flare" signed />
            </>
          )}
        </ul>
        {outcome?.decidedByLuck && <p className="mt-2 font-label text-xs font-semibold text-teal uppercase">The rolls decided this one</p>}
      </Section>

      <Section title="Condition" accent="bg-teal">
        <FatigueRow label="You" team="home" value={match.fatigue.home} />
        <FatigueRow label="Rivals" team="away" value={match.fatigue.away} />
        <StatusRow label="You" team="home" statuses={match.statuses.home} />
        <StatusRow label="Rivals" team="away" statuses={match.statuses.away} />
      </Section>

      <Section title="Rally log" accent="bg-fog/60">
        <ol className="space-y-1 text-[0.82rem]">
          {match.rally.log.map((e) => (
            <li key={e.id} className="flex gap-2">
              <span className={`mt-0.5 font-label text-[0.65rem] font-bold uppercase ${e.kind === "resolve" ? (e.team === "home" ? "text-lime" : "text-flare") : "text-fog"}`}>
                {e.kind === "start" ? "Serve" : e.kind === "card" ? "Card" : "Point"}
              </span>
              <span className="text-chalk/80">{e.text}</span>
            </li>
          ))}
        </ol>
      </Section>

        </div>
      </details>

      <details className="group border-t border-chalk/8 px-4 py-3">
        <summary className="flex cursor-pointer list-none items-center gap-2 select-none">
          <span className="h-3 w-1 -skew-x-12 rounded-sm bg-fog/60" />
          <span className="label">Players · attributes</span>
          <span className="ml-auto text-fog transition group-open:rotate-90">›</span>
        </summary>
        <div className="mt-3 space-y-4">
          {match.home.players.map((p) => (
            <PlayerAttributes key={p.id} player={p} color={match.home.color} />
          ))}
          {match.opponent.team.players.map((p) => (
            <PlayerAttributes key={p.id} player={p} color={match.opponent.team.color} />
          ))}
        </div>
      </details>

      <details className="group border-t border-chalk/8 px-4 py-3">
        <summary className="flex cursor-pointer list-none items-center gap-2 select-none">
          <span className="h-3 w-1 -skew-x-12 rounded-sm bg-fog/60" />
          <span className="label">
            Scouting · {match.opponent.team.name} <span className="text-flare">({ARCHETYPE_LABEL[match.opponent.archetype]})</span>
          </span>
          <span className="ml-auto text-fog transition group-open:rotate-90">›</span>
        </summary>
        <div className="mt-3 space-y-2.5">
          <Meter label="Aggression" value={tendencies.aggression} color="var(--color-flare)" />
          <Meter label="Net control" value={tendencies.netControl} color="var(--color-teal)" />
          <Meter label="Lobbing" value={tendencies.lobbing} color="var(--color-lime)" />
          <Meter label="Consistency" value={tendencies.consistency} color="#d7def0" />
          <p className="pt-1 font-label text-xs tracking-wider text-fog uppercase">
            How they respond · stick to the plan {tendencies_.stick >= 0.55 ? "most of the time" : "less than half the time"}
          </p>
          <ul className="space-y-1 text-[0.82rem] text-chalk/80">
            {tendencies_.rules.map((rule) => (
              <li key={rule.read} className="flex gap-2">
                <span className="text-flare">◆</span>
                {rule.read}
              </li>
            ))}
          </ul>
          <ul className="space-y-1 pt-1 text-[0.82rem] text-chalk/80">
            {scouting.map((note) => (
              <li key={note} className="flex gap-2">
                <span className="text-teal">▸</span>
                {note}
              </li>
            ))}
          </ul>
        </div>
      </details>
    </aside>
  );
}

const ARCHETYPE_LABEL = { aggressor: "Aggressor", defender: "Defender", controller: "Controller" } as const;

export const CAUSE_LABEL: Record<RallyCause["kind"], string> = {
  bounce: "Bounce",
  read: "Read",
  answered: "Answered",
  commitment: "Commitment",
  saved: "Saved",
};

/** One-line cause of the result, classified from the actual resolution (never blames a bounce on the player). */
export function CauseLine({ cause, won }: { cause: RallyCause; won: boolean }) {
  const tone = cause.kind === "bounce" || cause.kind === "saved" ? "fog" : won ? "lime" : "flare";
  return (
    <p className="mt-1.5 flex items-baseline gap-2 text-sm text-chalk">
      <Chip tone={tone}>{CAUSE_LABEL[cause.kind]}</Chip>
      <span>{cause.text}</span>
    </p>
  );
}

function Section({ title, accent, children, className = "" }: { title: string; accent: string; children: ReactNode; className?: string }) {
  return (
    <section className={`px-4 py-3 ${className}`}>
      <h2 className="mb-2 flex items-center gap-2">
        <span className={`h-3 w-1 -skew-x-12 rounded-sm ${accent}`} />
        <span className="label">{title}</span>
      </h2>
      {children}
    </section>
  );
}

function Row({ label, value, tone, signed }: { label: string; value: number; tone: "lime" | "flare"; signed?: boolean }) {
  return (
    <li className="flex justify-between gap-3">
      <span className="truncate text-fog">{label}</span>
      <span className={`font-semibold tabular-nums ${tone === "lime" ? "text-lime" : "text-flare"}`}>
        {signed && value > 0 ? "+" : ""}
        {value}
      </span>
    </li>
  );
}

function FatigueRow({ label, team, value }: { label: string; team: TeamId; value: number }) {
  const max = RALLY_CONFIG.maxFatigue;
  return (
    <div className="flex min-h-7 items-center gap-2" title={FATIGUE_DESCRIPTION}>
      <span className="label w-12 shrink-0 text-[0.62rem]">{label}</span>
      <span className="font-label text-xs text-fog uppercase">Fatigue</span>
      <div className="flex gap-1" aria-label={`${label} fatigue ${value} of ${max}`}>
        {Array.from({ length: max }, (_, i) => (
          <span
            key={i}
            className={`h-2.5 w-3 -skew-x-12 rounded-sm transition-colors ${
              i < value ? (team === "home" ? "bg-flare" : "bg-lime") : "bg-night ring-1 ring-chalk/10"
            }`}
          />
        ))}
      </div>
    </div>
  );
}

function StatusRow({ label, team, statuses }: { label: string; team: TeamId; statuses: readonly StatusEffect[] }) {
  return (
    <div className="flex min-h-8 items-center gap-2">
      <span className="label w-12 shrink-0 text-[0.62rem]">{label}</span>
      <div className="flex flex-wrap gap-1.5">
        <AnimatePresence>
          {statuses.map((s) => (
            <StatusChip key={s.id} status={s} team={team} />
          ))}
        </AnimatePresence>
        {statuses.length === 0 && <span className="font-label text-sm text-fog/50">No status effects</span>}
      </div>
    </div>
  );
}

function Chip({ tone, children }: { tone: "lime" | "chalk" | "fog" | "flare"; children: ReactNode }) {
  const tones = {
    lime: "bg-lime/15 text-lime ring-lime/30",
    chalk: "bg-chalk/10 text-chalk ring-chalk/20",
    fog: "bg-night/60 text-fog ring-chalk/10",
    flare: "bg-flare/15 text-flare ring-flare/40",
  } as const;
  return <span className={`shrink-0 rounded px-1.5 py-0.5 font-label text-[0.65rem] font-bold tracking-wider uppercase ring-1 ${tones[tone]}`}>{children}</span>;
}
