import { motion } from "framer-motion";
import type { MatchFormat, OpponentProfile, RoundKind } from "@/types/game";
import { RESPONSE_CONFIG, currentRound, opponentIdOf } from "@/game";
import { cardDef, isDeckCardId, isUpgradedId, type DeckCardId } from "@/data/cards/upgrades";
import { CARD_ROLE, CARD_TYPE_STYLE } from "@/features/cards/cardStyle";
import { TournamentMap } from "./TournamentMap";
import { StopPanel } from "./StopPanel";
import { PlaytestPanel } from "./PlaytestPanel";
import { OPPONENTS_BY_ID } from "@/data/opponents/rivals";
import { HOME_TEAM } from "@/data/players/homeTeam";
import { useCareerStore } from "@/store/careerStore";
import { useCoachStore } from "@/store/coachStore";
import { Logo } from "@/components/Logo";
import { SettingsButton } from "@/features/settings/SettingsPanel";
import { fadeUp } from "@/animation/motion";

const formatLabel = (f: MatchFormat) =>
  `${f.setsToWin === 1 ? "1 set" : `best of ${f.setsToWin * 2 - 1} sets`} to ${f.gamesPerSet} games`;

/**
 * Tournament hub: the run's draw (rounds, opponents, formats, results) and the
 * next opponent's scouting. The only way into a career match.
 */
export function TournamentHub() {
  const def = useCareerStore((s) => s.def);
  const career = useCareerStore((s) => s.career);
  const playRound = useCareerStore((s) => s.playRound);
  const newRun = useCareerStore((s) => s.newRun);
  const chooseStop = useCareerStore((s) => s.chooseStop);
  const resolveStop = useCareerStore((s) => s.resolveStop);
  const travelling = career.leg !== null || career.stop !== null;
  const next = currentRound(def, career);
  const nextOpponent = next ? OPPONENTS_BY_ID[opponentIdOf(def, career, career.roundIndex)] : undefined;
  const lastRound = def.rounds[career.roundIndex];
  const openIntro = useCoachStore((s) => s.openIntro);

  return (
    <main className="mx-auto flex min-h-dvh max-w-5xl flex-col gap-5 px-4 py-5 sm:px-6 lg:py-8" aria-label="Tournament">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <Logo caption={def.info.name} />
        <div className="flex items-center gap-3">
          <div className="text-right">
            <div className="font-display text-lg font-bold tracking-tight">{def.info.name}</div>
            <div className="label text-[0.62rem] text-teal">
              {def.info.tier} · {def.info.venue}
            </div>
          </div>
          <button type="button" onClick={openIntro} className="hub-howto">
            How to play
          </button>
          <SettingsButton />
        </div>
      </header>

      {career.status !== "playing" && (
        <motion.section
          variants={fadeUp}
          initial="initial"
          animate="animate"
          className="panel panel-stripes p-6 text-center"
          aria-label="Run result"
        >
          <h1 className={`font-display text-4xl font-black tracking-tight italic sm:text-5xl ${career.status === "champion" ? "text-lime" : "text-flare"}`}>
            {career.status === "champion" ? "CHAMPIONS" : "KNOCKED OUT"}
          </h1>
          <p className="mt-2 text-fog">
            {career.status === "champion"
              ? `${HOME_TEAM.name} win the ${def.info.name}.`
              : `Out in the ${lastRound?.name.toLowerCase() ?? "draw"}. Every run starts from the quarterfinal.`}
          </p>
          <button
            type="button"
            onClick={() => newRun()}
            className="mt-5 rounded-lg bg-flare px-6 py-3 font-display text-sm font-black text-night uppercase"
            style={{ boxShadow: "var(--shadow-glow-flare)" }}
          >
            New tournament
          </button>
        </motion.section>
      )}

      <TournamentMap def={def} career={career} onChoose={chooseStop} />

      <StopPanel career={career} onResolve={resolveStop} />

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        {next && nextOpponent ? (
          <motion.section key={next.id} variants={fadeUp} initial="initial" animate="animate" className="panel p-4" aria-label="Next match">
            <h2 className="label mb-2">Next · {next.name}</h2>
            {career.debut && career.roundIndex === 0 && def.rounds[0]?.debutOpponentId && (
              <p className="mb-2 font-label text-xs text-teal uppercase">Your first tournament – the draw opens gently. Later runs draw from the whole field.</p>
            )}
            <NextOpponent opponent={nextOpponent} format={next.format ?? def.info.format} kind={next.kind} form={next.form ?? 0} />
            <button
              type="button"
              onClick={playRound}
              disabled={travelling}
              className="mt-4 w-full rounded-lg bg-flare px-4 py-3 font-display text-base font-black tracking-tight text-night uppercase disabled:bg-night/70 disabled:text-fog disabled:ring-1 disabled:ring-chalk/10"
              style={travelling ? undefined : { boxShadow: "var(--shadow-glow-flare)" }}
            >
              {travelling ? "Take your stops on the map first" : `Play the ${next.name.toLowerCase()} →`}
            </button>
          </motion.section>
        ) : (
          <div />
        )}
        <DeckList ids={career.deck} />
      </div>

      <PlaytestPanel />
    </main>
  );

}

