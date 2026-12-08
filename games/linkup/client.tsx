"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { GameClientProps } from "@/shared/client-game";
import { Note, PlayerChip, TimerBar, useSecondsLeft, useTicker } from "@/components/game-ui";
import { Confetti } from "@/components/Confetti";
import { RollingNumber } from "@/components/RollingNumber";
import type { Player } from "@/shared/types";
import { feedback, sfx } from "@/lib/feedback";
import {
  FULL_POINTS,
  LETTER_COST,
  type BoardRow,
  type ChainResult,
  type LinkAction,
  type LinkEvent,
  type LinkView,
  type MyRun,
  type Tile,
} from "./shared";

type Props = GameClientProps<LinkView, LinkAction>;

const INK = "#0a0d02";
const BAD = "#ff5d73";
const KEYS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];

const CSS = `
.lu-stack { display: flex; flex-direction: column; align-items: center; width: 100%; }
.lu-tile { position: relative; width: 100%; max-width: 21rem; min-height: 2.7rem; display: flex; align-items: center; justify-content: center;
  border-radius: .9rem; border: 3px solid ${INK}; font-family: var(--font-hero), system-ui, sans-serif; font-weight: 800; line-height: 1;
  font-size: clamp(1.15rem, 5.2cqw, 1.5rem); letter-spacing: .08em; text-transform: uppercase; box-shadow: 4px 5px 0 rgb(0 0 0 / .55); user-select: none; }
.lu-tile[data-s="given"] { background: var(--color-paper); color: ${INK}; }
.lu-tile[data-s="given"][data-k="0"] { rotate: -1.2deg; } .lu-tile[data-s="given"][data-k="1"] { rotate: 1deg; }
.lu-tile[data-s="solved"] { background: var(--acc); color: ${INK}; }
.lu-tile[data-s="auto"] { background: var(--color-panel-2); color: var(--color-muted); border-color: var(--color-line); border-style: dashed; box-shadow: none; }
.lu-tile[data-s="locked"] { background: var(--color-panel); border: 2px dashed color-mix(in oklab, var(--color-text) 18%, var(--color-line)); box-shadow: none; min-height: 2.5rem; }
.lu-tile[data-s="active"] { background: var(--color-panel); border-color: var(--acc); padding: .55rem .5rem; min-height: 3.6rem;
  box-shadow: 0 0 0 4px color-mix(in oklab, var(--acc) 22%, transparent), 0 0 32px color-mix(in oklab, var(--acc) 35%, transparent), 4px 5px 0 rgb(0 0 0 / .55); }
.lu-boxes { display: grid; gap: .3rem; justify-content: center; width: 100%; }
.lu-box { display: grid; place-items: center; aspect-ratio: 1; border-radius: .5rem; border: 2px solid var(--color-line); background: var(--color-ink);
  color: var(--color-text); font-size: clamp(1.05rem, 5cqw, 1.45rem); letter-spacing: 0; }
.lu-box[data-b="shown"] { background: color-mix(in oklab, var(--acc) 22%, var(--color-ink)); border-color: color-mix(in oklab, var(--acc) 70%, ${INK}); color: var(--acc); }
.lu-box[data-b="typed"] { border-color: color-mix(in oklab, var(--color-text) 60%, var(--color-line)); animation: lu-type .14s ease both; }
.lu-box[data-b="cursor"] { border-color: var(--acc); box-shadow: inset 0 -4px 0 color-mix(in oklab, var(--acc) 70%, transparent); }
.lu-box[data-new="true"] { animation: lu-reveal .5s cubic-bezier(.2,1.6,.4,1) both; }
.lu-mini { display: flex; gap: .22rem; }
.lu-mini > span { display: grid; place-items: center; width: 1.25rem; height: 1.45rem; border-radius: .3rem; font-size: .8rem; letter-spacing: 0;
  background: var(--color-panel-2); color: var(--color-muted); border: 1.5px solid var(--color-line); }
.lu-mini > span:first-child { color: var(--color-text); border-color: color-mix(in oklab, var(--color-text) 35%, var(--color-line)); }
.lu-pts { position: absolute; right: -.55rem; top: 50%; translate: 0 -50%; display: grid; place-items: center; min-width: 2.1rem; height: 1.7rem;
  padding: 0 .3rem; border-radius: 999px; background: ${INK}; color: var(--acc); border: 2px solid var(--acc); font-size: .78rem; letter-spacing: 0; rotate: 6deg; }
.lu-tile[data-s="auto"] .lu-pts { color: var(--color-muted); border-color: var(--color-line); }
.lu-link { position: relative; height: 1.05rem; width: 2rem; display: flex; justify-content: center; z-index: 1; }
.lu-link::before, .lu-link::after { content: ""; position: absolute; width: .62rem; height: 1.5rem; border-radius: 999px; border: 3px solid var(--lc, var(--color-line)); top: -.25rem; }
.lu-link::before { translate: -.2rem 0; } .lu-link::after { translate: .2rem .08rem; }
.lu-link[data-on="true"] { --lc: var(--acc); }
.lu-link[data-on="true"]::after { border-color: color-mix(in oklab, var(--acc) 70%, #fff); }
.lu-link[data-snap="true"]::before, .lu-link[data-snap="true"]::after { animation: lu-clink .5s cubic-bezier(.2,1.8,.4,1) both; }
.lu-phrase { position: absolute; left: calc(50% + 1.6rem); top: 50%; translate: 0 -50%; white-space: nowrap; pointer-events: none; z-index: 3;
  padding: .2rem .55rem; border-radius: .55rem; background: var(--color-paper); color: ${INK}; border: 2px solid ${INK}; box-shadow: 2px 3px 0 rgb(0 0 0 / .5);
  font-family: var(--font-hero), system-ui, sans-serif; font-weight: 800; font-size: .85rem; animation: lu-phrase 2.2s ease both; }
.lu-plus { position: absolute; left: .9rem; top: -1.05rem; pointer-events: none; z-index: 3; font-family: var(--font-hero), system-ui, sans-serif;
  font-weight: 800; font-size: 1.4rem; color: var(--acc); text-shadow: 2px 2px 0 ${INK}; animation: lu-plus 1.3s ease-out both; }
.lu-snap { animation: lu-snap .55s cubic-bezier(.2,1.6,.4,1) both; }
@keyframes lu-snap { 0% { transform: scale(.86); } 45% { transform: scale(1.06) rotate(-1.5deg); } 100% { transform: none; } }
@keyframes lu-clink { 0% { transform: scale(.5); } 100% { transform: none; } }
@keyframes lu-type { 0% { transform: scale(.8); } 60% { transform: scale(1.08); } 100% { transform: none; } }
@keyframes lu-reveal { 0% { transform: scale(.3) rotate(-14deg); } 100% { transform: none; } }
@keyframes lu-phrase { 0% { transform: translateX(-8px) scale(.6); opacity: 0; } 12% { transform: none; opacity: 1; } 80% { opacity: 1; } 100% { transform: translateX(6px); opacity: 0; } }
@keyframes lu-plus { 0% { transform: translateY(10px) scale(.6); opacity: 0; } 20% { transform: none; opacity: 1; } 70% { opacity: 1; } 100% { transform: translateY(-22px); opacity: 0; } }
.lu-shake { animation: lu-shake .42s ease both; }
@keyframes lu-shake { 0%,100% { transform: none; } 20% { transform: translateX(-9px); } 40% { transform: translateX(8px); } 60% { transform: translateX(-5px); } 80% { transform: translateX(3px); } }
.lu-key { min-width: 0; flex: 1 1 0; height: 3.1rem; border-radius: .6rem; background: var(--color-panel-2); border: 2px solid var(--color-line); color: var(--color-text);
  box-shadow: 0 3px 0 rgb(0 0 0 / .45); font-weight: 800; font-size: 1.05rem; text-transform: uppercase; touch-action: manipulation;
  -webkit-tap-highlight-color: transparent; transition: transform .08s ease; user-select: none; }
.lu-key:active:not(:disabled) { transform: translateY(2px); box-shadow: 0 1px 0 rgb(0 0 0 / .45); }
.lu-key:disabled { opacity: .45; }
.lu-key[data-wide="true"] { flex: 1.55 1 0; font-size: .78rem; letter-spacing: .02em; }
.lu-key[data-go="true"] { background: var(--acc); border-color: ${INK}; color: ${INK}; box-shadow: 0 3px 0 #9a4a0c; }
.lu-ctl { display: inline-flex; align-items: center; justify-content: center; gap: .4rem; min-height: 2.6rem; border-radius: .8rem; padding: 0 .9rem;
  font-weight: 800; font-size: .9rem; background: var(--color-panel-2); border: 2px solid var(--color-line); box-shadow: 0 3px 0 rgb(0 0 0 / .45);
  touch-action: manipulation; -webkit-tap-highlight-color: transparent; transition: transform .08s ease; }
.lu-ctl:active:not(:disabled) { transform: translateY(2px); box-shadow: 0 1px 0 rgb(0 0 0 / .45); }
.lu-ctl:disabled { opacity: .4; }
.lu-dot { width: .6rem; height: .6rem; border-radius: 99px; background: var(--color-line); }
.lu-dot[data-s="cur"] { background: var(--color-text); box-shadow: 0 0 0 3px color-mix(in oklab, var(--color-text) 20%, transparent); }
.lu-dot[data-s="ok"] { background: var(--acc); } .lu-dot[data-s="bad"] { background: ${BAD}; }
.lu-count { animation: lu-count .9s cubic-bezier(.2,1.6,.4,1) both; }
@keyframes lu-count { 0% { transform: scale(2); opacity: 0; } 30% { transform: scale(1); opacity: 1; } 100% { transform: scale(.9); opacity: .85; } }
.lu-in { animation: lu-in .35s cubic-bezier(.2,1.2,.4,1) both; }
@keyframes lu-in { from { transform: translateY(10px); opacity: 0; } to { transform: none; opacity: 1; } }
.lu-chip { display: inline-flex; align-items: center; height: 1.75rem; padding: 0 .5rem; border-radius: .5rem; border: 2px solid ${INK};
  font-family: var(--font-hero), system-ui, sans-serif; font-weight: 800; font-size: .8rem; letter-spacing: .05em; text-transform: uppercase; line-height: 1; }
.lu-chip[data-s="given"] { background: var(--color-paper); color: ${INK}; }
.lu-chip[data-s="solved"] { background: var(--acc); color: ${INK}; }
.lu-chip[data-s="auto"], .lu-chip[data-s="missed"] { background: var(--color-panel-2); color: var(--color-muted); border-color: var(--color-line); border-style: dashed; }
@media (prefers-reduced-motion: reduce) { .lu-snap, .lu-shake, .lu-count, .lu-in, .lu-box, .lu-phrase, .lu-plus, .lu-link::before, .lu-link::after { animation-duration: 1ms !important; } }
`;

