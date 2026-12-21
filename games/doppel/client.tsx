"use client";

import { useEffect, useRef, useState } from "react";
import type { GameClientProps } from "@/shared/client-game";
import { Note, PlayerChip, TimerBar, useSecondsLeft, useTicker } from "@/components/game-ui";
import { RollingNumber } from "@/components/RollingNumber";
import type { Player } from "@/shared/types";
import { feedback, sfx } from "@/lib/feedback";
import {
  BOOSTS,
  CREATIVE_PTS,
  FIRST_PTS,
  HINTS,
  LIMIT_MS,
  REVEAL_COST,
  SECOND_PTS,
  type BoardRow,
  type DoppelAction,
  type DoppelEvent,
  type DoppelView,
  type MyRun,
  type PhraseResult,
} from "./shared";

type Props = GameClientProps<DoppelView, DoppelAction>;

const GOOD = "#4ade80";
const BAD = "#ff5d73";

const CSS = `
.dw-clue { font-family: var(--font-display); font-weight: 900; letter-spacing: -.02em; line-height: 1; }
.dw-in { width: 100%; min-width: 0; height: 3.4rem; border-radius: .8rem; padding: 0 1rem; font-size: 1.35rem; font-weight: 700;
  background: var(--color-panel-2); border: 1.5px solid var(--color-line); color: var(--color-text); outline: none;
  text-transform: lowercase; transition: border-color .15s ease, box-shadow .15s ease; }
.dw-in:focus { border-color: var(--acc); box-shadow: 0 0 0 3px color-mix(in oklab, var(--acc) 25%, transparent); }
.dw-in:disabled { opacity: .5; }
.dw-letter { display: inline-grid; place-items: center; min-width: 1.9rem; height: 1.9rem; padding: 0 .35rem; border-radius: .45rem;
  font-family: var(--font-display); font-weight: 800; text-transform: uppercase; background: color-mix(in oklab, var(--acc) 18%, var(--color-panel-2));
  border: 1.5px solid color-mix(in oklab, var(--acc) 55%, transparent); color: var(--acc); letter-spacing: .12em; }
.dw-pop { animation: dw-pop .35s cubic-bezier(.2,1.4,.4,1) both; }
@keyframes dw-pop { from { transform: translateY(10px) scale(.96); opacity: 0; } to { transform: none; opacity: 1; } }
.dw-shake { animation: dw-shake .4s ease both; }
@keyframes dw-shake { 0%,100% { transform: none; } 20% { transform: translateX(-8px); } 40% { transform: translateX(7px); } 60% { transform: translateX(-5px); } 80% { transform: translateX(3px); } }
.dw-count { animation: dw-count .9s cubic-bezier(.2,1.6,.4,1) both; }
@keyframes dw-count { 0% { transform: scale(2); opacity: 0; } 30% { transform: scale(1); opacity: 1; } 100% { transform: scale(.9); opacity: .85; } }
.dw-dot { width: .55rem; height: .55rem; border-radius: 999px; background: var(--color-line); }
.dw-dot[data-s="cur"] { background: var(--acc); }
.dw-dot[data-s="ok"] { background: ${GOOD}; } .dw-dot[data-s="bad"] { background: ${BAD}; }
.dw-pip { width: .7rem; height: .7rem; border-radius: 999px; border: 1.5px solid var(--acc); }
.dw-pip[data-on="true"] { background: var(--acc); }
`;

const WHY: Record<DoppelEvent["why"], string> = {
  letters: "Both words must start with the same letter (no guess used)",
  clue: "Use new words, not the phrase's own (no guess used)",
  repeat: "You already tried that one",
  wrong: "Not quite a twist",
};