/** What a first-time player needs: the style in one plain sentence, their tells, then the details on demand. */
const STYLE: Record<OpponentProfile["archetype"], { name: string; plain: string }> = {
  aggressor: { name: "Big hitters", plain: "They attack: smashes and volleys from the net. Strong defence and Guard keep you in the point." },
  defender: { name: "Wall at the back", plain: "They wait at the back and lob you off the net. Be patient – their shots are safer but weaker." },
  controller: { name: "Readers", plain: "They watch what you repeat and punish it. Mix up your game from rally to rally." },
};

function NextOpponent({ opponent, format, kind, form }: { opponent: OpponentProfile; format: MatchFormat; kind: RoundKind; form: number }) {
  const reads = RESPONSE_CONFIG.archetypes[opponent.archetype];
  const style = STYLE[opponent.archetype];
  return (
    <div>
      <div className="font-display text-2xl leading-tight font-bold tracking-tight">{opponent.team.name}</div>
      <div className="font-label text-sm text-fog uppercase">{opponent.team.players.map((p) => p.name).join(" & ")}</div>
      <p className="mt-2 text-sm text-chalk/85">
        {formatLabel(format)}
        {kind !== "regular" ? " – a big match: a longer set and more room for comebacks." : ". First to win the set goes through."}
      </p>
      {form > 0 && (
        <p data-part="form-note" className="mt-1 text-sm text-chalk/85">
          <b className="text-flare">In form: +{form} threat</b> on every shot – they raise their level deeper in the tournament.
        </p>
      )}
      <h3 className="label mt-4 mb-1 text-[0.62rem]">
        What to expect · <span className="text-flare">{style.name}</span>
      </h3>
      <p className="text-sm text-chalk/90">{style.plain}</p>
      <ul className="mt-2 space-y-1 text-sm text-chalk/85">
        {opponent.scouting.map((note) => (
          <li key={note} className="flex gap-2">
            <span className="text-teal" aria-hidden>
              ▸
            </span>
            {note}
          </li>
        ))}
      </ul>
      <details className="hub-details mt-3">
        <summary className="label cursor-pointer text-[0.62rem]">
          How they react to your cards · they {reads.stick >= 0.55 ? "usually stick to their plan" : "often switch shots"}
        </summary>
        <ul className="mt-1.5 space-y-1 text-sm text-chalk/85">
          {reads.rules.map((r) => (
            <li key={r.read} className="flex gap-2">
              <span className="text-flare" aria-hidden>
                ◆
              </span>
              {r.read}
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}

/** The run deck with copy counts, grouped by card type. */
function DeckList({ ids }: { ids: readonly string[] }) {
  const counts = new Map<DeckCardId, number>();
  for (const id of ids) if (isDeckCardId(id)) counts.set(id, (counts.get(id) ?? 0) + 1);
  const order = ["attack", "position", "defense", "tactic"] as const;
  const rows = [...counts.entries()].sort(
    ([a], [b]) => order.indexOf(cardDef(a).type) - order.indexOf(cardDef(b).type) || cardDef(a).name.localeCompare(cardDef(b).name),
  );
  return (
    <section className="panel p-4" aria-label="Your deck">
      <h2 className="label mb-2">Your deck · {ids.length} cards</h2>
      {/* Deck identity: how many cards serve each plan. */}
      <p className="mb-3 flex flex-wrap gap-1.5" aria-label="Cards per role">
        {(Object.keys(CARD_ROLE) as (keyof typeof CARD_ROLE)[]).map((role) => {
          const n = ids.filter((id) => isDeckCardId(id) && cardDef(id).role === role).length;
          return (
            <span key={role} title={CARD_ROLE[role].blurb} className={`ed-role-chip ${n === 0 ? "opacity-40" : ""}`}>
              {CARD_ROLE[role].label} <b>{n}</b>
            </span>
          );
        })}
      </p>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
        {rows.map(([id, n]) => (
          <li key={id} className="flex items-baseline gap-2" title={cardDef(id).description}>
            <span className="h-2 w-2 shrink-0 rounded-sm" style={{ background: CARD_TYPE_STYLE[cardDef(id).type].color }} aria-hidden />
            <span className={`truncate ${isUpgradedId(id) ? "font-semibold text-chalk" : "text-chalk/90"}`}>{cardDef(id).name}</span>
            <span className="ml-auto font-label text-xs text-fog tabular-nums">×{n}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
