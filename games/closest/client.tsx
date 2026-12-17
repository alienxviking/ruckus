"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { GameClientProps } from "@/shared/client-game";
import type { Player } from "@/shared/types";
import { Avatar } from "@/components/Avatar";
import { Note, PlayerChip, Scoreboard, SpectatorNote, TimerBar, useSecondsLeft, useTv } from "@/components/game-ui";
import { feedback } from "@/lib/feedback";
import { MAX_RAW, fmt, parseGuess, type ClosestAction, type ClosestView, type Kind, type RoundResult } from "./shared";

type Props = GameClientProps<ClosestView, ClosestAction>;
type PhaseProps = Props & { view: ClosestView };

const TEAL = "#2dd4bf";
const GOLD = "#facc15";

const CSS = `
.cg-q { border-radius: 1.25rem; border: 2px solid color-mix(in oklab, ${TEAL} 35%, var(--color-line));
  background: radial-gradient(120% 90% at 0% 0%, rgb(45 212 191 / .14), transparent 60%), var(--color-panel); box-shadow: 4px 5px 0 rgb(0 0 0 / .45); }
.cg-q-text { font-family: var(--font-display), system-ui; font-weight: 800; letter-spacing: -.015em; line-height: 1.15; text-wrap: balance; }
.cg-unit { display: inline-flex; align-items: center; border-radius: 999px; padding: .15rem .65rem; font-size: .8rem; font-weight: 800;
  color: ${TEAL}; background: rgb(45 212 191 / .12); border: 1px solid rgb(45 212 191 / .35); }
.cg-box { display: flex; align-items: center; gap: .5rem; border-radius: 1rem; padding: .35rem .5rem .35rem 1rem;
  background: #0d1117; border: 2px solid var(--color-line); box-shadow: inset 0 3px 10px rgb(0 0 0 / .55); }
.cg-box:focus-within { border-color: ${TEAL}; box-shadow: inset 0 3px 10px rgb(0 0 0 / .55), 0 0 0 4px rgb(45 212 191 / .18); }
.cg-box input { min-width: 0; flex: 1; background: transparent; outline: none; color: var(--color-paper);
  font-family: var(--font-mono), ui-monospace, monospace; font-weight: 700; font-size: 1.9rem; font-variant-numeric: tabular-nums; }
.cg-box input::placeholder { font-family: var(--font-sans), system-ui; font-size: 1.05rem; font-weight: 600; color: var(--color-muted); }
.cg-chip { border-radius: .6rem; padding: .3rem .65rem; font-size: .8rem; font-weight: 800; border: 1px solid var(--color-line); background: var(--color-panel-2); }
.cg-chip:active { transform: translateY(1px); }
.cg-big { font-family: var(--font-hero), var(--font-display), system-ui; font-weight: 800; font-variant-numeric: tabular-nums; letter-spacing: -.02em; line-height: 1; }
.cg-ruler { position: relative; height: 1.1rem; border-radius: 999px; background:
  repeating-linear-gradient(90deg, rgb(255 255 255 / .22) 0 1px, transparent 1px 10%), linear-gradient(90deg, #13202a, #0f1a22); border: 1px solid var(--color-line); }
.cg-pin { position: absolute; transform: translateX(-50%); display: flex; flex-direction: column; align-items: center; transition: left .9s cubic-bezier(.2,.9,.2,1); }
.cg-pin-dot { display: grid; place-items: center; width: 2.1rem; height: 2.1rem; border-radius: 999px; border: 2px solid; background: var(--color-panel); box-shadow: 0 2px 0 rgb(0 0 0 / .45); }
.cg-pin-stem { width: 2px; background: currentColor; opacity: .7; }
.cg-flag { position: absolute; top: -.45rem; bottom: -.45rem; width: 4px; transform: translateX(-50%); border-radius: 4px; background: ${GOLD}; box-shadow: 0 0 14px rgb(250 204 21 / .7); }
.cg-flag-label { position: absolute; top: 100%; margin-top: .55rem; transform: translateX(-50%); white-space: nowrap; border-radius: .5rem; padding: .1rem .5rem;
  font-weight: 800; font-size: .8rem; color: #1a1408; background: ${GOLD}; }
.cg-drop { animation: cg-drop .55s cubic-bezier(.2,1.4,.4,1) both; }
@keyframes cg-drop { from { opacity: 0; transform: translate(-50%, -14px); } to { opacity: 1; transform: translate(-50%, 0); } }
.cg-row { border-radius: .8rem; border: 1px solid var(--color-line); background: var(--color-panel-2); }
.cg-row[data-best="true"] { border-color: rgb(250 204 21 / .6); background: linear-gradient(90deg, rgb(250 204 21 / .14), transparent 70%), var(--color-panel-2); }
.cg-pts { font-family: var(--font-mono), monospace; font-weight: 800; font-variant-numeric: tabular-nums; }
.cg-ready { animation: cg-pop .5s cubic-bezier(.2,1.5,.4,1) both; }
@keyframes cg-pop { from { opacity: 0; transform: scale(.7); } }
@media (prefers-reduced-motion: reduce) { .cg-drop, .cg-ready { animation: none; } .cg-pin { transition: none; } }
`;

