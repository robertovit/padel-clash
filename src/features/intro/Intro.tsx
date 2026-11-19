import { motion } from "framer-motion";
import { Logo } from "@/components/Logo";
import { fadeUp } from "@/animation/motion";

const STEPS = [
  {
    n: "1",
    title: "Read their shot",
    body: "Each point, the rivals show the shot they plan and its threat: the red number.",
    tone: "flare",
  },
  {
    n: "2",
    title: "Play your cards",
    body: "Cards add pressure (your blue number), Guard that takes points off their threat, or move you on court.",
    tone: "lime",
  },
  {
    n: "3",
    title: "Higher number wins",
    body: "When you end the rally, the higher number wins the point. They may switch shots, so cover more than one.",
    tone: "teal",
  },
] as const;

const TONE = { flare: "text-flare", lime: "text-lime", teal: "text-teal" } as const;

/**
 * First screen of a new player: what the game is and how a point works, in
 * three steps. Shown once (it is a coach lesson id), and again from the hub's
 * "How to play".
 */
export function Intro({ onStart, again, team, tournament }: { onStart: () => void; again: boolean; team: string; tournament: string }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-4xl flex-col justify-center gap-6 px-4 py-8 sm:px-6" aria-label="How to play">
      <Logo caption={tournament} />
      <motion.section variants={fadeUp} initial="initial" animate="animate" className="panel p-5 sm:p-7">
        <p className="label mb-2 text-teal">A padel strategy game with cards</p>
        <h1 className="font-display text-3xl leading-tight font-black tracking-tight text-balance sm:text-5xl">
          Win the {tournament}, one point at a time.
        </h1>
        <p className="mt-3 max-w-[60ch] text-chalk/85">
          You lead the {team} through a three-match tournament. Every point is a duel against the rival pair: read what
          they are about to play and answer it with the cards in your hand.
        </p>

        <h2 className="label mt-6 mb-3">How a point works</h2>
        <ol className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-3">
          {STEPS.map((s) => (
            <li key={s.n} className="intro-step">
              <span className={`font-display text-4xl leading-none font-black ${TONE[s.tone]}`} aria-hidden>
                {s.n}
              </span>
              <div className="min-w-0">
                <h3 className="font-display text-lg leading-tight font-bold">{s.title}</h3>
                <p className="mt-1 text-sm text-chalk/85">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>

        <h2 className="label mt-6 mb-2">The tournament</h2>
        <p className="max-w-[60ch] text-sm text-chalk/85">
          Quarterfinal, semifinal, final – lose once and the run is over. Between matches you travel the map and pick stops that add,
          remove or upgrade cards, so your deck gets stronger for the next rival.
        </p>

        <button
          type="button"
          onClick={onStart}
          className="mt-6 w-full rounded-lg bg-flare px-4 py-3 font-display text-base font-black tracking-tight text-night uppercase sm:w-auto sm:px-8"
          style={{ boxShadow: "var(--shadow-glow-flare)" }}
        >
          {again ? "Back to the tournament" : "Start the tournament →"}
        </button>
      </motion.section>
    </main>
  );
}
