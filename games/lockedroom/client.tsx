"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import type { GameClientProps } from "@/shared/client-game";
import type { Player } from "@/shared/types";
import { Note, PlayerChip, useSecondsLeft, useTv } from "@/components/game-ui";
import { Confetti } from "@/components/Confetti";
import { feedback } from "@/lib/feedback";
import { GRID, LEVER_WINDOW_MS, PENALTY_MS, SAFE_DIGITS, SHAPES, SYMBOL_LEN, type Kind, type LockView, type LockedRoomAction, type LockedRoomEvent, type LockedRoomView, type Piece } from "./shared";

type Props = GameClientProps<LockedRoomView, LockedRoomAction>;
type PhaseProps = Props & { view: LockedRoomView };

const MINT = "#34d399";
const RED = "#ff5d73";

const KIND_ICON: Record<Kind, string> = { safe: "🔐", symbols: "🔣", lights: "💡", levers: "🚪" };

const CSS = `
.lr-card { border-radius: 1.1rem; border: 2px solid color-mix(in oklab, ${MINT} 30%, var(--color-line)); background: linear-gradient(180deg, rgb(52 211 153 / .08), transparent 60%), var(--color-panel); box-shadow: 3px 4px 0 rgb(0 0 0 / .4); }
.lr-clock { font-family: var(--font-hero), var(--font-display), system-ui; font-weight: 800; font-variant-numeric: tabular-nums; letter-spacing: -.02em; line-height: 1; }
.lr-clock[data-low="true"] { color: ${RED}; animation: lr-beat 1s ease-in-out infinite; }
@keyframes lr-beat { 50% { transform: scale(1.06); } }
.lr-pip { display: grid; place-items: center; width: 2.1rem; height: 2.1rem; border-radius: .7rem; border: 2px solid var(--color-line); background: var(--color-panel-2); font-size: 1rem; }
.lr-pip[data-s="done"] { border-color: ${MINT}; background: rgb(52 211 153 / .2); }
.lr-pip[data-s="now"] { border-color: var(--color-paper); box-shadow: 0 0 0 3px rgb(52 211 153 / .35); animation: lr-glow 1.6s ease-in-out infinite; }
@keyframes lr-glow { 50% { box-shadow: 0 0 0 6px rgb(52 211 153 / .12); } }
.lr-wheel { display: flex; flex-direction: column; align-items: center; gap: .25rem; }
.lr-digit { display: grid; place-items: center; width: 3.6rem; height: 4.4rem; border-radius: .8rem; font-family: var(--font-hero), system-ui; font-weight: 800; font-size: 2.6rem;
  background: linear-gradient(180deg, #11151d, #232a37 50%, #11151d); border: 2px solid var(--color-line); box-shadow: inset 0 4px 10px rgb(0 0 0 / .6); }
.lr-key { display: grid; place-items: center; aspect-ratio: 1; border-radius: .9rem; border: 2px solid var(--color-line); background: var(--color-panel-2); box-shadow: 0 3px 0 rgb(0 0 0 / .45); color: var(--color-paper); }
.lr-key:not(:disabled):active { transform: translateY(2px); box-shadow: 0 1px 0 rgb(0 0 0 / .45); }
.lr-slot { display: grid; place-items: center; aspect-ratio: 1; border-radius: .7rem; border: 2px dashed var(--color-line); color: var(--color-paper); }
.lr-slot[data-on="true"] { border-style: solid; border-color: ${MINT}; background: rgb(52 211 153 / .12); }
.lr-cell { aspect-ratio: 1; border-radius: .55rem; border: 2px solid var(--color-line); background: #141821; transition: background .12s, box-shadow .12s; }
.lr-cell[data-on="true"] { background: #fde047; border-color: #fef9c3; box-shadow: 0 0 16px rgb(253 224 71 / .55); }
.lr-sheet { border-radius: .9rem; padding: .5rem; background: rgb(148 197 255 / .08); border: 2px solid rgb(148 197 255 / .35); }
.lr-sheet .lr-cell { background: transparent; border-style: dashed; border-color: rgb(148 197 255 / .25); }
.lr-sheet .lr-cell[data-on="true"] { background: rgb(253 224 71 / .85); border-style: solid; }
.lr-strip { border-radius: .4rem; padding: .6rem; background: #efe6cf; color: #1a1408; box-shadow: 2px 3px 0 rgb(0 0 0 / .4);
  clip-path: polygon(0 4%, 6% 0, 14% 5%, 24% 1%, 35% 5%, 47% 0, 58% 4%, 70% 1%, 82% 5%, 92% 0, 100% 4%, 100% 96%, 93% 100%, 83% 95%, 72% 100%, 60% 96%, 48% 100%, 37% 95%, 25% 100%, 13% 96%, 5% 100%, 0 96%); }
.lr-strip .lr-slot { border-color: rgb(26 20 8 / .35); color: #1a1408; }
.lr-strip .lr-slot[data-on="true"] { border-color: #1a1408; background: rgb(26 20 8 / .06); }
.lr-scene { display: grid; grid-template-columns: repeat(5, 1fr); gap: .25rem; padding: .5rem; border-radius: .9rem; background: #10141c; border: 2px solid var(--color-line); }
.lr-scene span { display: grid; place-items: center; aspect-ratio: 1; font-size: clamp(1.1rem, 6cqi, 1.7rem); }
.lr-lever { position: relative; width: 100%; height: 9rem; border-radius: 1.2rem; border: 3px solid var(--color-line); background: linear-gradient(180deg, #1d2330, #12161e); overflow: hidden; }
.lr-lever .lr-handle { position: absolute; left: 50%; top: 14%; width: 1.1rem; height: 58%; margin-left: -.55rem; border-radius: 999px; background: linear-gradient(90deg, #9aa3b5, #e5e7eb, #9aa3b5); transform-origin: 50% 100%; transform: rotate(-28deg); transition: transform .18s var(--ease-spring); }
.lr-lever .lr-handle::before { content: ""; position: absolute; top: -1.1rem; left: 50%; width: 2.2rem; height: 2.2rem; margin-left: -1.1rem; border-radius: 999px; background: ${RED}; box-shadow: inset 0 -4px 0 rgb(0 0 0 / .3); }
.lr-lever[data-on="true"] .lr-handle { transform: rotate(28deg); }
.lr-lever[data-on="true"] { border-color: ${MINT}; }
.lr-flash { position: fixed; inset: 0; pointer-events: none; z-index: 40; animation: lr-flash .7s ease-out both; }
@keyframes lr-flash { from { opacity: .55; } to { opacity: 0; } }
.lr-pen { animation: lr-pen 1.4s ease-out both; }
@keyframes lr-pen { 0% { transform: translateY(0) scale(1.4); opacity: 0; } 15% { opacity: 1; } 100% { transform: translateY(-18px) scale(1); opacity: 0; } }
.lr-shake { animation: lr-shake .45s ease-in-out; }
@keyframes lr-shake { 20%, 60% { transform: translateX(-6px); } 40%, 80% { transform: translateX(6px); } }
.lr-in { animation: lr-in .4s var(--ease-spring) both; animation-delay: calc(var(--i, 0) * 60ms); }
@keyframes lr-in { from { transform: translateY(8px) scale(.96); opacity: 0; } to { transform: none; opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .lr-clock, .lr-pip, .lr-flash, .lr-pen, .lr-shake, .lr-in { animation: none !important; } }
`;