export default function Doppelword({ view, me, byId, isPlayer, act, serverNow, onEvent, accent, players }: Props) {
  useTicker(250);
  const run = view?.me ?? null;
  const live = !!view && !!run && isPlayer && view.phase === "play" && !run.done && serverNow() >= run.startedAt;
  const [adj, setAdj] = useState("");
  const [noun, setNoun] = useState("");
  const [msg, setMsg] = useState<{ text: string; n: number; bad: boolean } | null>(null);
  const [skipArm, setSkipArm] = useState(false);
  const msgN = useRef(0);
  const adjRef = useRef<HTMLInputElement>(null);
  const nounRef = useRef<HTMLInputElement>(null);

  // New phrase: clear the boxes and focus the first one.
  const key = run ? `${run.idx}` : "";
  const [seenKey, setSeenKey] = useState(key);
  if (key !== seenKey) {
    setSeenKey(key);
    setAdj("");
    setNoun("");
    setMsg(null);
    setSkipArm(false);
  }
  useEffect(() => {
    if (live) adjRef.current?.focus();
  }, [live, key]);

  // Revealed letters prefill the boxes when they're empty or shorter.
  const shownKey = run ? run.shown.join("|") : "";
  const [seenShown, setSeenShown] = useState(shownKey);
  if (run && shownKey !== seenShown) {
    setSeenShown(shownKey);
    if (!adj.toLowerCase().startsWith(run.shown[0])) setAdj(run.shown[0]);
    if (!noun.toLowerCase().startsWith(run.shown[1])) setNoun(run.shown[1]);
  }

  useEffect(
    () =>
      onEvent((e) => {
        const ev = e as DoppelEvent;
        if (ev?.t !== "no") return;
        setMsg({ text: `${ev.guess.toUpperCase()}: ${WHY[ev.why]}`, n: ++msgN.current, bad: ev.why === "wrong" });
        feedback("error");
      }),
    [onEvent],
  );

  const prev = useRef<{ results: number; phase: string } | null>(null);
  useEffect(() => {
    if (!view) return;
    const p = prev.current;
    const now = { results: run?.results.length ?? 0, phase: view.phase };
    prev.current = now;
    if (!p) return;
    if (p.phase === "ready" && now.phase === "play") feedback("go");
    if (now.results > p.results && run) feedback(run.results[now.results - 1].ok ? "score" : "out");
  }, [view, run]);

  if (!view) return <Note>Shuffling the phrases…</Note>;

  const submit = () => {
    if (!live || !run) return;
    const a = adj.trim();
    const n = noun.trim();
    if (!a) return adjRef.current?.focus();
    if (!n) return nounRef.current?.focus();
    if (a[0].toLowerCase() !== n[0].toLowerCase()) {
      setMsg({ text: WHY.letters, n: ++msgN.current, bad: false });
      feedback("error");
      return;
    }
    sfx("pop");
    act({ type: "guess", p: run.idx, a, n });
  };

  const shown: MyRun | null = run ?? view.watch?.run ?? null;
  const watching = !run && view.watch ? byId[view.watch.id] : undefined;
  const solo = players.length === 1;
  const now = serverNow();
  const between = !!shown && !shown.done && now < shown.startedAt && view.phase === "play";
  const last = shown?.results[shown.results.length - 1];

  return (
    <div className="@container mx-auto w-full max-w-[960px]" style={{ "--acc": accent } as React.CSSProperties}>
      <style href="ruckus-doppel" precedence="default">
        {CSS}
      </style>
      <div className="flex flex-col gap-3 @3xl:flex-row @3xl:items-start">
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          {view.phase === "ready" ? (
            <Ready view={view} serverNow={serverNow} />
          ) : !shown ? (
            <Note>Waiting for players…</Note>
          ) : shown.done ? (
            <Summary run={shown} who={watching} />
          ) : (
            <div className="card relative overflow-hidden p-3 sm:p-4">
              {watching && (
                <div className="mb-2 flex items-center justify-center gap-2 text-sm text-muted">
                  Watching <PlayerChip player={watching} size="sm" />
                </div>
              )}
              <Header view={view} run={shown} />
              <div className="mt-2 opacity-60">
                <TimerBar endsAt={between ? null : shown.endsAt} total={LIMIT_MS} serverNow={serverNow} color={accent} />
              </div>
              {between && last ? (
                <Between result={last} startsAt={shown.startedAt} serverNow={serverNow} next={shown.idx + 1} />
              ) : (
                <div key={shown.idx} className="dw-pop mt-5 flex flex-col items-center gap-4">
                  <span className="label">Twist this phrase</span>
                  <div className="dw-clue text-center text-4xl sm:text-5xl" style={{ color: "var(--acc)" }}>
                    {shown.clue[0]} {shown.clue[1]}
                  </div>
                  <div className="flex min-h-8 items-center gap-2 text-sm text-muted">
                    {shown.shown[0] ? (
                      <>
                        <span className="dw-letter">{shown.shown[0]}…</span>
                        <span className="dw-letter">{shown.shown[1]}…</span>
                      </>
                    ) : (
                      <span>Adjective + noun, same first letter</span>
                    )}
                  </div>
                  {live ? (
                    <form
                      className="flex w-full max-w-[34rem] flex-col gap-2 sm:flex-row"
                      onSubmit={(e) => {
                        e.preventDefault();
                        submit();
                      }}
                    >
                      <input
                        ref={adjRef}
                        className="dw-in"
                        value={adj}
                        placeholder="adjective"
                        autoComplete="off"
                        autoCapitalize="off"
                        spellCheck={false}
                        maxLength={30}
                        aria-label="Adjective"
                        onChange={(e) => setAdj(e.target.value.replace(/\s/g, ""))}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            nounRef.current?.focus();
                          }
                        }}
                      />
                      <input
                        ref={nounRef}
                        className="dw-in"
                        value={noun}
                        placeholder="noun"
                        autoComplete="off"
                        autoCapitalize="off"
                        spellCheck={false}
                        maxLength={30}
                        aria-label="Noun"
                        onChange={(e) => setNoun(e.target.value.replace(/\s/g, ""))}
                        onKeyDown={(e) => {
                          if (e.key === "Backspace" && !noun) adjRef.current?.focus();
                        }}
                      />
                      <button type="submit" className="btn btn-primary min-h-[3.4rem] px-6 text-lg">
                        Twist
                      </button>
                    </form>
                  ) : (
                    <p className="text-sm text-muted">Their guesses so far: {shown.misses.join(", ") || "none yet"}</p>
                  )}
                  <p
                    key={msg?.n ?? 0}
                    className={`min-h-5 text-center text-sm ${msg ? `dw-shake ${msg.bad ? "text-[#ff8da0]" : "text-text"}` : "text-muted"}`}
                    aria-live="polite"
                  >
                    {msg?.text ??
                      `${shown.guessesLeft} guess${shown.guessesLeft === 1 ? "" : "es"} left on this phrase`}
                  </p>
                  {shown.misses.length > 0 && (
                    <div className="flex flex-wrap justify-center gap-1.5 font-mono text-xs uppercase">
                      {shown.misses.map((m) => (
                        <span key={m} className="rounded-md border border-line px-2 py-1 text-muted line-through">
                          {m}
                        </span>
                      ))}
                    </div>
                  )}
                  {live && (
                    <div className="flex flex-wrap justify-center gap-2">
                      <button className="btn min-h-10 px-4" disabled={!shown.canHint} onClick={() => act({ type: "hint", p: shown.idx })}>
                        🔤 Letter hint <Pips left={shown.hintsLeft} of={HINTS} />
                      </button>
                      <button className="btn min-h-10 px-4" disabled={!shown.canBoost} onClick={() => act({ type: "boost", p: shown.idx })}>
                        🚀 Boost <Pips left={shown.boostsLeft} of={BOOSTS} />
                      </button>
                      <button
                        className="btn min-h-10 px-4"
                        style={skipArm ? { borderColor: BAD, color: BAD } : undefined}
                        onClick={() => {
                          if (skipArm) act({ type: "skip", p: shown.idx });
                          else setSkipArm(true);
                        }}
                      >
                        {skipArm ? "Skip? Scores 0" : "Skip"}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
        {(!solo || !isPlayer) && <Board view={view} byId={byId} me={me} />}
        {solo && isPlayer && view.phase !== "ready" && <ScoringCard />}
      </div>
    </div>
  );
}

function Pips({ left, of }: { left: number; of: number }) {
  return (
    <span className="ml-1 inline-flex gap-1 align-middle" aria-label={`${left} of ${of} left`}>
      {Array.from({ length: of }, (_, i) => (
        <span key={i} className="dw-pip" data-on={i < left} />
      ))}
    </span>
  );
}

function Ready({ view, serverNow }: { view: DoppelView; serverNow: () => number }) {
  const secs = useSecondsLeft(view.startsAt, serverNow);
  useEffect(() => {
    if (secs > 0) sfx("tick");
  }, [secs]);
  return (
    <div className="card grid min-h-[22rem] place-items-center p-6 text-center">
      <div>
        <div className="label mb-2">{view.n} phrases · easy to hard</div>
        <div key={secs} className="dw-count font-display text-8xl font-black" style={{ color: "var(--acc)", textShadow: "0 0 40px var(--acc)" }}>
          {secs || "GO"}
        </div>
        <p className="mt-3 text-sm text-muted">
          <i>tasty supper</i> → <b className="text-text">delicious dinner</b>: same meaning, same first letter.
        </p>
      </div>
    </div>
  );
}

function Header({ view, run }: { view: DoppelView; run: MyRun }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <div className="label">
          Phrase {Math.min(run.idx + 1, view.n)} of {view.n}
        </div>
        <div className="mt-1.5 flex gap-1.5" aria-hidden>
          {Array.from({ length: view.n }, (_, i) => (
            <span key={i} className="dw-dot" data-s={i < run.results.length ? (run.results[i].ok ? "ok" : "bad") : i === run.idx ? "cur" : ""} />
          ))}
        </div>
      </div>
      <div className="text-right">
        <div className="label">Points</div>
        <div className="font-mono text-2xl font-bold">
          <RollingNumber value={run.total} />
        </div>
      </div>
    </div>
  );
}

function Between({ result, startsAt, serverNow, next }: { result: PhraseResult; startsAt: number; serverNow: () => number; next: number }) {
  const secs = useSecondsLeft(startsAt, serverNow);
  return (
    <div className="dw-pop mt-4 flex flex-col items-center gap-3 py-2 text-center">
      <div className="font-display text-3xl font-black" style={{ color: result.ok ? GOOD : BAD }}>
        {result.ok ? (result.creative ? "Creative twist! ✨" : result.tries === 1 ? "Perfect twist!" : "Twisted!") : "Missed this one"}
      </div>
      <ResultLine result={result} />
      <div className="label mt-2">Phrase {next} in {secs}…</div>
    </div>
  );
}

function ResultLine({ result }: { result: PhraseResult }) {
  return (
    <div className="flex flex-col items-center gap-1 text-sm">
      <div className="text-muted">
        {result.clue.join(" ")} →{" "}
        <b className="text-text uppercase">{result.got ?? result.answer}</b>
        {result.ok && <span className="ml-2 font-mono font-bold" style={{ color: GOOD }}>+{result.points}</span>}
      </div>
      {result.creative && <div className="text-xs text-muted">intended: {result.answer}</div>}
      {result.alts.length > 0 && <div className="text-xs text-muted">also worked: {result.alts.join(" · ")}</div>}
    </div>
  );
}

function Summary({ run, who }: { run: MyRun; who?: Player }) {
  return (
    <div className="card flex flex-col gap-3 p-4">
      <div className="flex items-center justify-between">
        <div className="label">{who ? <>{who.name}&apos;s twists</> : "Your twists"}</div>
        <div className="font-mono text-2xl font-bold">{run.total} pts</div>
      </div>
      <ol className="flex flex-col gap-2">
        {run.results.map((r, i) => (
          <li key={i} className="rounded-lg border border-line p-2" style={{ borderColor: r.ok ? `${GOOD}55` : `${BAD}55` }}>
            <ResultLine result={r} />
          </li>
        ))}
      </ol>
      <p className="text-center text-xs text-muted">Waiting for everyone to finish…</p>
    </div>
  );
}

function Board({ view, byId, me }: { view: DoppelView; byId: Record<string, Player>; me: string }) {
  const rows: BoardRow[] = view.board.slice().sort((a, b) => b.total - a.total || b.idx - a.idx);
  return (
    <aside className="card flex w-full flex-col gap-2 p-3 @3xl:w-64">
      <div className="label">Standings</div>
      {rows.map((r) => {
        const p = byId[r.id];
        return (
          <div key={r.id} className="flex items-center justify-between gap-2" style={r.id === me ? { fontWeight: 700 } : undefined}>
            {p ? <PlayerChip player={p} size="sm" /> : <span>?</span>}
            <span className="font-mono text-sm">
              {r.done ? "✓" : `${Math.min(r.idx + 1, view.n)}/${view.n}`} · {r.total}
            </span>
          </div>
        );
      })}
    </aside>
  );
}

function ScoringCard() {
  return (
    <aside className="card flex w-full flex-col gap-1.5 p-3 text-sm text-muted @3xl:w-64">
      <div className="label">Scoring</div>
      <div>1st guess <b className="text-text">{FIRST_PTS}</b> · 2nd <b className="text-text">{SECOND_PTS}</b></div>
      <div>Creative twist <b className="text-text">+{CREATIVE_PTS}</b></div>
      <div>Each revealed letter <b className="text-text">−{REVEAL_COST}</b></div>
      <div>Speed bonus up to <b className="text-text">+10</b></div>
    </aside>
  );
}