/** "1.5 lakh", "2.3 crore", "45 thousand": how an Indian room says a big number out loud. */
export function spoken(n: number): string | null {
  const say = (v: number, w: string) => `${Number(v.toPrecision(3)).toLocaleString("en-IN")} ${w}`;
  if (n >= 1e7) return say(n / 1e7, "crore");
  if (n >= 1e5) return say(n / 1e5, "lakh");
  if (n >= 1e4) return say(n / 1e3, "thousand");
  return null;
}

export default function Closest(props: Props) {
  const { view } = props;
  const key = view ? `${view.phase}:${view.round}` : "";
  useEffect(() => {
    if (!view) return;
    if (view.phase === "ready") feedback("turn");
    else if (view.phase === "guess") feedback("go");
    else if (view.phase === "reveal") feedback("score");
    else if (view.phase === "final") feedback("end");
    // Only on a phase change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  if (!view) return <Note>Finding a question…</Note>;
  return (
    <div className="@container mx-auto flex w-full max-w-5xl flex-col gap-4 pb-20 lg:pb-6">
      <style href="ruckus-closest" precedence="medium">
        {CSS}
      </style>
      {view.phase === "final" ? (
        <FinalPhase {...props} view={view} />
      ) : (
        <div className="grid gap-4 @4xl:grid-cols-[1fr_17rem]">
          <main className="flex min-w-0 flex-col gap-4">
            <Header {...props} view={view} />
            {view.phase === "ready" && <ReadyPhase {...props} view={view} />}
            {view.phase === "guess" && <GuessPhase {...props} view={view} />}
            {view.phase === "reveal" && <RevealPhase {...props} view={view} />}
          </main>
          <aside className="flex flex-col gap-4">
            <Scoreboard scores={view.scores} byId={props.byId} order={view.order} highlight={props.me} />
          </aside>
        </div>
      )}
    </div>
  );
}

function Header({ view, serverNow }: PhaseProps) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <div className="label">
          Question {view.round} of {view.rounds}
        </div>
        <ol className="flex gap-1" aria-hidden>
          {Array.from({ length: view.rounds }, (_, i) => (
            <li
              key={i}
              className="h-1.5 w-4 rounded-full"
              style={{ background: i + 1 < view.round ? TEAL : i + 1 === view.round ? "var(--color-paper)" : "var(--color-line)" }}
            />
          ))}
        </ol>
      </div>
      {view.phase !== "ready" && <TimerBar endsAt={view.endsAt} total={view.phaseMs} serverNow={serverNow} color={view.phase === "reveal" ? GOLD : TEAL} />}
    </div>
  );
}