const playerOf = (byId: Record<string, Player>, id: string): Player =>
  byId[id] ?? { id, name: "Someone", color: "#8a91a7", avatar: "fox", connected: false };

function clock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function names(ids: string[], byId: Record<string, Player>, me: string): string {
  const n = ids.map((id) => (id === me ? "you" : playerOf(byId, id).name));
  return n.length <= 1 ? n.join("") : `${n.slice(0, -1).join(", ")} & ${n[n.length - 1]}`;
}

// ---------- shapes ----------

export function ShapeIcon({ id, size = 34 }: { id: number; size?: number }) {
  const shape = SHAPES[id];
  const common = { fill: "currentColor", stroke: "none" };
  let body: ReactNode;
  switch (shape) {
    case "moon":
      body = <path {...common} d="M15.5 2.5a9.5 9.5 0 1 0 6 16.9A7.8 7.8 0 0 1 15.5 2.5z" />;
      break;
    case "star":
      body = <path {...common} d="M12 2l2.9 6.6 7.1.7-5.4 4.7 1.6 7-6.2-3.7-6.2 3.7 1.6-7L2 9.3l7.1-.7z" />;
      break;
    case "diamond":
      body = <path {...common} d="M12 1.5l8.5 10.5L12 22.5 3.5 12z" />;
      break;
    case "flower":
      body = (
        <g {...common}>
          <circle cx="12" cy="6.2" r="4.2" />
          <circle cx="12" cy="17.8" r="4.2" />
          <circle cx="6.2" cy="12" r="4.2" />
          <circle cx="17.8" cy="12" r="4.2" />
          <circle cx="12" cy="12" r="2.6" fill="#0b0d12" />
        </g>
      );
      break;
    case "triangle":
      body = <path {...common} d="M12 2.5l10 18H2z" />;
      break;
    case "spiral":
      body = <path fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" d="M12 12a1.5 1.5 0 1 1 1.5 1.5 3.5 3.5 0 0 1-3.5-3.5 5 5 0 0 1 5-5 6.5 6.5 0 0 1 6.5 6.5A8.5 8.5 0 0 1 13 20 9.5 9.5 0 0 1 3 11" />;
      break;
    case "heart":
      body = <path {...common} d="M12 21.5s-9-5.6-9-12A5 5 0 0 1 12 6.6 5 5 0 0 1 21 9.5c0 6.4-9 12-9 12z" />;
      break;
    default:
      body = <path {...common} d="M13.5 1.5L3.5 14h7l-1.5 8.5L20.5 10h-7z" />;
  }
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden>
      {body}
    </svg>
  );
}