function fmtClock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

interface Flash {
  /** Tile index of the word just solved. */
  i: number;
  pts: number;
  phrase: string;
  n: number;
}

export default function LinkUp({ view, me, byId, isPlayer, act, serverNow, onEvent, accent, players }: Props) {
  useTicker(250);
  const run = view?.me ?? null;
  const now = serverNow();
  const playing = !!view && !!run && isPlayer && view.phase === "play" && !run.done;
  const between = playing && !!run && now < run.startedAt && run.results.length > 0;
  const live = playing && !between && !!run && now >= run.startedAt;
  const active: Tile | undefined = run?.tiles[run.pos];
  const room = active && active.s === "active" ? active.len - active.shown.length : 0;

  const [typed, setTyped] = useState("");
  const [pending, setPending] = useState(false);
  const [msg, setMsg] = useState<{ text: string; n: number; bad?: boolean } | null>(null);
  const [flash, setFlash] = useState<Flash | null>(null);
  const msgN = useRef(0);

  // Moving to a new word (or a new letter showing) clears what was typed.
  const at = run ? `${run.idx}:${run.pos}` : "";
  const letterKey = `${at}:${active?.shown.length ?? 0}`;
  const [seenLetters, setSeenLetters] = useState(letterKey);
  const [seenAt, setSeenAt] = useState(at);
  if (letterKey !== seenLetters) {
    setSeenLetters(letterKey);
    setTyped("");
    setPending(false);
  }
  if (at !== seenAt) {
    setSeenAt(at);
    const [pi, pp] = seenAt.split(":").map(Number);
    if (run && pi === run.idx && run.pos > pp) {
      const t = run.tiles[pp];
      if (t?.s === "solved") {
        setFlash({ i: pp, pts: t.pts, phrase: `${run.tiles[pp - 1]?.w ?? ""} ${t.w ?? ""}`, n: run.idx * 100 + run.pos });
        setMsg(null);
      }
    }
    if (run && pi !== run.idx) {
      setFlash(null);
      setMsg(null);
    }
  }

  // Wrong guesses come back as private events.
  useEffect(
    () =>
      onEvent((e) => {
        const ev = e as LinkEvent;
        if (ev?.t !== "no") return;
        setPending(false);
        setMsg({ text: `Not ${ev.w.toUpperCase()}. Here's another letter.`, n: ++msgN.current, bad: true });
        feedback("error");
      }),
    [onEvent],
  );
  // A lost reply never leaves the input stuck.
  useEffect(() => {
    if (!pending) return;
    const t = setTimeout(() => setPending(false), 4000);
    return () => clearTimeout(t);
  }, [pending]);

  // Sounds for the big moments.
  const prev = useRef<{ phase: string; results: number; solved: number; shown: number } | null>(null);
  useEffect(() => {
    if (!view) return;
    const p = prev.current;
    const r = run;
    const cur = {
      phase: view.phase,
      results: r?.results.length ?? 0,
      solved: r ? r.tiles.filter((t) => t.s === "solved" || t.s === "auto").length : 0,
      shown: r?.tiles[r.pos]?.shown.length ?? 0,
    };
    prev.current = cur;
    if (!p) return;
    if (p.phase === "ready" && cur.phase === "play") feedback("go");
    if (cur.results > p.results && r) {
      const last = r.results[cur.results - 1];
      feedback(last.end === "linked" ? "win" : "out");
    } else if (cur.solved > p.solved) feedback("score");
    else if (cur.shown > p.shown && cur.solved === p.solved) sfx("pop");
  }, [view, run]);

  const submit = useCallback(() => {
    if (!live || !run || !active || pending) return;
    if (typed.length < room) {
      setMsg({ text: `${plural(room - typed.length, "more letter")} to go`, n: ++msgN.current, bad: true });
      feedback("error");
      return;
    }
    setPending(true);
    setMsg(null);
    act({ type: "guess", c: run.idx, p: run.pos, w: active.shown + typed });
  }, [live, run, active, pending, typed, room, act]);

  const press = useCallback(
    (k: string) => {
      if (!live || pending) return;
      if (k === "enter") return submit();
      if (k === "back") return setTyped((t) => t.slice(0, -1));
      setTyped((t) => (t.length < room ? t + k : t));
    },
    [live, pending, submit, room],
  );

  const hint = useCallback(() => {
    if (!live || !run || pending) return;
    setMsg(null);
    act({ type: "hint", c: run.idx, p: run.pos });
  }, [live, run, pending, act]);

  // Physical keyboard.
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
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [live, press]);

  if (!view) return <Note>Forging the chains…</Note>;
  const solo = players.length === 1;
  const shown: MyRun | null = run ?? view.watch?.run ?? null;
  const watching = !run && view.watch ? byId[view.watch.id] : undefined;
  const last = shown?.results[shown.results.length - 1];
  const showBetween = !!shown && !shown.done && view.phase === "play" && now < shown.startedAt && !!last;
  const prevWord = run && active ? (run.tiles[run.pos - 1]?.w ?? "") : "";

  return (
    <div className="@container mx-auto w-full max-w-[1000px]" style={{ "--acc": accent } as React.CSSProperties}>
      <style href="ruckus-linkup" precedence="default">
        {CSS}
      </style>
      <div className="flex flex-col gap-3 @3xl:flex-row @3xl:items-start @3xl:justify-center">
        <div className="flex min-w-0 flex-1 flex-col gap-3 @3xl:max-w-[36rem]">
          {view.phase === "ready" ? (
            <Ready view={view} serverNow={serverNow} />
          ) : !shown ? (
            <Note>Waiting for players…</Note>
          ) : shown.done ? (
            <Summary run={shown} over={view.phase === "over"} who={watching} n={view.n} />
          ) : (
            <section className="card relative flex w-full flex-col gap-3 p-3 sm:p-4">
              {watching && (
                <div className="flex items-center justify-center gap-2 text-sm text-muted">
                  Watching <PlayerChip player={watching} size="sm" />
                </div>
              )}
              <Header view={view} run={shown} serverNow={serverNow} paused={showBetween} />
              {showBetween && last ? (
                <Between
                  result={last}
                  startsAt={shown.startedAt}
                  serverNow={serverNow}
                  next={shown.idx + 1}
                  n={view.n}
                  onNext={run ? () => act({ type: "next", c: run.idx }) : undefined}
                />
              ) : (
                <>
                  <Chain tiles={shown.tiles} typed={live ? typed : ""} pending={pending} shakeN={msg?.bad ? msg.n : 0} flash={flash} />
                  {live && run && (
                    <>
                      <p
                        key={`m${msg?.n ?? 0}`}
                        className={`min-h-5 text-center text-sm font-semibold ${msg?.bad ? "lu-shake text-[#ff8da0]" : "text-muted"}`}
                        aria-live="polite"
                      >
                        {msg?.text ?? (pending ? "Checking…" : `What follows ${prevWord.toUpperCase()}?`)}
                      </p>
                      <Controls
                        key={`c${run.idx}`}
                        onHint={hint}
                        onGiveUp={() => act({ type: "giveup", c: run.idx })}
                        disabled={pending}
                        cost={LETTER_COST}
                      />
                      <Keyboard onKey={press} disabled={pending} />
                    </>
                  )}
                </>
              )}
            </section>
          )}
        </div>
        {(!solo || !isPlayer) && view.board.length > 0 && <Board view={view} byId={byId} me={me} />}
        {solo && isPlayer && view.phase !== "ready" && <ScoringCard />}
      </div>
    </div>
  );
}