function ReadyPhase({ view, serverNow }: PhaseProps) {
  const left = useSecondsLeft(view.endsAt, serverNow);
  const tv = useTv();
  return (
    <div className="cg-q grid min-h-56 place-items-center p-8 text-center">
      <div key={view.round} className="cg-ready">
        <div className="label">Question</div>
        <div className={`cg-big ${tv ? "text-[10rem]" : "text-8xl"}`} style={{ color: TEAL }}>
          {view.round}
        </div>
        <div className="mt-2 text-muted">Get ready{left > 0 ? ` · ${left}` : ""}</div>
      </div>
    </div>
  );
}

function QuestionCard({ view }: { view: ClosestView }) {
  const tv = useTv();
  const q = view.question;
  if (!q) return null;
  return (
    <section className={`cg-q ${tv ? "p-10" : "p-5 @xl:p-7"}`}>
      <h2 className={`cg-q-text ${tv ? "text-5xl" : "text-2xl @xl:text-3xl"}`}>{q.q}</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        {q.kind === "year" ? <span className="cg-unit">A year</span> : q.unit ? <span className="cg-unit">in {q.unit}</span> : null}
      </div>
    </section>
  );
}

function LockRow({ view, byId }: PhaseProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {view.order.map((id) => {
        const p = byId[id];
        const done = view.locked.includes(id);
        return (
          <PlayerChip key={id} player={p} size="sm" dim={!done}>
            <span className="text-xs">{done ? "✓" : "…"}</span>
          </PlayerChip>
        );
      })}
    </div>
  );
}

const SUFFIXES: [string, string][] = [
  ["k", "thousand"],
  ["lakh", "lakh"],
  ["cr", "crore"],
];

function GuessPhase(props: PhaseProps) {
  const { view, isPlayer } = props;
  const kind = view.question?.kind ?? "num";
  return (
    <>
      <QuestionCard view={view} />
      {isPlayer ? (
        view.mine !== null ? (
          <div className="card flex flex-col items-center gap-1 p-5 text-center">
            <div className="label">Locked in</div>
            <div className="cg-big text-4xl" style={{ color: TEAL }}>
              {fmt(view.mine, kind)}
              {view.question?.unit && kind !== "year" ? <span className="ml-2 text-lg text-muted">{view.question.unit}</span> : null}
            </div>
            <div className="text-sm text-muted">Waiting for the others…</div>
          </div>
        ) : (
          <GuessBox key={view.round} {...props} kind={kind} />
        )
      ) : (
        <SpectatorNote>Everyone’s guessing. Answers come out together.</SpectatorNote>
      )}
      <LockRow {...props} />
    </>
  );
}

function GuessBox({ act, kind, view }: PhaseProps & { kind: Kind }) {
  const [text, setText] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const v = parseGuess(text);
  const bad = text.trim() !== "" && v === null;
  const words = v !== null && kind !== "year" ? spoken(v) : null;
  function send() {
    if (v === null) {
      feedback("error");
      return;
    }
    feedback("pop");
    act({ type: "guess", text });
  }
  function suffix(s: string) {
    const base = text.replace(/[a-z\s]+$/i, "");
    setText(base ? `${base} ${s}` : text);
    input.current?.focus();
  }
  return (
    <form
      className="card flex flex-col gap-3 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
    >
      <label className="label" htmlFor="cg-guess">
        Your guess{view.question?.unit && kind !== "year" ? ` (${view.question.unit})` : ""}
      </label>
      <div className="cg-box">
        <input
          id="cg-guess"
          ref={input}
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, MAX_RAW))}
          inputMode={kind === "year" ? "numeric" : "decimal"}
          autoComplete="off"
          autoFocus
          placeholder={kind === "year" ? "e.g. 1990" : "e.g. 1500 or 2 lakh"}
          aria-invalid={bad}
        />
        <button type="submit" className="btn btn-primary shrink-0 px-5" disabled={v === null}>
          Lock in
        </button>
      </div>
      <div className="flex min-h-7 flex-wrap items-center justify-between gap-2 text-sm">
        <span className={bad ? "text-[#ff5d73]" : "text-muted"}>
          {bad ? "That’s not a number. Try 1500, 1.5k or 2 lakh." : v !== null ? `= ${fmt(v, kind)}${words ? ` · ${words}` : ""}` : "Commas, decimals, k / lakh / crore all work."}
        </span>
        {kind !== "year" && (
          <span className="flex gap-1.5">
            {SUFFIXES.map(([s, label]) => (
              <button key={s} type="button" className="cg-chip" onClick={() => suffix(s)} disabled={!/\d/.test(text)}>
                {label}
              </button>
            ))}
          </span>
        )}
      </div>
    </form>
  );
}