// ---------- root ----------

export default function LockedRoom(props: Props) {
  const { view, onEvent, me } = props;
  const [flash, setFlash] = useState<{ n: number; good: boolean } | null>(null);
  useEffect(
    () =>
      onEvent((raw) => {
        const e = raw as LockedRoomEvent;
        if (e.type === "wrong") {
          setFlash((f) => ({ n: (f?.n ?? 0) + 1, good: false }));
          feedback("error");
        } else if (e.type === "open") {
          setFlash((f) => ({ n: (f?.n ?? 0) + 1, good: true }));
          feedback("score");
        } else if (e.type === "lever" && e.by !== me) feedback("bump");
      }),
    [onEvent, me],
  );
  if (!view) return <Note>Checking the doors…</Note>;
  return (
    <div className="@container mx-auto flex w-full max-w-5xl flex-col gap-4 pb-20 lg:pb-6">
      <style href="ruckus-lockedroom" precedence="medium">
        {CSS}
      </style>
      {flash && <div key={flash.n} className="lr-flash" style={{ background: flash.good ? "radial-gradient(circle, rgb(52 211 153 / .5), transparent 70%)" : "radial-gradient(circle, rgb(255 93 115 / .5), transparent 70%)" }} />}
      {view.phase === "escaped" || view.phase === "trapped" ? <EndPhase {...props} view={view} /> : <PlayPhase {...props} view={view} flash={flash} />}
    </div>
  );
}

// ---------- bits ----------

function Pips({ view }: { view: LockedRoomView }) {
  return (
    <ol className="flex flex-wrap items-center gap-1.5" aria-label={`Lock ${Math.min(view.cur + 1, view.count)} of ${view.count}`}>
      {view.kinds.map((k, i) => (
        <li key={i} className="lr-pip" data-s={i < view.cur ? "done" : i === view.cur ? "now" : "later"} title={k}>
          {i < view.cur ? "✓" : KIND_ICON[k]}
        </li>
      ))}
    </ol>
  );
}

