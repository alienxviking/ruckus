"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { GameClientProps } from "@/shared/client-game";
import { Note, PlayerChip, TimerBar, useSecondsLeft, useTicker } from "@/components/game-ui";
import { Confetti } from "@/components/Confetti";
import { RollingNumber } from "@/components/RollingNumber";
import type { Player } from "@/shared/types";
import { feedback, sfx } from "@/lib/feedback";
import {
  MIN_LEN,
  RACK_LEN,
  wordPoints,
  type AnagramEvent,
  type RackReveal,
  type RushAction,
  type RushRow,
  type RushView,
} from "./shared";

type Props = GameClientProps<RushView, RushAction>;

const INK = "#0a0d02";
const GOOD = "#c6f432";
const BAD = "#ff5d73";

const CSS = `
.ar-row { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: clamp(4px, 1.6cqw, 9px); width: 100%; max-width: 31rem; margin-inline: auto;
  user-select: none; -webkit-user-select: none; touch-action: manipulation; }
.ar-t { position: relative; aspect-ratio: .86; display: grid; place-items: center; border-radius: .7rem; background: var(--color-paper); color: ${INK};
  border: 3px solid ${INK}; box-shadow: 0 5px 0 ${INK}; font-family: var(--font-hero), system-ui, sans-serif; font-weight: 800; line-height: 1;
  font-size: clamp(1.45rem, 7.4cqw, 2.3rem); text-transform: uppercase; cursor: pointer; -webkit-tap-highlight-color: transparent;
  transition: transform .09s ease, box-shadow .09s ease, opacity .15s ease, background-color .15s ease; }
.ar-t::after { content: ""; position: absolute; inset: 3px 3px auto 3px; height: 30%; border-radius: .45rem .45rem .3rem .3rem;
  background: linear-gradient(180deg, rgb(255 255 255 / .7), transparent); pointer-events: none; }
.ar-t:hover:not(:disabled) { background: #fff; }
.ar-t:active:not(:disabled) { transform: translateY(4px); box-shadow: 0 1px 0 ${INK}; }
.ar-t:disabled { cursor: default; }
.ar-used { transform: translateY(5px); box-shadow: 0 0 0 ${INK}; opacity: .22; }
.ar-slot { aspect-ratio: .86; border-radius: .7rem; border: 2px dashed color-mix(in oklab, var(--acc) 30%, var(--color-line));
  background: color-mix(in oklab, var(--acc) 5%, transparent); }
.ar-put { background: var(--acc); animation: ar-drop .2s cubic-bezier(.2,1.5,.4,1) both; }
.ar-put:hover:not(:disabled) { background: color-mix(in oklab, var(--acc) 85%, #fff); }
@keyframes ar-drop { 0% { transform: translateY(26px) scale(.7); opacity: 0; } 100% { transform: none; opacity: 1; } }
.ar-deal { animation: ar-deal .45s cubic-bezier(.2,1.4,.4,1) both; }
@keyframes ar-deal { 0% { transform: translateY(-14px) rotate(-8deg) scale(.8); opacity: 0; } 100% { transform: none; opacity: 1; } }
.ar-shake { animation: ar-shake .4s ease both; }
@keyframes ar-shake { 0%,100% { transform: none; } 20% { transform: translateX(-9px); } 40% { transform: translateX(8px); } 60% { transform: translateX(-5px); } 80% { transform: translateX(3px); } }
.ar-float { position: absolute; left: 50%; top: -.4rem; translate: -50% 0; pointer-events: none; white-space: nowrap; animation: ar-float 1.1s ease-out both; }
@keyframes ar-float { 0% { transform: translateY(12px) scale(.7); opacity: 0; } 20% { transform: translateY(0) scale(1.1); opacity: 1; } 70% { opacity: 1; } 100% { transform: translateY(-26px) scale(1); opacity: 0; } }
.ar-chip { animation: ar-chip .35s cubic-bezier(.2,1.5,.4,1) both; }
@keyframes ar-chip { 0% { transform: scale(.4); opacity: 0; } 100% { transform: none; opacity: 1; } }
.ar-rush { animation: ar-rush 2.4s cubic-bezier(.2,1.4,.4,1) both; }
@keyframes ar-rush { 0% { transform: scale(.3) rotate(-12deg); opacity: 0; } 15% { transform: scale(1.08) rotate(-4deg); opacity: 1; } 25% { transform: scale(1) rotate(-3deg); }
  85% { transform: scale(1) rotate(-3deg); opacity: 1; } 100% { transform: scale(.9) rotate(-3deg); opacity: 0; } }
.ar-count { animation: ar-count .9s cubic-bezier(.2,1.6,.4,1) both; }
@keyframes ar-count { 0% { transform: scale(2); opacity: 0; } 30% { transform: scale(1); opacity: 1; } 100% { transform: scale(.9); opacity: .85; } }
.ar-in { animation: ar-in .35s cubic-bezier(.2,1.2,.4,1) both; }
@keyframes ar-in { from { transform: translateY(10px); opacity: 0; } to { transform: none; opacity: 1; } }
.ar-ctl { display: inline-flex; align-items: center; justify-content: center; gap: .35rem; min-height: 3rem; min-width: 3rem; border-radius: .9rem; padding: 0 1rem;
  font-weight: 800; background: var(--color-panel-2); border: 2px solid var(--color-line); box-shadow: 0 3px 0 rgb(0 0 0 / .45);
  touch-action: manipulation; -webkit-tap-highlight-color: transparent; transition: transform .08s ease; }
.ar-ctl:active:not(:disabled) { transform: translateY(2px); box-shadow: 0 1px 0 rgb(0 0 0 / .45); }
.ar-ctl:disabled { opacity: .4; }
.ar-w { display: inline-flex; align-items: baseline; gap: .3rem; border-radius: .4rem; border: 1px solid var(--color-line); padding: .1rem .4rem;
  font-family: var(--font-mono, ui-monospace), monospace; font-size: 13px; font-weight: 600; text-transform: uppercase; }
.ar-w > small { font-size: 11px; opacity: .6; }
.ar-uniq { background: color-mix(in oklab, var(--acc) 22%, transparent); border-color: color-mix(in oklab, var(--acc) 70%, transparent); color: var(--color-text);
  box-shadow: 0 0 14px -4px var(--acc); }
.ar-uniq > small { opacity: 1; color: var(--acc); font-weight: 800; }
.ar-seven { background: var(--acc); color: ${INK}; border-color: ${INK}; }
.ar-seven > small { opacity: .75; color: ${INK}; }
.ar-glass { border: 1px solid var(--hairline); background: linear-gradient(160deg, color-mix(in oklab, var(--color-panel-2) 90%, transparent), color-mix(in oklab, var(--color-panel) 80%, transparent));
  border-radius: .9rem; }
/* Narrow screens: the rack splits 4 + 3 so every tile is a big thumb target. */
@container (max-width: 26rem) {
  .ar-rack { grid-template-columns: repeat(8, minmax(0, 1fr)); max-width: 19rem; row-gap: 12px; }
  .ar-rack > * { grid-column: span 2; aspect-ratio: 1; font-size: 2.1rem; }
  .ar-rack > :nth-child(5) { grid-column: 2 / span 2; }
}
@media (prefers-reduced-motion: reduce) { .ar-t { transition: none; } .ar-shake, .ar-float, .ar-chip, .ar-rush, .ar-count, .ar-in, .ar-put, .ar-deal { animation-duration: 1ms !important; } }
`;