function Ready({ view, serverNow }: { view: LinkView; serverNow: () => number }) {
  const secs = useSecondsLeft(view.startsAt, serverNow);
  useEffect(() => {
    if (secs > 0) sfx("tick");
  }, [secs]);
  return (
    <div className="card grid min-h-[24rem] place-items-center p-6 text-center">
      <div className="flex flex-col items-center">
        <div className="label mb-2">
          {plural(view.n, "chain")} · {view.len} words each
        </div>
        <div key={secs} className="lu-count font-hero text-8xl font-black" style={{ color: "var(--acc)", textShadow: "0 0 40px var(--acc)" }}>
          {secs || "GO"}
        </div>
        <div className="mt-5 flex w-56 flex-col items-center" aria-hidden>
          <div className="lu-tile !min-h-9 !text-base" data-s="given" data-k="0">
            fire
          </div>
          <div className="lu-link" data-on="true" />
          <div className="lu-tile !min-h-9 !text-base" data-s="solved">
            truck
          </div>
          <div className="lu-link" data-on="true" />
          <div className="lu-tile !min-h-9 !text-base" data-s="given" data-k="1">
            stop
          </div>
        </div>
        <p className="marker mt-4 text-lg text-sun">shabd jodo, chain banao!</p>
      </div>
    </div>
  );
}