function Clock({ view, serverNow, pen }: Pick<PhaseProps, "view" | "serverNow"> & { pen: number | null }) {
  const tv = useTv();
  const secs = useSecondsLeft(view.endsAt, serverNow);
  const intro = view.phase === "intro";
  const ms = intro ? view.totalMs : secs * 1000;
  return (
    <div className="relative flex items-center gap-2">
      <span className={`lr-clock ${tv ? "text-8xl" : "text-4xl @md:text-5xl"}`} data-low={!intro && secs <= 60 ? "true" : undefined} aria-label={`${clock(ms)} left`}>
        {clock(ms)}
      </span>
      {pen !== null && (
        <span key={pen} className="lr-pen absolute -top-3 right-0 font-hero text-lg font-extrabold" style={{ color: RED }}>
          −{PENALTY_MS / 1000}s
        </span>
      )}
    </div>
  );
}

function PlayPhase(props: PhaseProps & { flash: { n: number; good: boolean } | null }) {
  const { view, serverNow, me, byId, isPlayer, flash } = props;
  const introLeft = useSecondsLeft(view.phase === "intro" ? view.startedAt : 0, serverNow);
  const tv = useTv();
  const lock = view.lock;
  const holding = !!lock && lock.kind !== "levers" && lock.holders[0] === me;
  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <span aria-hidden className="text-3xl">
            {view.theme.emoji}
          </span>
          <div className="min-w-0">
            <div className="truncate font-hero text-lg leading-tight font-extrabold">{view.theme.title}</div>
            <Pips view={view} />
          </div>
        </div>
        <Clock view={view} serverNow={serverNow} pen={flash && !flash.good ? flash.n : null} />
      </header>

      {view.phase === "intro" ? (
        <section className="lr-card lr-in flex flex-col items-center gap-3 p-5 text-center">
          <div className="text-5xl" aria-hidden>
            {view.theme.emoji}
          </div>
          <h2 className="font-hero text-3xl font-extrabold tracking-tight">{view.theme.title}</h2>
          <p className="max-w-md font-semibold text-balance text-muted">{view.theme.blurb}</p>
          <p className="max-w-md text-balance">
            {view.count} locks, one clock. Every phone sees a different part of the room, so <b>talk</b>.
          </p>
          {lock && isPlayer && (
            <p className="rounded-full bg-panel-2 px-3 py-1 text-sm font-bold">
              {lock.holders[0] === me ? `You hold the first lock: ${lock.name}.` : `${playerOf(byId, lock.holders[0]).name} holds the first lock. You'll have clues.`}
            </p>
          )}
          <div className="lr-clock text-6xl" style={{ color: MINT }} aria-live="polite">
            {introLeft > 0 ? introLeft : "Go!"}
          </div>
        </section>
      ) : lock ? (
        <div className={tv ? "mx-auto flex w-full max-w-3xl flex-col gap-4" : "grid gap-4 @3xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]"}>
          <LockCard {...props} lock={lock} holding={holding} shake={flash && !flash.good ? flash.n : 0} />
          <div className="flex min-w-0 flex-col gap-3">
            <Pieces {...props} lock={lock} holding={holding} />
          </div>
        </div>
      ) : null}
    </>
  );
}

function LockCard({ lock, holding, act, me, byId, isPlayer, shake }: PhaseProps & { lock: LockView; holding: boolean; shake: number }) {
  const holder = lock.holders[0];
  let line: string;
  if (lock.kind === "levers") line = "Everyone has a lever. Pull them all within the same second: count down out loud!";
  else if (holding) line = `You hold it, but you can't see the answer. ${names(lock.helpers, byId, me)} ${lock.helpers.length === 1 ? "has" : "have"} the pieces. Ask!`;
  else line = isPlayer ? `${playerOf(byId, holder).name} is working it. Tell them what your pieces say.` : `${playerOf(byId, holder).name} is working it.`;
  return (
    <section key={shake} className={`lr-card flex flex-col gap-3 p-3 @md:p-4 ${shake ? "lr-shake" : ""}`} aria-label={lock.name}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-hero text-xl font-extrabold">
          <span aria-hidden>{KIND_ICON[lock.kind]}</span> {lock.name}
        </h2>
        {lock.kind !== "levers" && (
          <PlayerChip player={playerOf(byId, holder)} size="sm">
            <span className="text-xs">✋</span>
          </PlayerChip>
        )}
      </div>
      <p className="text-sm text-muted">{line}</p>
      {lock.kind === "safe" && <Safe lock={lock} act={act} live={holding} />}
      {lock.kind === "symbols" && <Keypad lock={lock} act={act} live={holding} />}
      {lock.kind === "lights" && <Lights lock={lock} act={act} live={holding} />}
      {lock.kind === "levers" && <Levers lock={lock} act={act} me={me} byId={byId} isPlayer={isPlayer} />}
    </section>
  );
}