// ── Reveal ──────────────────────────────────────────────────────────────

function place(r: RoundResult): { pos: (v: number) => number } {
  const vals = [r.a, ...r.guesses.flatMap((g) => (g.value === null ? [] : [g.value]))];
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  const log = r.kind !== "year" && lo > 0 && hi / lo > 8;
  const f = (v: number) => (log ? Math.log(v) : v);
  const span = f(hi) - f(lo);
  return { pos: (v: number) => (span <= 0 ? 50 : 6 + ((f(v) - f(lo)) / span) * 88) };
}

function Ruler({ r, byId }: { r: RoundResult; byId: Record<string, Player> }) {
  const { pos } = place(r);
  const pins = r.guesses
    .filter((g) => g.value !== null)
    .map((g) => ({ id: g.id, at: pos(g.value as number) }))
    .sort((a, b) => a.at - b.at);
  // Stack pins that would overlap into rows.
  const rows: number[] = [];
  const lastIn: number[] = [];
  for (const p of pins) {
    let row = 0;
    while (lastIn[row] !== undefined && p.at - lastIn[row] < 7) row++;
    lastIn[row] = p.at;
    rows.push(row);
  }
  const depth = Math.max(1, ...rows.map((x) => x + 1));
  const ROW = 2.6;
  return (
    <div className="px-2 pb-10" style={{ paddingTop: `${depth * ROW + 0.6}rem` }}>
      <div className="cg-ruler">
        {pins.map((p, i) => {
          const pl = byId[p.id];
          const color = pl?.color ?? "#fff";
          const up = rows[i] * ROW;
          return (
            <div
              key={p.id}
              className="cg-pin cg-drop"
              style={{ left: `${p.at}%`, bottom: "50%", color, animationDelay: `${i * 90}ms` } as CSSProperties}
              title={pl?.name}
            >
              <span className="cg-pin-dot" style={{ borderColor: color }}>
                <Avatar id={pl?.avatar} size="1.35rem" />
              </span>
              <span className="cg-pin-stem" style={{ height: `${up + 0.5}rem` }} />
            </div>
          );
        })}
        <div className="cg-flag" style={{ left: `${pos(r.a)}%` }} />
        <div className="cg-flag-label" style={{ left: `${Math.min(88, Math.max(12, pos(r.a)))}%` }}>
          {fmt(r.a, r.kind)}
        </div>
      </div>
    </div>
  );
}

function offBy(v: number, r: RoundResult): string {
  if (r.kind === "year") {
    const d = Math.abs(v - r.a);
    return d === 0 ? "spot on" : `${d} ${d === 1 ? "year" : "years"} ${v < r.a ? "early" : "late"}`;
  }
  if (v === r.a) return "spot on";
  if (r.a === 0) return v > 0 ? "too high" : "too low";
  const pct = ((v - r.a) / r.a) * 100;
  if (Math.abs(pct) >= 100) return `${(v / r.a).toFixed(v / r.a >= 10 ? 0 : 1)}× too high`;
  if (pct <= -50) return `${(r.a / Math.max(v, 1e-9)).toFixed(r.a / v >= 10 ? 0 : 1)}× too low`;
  return `${Math.abs(pct) < 1 ? Math.abs(pct).toFixed(1) : Math.round(Math.abs(pct))}% ${pct > 0 ? "high" : "low"}`;
}