function Header({ view, run, serverNow, paused }: { view: LinkView; run: MyRun; serverNow: () => number; paused: boolean }) {
  const idx = paused ? run.idx - 1 : run.idx;
  const left = run.endsAt - serverNow();
  const low = !paused && left < 15_000;
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="label">
            Chain {Math.min(idx + 1, view.n)} of {view.n}
          </div>
          <div className="mt-1.5 flex gap-1.5" aria-hidden>
            {Array.from({ length: view.n }, (_, i) => (
              <span
                key={i}
                className="lu-dot"
                data-s={i < run.results.length ? (run.results[i].end === "linked" ? "ok" : "bad") : i === run.idx && !paused ? "cur" : ""}
              />
            ))}
          </div>
        </div>
        <div className={`font-hero text-3xl font-black tabular-nums ${low ? "text-[#ff8da0]" : ""}`} aria-label={paused ? undefined : "Time left"}>
          {paused ? "" : fmtClock(left)}
        </div>
        <div className="text-right">
          <div className="label">Points</div>
          <div className="font-hero text-2xl font-extrabold">
            <RollingNumber value={run.points} />
          </div>
        </div>
      </div>
      <div className="opacity-70">
        <TimerBar endsAt={paused ? null : run.endsAt} total={run.limit} serverNow={serverNow} color={low ? BAD : "var(--acc)"} />
      </div>
    </>
  );
}