function Safe({ lock, act, live }: { lock: LockView; act: Props["act"]; live: boolean }) {
  const digits = lock.digits ?? [];
  const set = (i: number, d: number) => {
    act({ type: "dial", i, d: (d + 10) % 10 });
    feedback("tick");
  };
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex gap-3">
        {Array.from({ length: SAFE_DIGITS }, (_, i) => (
          <div key={i} className="lr-wheel">
            {live && (
              <button type="button" className="btn size-11 p-0 text-lg" aria-label={`Digit ${i + 1} up`} onClick={() => set(i, (digits[i] ?? 0) + 1)}>
                ▲
              </button>
            )}
            <div className="lr-digit" aria-label={`Digit ${i + 1}: ${digits[i] ?? 0}`}>
              {digits[i] ?? 0}
            </div>
            {live && (
              <button type="button" className="btn size-11 p-0 text-lg" aria-label={`Digit ${i + 1} down`} onClick={() => set(i, (digits[i] ?? 0) - 1)}>
                ▼
              </button>
            )}
            <span className="text-xs font-bold text-muted">#{i + 1}</span>
          </div>
        ))}
      </div>
      {live && (
        <button type="button" className="btn btn-primary w-full max-w-xs" onClick={() => act({ type: "try" })}>
          Turn the handle
        </button>
      )}
    </div>
  );
}

