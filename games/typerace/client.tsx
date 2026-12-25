"use client";

import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { GameClientProps } from "@/shared/client-game";
import type { Player } from "@/shared/types";
import { Avatar } from "@/components/Avatar";
import { Confetti } from "@/components/Confetti";
import { Note, PlayerChip, Scoreboard, SpectatorNote, TimerBar, useSecondsLeft, useTicker, useTv } from "@/components/game-ui";
import { feedback } from "@/lib/feedback";
import { KIND_LABEL, SEND_MS, accuracyPct, seconds, wpm, type ProgressEvent, type RaceResult, type TypeRaceAction, type TypeRaceView } from "./shared";

type Props = GameClientProps<TypeRaceView, TypeRaceAction>;
type PhaseProps = Props & { view: TypeRaceView };

const SKY = "#38bdf8";
const RED = "#ff5d73";
/** In a sprint the finish line sits at this speed. */
const SPRINT_TOP_WPM = 140;

const CSS = `
.tr-track { border-radius: 1.1rem; border: 2px solid var(--color-line); overflow: hidden;
  background: linear-gradient(180deg, #10161f, #0c1118); box-shadow: 3px 4px 0 rgb(0 0 0 / .4); }
.tr-lane { position: relative; height: 2.6rem; border-bottom: 1px dashed rgb(255 255 255 / .09); }
.tr-lane:last-child { border-bottom: 0; }
.tr-finish { position: absolute; top: 0; bottom: 0; right: 0; width: .9rem;
  background: repeating-conic-gradient(#e5e7eb 0 25%, #111827 0 50%) 0 0 / .45rem .45rem; opacity: .8; }
.tr-runner { position: absolute; top: 50%; display: flex; align-items: center; gap: .4rem; transform: translate(-50%, -50%);
  transition: left .25s linear; white-space: nowrap; }
.tr-trail { position: absolute; top: 50%; left: 0; height: .3rem; transform: translateY(-50%); border-radius: 999px; opacity: .45; transition: width .25s linear; }
.tr-tag { font-size: .7rem; font-weight: 800; font-variant-numeric: tabular-nums; padding: 0 .35rem; border-radius: .35rem; background: rgb(0 0 0 / .45); }
.tr-paper { position: relative; border-radius: 1.1rem; border: 2px solid color-mix(in oklab, ${SKY} 30%, var(--color-line));
  background: radial-gradient(120% 100% at 100% 0%, rgb(56 189 248 / .1), transparent 55%), var(--color-panel); box-shadow: 4px 5px 0 rgb(0 0 0 / .45); }
.tr-paper:focus-within { border-color: ${SKY}; }
.tr-window { position: relative; overflow: hidden; height: calc(var(--lh) * 3); }
.tr-text { position: relative; font-family: var(--font-mono), ui-monospace, monospace; line-height: var(--lh); word-break: normal;
  transition: transform .18s ease-out; color: color-mix(in oklab, var(--color-paper) 38%, transparent); }
.tr-w { display: inline; }
.tr-w[data-s="done"] { color: var(--color-paper); }
.tr-c[data-s="ok"] { color: var(--color-paper); }
.tr-c[data-s="bad"] { color: ${RED}; text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: 3px; }
.tr-c[data-s="extra"] { color: ${RED}; opacity: .75; }
.tr-caret { position: absolute; left: 0; top: 0; width: 3px; border-radius: 3px; background: ${SKY}; box-shadow: 0 0 10px rgb(56 189 248 / .8);
  transition: transform .09s ease-out; pointer-events: none; }
.tr-input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; font-size: 16px; cursor: text; }
.tr-shake { animation: tr-shake .25s; }
@keyframes tr-shake { 25% { transform: translateX(-4px); } 75% { transform: translateX(4px); } }
.tr-count { font-family: var(--font-hero), var(--font-display), system-ui; font-weight: 800; line-height: 1; color: ${SKY}; animation: tr-pop .9s ease-out both; }
@keyframes tr-pop { from { opacity: 0; transform: scale(1.8); } 30% { opacity: 1; transform: scale(1); } }
.tr-blur { filter: blur(5px); user-select: none; }
.tr-stat { font-family: var(--font-mono), monospace; font-weight: 800; font-variant-numeric: tabular-nums; line-height: 1; }
@media (prefers-reduced-motion: reduce) { .tr-text, .tr-caret, .tr-runner, .tr-trail { transition: none; } .tr-count, .tr-shake { animation: none; } }
`;