function ResultRows({ r, byId, me }: { r: RoundResult; byId: Record<string, Player>; me: string }) {
  return (
    <ol className="flex flex-col gap-2">
      {r.guesses.map((g) => (
        <li key={g.id} className="cg-row flex items-center gap-3 px-3 py-2" data-best={g.closest}>
          <PlayerChip player={byId[g.id]} size="sm" dim={g.value === null} />
          <span className="min-w-0 flex-1 truncate font-mono text-sm font-bold tabular-nums">
            {g.value === null ? <span className="text-muted">no guess</span> : fmt(g.value, r.kind)}
            {g.value !== null && <span className="ml-2 font-sans text-xs font-semibold text-muted">{offBy(g.value, r)}</span>}
          </span>
          <span className="flex shrink-0 items-center gap-1.5">
            {g.bullseye && <span title="Bullseye">🎯</span>}
            {g.closest && <span title="Closest">👑</span>}
            <span className="cg-pts" style={{ color: g.points ? (g.id === me ? TEAL : "var(--color-paper)") : "var(--color-muted)" }}>
              +{g.points}
            </span>
          </span>
        </li>
      ))}
    </ol>
  );
}

function RevealPhase({ view, byId, me }: PhaseProps) {
  const tv = useTv();
  const r = view.results[0];
  if (!r) return null;
  const words = r.kind !== "year" ? spoken(r.a) : null;
  return (
    <>
      <section className={`cg-q ${tv ? "p-10" : "p-5 @xl:p-7"}`}>
        <div className="text-sm text-muted">{r.q}</div>
        <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className={`cg-big ${tv ? "text-9xl" : "text-5xl @xl:text-6xl"}`} style={{ color: GOLD }}>
            {fmt(r.a, r.kind)}
          </span>
          {r.unit && <span className="text-xl font-bold text-muted">{r.unit}</span>}
        </div>
        {words && <div className="mt-1 text-sm text-muted">{words}</div>}
        <Ruler r={r} byId={byId} />
        {r.median !== null && r.guesses.filter((g) => g.value !== null).length >= 3 && (
          <div className="text-xs text-muted">Room’s middle guess: {fmt(r.median, r.kind)}</div>
        )}
      </section>
      <ResultRows r={r} byId={byId} me={me} />
    </>
  );
}

// ── Final ───────────────────────────────────────────────────────────────

function FinalPhase({ view, byId, me }: PhaseProps) {
  return (
    <div className="grid gap-4 @3xl:grid-cols-[18rem_1fr]">
      <Scoreboard scores={view.scores} byId={byId} order={view.order} highlight={me} title="Final scores" />
      <section className="card p-4">
        <div className="label mb-3">The answers</div>
        <ol className="flex flex-col gap-2">
          {view.results.map((r) => {
            const best = r.guesses.filter((g) => g.closest);
            return (
              <li key={r.round} className="cg-row flex flex-col gap-1 px-3 py-2 @xl:flex-row @xl:items-center @xl:gap-3">
                <span className="min-w-0 flex-1 text-sm">
                  <span className="mr-2 font-mono text-xs text-muted">{r.round}.</span>
                  {r.q}
                </span>
                <span className="flex shrink-0 flex-wrap items-center gap-2">
                  <span className="font-mono font-extrabold tabular-nums" style={{ color: GOLD }}>
                    {fmt(r.a, r.kind)}
                    {r.unit ? <span className="ml-1 font-sans text-xs text-muted">{r.unit}</span> : null}
                  </span>
                  {best.map((g) => (
                    <PlayerChip key={g.id} player={byId[g.id]} size="sm">
                      <span className="text-xs">👑</span>
                    </PlayerChip>
                  ))}
                </span>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