function Chain({
  tiles,
  typed,
  pending,
  shakeN,
  flash,
}: {
  tiles: Tile[];
  typed: string;
  pending: boolean;
  shakeN: number;
  flash: Flash | null;
}) {
  const known = (t: Tile | undefined) => !!t && (t.s === "given" || t.s === "solved" || t.s === "auto");
  return (
    <div className="lu-stack py-1" role="list" aria-label="The chain">
      {tiles.map((t, i) => {
        const snap = !!flash && flash.i === i;
        return (
          <div key={i} className="contents">
            {i > 0 && (
              <div className="lu-link" data-on={known(tiles[i - 1]) && known(t)} data-snap={snap} aria-hidden>
                {snap && flash && (
                  <span key={flash.n} className="lu-phrase">
                    {flash.phrase}
                  </span>
                )}
              </div>
            )}
            {t.s === "active" ? (
              <ActiveTile key={`a${i}:${shakeN}`} tile={t} typed={typed} pending={pending} shake={shakeN > 0} />
            ) : (
              <div
                key={snap ? `s${flash?.n}` : `t${i}${t.s}`}
                className={`lu-tile ${snap ? "lu-snap" : ""}`}
                data-s={t.s}
                data-k={t.s === "given" ? (i === 0 ? 0 : 1) : undefined}
                role="listitem"
                aria-label={t.w ? `${t.w}${t.s === "solved" ? `, ${t.pts} points` : ""}` : `Hidden word: ${t.len} letters starting ${t.shown.toUpperCase()}`}
              >
                {t.s === "locked" ? (
                  <span className="lu-mini" aria-hidden>
                    {Array.from({ length: t.len }, (_, k) => (
                      <span key={k}>{k === 0 ? t.shown[0] : ""}</span>
                    ))}
                  </span>
                ) : (
                  t.w
                )}
                {(t.s === "solved" || t.s === "auto") && <span className="lu-pts">{t.s === "solved" ? `+${t.pts}` : "0"}</span>}
                {snap && flash && flash.pts > 0 && (
                  <span key={`p${flash.n}`} className="lu-plus" aria-hidden>
                    +{flash.pts}
                  </span>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function ActiveTile({ tile, typed, pending, shake }: { tile: Tile; typed: string; pending: boolean; shake: boolean }) {
  const n = tile.shown.length;
  return (
    <div
      className={`lu-tile ${shake ? "lu-shake" : ""}`}
      data-s="active"
      role="listitem"
      aria-label={`Hidden word: ${tile.len} letters, starting ${tile.shown.toUpperCase()}${typed ? `, typed ${typed.toUpperCase()}` : ""}`}
      style={pending ? { opacity: 0.6 } : undefined}
    >
      <div className="lu-boxes" style={{ gridTemplateColumns: `repeat(${tile.len}, minmax(0, 2.5rem))` }}>
        {Array.from({ length: tile.len }, (_, i) => {
          if (i < n)
            return (
              <span key={`r${i}`} className="lu-box" data-b="shown" data-new={i === n - 1 && n > 1}>
                {tile.shown[i]}
              </span>
            );
          const ch = typed[i - n];
          return (
            <span key={`b${i}${ch ?? ""}`} className="lu-box" data-b={ch ? "typed" : i === n + typed.length ? "cursor" : ""}>
              {ch ?? ""}
            </span>
          );
        })}
      </div>
    </div>
  );
}

function Controls({ onHint, onGiveUp, disabled, cost }: { onHint: () => void; onGiveUp: () => void; disabled: boolean; cost: number }) {
  const [arm, setArm] = useState(false);
  return (
    <div className="flex items-center justify-center gap-2">
      <button className="lu-ctl" onClick={onHint} disabled={disabled}>
        <span aria-hidden>💡</span> Hint <span className="font-mono text-xs text-muted">−{cost}</span>
      </button>
      <button
        className={`lu-ctl ${arm ? "!border-ink !bg-[#ff5d73] !text-ink" : "!border-dashed !border-[#ff5d73]/80 text-[#ff8a9a]"}`}
        onClick={() => (arm ? onGiveUp() : setArm(true))}
        onBlur={() => setArm(false)}
        disabled={disabled}
      >
        <span aria-hidden>⚑</span>
        {arm ? "Sure? Rest scores 0" : "Give up"}
      </button>
    </div>
  );
}

function Keyboard({ onKey, disabled }: { onKey: (k: string) => void; disabled: boolean }) {
  return (
    <div className="mx-auto flex w-full max-w-[32rem] flex-col gap-1.5" aria-label="Keyboard">
      {KEYS.map((row, r) => (
        <div key={r} className="flex justify-center gap-1" style={{ paddingInline: r === 1 ? "4.5%" : 0 }}>
          {r === 2 && (
            <button className="lu-key" data-wide="true" disabled={disabled} onClick={() => onKey("back")} aria-label="Delete">
              ⌫
            </button>
          )}
          {[...row].map((k) => (
            <button key={k} className="lu-key" disabled={disabled} onClick={() => onKey(k)}>
              {k}
            </button>
          ))}
          {r === 2 && (
            <button className="lu-key" data-wide="true" data-go="true" disabled={disabled} onClick={() => onKey("enter")} aria-label="Enter">
              ENTER
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

function quipFor(r: ChainResult): string {
  if (r.end === "time") return "time khatam!";
  if (r.end === "gaveup") return "koi na, next one!";
  const max = r.got.length * FULL_POINTS;
  if (r.pts === max) return "ekdum linked! ⛓️";
  if (r.pts >= max * 0.6) return "badhiya!";
  return "linked, phew!";
}

function ResultChain({ r, small }: { r: ChainResult; small?: boolean }) {
  return (
    <div className={`flex flex-wrap items-center justify-center gap-x-1 gap-y-1.5 ${small ? "justify-start" : ""}`}>
      {r.words.map((w, i) => {
        const g = i > 0 && i < r.words.length - 1 ? r.got[i - 1] : null;
        return (
          <span key={i} className="flex items-center gap-1">
            <span className={`lu-chip ${small ? "!h-6 !text-[.7rem]" : ""}`} data-s={g ? g.how : "given"} title={g ? `${g.pts} points` : undefined}>
              {w}
            </span>
            {i < r.words.length - 1 && (
              <span className="text-xs font-black" style={{ color: "var(--acc)" }} aria-hidden>
                ⛓
              </span>
            )}
          </span>
        );
      })}
    </div>
  );
}

function Between({
  result,
  startsAt,
  serverNow,
  next,
  n,
  onNext,
}: {
  result: ChainResult;
  startsAt: number;
  serverNow: () => number;
  next: number;
  n: number;
  onNext?: () => void;
}) {
  const secs = useSecondsLeft(startsAt, serverNow);
  const perfect = result.end === "linked" && result.got.every((g) => g.how === "solved" && g.shown === 1);
  const phrases = result.words.slice(1).map((w, i) => `${result.words[i]} ${w}`);
  return (
    <div className="lu-in relative flex flex-col items-center gap-3 py-2 text-center">
      {perfect && <Confetti pieces={30} />}
      <div className="font-hero text-3xl font-extrabold" style={{ color: result.end === "linked" ? "var(--acc)" : "var(--color-text)" }}>
        {result.end === "linked" ? "Chain linked!" : result.end === "time" ? "Time's up" : "Chain revealed"}
      </div>
      <div className="marker -mt-2 text-xl text-sun">{quipFor(result)}</div>
      <div className="font-mono text-sm text-muted">
        <b className="text-lg text-text">+{result.pts}</b> this chain · {result.secs}s
      </div>
      <ResultChain r={result} />
      <ul className="flex max-w-[26rem] flex-wrap justify-center gap-x-3 gap-y-0.5 text-sm text-muted">
        {phrases.map((p) => (
          <li key={p} className="whitespace-nowrap">
            “{p}”
          </li>
        ))}
      </ul>
      <div className="mt-1 flex items-center gap-3">
        <span className="label">{`Chain ${next} of ${n} in ${secs}…`}</span>
        {onNext && (
          <button className="lu-ctl !border-ink !bg-[var(--acc)] !text-ink" onClick={onNext}>
            Next chain →
          </button>
        )}
      </div>
    </div>
  );
}

function Summary({ run, over, who, n }: { run: MyRun; over: boolean; who?: Player; n: number }) {
  const words = run.results.flatMap((r) => r.got);
  const linked = words.filter((g) => g.how === "solved").length;
  const max = words.length * FULL_POINTS;
  const quip = run.points === max ? "full marks, ustaad!" : run.points >= max * 0.6 ? "kya linking hai!" : run.points > 0 ? "not bad at all" : "agli baar pakka!";
  return (
    <section className="stk lu-in relative w-full p-4" style={{ "--stk-bg": "var(--color-panel)" } as React.CSSProperties}>
      {run.points === max && max > 0 && <Confetti pieces={36} />}
      <div className="flex items-end justify-between gap-3">
        <div>
          <div className="label">{who ? `${who.name}'s chains` : over ? "Final" : "All done"}</div>
          <div className="font-hero text-2xl font-extrabold">
            {linked}/{words.length} words linked
          </div>
          <div className="marker text-lg text-sun">{quip}</div>
        </div>
        <div className="text-right">
          <div className="label">Points</div>
          <div className="font-hero text-4xl font-extrabold" style={{ color: "var(--acc)" }}>
            {run.points}
          </div>
          <div className="font-mono text-xs text-muted">of {max}</div>
        </div>
      </div>
      <ol className="mt-4 flex flex-col gap-2">
        {run.results.map((r, i) => (
          <li key={i} className="rounded-xl border-2 border-line bg-panel-2/60 p-2.5">
            <div className="mb-1.5 flex items-center justify-between font-mono text-xs text-muted">
              <span>
                Chain {i + 1}/{n} · {r.end === "linked" ? "linked" : r.end === "time" ? "time ran out" : "gave up"} · {r.secs}s
              </span>
              <b className="text-sm text-text">+{r.pts}</b>
            </div>
            <ResultChain r={r} small />
          </li>
        ))}
      </ol>
      {!over && <p className="mt-3 text-center text-sm text-muted">Waiting for the others to finish…</p>}
    </section>
  );
}

function Board({ view, byId, me }: { view: LinkView; byId: Record<string, Player>; me: string }) {
  const rows = view.board.slice().sort((a, b) => b.points - a.points || b.idx - a.idx || b.solved - a.solved);
  return (
    <aside className="card flex flex-col gap-2 p-3 @3xl:w-80 @3xl:shrink-0">
      <div className="label">{view.phase === "over" ? "Final standings" : "The race · most points wins"}</div>
      <ol className="flex flex-col gap-1.5">
        {rows.map((r: BoardRow, i) => (
          <li
            key={r.id}
            className={`flex flex-col gap-1.5 rounded-xl border-2 px-2.5 py-2 ${r.id === me ? "border-[color:var(--acc)]/60 bg-panel-2" : "border-line bg-panel-2/40"}`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="flex min-w-0 items-center gap-1.5">
                <span
                  className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-extrabold tabular-nums ${i === 0 && r.points > 0 ? "text-ink" : "bg-panel-2 text-muted"}`}
                  style={i === 0 && r.points > 0 ? { background: "var(--acc)" } : undefined}
                >
                  {i + 1}
                </span>
                <PlayerChip player={byId[r.id]} size="sm" dim={!byId[r.id]?.connected} />
              </span>
              <span className="font-hero text-lg font-extrabold">
                <RollingNumber value={r.points} />
                <span className="ml-0.5 font-sans text-xs font-normal text-muted">pts</span>
              </span>
            </div>
            <div className="flex items-center gap-2 pl-7">
              <div className="flex flex-1 gap-1" aria-hidden>
                {Array.from({ length: view.n }, (_, k) => {
                  const fill = k < r.idx ? 1 : k === r.idx && !r.done ? r.solved / Math.max(1, r.hidden) : 0;
                  return (
                    <span key={k} className="h-2 flex-1 overflow-hidden rounded-full bg-panel">
                      <span className="block h-full rounded-full transition-[width] duration-500" style={{ width: `${fill * 100}%`, background: "var(--acc)" }} />
                    </span>
                  );
                })}
              </div>
              <span className="w-24 text-right font-mono text-xs whitespace-nowrap text-muted">
                {r.done ? `done · ${r.secs}s` : `chain ${r.idx + 1} · ${r.solved}/${r.hidden}`}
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
    <aside className="card p-3 text-sm @3xl:w-64 @3xl:shrink-0">
      <div className="label mb-1.5">How it&apos;s scored</div>
      <ul className="space-y-1 text-muted">
        <li>
          Solved with just the first letter: <b className="text-text">{FULL_POINTS}</b> points.
        </li>
        <li>
          Each extra letter (wrong guess or hint): <b className="text-text">−{LETTER_COST}</b>, never below 1.
        </li>
        <li>All letters showing, giving up or running out of time: 0.</li>
      </ul>
    </aside>
  );
}