export default function TypeRace(props: Props) {
  const { view, onEvent } = props;
  const round = view?.round ?? 0;
  // Live positions from events, for the current round only.
  const [live, setLive] = useState<{ round: number; pos: Record<string, number> }>({ round: 0, pos: {} });
  const roundRef = useRef(round);
  useEffect(() => {
    roundRef.current = round;
  }, [round]);
  useEffect(
    () =>
      onEvent((raw) => {
        const e = raw as ProgressEvent;
        if (e?.k !== "p") return;
        setLive((l) => (l.round === roundRef.current ? { round: l.round, pos: { ...l.pos, [e.id]: e.pos } } : { round: roundRef.current, pos: { [e.id]: e.pos } }));
      }),
    [onEvent],
  );
  const [mine, setMine] = useState<{ round: number; pos: number }>({ round: 0, pos: 0 });
  const phaseKey = view ? `${view.phase}:${view.round}` : "";
  useEffect(() => {
    if (!view) return;
    if (view.phase === "race") feedback("go");
    else if (view.phase === "results") feedback("score");
    else if (view.phase === "final") feedback("end");
    // Only on a phase change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phaseKey]);
  if (!view) return <Note>Warming up the keyboards…</Note>;

  const posOf = (id: string): number => {
    if (id === props.me && props.isPlayer && mine.round === round) return Math.max(mine.pos, view.pos[id] ?? 0);
    const ev = live.round === round ? live.pos[id] : undefined;
    return view.done[id] !== undefined ? view.text.length : ev ?? view.pos[id] ?? 0;
  };

  return (
    <div className="@container mx-auto flex w-full max-w-5xl flex-col gap-4 pb-20 lg:pb-6">
      <style href="ruckus-typerace" precedence="medium">
        {CSS}
      </style>
      {view.phase === "final" ? (
        <FinalPhase {...props} view={view} />
      ) : (
        <>
          <Header {...props} view={view} />
          <Track {...props} view={view} posOf={posOf} />
          {view.phase === "results" ? (
            <ResultsPhase {...props} view={view} />
          ) : (
            <TypeBox key={view.round} {...props} view={view} onPos={(pos) => setMine({ round, pos })} />
          )}
        </>
      )}
    </div>
  );
}

function Header({ view, serverNow }: PhaseProps) {
  const sec = seconds(view.kind);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="label">
            Race {view.round} of {view.rounds}
          </span>
          <span className="rounded-full px-2 py-0.5 text-xs font-extrabold" style={{ color: SKY, background: "rgb(56 189 248 / .12)" }}>
            {KIND_LABEL[view.kind]}
          </span>
        </div>
        {view.phase === "race" && <Clock view={view} serverNow={serverNow} timed={sec !== null} />}
      </div>
      {view.phase === "race" && <TimerBar endsAt={view.endsAt} total={view.phaseMs} serverNow={serverNow} color={SKY} />}
    </div>
  );
}

function Clock({ view, serverNow, timed }: { view: TypeRaceView; serverNow: () => number; timed: boolean }) {
  const left = useSecondsLeft(view.endsAt, serverNow);
  return (
    <span className="tr-stat text-2xl" style={{ color: timed && left <= 5 ? RED : "var(--color-paper)" }} aria-label={`${left} seconds left`}>
      {left}s
    </span>
  );
}

// ── Track ───────────────────────────────────────────────────────────────

function Track({ view, byId, me, serverNow, posOf }: PhaseProps & { posOf: (id: string) => number }) {
  useTicker(250);
  const tv = useTv();
  const sec = seconds(view.kind);
  const now = serverNow();
  const elapsed = Math.max(0, Math.min(now, view.endsAt || now) - view.startAt);
  const len = Math.max(1, view.text.length);
  const full = sec !== null ? (SPRINT_TOP_WPM * 5 * sec) / 60 : len;
  return (
    <div className="tr-track" role="list" aria-label="Race track">
      {view.order.map((id) => {
        const p = byId[id];
        const pos = posOf(id);
        const done = view.done[id];
        const ms = done !== undefined ? done - view.startAt : elapsed;
        const speed = view.phase === "count" ? 0 : Math.round(wpm(pos, ms));
        const at = Math.min(1, pos / full);
        const color = p?.color ?? "#fff";
        const left = `calc(1.4rem + ${at} * (100% - 4rem))`;
        return (
          <div key={id} role="listitem" className={`tr-lane ${tv ? "!h-16" : ""}`} style={id === me ? { background: "rgb(56 189 248 / .06)" } : undefined}>
            <div className="tr-finish" />
            <div className="tr-trail" style={{ width: left, background: `linear-gradient(90deg, transparent, ${color})` }} />
            <div className="tr-runner" style={{ left }}>
              <span className={tv ? "text-3xl" : "text-xl"}>
                <Avatar id={p?.avatar} title={p?.name} />
              </span>
            </div>
            <span className={`tr-tag absolute top-1/2 -translate-y-1/2 ${at > 0.6 ? "left-2" : "right-5"}`} style={{ color }}>
              {done !== undefined ? "🏁 " : ""}
              {p?.name?.slice(0, 10)} · {speed}
            </span>
          </div>
        );
      })}
    </div>
  );
}

// ── Typing ──────────────────────────────────────────────────────────────

const Word = memo(function Word({ w, done }: { w: string; done: boolean }) {
  return (
    <span className="tr-w" data-s={done ? "done" : "todo"}>
      {w}
    </span>
  );
});

/**
 * Undo phone-keyboard "smart" substitutions so what was typed can match the plain-ASCII text:
 * curly quotes and apostrophes, non-breaking spaces, and iOS's double-space full stop.
 */
function plain(value: string, word: string): string {
  let v = value.replace(/[\u2018\u2019\u02BC\u0060\u00B4]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u00A0\u2007\u202F]/g, " ");
  if (v.endsWith(". ") && !word.endsWith(".") && v.slice(0, -2) === word) v = word + " ";
  return v;
}