const PRAISE: Record<number, string> = {
  3: "nice!",
  4: "badhiya!",
  5: "shabaash!",
  6: "kya baat!",
};
const praise = (len: number) => PRAISE[Math.min(6, len)] ?? "nice!";

function fmtClock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function shuffled(n: number): number[] {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const IDENTITY = Array.from({ length: RACK_LEN }, (_, i) => i);

export default function AnagramRush({ view, me, byId, isPlayer, act, serverNow, onEvent, accent, players }: Props) {
  useTicker(250);
  const mine = view?.me ?? null;
  const now = serverNow();
  const live = !!view && !!mine && isPlayer && view.phase === "play" && now >= view.startsAt && !mine.finished;
  const letters = view?.letters ?? [];

  /** The word being built, as indexes into view.letters (each tile once). */
  const [picks, setPicks] = useState<number[]>([]);
  const [order, setOrder] = useState(IDENTITY);
  const [dealN, setDealN] = useState(0);
  const [err, setErr] = useState<{ text: string; n: number } | null>(null);
  const [float, setFloat] = useState<{ text: string; n: number } | null>(null);
  const [rush, setRush] = useState<{ w: string; pts: number; n: number } | null>(null);
  const [shout, setShout] = useState<{ text: string; n: number } | null>(null);
  const n = useRef(0);
  const typed = picks.map((i) => letters[i]).join("");

  // A new rack: fresh input and tile order.
  const roundKey = view ? `${view.round}:${letters.join("")}` : "";
  const [seenRound, setSeenRound] = useState(roundKey);
  if (roundKey !== seenRound) {
    setSeenRound(roundKey);
    setPicks([]);
    setOrder(IDENTITY);
    setErr(null);
    setDealN((x) => x + 1);
  }

  useEffect(
    () =>
      onEvent((e) => {
        const ev = e as AnagramEvent;
        if (ev?.t === "no") {
          const W = ev.w.toUpperCase();
          const text =
            ev.why === "short"
              ? `${W}: ${MIN_LEN} letters or more`
              : ev.why === "dup"
                ? `Already found ${W}`
                : ev.why === "letters"
                  ? "Only letters in the rack"
                  : ev.why === "many"
                    ? `${W} uses a tile twice`
                    : `${W}? Not in our word list`;
          setErr({ text, n: ++n.current });
          setFloat(null);
          feedback("error");
        } else if (ev?.t === "ok") {
          setErr(null);
          if (ev.rush) {
            setRush({ w: ev.w, pts: ev.pts, n: ++n.current });
            feedback("win");
          } else {
            setFloat({ text: `+${ev.pts} ${praise(ev.w.length)}`, n: ++n.current });
            feedback(ev.w.length >= 5 ? "score" : "pop");
          }
        } else if (ev?.t === "rush") {
          setShout({ text: `${byId[ev.id]?.name ?? "Someone"} found the Rush word!`, n: ++n.current });
          sfx("hit");
        }
      }),
    [onEvent, byId],
  );
  useEffect(() => {
    if (!rush) return;
    const t = setTimeout(() => setRush(null), 2500);
    return () => clearTimeout(t);
  }, [rush]);
  useEffect(() => {
    if (!shout) return;
    const t = setTimeout(() => setShout(null), 3500);
    return () => clearTimeout(t);
  }, [shout]);

  // Countdown / end-of-rack cues.
  const prevPhase = useRef<string | null>(null);
  useEffect(() => {
    if (!view) return;
    const p = prevPhase.current;
    prevPhase.current = view.phase;
    if (!p || p === view.phase) return;
    if (view.phase === "play") feedback("go");
    if (view.phase === "between" || view.phase === "over") feedback("end");
  }, [view]);

  const fail = useCallback((text: string) => {
    setErr({ text, n: ++n.current });
    feedback("error");
  }, []);

  /** Add tile `i` (an index into view.letters) to the word. */
  const pickTile = useCallback(
    (i: number) => {
      if (!live || picks.includes(i)) return;
      setErr(null);
      setPicks((p) => (p.includes(i) || p.length >= RACK_LEN ? p : [...p, i]));
    },
    [live, picks],
  );

  const press = useCallback(
    (k: string) => {
      if (!live || !view || !mine) return;
      if (k === "enter") {
        const w = typed;
        if (!w) return;
        if (w.length < MIN_LEN) return fail(`${MIN_LEN} letters or more`);
        if (mine.found.includes(w)) {
          setPicks([]);
          return fail(`Already found ${w.toUpperCase()}`);
        }
        setPicks([]);
        act({ type: "word", r: view.round, w });
        return;
      }
      if (k === "back") return setPicks((p) => p.slice(0, -1));
      if (k === "clear") return setPicks([]);
      if (k === "shuffle") {
        setOrder(shuffled(RACK_LEN));
        sfx("bump");
        return;
      }
      // A typed letter takes the first free tile showing it (in the order the player sees).
      const free = order.find((i) => view.letters[i] === k && !picks.includes(i));
      if (free === undefined) {
        const have = view.letters.filter((c) => c === k).length;
        return fail(have ? `Only ${have === 1 ? "one" : have === 2 ? "two" : have} ${k.toUpperCase()} in the rack` : "Only letters in the rack");
      }
      pickTile(free);
    },
    [live, view, mine, typed, act, fail, order, picks, pickTile],
  );

  useEffect(() => {
    if (!live) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (/^[a-z]$/.test(k)) {
        e.preventDefault();
        press(k);
      } else if (e.key === "Backspace") {
        e.preventDefault();
        press("back");
      } else if (e.key === "Enter") {
        e.preventDefault();
        press("enter");
      } else if (e.key === " ") {
        e.preventDefault();
        press("shuffle");
      } else if (e.key === "Escape") {
        press("clear");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [live, press]);

  if (!view) return <Note>Dealing the tiles…</Note>;
  const solo = players.length === 1;
  const ended = view.phase === "between" || view.phase === "over";

  return (
    <div className="@container mx-auto w-full max-w-[980px]" style={{ "--acc": accent } as React.CSSProperties}>
      <style href="ruckus-anagram" precedence="default">
        {CSS}
      </style>
      <div className="flex flex-col gap-3 @3xl:flex-row @3xl:items-start">
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          {view.phase === "ready" ? (
            <Ready view={view} serverNow={serverNow} />
          ) : ended && view.reveal ? (
            <Reveal view={view} reveal={view.reveal} serverNow={serverNow} byId={byId} me={me} solo={solo} />
          ) : (
            <section className="card @container relative mx-auto flex w-full max-w-[36rem] flex-col gap-2.5 p-3 sm:p-4">
              <Header view={view} serverNow={serverNow} pts={mine?.pts ?? null} />
              {shout && (
                <div key={shout.n} className="ar-in marker text-center text-base text-sun">
                  {shout.text}
                </div>
              )}
              {mine && (
                <div className="relative mt-1">
                  {float && (
                    <span key={float.n} className="ar-float marker z-10 text-xl" style={{ color: GOOD }}>
                      {float.text}
                    </span>
                  )}
                  <div
                    key={err?.n ?? 0}
                    className={`ar-row ${err ? "ar-shake" : ""}`}
                    aria-live="polite"
                    aria-label={`Your word: ${typed.toUpperCase() || "empty"}`}
                  >
                    {IDENTITY.map((slot) => {
                      const i = picks[slot];
                      return i === undefined ? (
                        <span key={`s${slot}`} className="ar-slot" aria-hidden />
                      ) : (
                        <button
                          key={`p${slot}:${i}`}
                          className="ar-t ar-put"
                          disabled={!live}
                          onClick={() => setPicks((p) => p.filter((x) => x !== i))}
                          aria-label={`Take back ${letters[i].toUpperCase()}`}
                        >
                          {letters[i]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              <p className={`min-h-5 text-center text-sm font-semibold ${err ? "text-[#ff8da0]" : "text-muted"}`}>
                {err?.text ??
                  (mine
                    ? mine.finished
                      ? "You're done: waiting for the others"
                      : typed
                        ? `${typed.length} letter${typed.length === 1 ? "" : "s"} · worth ${wordPoints(typed)}`
                        : "Tap tiles or type · 3+ letters · each tile once"
                    : "Watching the rack")}
              </p>
              <div key={dealN} className="ar-row ar-rack" role="group" aria-label="Your tiles">
                {order.map((i, slot) => {
                  const used = picks.includes(i);
                  return (
                    <button
                      key={i}
                      className={`ar-t ar-deal ${used ? "ar-used" : ""}`}
                      style={{ animationDelay: `${slot * 35}ms` }}
                      disabled={!live || used}
                      onClick={() => pickTile(i)}
                      aria-label={`Tile ${letters[i].toUpperCase()}${used ? " (used)" : ""}`}
                    >
                      {letters[i]}
                    </button>
                  );
                })}
              </div>
              {mine && (
                <div className="mt-2 flex items-center justify-center gap-2">
                  <button className="ar-ctl" disabled={!live || !typed} onClick={() => press("back")} aria-label="Delete letter">
                    ⌫
                  </button>
                  <button className="ar-ctl" disabled={!live} onClick={() => press("shuffle")} aria-label="Shuffle the tiles">
                    ↻ <span className="text-sm">Shuffle</span>
                  </button>
                  <button
                    className="stk-btn min-h-12 px-6 text-lg"
                    style={{ "--btn-bg": "var(--acc)", "--stk-shade": "#a3361c" } as React.CSSProperties}
                    disabled={!live || typed.length < MIN_LEN}
                    onClick={() => press("enter")}
                  >
                    Enter
                  </button>
                </div>
              )}
              {rush && (
                <div className="pointer-events-none absolute inset-0 z-20 grid place-items-center overflow-hidden rounded-[inherit]" aria-live="assertive">
                  <Confetti pieces={44} />
                  <div key={rush.n} className="ar-rush stk px-6 py-4 text-center" style={{ "--stk-bg": "var(--acc)", "--stk-fg": INK } as React.CSSProperties}>
                    <div className="font-hero text-3xl font-black tracking-tight uppercase sm:text-4xl">Rush word!</div>
                    <div className="font-hero text-2xl font-extrabold uppercase">{rush.w}</div>
                    <div className="marker text-xl">+{rush.pts} · kya baat hai!!</div>
                  </div>
                </div>
              )}
              {mine && (
                <Found
                  view={view}
                  found={mine.found}
                  finished={mine.finished}
                  live={live}
                  onFinish={() => act({ type: "finish", r: view.round })}
                />
              )}
            </section>
          )}
        </div>
        {(!solo || !isPlayer) && <Board view={view} byId={byId} me={me} />}
        {solo && isPlayer && view.phase === "play" && <ScoringCard />}
      </div>
    </div>
  );
}

function Ready({ view, serverNow }: { view: RushView; serverNow: () => number }) {
  const secs = useSecondsLeft(view.startsAt, serverNow);
  useEffect(() => {
    if (secs > 0) sfx("tick");
  }, [secs]);
  return (
    <div className="card grid min-h-[22rem] place-items-center p-6 text-center">
      <div>
        <div className="label mb-2">
          {`Rack ${view.round + 1} of ${view.rounds} · `}
          {Math.round(view.roundMs / 1000)} seconds · {view.count} words hiding
        </div>
        <div key={secs} className="ar-count font-hero text-8xl font-black" style={{ color: "var(--acc)", textShadow: "0 0 40px var(--acc)" }}>
          {secs || "GO"}
        </div>
        <p className="marker mt-3 text-lg text-sun">jo koi na dhoonde, woh double!</p>
      </div>
    </div>
  );
}

function Header({ view, serverNow, pts }: { view: RushView; serverNow: () => number; pts: number | null }) {
  const left = view.endsAt - serverNow();
  const low = left < 10_000;
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="label">
            Rack {view.round + 1} of {view.rounds}
          </div>
          <div className="font-mono text-xs text-muted">{view.count} words hiding</div>
        </div>
        <div className={`font-hero text-3xl font-black tabular-nums ${low ? "text-[#ff8da0]" : ""}`} aria-label="Time left">
          {fmtClock(left)}
        </div>
        {pts !== null && (
          <div className="text-right">
            <div className="label">Points</div>
            <div className="font-hero text-2xl font-extrabold">
              <RollingNumber value={pts} />
            </div>
          </div>
        )}
      </div>
      <TimerBar endsAt={view.endsAt} total={view.roundMs} serverNow={serverNow} color={low ? BAD : "var(--acc)"} />
    </>
  );
}

function Found({
  view,
  found,
  finished,
  live,
  onFinish,
}: {
  view: RushView;
  found: string[];
  finished: boolean;
  live: boolean;
  onFinish: () => void;
}) {
  const [arm, setArm] = useState(false);
  const sorted = found.slice().sort((a, b) => b.length - a.length || a.localeCompare(b));
  const newest = found[found.length - 1];
  return (
    <div className="ar-glass mt-1 p-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="text-sm font-bold">
          {found.length} word{found.length === 1 ? "" : "s"} <span className="font-normal text-muted">of {view.count}</span>
        </div>
        {(live || finished) && (
          <button
            className={`inline-flex min-h-11 items-center rounded-xl border-2 px-3.5 text-sm font-bold transition active:scale-95 disabled:opacity-60 ${
              finished
                ? "border-line text-muted"
                : arm
                  ? "border-ink bg-[#ff5d73] text-ink"
                  : "border-dashed border-[#ff5d73]/80 text-[#ff8a9a] hover:bg-[#ff5d73]/15"
            }`}
            disabled={finished}
            onClick={() => (arm ? onFinish() : setArm(true))}
            onBlur={() => setArm(false)}
          >
            {finished ? "Waiting for the others…" : arm ? "Stop for good?" : "I'm done"}
          </button>
        )}
      </div>
      {sorted.length > 0 ? (
        <ul className="mt-2 flex max-h-40 flex-wrap gap-1.5 overflow-y-auto">
          {sorted.map((w) => (
            <li key={w} className={`ar-w ${w.length === RACK_LEN ? "ar-seven" : ""} ${w === newest ? "ar-chip" : ""}`}>
              {w}
              <small>{wordPoints(w)}</small>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-center text-xs text-muted">Your words show up here. Three-letter ones count too!</p>
      )}
    </div>
  );
}

function MiniTiles({ word, size = "sm" }: { word: string; size?: "sm" | "md" }) {
  const cls = size === "md" ? "size-9 text-lg rounded-lg" : "size-7 text-sm rounded-md";
  return (
    <span className="inline-flex gap-1" aria-label={word.toUpperCase()}>
      {[...word].map((ch, i) => (
        <span
          key={i}
          className={`grid place-items-center border-2 border-ink font-hero font-extrabold uppercase ${cls}`}
          style={{ background: size === "md" ? "var(--acc)" : "var(--color-paper)", color: INK, boxShadow: `0 2px 0 ${INK}` }}
          aria-hidden
        >
          {ch}
        </span>
      ))}
    </span>
  );
}

function Reveal({
  view,
  reveal,
  serverNow,
  byId,
  me,
  solo,
}: {
  view: RushView;
  reveal: RackReveal;
  serverNow: () => number;
  byId: Record<string, Player>;
  me: string;
  solo: boolean;
}) {
  const secs = useSecondsLeft(view.phase === "between" ? view.startsAt : null, serverNow);
  const mineRow = reveal.rows.find((r) => r.id === me) ?? null;
  const rushers = reveal.rows.filter((r) => r.words.some((w) => w.w.length === RACK_LEN));
  const uniqueCount = mineRow?.words.filter((w) => w.unique).length ?? 0;
  return (
    <section className="stk ar-in relative mx-auto w-full max-w-[40rem] p-3 sm:p-4" style={{ "--stk-bg": "var(--color-panel)" } as React.CSSProperties}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="label">
            Rack {view.round + 1} of {view.rounds} done
          </div>
          <div className="mt-1.5">
            <MiniTiles word={view.letters.join("")} />
          </div>
          <div className="marker mt-1.5 text-lg text-sun">
            {!mineRow
              ? "kaun kya dhoondha?"
              : mineRow.words.length === 0
                ? "arre, koi baat nahi!"
                : uniqueCount >= 3
                  ? "sabse alag soch, wah!"
                  : rushers.some((r) => r.id === me)
                    ? "Rush word bhi mila!"
                    : "bas thoda aur next time"}
          </div>
        </div>
        {mineRow && (
          <div className="shrink-0 text-right">
            <div className="label">This rack</div>
            <div className="font-hero text-3xl font-extrabold" style={{ color: "var(--acc)" }}>
              {mineRow.pts}
            </div>
            <div className="font-mono text-xs text-muted">
              {mineRow.bonus > 0 ? `+${mineRow.bonus} from doubles` : `${mineRow.words.length}/${reveal.count} words`}
            </div>
          </div>
        )}
      </div>

      {reveal.rushMissed.length > 0 ? (
        <div className="ar-glass mt-3 flex flex-wrap items-center justify-between gap-2 p-2.5">
          <div>
            <div className="label">Nobody found the Rush word</div>
            <div className="text-xs text-muted">All seven tiles, worth 12</div>
          </div>
          <div className="flex flex-col items-end gap-1">
            {reveal.rushMissed.slice(0, 2).map((w) => (
              <MiniTiles key={w} word={w} size="md" />
            ))}
          </div>
        </div>
      ) : (
        <div className="ar-glass mt-3 flex flex-wrap items-center gap-2 p-2.5 text-sm">
          <span className="label">Rush word</span>
          {rushers.map((r) => (
            <PlayerChip key={r.id} player={byId[r.id]} size="sm" />
          ))}
          <span className="text-muted">found it</span>
        </div>
      )}

      <ol className="mt-3 flex flex-col gap-2">
        {reveal.rows.map((r, i) => (
          <li
            key={r.id}
            className={`ar-glass p-2.5 ${r.id === me ? "shadow-[inset_3px_0_0_var(--acc)]" : ""}`}
            style={{ animation: `ar-in .35s ${i * 60}ms cubic-bezier(.2,1.2,.4,1) both` }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="flex min-w-0 items-center gap-1.5">
                <span className="w-4 font-mono text-xs text-muted">{i + 1}</span>
                <PlayerChip player={byId[r.id]} size="sm" dim={!byId[r.id]?.connected} />
                <span className="font-mono text-xs text-muted">
                  {r.words.length} word{r.words.length === 1 ? "" : "s"}
                </span>
              </span>
              <span className="flex items-baseline gap-1.5">
                {r.bonus > 0 && (
                  <span className="font-mono text-xs font-bold" style={{ color: "var(--acc)" }}>
                    +{r.bonus} doubled
                  </span>
                )}
                <span className="font-hero text-xl font-extrabold">{r.pts}</span>
              </span>
            </div>
            {r.words.length > 0 ? (
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {r.words.map((w) => (
                  <li
                    key={w.w}
                    className={`ar-w ${w.w.length === RACK_LEN ? "ar-seven" : w.unique ? "ar-uniq" : "text-muted"}`}
                    title={w.unique ? "Only this player found it: double points" : undefined}
                  >
                    {w.w}
                    <small>{w.unique ? `×2 ${w.pts}` : w.pts}</small>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1.5 pl-6 text-xs text-muted">No words this rack.</p>
            )}
          </li>
        ))}
      </ol>
      {reveal.doubled ? (
        <p className="mt-2 text-center text-xs text-muted">
          <span className="ar-w ar-uniq mr-1 align-middle">word</span> only one player found it: double points
        </p>
      ) : solo ? (
        <p className="mt-2 text-center text-xs text-muted">Play with friends to double unique words.</p>
      ) : null}

      {reveal.missed.length > 0 && (
        <div className="mt-3">
          <div className="label mb-1.5">Nobody found</div>
          <ul className="flex flex-wrap gap-1.5">
            {reveal.missed.map((w) => (
              <li key={w} className="ar-w border-dashed text-muted">
                {w}
              </li>
            ))}
          </ul>
        </div>
      )}

      {view.phase === "between" ? (
        <div className="label mt-4 text-center">
          Rack {view.round + 2} of {view.rounds} in {secs}…
        </div>
      ) : (
        view.me && (
          <div className="mt-4 border-t-2 border-line pt-3">
            <div className="label mb-1">All racks</div>
            <ol className="flex flex-col gap-1 font-mono text-sm">
              {view.me.history.map((h, i) => (
                <li key={i} className="flex justify-between">
                  <span className="text-muted">Rack {i + 1}</span>
                  <span>
                    {h.words} words · <b>{h.pts}</b> pts
                  </span>
                </li>
              ))}
              <li className="flex justify-between border-t border-line pt-1 font-bold">
                <span>Total</span>
                <span style={{ color: "var(--acc)" }}>{view.me.total} pts</span>
              </li>
            </ol>
          </div>
        )
      )}
    </section>
  );
}

function Board({ view, byId, me }: { view: RushView; byId: Record<string, Player>; me: string }) {
  const rows = view.board.slice().sort((a, b) => b.total - a.total || b.words - a.words);
  const best = Math.max(1, ...rows.map((r) => r.words));
  return (
    <aside className="card flex flex-col gap-2 p-3 @3xl:w-72 @3xl:shrink-0">
      <div className="label">Race · total points (words stay secret)</div>
      <ol className="flex flex-col gap-1.5">
        {rows.map((r: RushRow, i) => (
          <li key={r.id} className={`flex flex-col gap-1 rounded-md px-2 py-1.5 ${r.id === me ? "bg-panel-2 shadow-[inset_3px_0_0_var(--acc)]" : ""}`}>
            <div className="flex items-center justify-between gap-2">
              <span className="flex min-w-0 items-center gap-1.5">
                <span className="w-4 font-mono text-xs text-muted">{i + 1}</span>
                <PlayerChip player={byId[r.id]} size="sm" dim={!byId[r.id]?.connected} />
                {r.rush && (
                  <span className="rounded-sm px-1 text-[10px] font-black" style={{ background: "var(--acc)", color: INK }} title="Found the Rush word">
                    RUSH
                  </span>
                )}
              </span>
              <span className="font-hero text-lg font-extrabold">
                <RollingNumber value={r.total} />
              </span>
            </div>
            <div className="flex items-center gap-2 pl-6">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-panel-2">
                <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${(r.words / best) * 100}%`, background: "var(--acc)" }} />
              </div>
              <span className="shrink-0 text-right font-mono text-xs whitespace-nowrap text-muted">
                {r.words} word{r.words === 1 ? "" : "s"}
                {r.finished ? " · done" : ""}
              </span>
            </div>
          </li>
        ))}
      </ol>
    </aside>
  );
}

function ScoringCard() {
  return (
    <aside className="card p-3 text-sm @3xl:w-60 @3xl:shrink-0">
      <div className="label mb-1.5">How it&apos;s scored</div>
      <ul className="space-y-1 text-muted">
        {[3, 4, 5, 6].map((len) => (
          <li key={len}>
            {len} letters: <b className="text-text">{wordPoints("x".repeat(len))}</b>
          </li>
        ))}
        <li>
          All seven (Rush word): <b className="text-text">12</b>
        </li>
        <li className="pt-1 text-xs">With friends, words only you find score double.</li>
      </ul>
    </aside>
  );
}