function Keypad({ lock, act, live }: { lock: LockView; act: Props["act"]; live: boolean }) {
  const entered = lock.entered ?? [];
  return (
    <div className="mx-auto flex w-full max-w-sm flex-col gap-3">
      <div className="grid grid-cols-4 gap-2" aria-label="Entered">
        {Array.from({ length: SYMBOL_LEN }, (_, i) => (
          <div key={i} className="lr-slot" data-on={entered[i] !== undefined ? "true" : undefined}>
            {entered[i] !== undefined ? <ShapeIcon id={entered[i]} size={28} /> : <span className="text-sm font-bold text-muted">{i + 1}</span>}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {(lock.keypad ?? []).map((id, k) => (
          <button
            key={k}
            type="button"
            className="lr-key"
            disabled={!live}
            aria-label={`Key ${k + 1}: ${SHAPES[id]}`}
            onClick={() => {
              act({ type: "key", k });
              feedback("pop");
            }}
          >
            <ShapeIcon id={id} size={40} />
          </button>
        ))}
      </div>
      {live && (
        <button type="button" className="btn" disabled={!entered.length} onClick={() => act({ type: "clear" })}>
          Clear
        </button>
      )}
      {live && <p className="text-center text-xs text-muted">The 4th shape tries the code. Wrong = −{PENALTY_MS / 1000}s.</p>}
    </div>
  );
}

function Grid({ on, onTap, label }: { on: (i: number) => boolean; onTap?: (i: number) => void; label: string }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <span className="text-[0.65rem] font-extrabold tracking-widest text-muted uppercase">▲ top</span>
      <div className="grid w-full grid-cols-4 gap-1.5" role="grid" aria-label={label}>
        {Array.from({ length: GRID * GRID }, (_, i) =>
          onTap ? (
            <button
              key={i}
              type="button"
              className="lr-cell"
              data-on={on(i) ? "true" : undefined}
              aria-pressed={on(i)}
              aria-label={`Row ${Math.floor(i / GRID) + 1}, column ${(i % GRID) + 1}`}
              onClick={() => onTap(i)}
            />
          ) : (
            <span key={i} className="lr-cell" data-on={on(i) ? "true" : undefined} aria-label={on(i) ? `Row ${Math.floor(i / GRID) + 1}, column ${(i % GRID) + 1} lit` : undefined} />
          ),
        )}
      </div>
    </div>
  );
}

function Lights({ lock, act, live }: { lock: LockView; act: Props["act"]; live: boolean }) {
  const lit = lock.lit ?? [];
  return (
    <div className="mx-auto flex w-full max-w-[18rem] flex-col gap-3">
      <Grid
        label="Light grid"
        on={(i) => !!lit[i]}
        onTap={
          live
            ? (i) => {
                act({ type: "tap", cell: i });
                feedback("tick");
              }
            : undefined
        }
      />
      {live && (
        <button type="button" className="btn btn-primary" onClick={() => act({ type: "try" })}>
          Try this pattern
        </button>
      )}
    </div>
  );
}

function Levers({ lock, act, me, byId, isPlayer }: Pick<PhaseProps, "act" | "me" | "byId" | "isPlayer"> & { lock: LockView }) {
  const pulled = lock.pulled ?? [];
  const mine = pulled.includes(me);
  return (
    <div className="flex flex-col gap-3">
      {isPlayer && lock.holders.includes(me) && (
        <button
          type="button"
          className="lr-lever"
          data-on={mine ? "true" : undefined}
          disabled={mine}
          onClick={() => {
            act({ type: "pull" });
            feedback("hit");
          }}
          aria-label={mine ? "Lever pulled" : "Pull your lever"}
        >
          <span className="lr-handle" />
          <span className="absolute bottom-2 left-0 w-full text-center font-hero text-xl font-extrabold">{mine ? "Pulled! Hold…" : "PULL"}</span>
        </button>
      )}
      <ul className="flex flex-wrap gap-1.5" aria-label="Levers">
        {lock.holders.map((id) => {
          const p = playerOf(byId, id);
          return (
            <li key={id}>
              <PlayerChip player={p} size="sm" dim={!p.connected}>
                <span className="text-xs">{pulled.includes(id) ? "⬇️" : "⬆️"}</span>
              </PlayerChip>
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-muted">
        Levers spring back if they aren&apos;t all down within {(LEVER_WINDOW_MS / 1000).toFixed(1)}s.
      </p>
    </div>
  );
}

// ---------- pieces ----------

function PieceCard({ piece, i = 0 }: { piece: Piece; i?: number }) {
  if (piece.kind === "safe") {
    return (
      <div className="lr-in flex flex-col gap-2" style={{ "--i": i } as CSSProperties}>
        <p className="font-bold">
          Digit <span style={{ color: MINT }}>#{piece.digit + 1}</span> = how many <span className="text-2xl">{piece.target}</span> you can count
        </p>
        <div className="lr-scene @container">
          {piece.scene.map((e, k) => (
            <span key={k}>{e}</span>
          ))}
        </div>
      </div>
    );
  }
  if (piece.kind === "symbols") {
    return (
      <div className="lr-strip lr-in" style={{ "--i": i } as CSSProperties}>
        <div className="mb-1 text-xs font-extrabold tracking-wide uppercase opacity-70">Torn note · the order</div>
        <div className="grid grid-cols-4 gap-2">
          {piece.slots.map((s, k) => (
            <div key={k} className="flex flex-col items-center gap-0.5">
              <div className="lr-slot w-full" data-on={s !== null ? "true" : undefined}>
                {s !== null ? <ShapeIcon id={s} size={30} /> : <span className="text-lg font-extrabold opacity-40">?</span>}
              </div>
              <span className="text-xs font-extrabold">{k + 1}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className="lr-sheet lr-in mx-auto w-full max-w-[16rem]" style={{ "--i": i } as CSSProperties}>
      <div className="mb-1 text-center text-xs font-extrabold tracking-wide text-muted uppercase">See-through sheet</div>
      <Grid label="Your sheet" on={(c) => piece.cells.includes(c)} />
    </div>
  );
}

function Pieces({ view, lock, holding, byId, me, isPlayer }: PhaseProps & { lock: LockView; holding: boolean }) {
  const tv = useTv();
  const mine = view.mine;
  return (
    <>
      {mine.length > 0 && (
        <section className="lr-card flex flex-col gap-3 p-3 @md:p-4" aria-label="Your pieces">
          <h3 className="font-hero text-lg font-extrabold">📜 Your piece{mine.length > 1 ? "s" : ""}</h3>
          <p className="-mt-2 text-sm text-muted">Only you can see this. Describe it to {playerOf(byId, lock.holders[0]).name}.</p>
          {mine.map((p, i) => (
            <PieceCard key={i} piece={p} i={i} />
          ))}
        </section>
      )}
      {lock.botPieces.map((b, i) => (
        <section key={i} className="lr-card flex flex-col gap-2 p-3" aria-label={`${playerOf(byId, b.by).name}'s piece`}>
          <h3 className="text-sm font-bold">
            🤖 {playerOf(byId, b.by).name} reads its piece out loud:
          </h3>
          <PieceCard piece={b.piece} />
        </section>
      ))}
      {isPlayer && !mine.length && lock.kind !== "levers" && !holding && (
        <p className="lr-card p-3 text-sm text-muted">Nothing for this lock on your phone. Help {playerOf(byId, lock.holders[0]).name} keep track of what everyone said.</p>
      )}
      {holding && !lock.botPieces.length && (
        <p className="lr-card p-3 text-sm text-muted">
          🙉 Your screen has no answers this time. {names(lock.helpers, byId, me)} can see them. Each wrong try costs {PENALTY_MS / 1000} seconds.
        </p>
      )}
      {!isPlayer && !tv && <p className="lr-card p-3 text-sm text-muted">The team sees different pieces on their phones. Watch them talk it out.</p>}
      {tv && lock.kind !== "levers" && lock.helpers.length > 0 && (
        <p className="text-center text-lg font-semibold text-muted">
          📜 Pieces are on {names(lock.helpers, byId, me)}&apos;s phone{lock.helpers.length > 1 ? "s" : ""}. Talk it out!
        </p>
      )}
    </>
  );
}

// ---------- end ----------

function EndPhase({ view }: PhaseProps) {
  const escaped = view.phase === "escaped";
  const start = view.startedAt;
  const splits = view.openedAt.map((t, i) => (t ? t - (i === 0 ? start : view.openedAt[i - 1]) : 0));
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      {escaped && <Confetti />}
      <section className="lr-card lr-in flex flex-col items-center gap-2 p-6 text-center" style={escaped ? undefined : { borderColor: RED }}>
        <div className="text-6xl" aria-hidden>
          {escaped ? "🚪✨" : "🔒"}
        </div>
        <h2 className="font-hero text-4xl font-extrabold tracking-tight">{escaped ? "You escaped!" : "Trapped!"}</h2>
        <div className="marker text-xl">{escaped ? "darwaza khul gaya! 🎉" : "phas gaye yaar 😩"}</div>
        <p className="font-semibold text-muted">{view.theme.title}</p>
        {escaped ? (
          <>
            <div className="text-4xl tracking-widest" aria-label={`${view.stars} of 3 stars`}>
              {"⭐".repeat(view.stars)}
              <span className="opacity-25">{"⭐".repeat(3 - view.stars)}</span>
            </div>
            <p className="font-bold">{clock(view.leftMs)} left on the clock</p>
          </>
        ) : (
          <p className="font-bold">
            {view.cur} of {view.count} locks open
          </p>
        )}
        {view.penalties > 0 && (
          <p className="text-sm text-muted">
            {view.penalties} wrong tr{view.penalties === 1 ? "y" : "ies"} (−{(view.penalties * PENALTY_MS) / 1000}s)
          </p>
        )}
      </section>
      <ol className="lr-card divide-y-2 divide-line p-2" aria-label="Locks">
        {view.kinds.map((k, i) => (
          <li key={i} className="flex items-center justify-between gap-2 px-2 py-2 text-sm">
            <span className="font-semibold">
              <span aria-hidden>{KIND_ICON[k]}</span> Lock {i + 1}
            </span>
            <span className="font-mono font-bold tabular-nums">{splits[i] ? clock(splits[i]) : "—"}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