/** Index where the word containing `pos` starts (so a refresh resumes on a word boundary). */
function wordStart(text: string, pos: number): number {
  if (pos <= 0) return 0;
  if (pos >= text.length) return text.length;
  return text.lastIndexOf(" ", pos - 1) + 1;
}

function TypeBox({ view, act, isPlayer, serverNow, onPos }: PhaseProps & { onPos: (pos: number) => void }) {
  const tv = useTv();
  const text = view.text;
  const words = useMemo(() => text.split(" "), [text]);
  const starts = useMemo(() => {
    const out: number[] = [];
    let at = 0;
    for (const w of words) {
      out.push(at);
      at += w.length + 1;
    }
    return out;
  }, [words]);
  const [start] = useState(() => wordStart(text, view.mine?.pos ?? 0));
  const [wi, setWi] = useState(() => Math.max(0, starts.findIndex((s) => s >= start)));
  const [input, setInput] = useState("");
  /** Space was pressed on a word with a mistake: show how to fix it. */
  const [blocked, setBlocked] = useState(false);
  const [finished, setFinished] = useState(() => (view.mine?.pos ?? 0) >= text.length);
  const [doneMs, setDoneMs] = useState<number | null>(null);
  const [counts, setCounts] = useState(() => ({ keys: view.mine?.keys ?? 0, errs: view.mine?.errs ?? 0 }));
  const stats = useRef({ keys: counts.keys, errs: counts.errs, pos: start, sent: "" });
  const field = useRef<HTMLInputElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const cur = useRef<HTMLSpanElement>(null);
  const caret = useRef<HTMLDivElement>(null);
  const racing = view.phase === "race" && isPlayer && !finished;
  const word = words[wi] ?? "";
  const last = wi === words.length - 1;

  /** Correct characters so far: whole words done plus the right start of the current one. */
  const posFor = (i: number, typed: string) => {
    const w = words[i] ?? "";
    let ok = 0;
    while (ok < typed.length && ok < w.length && typed[ok] === w[ok]) ok++;
    return (starts[i] ?? text.length) + ok;
  };
  const pos = finished ? text.length : posFor(wi, input);
  function report(p: number) {
    stats.current.pos = p;
    onPos(p);
  }

  // Stream progress to the server.
  useEffect(() => {
    if (view.phase !== "race" || !isPlayer) return;
    const id = setInterval(() => {
      const st = stats.current;
      const sig = `${st.pos}:${st.keys}:${st.errs}`;
      if (sig === st.sent) return;
      st.sent = sig;
      act({ type: "progress", pos: st.pos, keys: st.keys, errs: st.errs });
    }, SEND_MS);
    return () => clearInterval(id);
  }, [view.phase, isPlayer, act]);

  // Grab the keyboard when the race opens (on phones the keyboard is already up from the countdown tap).
  useEffect(() => {
    if (view.phase === "race" && isPlayer) field.current?.focus({ preventScroll: true });
  }, [view.phase, isPlayer]);

  // Caret and scrolling: measured from the DOM, written straight to styles.
  useLayoutEffect(() => {
    const el = cur.current;
    const box = inner.current;
    const c = caret.current;
    if (!el || !box || !c) return;
    const kids = el.children;
    const lh = parseFloat(getComputedStyle(box).lineHeight) || 32;
    let x = 0;
    let y = 0;
    if (kids.length === 0) {
      x = el.offsetLeft;
      y = el.offsetTop;
    } else if (input.length < kids.length) {
      const k = kids[input.length] as HTMLElement;
      x = k.offsetLeft;
      y = k.offsetTop;
    } else {
      const k = kids[kids.length - 1] as HTMLElement;
      x = k.offsetLeft + k.offsetWidth;
      y = k.offsetTop;
    }
    const line = Math.round(y / lh);
    box.style.transform = `translateY(${-Math.max(0, line - 1) * lh}px)`;
    c.style.height = `${lh * 0.78}px`;
    c.style.transform = `translate(${x - 1}px, ${y + lh * 0.11}px)`;
  }, [input, wi, finished, text]);

  function shakeIt() {
    const el = paper.current;
    if (!el) return;
    el.classList.remove("tr-shake");
    void el.offsetWidth; // restart the animation
    el.classList.add("tr-shake");
  }

  function onChange(raw: string) {
    if (!racing) return;
    let value = plain(raw, word);
    if (value.length > word.length + 10) return;
    const st = stats.current;
    // Count each new keystroke and whether it was right.
    for (let j = input.length; j < value.length; j++) {
      st.keys++;
      const want = j < word.length ? word[j] : j === word.length && !last ? " " : "";
      if (value[j] !== want) st.errs++;
    }
    setCounts({ keys: st.keys, errs: st.errs });
    if (value.endsWith(" ")) {
      const typed = value.slice(0, -1).trimEnd();
      // A space on an empty word does nothing (no double-space penalty).
      if (!typed) {
        if (input) setInput("");
        return;
      }
      // Right word: move on. Also when it was right a moment ago and the phone keyboard
      // "autocorrected" it as the space went in (Gboard ignores autocorrect=off: yaar -> year).
      if ((typed === word || input === word) && !last) {
        setBlocked(false);
        setWi(wi + 1);
        setInput("");
        report(starts[wi + 1] ?? text.length);
        return;
      }
      if (input === word && last) {
        value = word;
      } else {
        // A mistake in the word: say so instead of silently refusing the space.
        shakeIt();
        setBlocked(true);
        setInput(typed);
        report(posFor(wi, typed));
        return;
      }
    }
    if (blocked) setBlocked(false);
    if (last && value === word) {
      setInput(value);
      setFinished(true);
      setDoneMs(Math.max(1, serverNow() - view.startAt));
      report(text.length);
      st.sent = `${text.length}:${st.keys}:${st.errs}`;
      act({ type: "progress", pos: text.length, keys: st.keys, errs: st.errs });
      feedback("win");
      return;
    }
    setInput(value);
    report(posFor(wi, value));
  }

  const fontSize = tv ? "2.2rem" : "clamp(1.15rem, 4.2cqw, 1.6rem)";
  const showText = view.phase === "race" || !isPlayer;

  return (
    <div className="flex flex-col gap-3">
      <div
        ref={paper}
        className="tr-paper px-4 py-4 @xl:px-6"
        onClick={() => field.current?.focus({ preventScroll: true })}
      >
        {view.phase === "count" && <Countdown view={view} serverNow={serverNow} />}
        <div className={`tr-window ${showText ? "" : "tr-blur"}`} style={{ "--lh": `calc(${fontSize} * 1.6)`, fontSize } as React.CSSProperties}>
          <div ref={inner} className="tr-text">
            {words.map((w, i) => {
              const sp = i < words.length - 1 ? " " : "";
              if (i !== wi || finished) {
                return (
                  <span key={i}>
                    <Word w={w} done={finished || i < wi} />
                    {sp}
                  </span>
                );
              }
              const n = Math.max(w.length, input.length);
              return (
                <span key={i}>
                  <span ref={cur} className="tr-w">
                    {Array.from({ length: n }, (_, j) => {
                      const s = j >= w.length ? "extra" : j >= input.length ? "todo" : input[j] === w[j] ? "ok" : "bad";
                      return (
                        <span key={j} className="tr-c" data-s={s}>
                          {j < w.length ? w[j] : input[j]}
                        </span>
                      );
                    })}
                  </span>
                  {sp}
                </span>
              );
            })}
            {isPlayer && !finished && view.phase !== "count" && <div ref={caret} className="tr-caret" />}
          </div>
        </div>
        {isPlayer && (
          <input
            ref={field}
            className="tr-input"
            value={input}
            onChange={(e) => onChange(e.target.value)}
            onPaste={(e) => e.preventDefault()}
            onDrop={(e) => e.preventDefault()}
            readOnly={!racing}
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="next"
            aria-label="Type the text here"
          />
        )}
      </div>
      {isPlayer ? (
        <MyStats view={view} pos={pos} serverNow={serverNow} keys={counts.keys} errs={counts.errs} finished={finished} doneMs={doneMs} blocked={blocked} />
      ) : (
        <SpectatorNote>Watch the track: everyone’s typing the same text.</SpectatorNote>
      )}
    </div>
  );
}

function Countdown({ view, serverNow }: { view: TypeRaceView; serverNow: () => number }) {
  const left = useSecondsLeft(view.startAt, serverNow);
  const tv = useTv();
  useEffect(() => {
    if (left > 0) feedback("tick");
  }, [left]);
  return (
    <div className="absolute inset-0 z-10 grid place-items-center">
      <div key={left} className={`tr-count ${tv ? "text-[9rem]" : "text-8xl"}`}>
        {left > 0 ? left : "Go!"}
      </div>
    </div>
  );
}

function MyStats({ view, pos, serverNow, keys, errs, finished, doneMs, blocked }: { view: TypeRaceView; pos: number; serverNow: () => number; keys: number; errs: number; finished: boolean; doneMs: number | null; blocked: boolean }) {
  useTicker(250);
  const elapsed = doneMs ?? (view.phase === "race" ? Math.max(0, Math.min(serverNow(), view.endsAt) - view.startAt) : 0);
  const items: [string, string][] = [
    ["WPM", String(Math.round(wpm(pos, elapsed)))],
    ["Accuracy", `${Math.round(accuracyPct(keys, errs))}%`],
    ["Progress", `${Math.round((pos / Math.max(1, view.text.length)) * 100)}%`],
  ];
  const sprint = seconds(view.kind) !== null;
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 px-1">
      <div className="flex gap-6">
        {items.slice(0, sprint ? 2 : 3).map(([k, v]) => (
          <div key={k}>
            <div className="label">{k}</div>
            <div className="tr-stat text-3xl" style={{ color: k === "WPM" ? SKY : undefined }}>
              {v}
            </div>
          </div>
        ))}
      </div>
      <div className={`text-sm ${blocked && !finished ? "font-semibold text-rose-300" : "text-muted"}`} aria-live="polite">
        {finished ? "🏁 Done! Waiting for the others…" : view.phase === "count" ? "Tap the text, then type when it says Go." : blocked ? "Fix the red letters first (Backspace), then Space." : "Space moves to the next word once it’s right."}
      </div>
    </div>
  );
}

// ── Results ─────────────────────────────────────────────────────────────

const MEDAL = ["🥇", "🥈", "🥉"];

function Rows({ r, byId, me, len }: { r: RaceResult; byId: Record<string, Player>; me: string; len: number }) {
  const passage = seconds(r.kind) === null;
  return (
    <ol className="flex flex-col gap-2">
      {r.rows.map((x) => (
        <li
          key={x.id}
          className="flex items-center gap-3 rounded-xl border border-line bg-panel-2 px-3 py-2"
          style={x.id === me ? { boxShadow: `inset 3px 0 0 ${SKY}` } : undefined}
        >
          <span className="w-7 text-center text-lg">{MEDAL[x.place] ?? <span className="text-sm font-bold text-muted">{x.place + 1}</span>}</span>
          <PlayerChip player={byId[x.id]} size="sm" />
          <span className="min-w-0 flex-1 text-xs text-muted">
            {Math.round(x.acc)}% accurate
            {passage && !x.finished && len > 0 ? ` · ${Math.round((x.pos / len) * 100)}% done` : ""}
          </span>
          <span className="tr-stat text-xl" style={{ color: x.place === 0 ? SKY : undefined }}>
            {Math.round(x.wpm)}
            <span className="ml-1 text-xs font-bold text-muted">wpm</span>
          </span>
          <span className="tr-stat w-10 text-right text-sm" style={{ color: x.points ? "var(--color-paper)" : "var(--color-muted)" }}>
            +{x.points}
          </span>
        </li>
      ))}
    </ol>
  );
}

function ResultsPhase({ view, byId, me, serverNow }: PhaseProps) {
  const r = view.results[0];
  if (!r) return null;
  const winner = r.rows[0];
  return (
    <div className="grid gap-4 @3xl:grid-cols-[1fr_16rem]">
      <section className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-2">
          <div className="font-display text-xl font-extrabold">
            {winner && winner.points > 0 ? `${byId[winner.id]?.name ?? "Someone"} takes it` : "Nobody typed!"}
          </div>
          <span className="text-xs text-muted">Next race soon</span>
        </div>
        <TimerBar endsAt={view.endsAt} total={view.phaseMs} serverNow={serverNow} color={SKY} />
        <Rows r={r} byId={byId} me={me} len={view.text.length} />
      </section>
      <Scoreboard scores={view.scores} byId={byId} order={view.order} highlight={me} />
    </div>
  );
}

function FinalPhase({ view, byId, me }: PhaseProps) {
  const all = view.results.flatMap((r) => r.rows);
  const top = all.reduce<{ id: string; wpm: number } | null>((b, x) => (!b || x.wpm > b.wpm ? { id: x.id, wpm: x.wpm } : b), null);
  const mine = all.filter((x) => x.id === me);
  const myBest = mine.length ? Math.max(...mine.map((x) => x.wpm)) : null;
  const myAcc = mine.length ? mine.reduce((n, x) => n + x.acc, 0) / mine.length : null;
  const won = Object.values(view.scores).length > 0 && (view.scores[me] ?? -1) === Math.max(...Object.values(view.scores)) && (view.scores[me] ?? 0) > 0;
  return (
    <div className="grid gap-4 @3xl:grid-cols-[18rem_1fr]">
      {won && <Confetti />}
      <div className="flex flex-col gap-4">
        <Scoreboard scores={view.scores} byId={byId} order={view.order} highlight={me} title="Final scores" />
        {myBest !== null && (
          <div className="card flex justify-around gap-4 p-4 text-center">
            <div>
              <div className="label">Your best</div>
              <div className="tr-stat text-3xl" style={{ color: SKY }}>
                {Math.round(myBest)}
              </div>
              <div className="text-xs text-muted">wpm</div>
            </div>
            <div>
              <div className="label">Accuracy</div>
              <div className="tr-stat text-3xl">{Math.round(myAcc ?? 0)}%</div>
              <div className="text-xs text-muted">average</div>
            </div>
          </div>
        )}
      </div>
      <section className="card flex flex-col gap-3 p-4">
        {top && top.wpm > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="label">Top speed</span>
            <PlayerChip player={byId[top.id]} size="sm" />
            <span className="tr-stat" style={{ color: SKY }}>
              {Math.round(top.wpm)} wpm
            </span>
          </div>
        )}
        <ol className="flex flex-col gap-2">
          {view.results.map((r) => (
            <li key={r.round} className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-panel-2 px-3 py-2 text-sm">
              <span className="font-mono text-xs text-muted">{r.round}.</span>
              <span className="min-w-0 flex-1 font-semibold">{KIND_LABEL[r.kind]}</span>
              {r.rows[0] && r.rows[0].points > 0 ? (
                <>
                  <PlayerChip player={byId[r.rows[0].id]} size="sm">
                    <span className="text-xs">🥇</span>
                  </PlayerChip>
                  <span className="tr-stat text-sm">{Math.round(r.rows[0].wpm)} wpm</span>
                </>
              ) : (
                <span className="text-muted">nobody typed</span>
              )}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
