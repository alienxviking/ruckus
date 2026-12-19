"use client";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import type { GameClientProps } from "@/shared/client-game";
import type { Player } from "@/shared/types";
import { Avatar } from "@/components/Avatar";
import {
  Note,
  PlayerChip,
  Scoreboard,
  SpectatorNote,
  TimerBar,
  useSecondsLeft,
  useTv,
} from "@/components/game-ui";
import { feedback } from "@/lib/feedback";
import { INDIA, MAP_H, MAP_W, NEIGHBOURS, STATES } from "./map";
import {
  fmtKm,
  project,
  unproject,
  type Pin,
  type PinDropAction,
  type PinDropView,
  type RoundResult,
  type Tag,
} from "./shared";

type Props = GameClientProps<PinDropView, PinDropAction>;
type PhaseProps = Props & { view: PinDropView };

const SAFFRON = "#fb923c";
const GOLD = "#facc15";
const MIN_W = MAP_W / 10;

const TAG_EMOJI: Record<Tag, string> = {
  City: "🏙️",
  Landmark: "🏛️",
  Nature: "🌿",
  History: "📜",
  Pilgrimage: "🛕",
  Cricket: "🏏",
  "Famous for": "⭐",
  Mountains: "🏔️",
};

const CSS = `
.pd-q { border-radius: 1.25rem; border: 2px solid color-mix(in oklab, ${SAFFRON} 35%, var(--color-line));
  background: radial-gradient(120% 90% at 0% 0%, rgb(251 146 60 / .14), transparent 60%), var(--color-panel); box-shadow: 4px 5px 0 rgb(0 0 0 / .45); }
.pd-q-text { font-family: var(--font-display), system-ui; font-weight: 800; letter-spacing: -.015em; line-height: 1.15; text-wrap: balance; }
.pd-tag { display: inline-flex; align-items: center; gap: .3rem; border-radius: 999px; padding: .1rem .6rem; font-size: .75rem; font-weight: 800;
  color: ${SAFFRON}; background: rgb(251 146 60 / .12); border: 1px solid rgb(251 146 60 / .35); }
.pd-map { position: relative; margin-inline: auto; width: min(100%, calc(var(--pd-h, 66svh) * ${MAP_W} / ${MAP_H})); aspect-ratio: ${MAP_W} / ${MAP_H};
  border-radius: 1.25rem; overflow: hidden; border: 2px solid var(--color-line); touch-action: none; user-select: none; -webkit-user-select: none;
  background: radial-gradient(90% 70% at 55% 45%, #0f2436, #08121c 75%); box-shadow: 4px 5px 0 rgb(0 0 0 / .45), inset 0 0 60px rgb(0 0 0 / .5); }
.pd-map[data-live="true"] { cursor: crosshair; }
.pd-map[data-live="true"]:hover { border-color: color-mix(in oklab, ${SAFFRON} 45%, var(--color-line)); }
.pd-map svg { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.pd-land { fill: #183a52; stroke: #7dd3fc; stroke-width: 1.2; stroke-linejoin: round; vector-effect: non-scaling-stroke; }
.pd-states { fill: none; stroke: rgb(125 211 252 / .28); stroke-width: .8; stroke-linejoin: round; vector-effect: non-scaling-stroke; }
.pd-near { fill: #142132; stroke: #23344a; stroke-width: .8; vector-effect: non-scaling-stroke; }
.pd-grat { stroke: rgb(255 255 255 / .04); stroke-width: 1; vector-effect: non-scaling-stroke; }
.pd-mark { position: absolute; transform: translate(-50%, -100%); pointer-events: none; display: flex; flex-direction: column; align-items: center; }
.pd-head { display: grid; place-items: center; width: 2rem; height: 2rem; border-radius: 999px 999px 999px 0; transform: rotate(-45deg);
  border: 2px solid; background: var(--color-panel); box-shadow: 0 3px 8px rgb(0 0 0 / .55); }
.pd-head > * { transform: rotate(45deg); }
.pd-me .pd-head { background: ${SAFFRON}; border-color: #fff; }
.pd-me-dot { width: .7rem; height: .7rem; border-radius: 999px; background: #fff; }
.pd-drop { animation: pd-drop .45s cubic-bezier(.2,1.5,.4,1) both; }
@keyframes pd-drop { from { opacity: 0; transform: translate(-50%, -160%); } to { opacity: 1; transform: translate(-50%, -100%); } }
.pd-star { position: absolute; transform: translate(-50%, -50%); pointer-events: none; display: grid; place-items: center; }
.pd-star-core { width: 1.1rem; height: 1.1rem; border-radius: 999px; background: ${GOLD}; border: 3px solid #1a1408; box-shadow: 0 0 0 3px ${GOLD}, 0 0 22px rgb(250 204 21 / .9); }
.pd-star-ring { position: absolute; width: 1.1rem; height: 1.1rem; border-radius: 999px; border: 2px solid ${GOLD}; animation: pd-ring 1.6s ease-out infinite; }
@keyframes pd-ring { from { transform: scale(1); opacity: .9; } to { transform: scale(4.5); opacity: 0; } }
.pd-flag { position: absolute; transform: translate(-50%, calc(-100% - 1.1rem)); pointer-events: none; white-space: nowrap; border-radius: .5rem; padding: .1rem .5rem;
  font-weight: 800; font-size: .8rem; color: #1a1408; background: ${GOLD}; box-shadow: 0 2px 0 rgb(0 0 0 / .4); }
.pd-num { position: absolute; transform: translate(-50%, -50%); pointer-events: none; display: grid; place-items: center; width: 1.35rem; height: 1.35rem; border-radius: 999px;
  font-size: .7rem; font-weight: 900; color: #1a1408; background: ${GOLD}; box-shadow: 0 0 0 2px #1a1408, 0 0 12px rgb(250 204 21 / .6); }
.pd-num-i { position: static; transform: none; flex-shrink: 0; }
.pd-line { stroke-width: 2; stroke-dasharray: 5 5; vector-effect: non-scaling-stroke; fill: none; opacity: .85; animation: pd-dash 1s linear infinite; }
@keyframes pd-dash { to { stroke-dashoffset: -20; } }
.pd-zoom { position: absolute; right: .6rem; top: .6rem; display: flex; flex-direction: column; gap: .35rem; z-index: 2; }
.pd-zoom button { width: 2.4rem; height: 2.4rem; border-radius: .75rem; font-size: 1.25rem; font-weight: 800; line-height: 1;
  background: rgb(13 17 23 / .85); border: 1px solid var(--color-line); backdrop-filter: blur(6px); }
.pd-zoom button:disabled { opacity: .35; }
.pd-zoom button:active:not(:disabled) { transform: translateY(1px); }
.pd-hint { position: absolute; left: 50%; bottom: .7rem; transform: translateX(-50%); pointer-events: none; white-space: nowrap; border-radius: 999px; padding: .3rem .8rem;
  font-size: .8rem; font-weight: 700; color: var(--color-paper); background: rgb(13 17 23 / .8); border: 1px solid var(--color-line); backdrop-filter: blur(6px); }
.pd-row { border-radius: .8rem; border: 1px solid var(--color-line); background: var(--color-panel-2); }
.pd-row[data-best="true"] { border-color: rgb(250 204 21 / .6); background: linear-gradient(90deg, rgb(250 204 21 / .14), transparent 70%), var(--color-panel-2); }
.pd-pts { font-family: var(--font-mono), monospace; font-weight: 800; font-variant-numeric: tabular-nums; }
.pd-big { font-family: var(--font-hero), var(--font-display), system-ui; font-weight: 800; letter-spacing: -.02em; line-height: 1; }
.pd-ready { animation: pd-pop .5s cubic-bezier(.2,1.5,.4,1) both; }
@keyframes pd-pop { from { opacity: 0; transform: scale(.7); } }
@media (prefers-reduced-motion: reduce) { .pd-drop, .pd-ready, .pd-star-ring, .pd-line { animation: none; } }
`;

export default function PinDrop(props: Props) {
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
  if (!view) return <Note>Unfolding the map…</Note>;
  return (
    <div className="@container mx-auto flex w-full max-w-5xl flex-col gap-4 pb-20 lg:pb-6">
      <style href="ruckus-pindrop" precedence="medium">
        {CSS}
      </style>
      {view.phase === "final" ? (
        <FinalPhase {...props} view={view} />
      ) : (
        <div className="grid gap-4 @4xl:grid-cols-[1fr_17rem]">
          <main className="flex min-w-0 flex-col gap-3">
            <Header {...props} view={view} />
            {view.phase === "ready" && <ReadyPhase {...props} view={view} />}
            {view.phase === "guess" && (
              <GuessPhase key={view.round} {...props} view={view} />
            )}
            {view.phase === "reveal" && (
              <RevealPhase key={view.round} {...props} view={view} />
            )}
          </main>
          <aside className="flex flex-col gap-4">
            <Scoreboard
              scores={view.scores}
              byId={props.byId}
              order={view.order}
              highlight={props.me}
            />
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
          Place {view.round} of {view.rounds}
        </div>
        <ol className="flex gap-1" aria-hidden>
          {Array.from({ length: view.rounds }, (_, i) => (
            <li
              key={i}
              className="h-1.5 w-4 rounded-full"
              style={{
                background:
                  i + 1 < view.round
                    ? SAFFRON
                    : i + 1 === view.round
                      ? "var(--color-paper)"
                      : "var(--color-line)",
              }}
            />
          ))}
        </ol>
      </div>
      {view.phase !== "ready" && (
        <TimerBar
          endsAt={view.endsAt}
          total={view.phaseMs}
          serverNow={serverNow}
          color={view.phase === "reveal" ? GOLD : SAFFRON}
        />
      )}
    </div>
  );
}

function ReadyPhase({ view, serverNow }: PhaseProps) {
  const left = useSecondsLeft(view.endsAt, serverNow);
  const tv = useTv();
  return (
    <div className="pd-q grid min-h-56 place-items-center p-8 text-center">
      <div key={view.round} className="pd-ready">
        <div className="label">Place</div>
        <div
          className={`pd-big ${tv ? "text-[10rem]" : "text-8xl"}`}
          style={{ color: SAFFRON }}
        >
          {view.round}
        </div>
        <div className="mt-2 text-muted">
          Get ready{left > 0 ? ` · ${left}` : ""}
        </div>
        {view.pack && (
          <div className="mt-3">
            <span className="pd-tag">
              <span aria-hidden>{view.pack.emoji}</span>
              {view.pack.label} pack
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

function Clue({ q, tag }: { q: string; tag: Tag }) {
  const tv = useTv();
  return (
    <section className={`pd-q ${tv ? "p-8" : "p-4 @xl:p-5"}`}>
      <span className="pd-tag">
        <span aria-hidden>{TAG_EMOJI[tag]}</span>
        {tag}
      </span>
      <h2
        className={`pd-q-text mt-2 ${tv ? "text-4xl" : "text-2xl @xl:text-3xl"}`}
      >
        {q}
      </h2>
    </section>
  );
}

// ── The map ─────────────────────────────────────────────────────────────

interface Box {
  x: number;
  y: number;
  w: number;
}
const FULL: Box = { x: 0, y: 0, w: MAP_W };
const hOf = (w: number) => (w * MAP_H) / MAP_W;

function clampBox(b: Box): Box {
  const w = Math.min(MAP_W, Math.max(MIN_W, b.w));
  const h = hOf(w);
  return {
    w,
    x: Math.min(MAP_W - w, Math.max(0, b.x)),
    y: Math.min(MAP_H - h, Math.max(0, b.y)),
  };
}

/** A box that shows every point with some room around it. */
function fit(points: { x: number; y: number }[]): Box {
  if (!points.length) return FULL;
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const [x0, x1, y0, y1] = [
    Math.min(...xs),
    Math.max(...xs),
    Math.min(...ys),
    Math.max(...ys),
  ];
  const w = Math.max(
    (x1 - x0) * 1.5,
    ((y1 - y0) * 1.5 * MAP_W) / MAP_H,
    MAP_W / 5,
  );
  return clampBox({
    w,
    x: (x0 + x1) / 2 - w / 2,
    y: (y0 + y1) / 2 - hOf(w) / 2 + hOf(w) * 0.04,
  });
}

const GRATICULE = (() => {
  let d = "";
  for (let lon = 70; lon <= 95; lon += 5) {
    const { x } = project(0, lon);
    d += `M${x.toFixed(1)} 0V${MAP_H}`;
  }
  for (let lat = 10; lat <= 35; lat += 5) {
    const { y } = project(lat, 0);
    d += `M0 ${y.toFixed(1)}H${MAP_W}`;
  }
  return d;
})();

/** Where a map point sits inside the current box, in % of the frame. */
const at = (b: Box, p: { x: number; y: number }): CSSProperties => ({
  left: `${((p.x - b.x) / b.w) * 100}%`,
  top: `${((p.y - b.y) / hOf(b.w)) * 100}%`,
});

function MapView({
  start = FULL,
  onPlace,
  hint,
  lines,
  children,
}: {
  start?: Box;
  /** Set when a tap should drop a pin. */
  onPlace?: (pin: Pin) => void;
  hint?: string | null;
  lines?: { from: Pin; to: Pin; color: string }[];
  children: (box: Box) => ReactNode;
}) {
  const tv = useTv();
  const [box, setBox] = useState<Box>(start);
  const boxRef = useRef(box);
  const frame = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{
    moved: boolean;
    sx: number;
    sy: number;
    pinch: number | null;
  }>({ moved: false, sx: 0, sy: 0, pinch: null });
  const placeRef = useRef(onPlace);
  useEffect(() => {
    placeRef.current = onPlace;
  });

  function apply(next: Box) {
    const b = clampBox(next);
    boxRef.current = b;
    setBox(b);
  }
  function toMap(cx: number, cy: number) {
    const r = frame.current!.getBoundingClientRect();
    const b = boxRef.current;
    return {
      x: b.x + ((cx - r.left) / r.width) * b.w,
      y: b.y + ((cy - r.top) / r.height) * hOf(b.w),
    };
  }
  function zoomAt(mx: number, my: number, factor: number) {
    const b = boxRef.current;
    const w = Math.min(MAP_W, Math.max(MIN_W, b.w / factor));
    const k = w / b.w;
    apply({ w, x: mx - (mx - b.x) * k, y: my - (my - b.y) * k });
  }
  function zoomCenter(factor: number) {
    const b = boxRef.current;
    zoomAt(b.x + b.w / 2, b.y + hOf(b.w) / 2, factor);
  }

  // Wheel zoom needs a non-passive listener to stop the page scrolling.
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const m = toMap(e.clientX, e.clientY);
      zoomAt(m.x, m.y, Math.exp(-e.deltaY * 0.0018));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
    // toMap / zoomAt read refs only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function onDown(e: React.PointerEvent) {
    frame.current?.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1)
      gesture.current = {
        moved: false,
        sx: e.clientX,
        sy: e.clientY,
        pinch: null,
      };
    else gesture.current.moved = true; // a second finger: never a tap
  }
  function onMove(e: React.PointerEvent) {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const pts = pointers.current;
    if (pts.size === 1) {
      const g = gesture.current;
      if (!g.moved && Math.hypot(e.clientX - g.sx, e.clientY - g.sy) < 7)
        return;
      g.moved = true;
      const r = frame.current!.getBoundingClientRect();
      const b = boxRef.current;
      const k = b.w / r.width;
      apply({
        ...b,
        x: b.x - (e.clientX - prev.x) * k,
        y: b.y - (e.clientY - prev.y) * k,
      });
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      return;
    }
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const [a, b] = [...pts.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    const g = gesture.current;
    if (g.pinch && d > 0) {
      const m = toMap((a.x + b.x) / 2, (a.y + b.y) / 2);
      zoomAt(m.x, m.y, d / g.pinch);
    }
    g.pinch = d;
  }
  function onUp(e: React.PointerEvent) {
    const had = pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) gesture.current.pinch = null;
    if (!had || pointers.current.size > 0 || gesture.current.moved) return;
    const place = placeRef.current;
    if (!place) return;
    const m = toMap(e.clientX, e.clientY);
    place(unproject(m.x, m.y));
  }

  const zoomed = box.w < MAP_W - 0.5;
  return (
    <div
      ref={frame}
      className="pd-map"
      data-live={!!onPlace}
      style={
        { "--pd-h": tv ? "calc(100svh - 12rem)" : "64svh" } as CSSProperties
      }
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onDoubleClick={(e) => {
        if (onPlace) return;
        const m = toMap(e.clientX, e.clientY);
        zoomAt(m.x, m.y, 2);
      }}
      role={onPlace ? "application" : "img"}
      aria-label={
        onPlace ? "Map of India. Tap to drop your pin." : "Map of India"
      }
    >
      <svg
        viewBox={`${box.x} ${box.y} ${box.w} ${hOf(box.w)}`}
        preserveAspectRatio="xMidYMid meet"
        aria-hidden
      >
        <path d={GRATICULE} className="pd-grat" />
        <path d={NEIGHBOURS} className="pd-near" />
        <path d={INDIA} className="pd-land" />
        <path d={STATES} className="pd-states" />
        {lines?.map((l, i) => {
          const a = project(l.from.lat, l.from.lon);
          const b = project(l.to.lat, l.to.lon);
          return (
            <line
              key={i}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              className="pd-line"
              style={{ stroke: l.color }}
            />
          );
        })}
      </svg>
      {children(box)}
      <div
        className="pd-zoom"
        onPointerDown={(e) => e.stopPropagation()}
        onPointerUp={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          aria-label="Zoom in"
          disabled={box.w <= MIN_W + 0.5}
          onClick={() => zoomCenter(2)}
        >
          +
        </button>
        <button
          type="button"
          aria-label="Zoom out"
          disabled={!zoomed}
          onClick={() => zoomCenter(0.5)}
        >
          −
        </button>
        {zoomed && (
          <button
            type="button"
            aria-label="Show all of India"
            className="text-xs"
            onClick={() => apply(FULL)}
          >
            ⤢
          </button>
        )}
      </div>
      {hint && <div className="pd-hint">{hint}</div>}
    </div>
  );
}

function PlayerPin({
  box,
  pin,
  player,
  delay = 0,
}: {
  box: Box;
  pin: Pin;
  player: Player | undefined;
  delay?: number;
}) {
  const color = player?.color ?? "#fff";
  return (
    <div
      className="pd-mark pd-drop"
      style={{
        ...at(box, project(pin.lat, pin.lon)),
        animationDelay: `${delay}ms`,
      }}
      title={player?.name}
    >
      <span className="pd-head" style={{ borderColor: color }}>
        <Avatar id={player?.avatar} size="1.25rem" />
      </span>
    </div>
  );
}

function AnswerStar({
  box,
  pin,
  label,
}: {
  box: Box;
  pin: Pin;
  label?: string;
}) {
  const p = at(box, project(pin.lat, pin.lon));
  return (
    <>
      <div className="pd-star" style={p}>
        <span className="pd-star-ring" />
        <span className="pd-star-core" />
      </div>
      {label && (
        <div className="pd-flag" style={p}>
          {label}
        </div>
      )}
    </>
  );
}

/** Phones and laptops stack top to bottom; the TV puts the map beside everything else so it fits one screen. */
function Split({ side, map }: { side: ReactNode; map: ReactNode }) {
  const tv = useTv();
  if (!tv)
    return (
      <>
        {map}
        {side}
      </>
    );
  return (
    <div className="grid items-start gap-6" style={{ gridTemplateColumns: `minmax(0, 1fr) min(64%, calc((100svh - 12rem) * ${MAP_W} / ${MAP_H}))` }}>
      <div className="flex min-w-0 flex-col gap-4">{side}</div>
      {map}
    </div>
  );
}

// ── Guess ───────────────────────────────────────────────────────────────

function GuessPhase(props: PhaseProps) {
  const { view, isPlayer, act } = props;
  const [pin, setPin] = useState<Pin | null>(view.mine);
  const locked = view.mineLocked;
  const live = isPlayer && !locked;

  function place(p: Pin) {
    setPin(p);
    feedback("tick");
    act({ type: "pin", lat: p.lat, lon: p.lon, lock: false });
  }
  function lock() {
    if (!pin || locked) return;
    feedback("pop");
    act({ type: "pin", lat: pin.lat, lon: pin.lon, lock: true });
  }
  const lockRef = useRef(lock);
  useEffect(() => {
    lockRef.current = lock;
  });
  useEffect(() => {
    if (!live) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter") lockRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [live]);

  const q = view.question;
  const tv = useTv();
  return (
    <>
      {q && !tv && <Clue q={q.q} tag={q.tag} />}
      <Split
        map={
          <MapView
            onPlace={live ? place : undefined}
            hint={live && !pin ? "Tap the map to drop your pin" : null}
          >
            {(box) =>
              pin && isPlayer ? (
                <div
                  key={`${pin.lat},${pin.lon}`}
                  className="pd-mark pd-me pd-drop"
                  style={at(box, project(pin.lat, pin.lon))}
                >
                  <span className="pd-head">
                    <span className="pd-me-dot" />
                  </span>
                </div>
              ) : null
            }
          </MapView>
        }
        side={
          <>
            {q && tv && <Clue q={q.q} tag={q.tag} />}
            {isPlayer ? (
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  className="btn btn-primary min-w-36 flex-1 @xl:flex-none"
                  disabled={!pin || locked}
                  onClick={lock}
                >
                  {locked
                    ? "Locked in ✓"
                    : pin
                      ? "Lock in"
                      : "Drop a pin first"}
                </button>
                <span className="text-sm text-muted">
                  {locked
                    ? "Waiting for the others…"
                    : pin
                      ? "Tap again to move it. Unlocked pins still count."
                      : "Zoom in for a closer pin."}
                </span>
              </div>
            ) : (
              <SpectatorNote>
                Everyone’s dropping pins. They all show up together.
              </SpectatorNote>
            )}
            <LockRow {...props} />
          </>
        }
      />
    </>
  );
}

function LockRow({ view, byId }: PhaseProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {view.order.map((id) => {
        const done = view.locked.includes(id);
        return (
          <PlayerChip key={id} player={byId[id]} size="sm" dim={!done}>
            <span className="text-xs">{done ? "✓" : "…"}</span>
          </PlayerChip>
        );
      })}
    </div>
  );
}

// ── Reveal ──────────────────────────────────────────────────────────────

function RevealPhase({ view, byId, me }: PhaseProps) {
  const tv = useTv();
  const r = view.results[0];
  if (!r) return null;
  const placed = r.guesses.filter((g) => g.pin);
  const pts = [r.at, ...placed.map((g) => g.pin as Pin)].map((p) =>
    project(p.lat, p.lon),
  );
  const card = (
    <section className={`pd-q ${tv ? "p-8" : "p-4 @xl:p-5"}`}>
      <div className="text-sm text-muted">{r.q}</div>
      <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span
          className={`pd-big ${tv ? "text-7xl" : "text-3xl @xl:text-4xl"}`}
          style={{ color: GOLD }}
        >
          {r.name}
        </span>
        <span className="text-base font-bold text-muted">{r.state}</span>
      </div>
    </section>
  );
  return (
    <>
      {!tv && card}
      <Split
        map={
          <MapView
            start={fit(pts)}
            lines={placed.map((g) => ({
              from: g.pin as Pin,
              to: r.at,
              color: byId[g.id]?.color ?? "#fff",
            }))}
          >
            {(box) => (
              <>
                <AnswerStar box={box} pin={r.at} label={r.name} />
                {placed.map((g, i) => (
                  <PlayerPin
                    key={g.id}
                    box={box}
                    pin={g.pin as Pin}
                    player={byId[g.id]}
                    delay={150 + i * 90}
                  />
                ))}
              </>
            )}
          </MapView>
        }
        side={
          <>
            {tv && card}
            <ResultRows r={r} byId={byId} me={me} />
          </>
        }
      />
    </>
  );
}

function ResultRows({
  r,
  byId,
  me,
}: {
  r: RoundResult;
  byId: Record<string, Player>;
  me: string;
}) {
  return (
    <ol className="grid gap-2 @xl:grid-cols-2">
      {r.guesses.map((g) => (
        <li
          key={g.id}
          className="pd-row flex items-center gap-3 px-3 py-2"
          data-best={g.closest}
        >
          <PlayerChip player={byId[g.id]} size="sm" dim={!g.pin} />
          <span className="min-w-0 flex-1 truncate font-mono text-sm font-bold tabular-nums">
            {g.km === null ? (
              <span className="font-sans text-muted">no pin</span>
            ) : g.km === 0 ? (
              "spot on"
            ) : (
              `${fmtKm(g.km)} off`
            )}
          </span>
          <span className="flex shrink-0 items-center gap-1.5">
            {g.bullseye && <span title="Within 25 km">🎯</span>}
            {g.closest && <span title="Closest">👑</span>}
            <span
              className="pd-pts"
              style={{
                color: g.points
                  ? g.id === me
                    ? SAFFRON
                    : "var(--color-paper)"
                  : "var(--color-muted)",
              }}
            >
              +{g.points}
            </span>
          </span>
        </li>
      ))}
    </ol>
  );
}

// ── Final ───────────────────────────────────────────────────────────────

function FinalPhase({ view, byId, me }: PhaseProps) {
  const mine = view.results.flatMap((r) =>
    r.guesses
      .filter((g) => g.id === me && g.km !== null)
      .map((g) => g.km as number),
  );
  const avg = mine.length
    ? mine.reduce((a, b) => a + b, 0) / mine.length
    : null;
  return (
    <div className="grid gap-4 @3xl:grid-cols-[18rem_1fr]">
      <div className="flex flex-col gap-4">
        <Scoreboard
          scores={view.scores}
          byId={byId}
          order={view.order}
          highlight={me}
          title="Final scores"
        />
        {avg !== null && (
          <div className="card p-4 text-center">
            <div className="label">Your average miss</div>
            <div className="pd-big mt-1 text-4xl" style={{ color: SAFFRON }}>
              {fmtKm(avg)}
            </div>
          </div>
        )}
      </div>
      <section className="flex min-w-0 flex-col gap-3">
        <MapView>
          {(box) => (
            <>
              {view.results.map((r) => (
                <div
                  key={r.round}
                  className="pd-num"
                  style={at(box, project(r.at.lat, r.at.lon))}
                >
                  {r.round}
                </div>
              ))}
            </>
          )}
        </MapView>
        <ol className="card flex flex-col gap-2 p-3">
          {view.results.map((r) => {
            const best = r.guesses.filter((g) => g.closest);
            return (
              <li
                key={r.round}
                className="pd-row flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2"
              >
                <span className="pd-num pd-num-i">{r.round}</span>
                <span className="min-w-[11rem] flex-1">
                  <span className="font-bold">{r.name}</span>
                  <span className="ml-2 text-xs text-muted">{r.state}</span>
                </span>
                {best.map((g) => (
                  <PlayerChip key={g.id} player={byId[g.id]} size="sm">
                    <span className="text-xs">
                      👑 {g.km !== null ? fmtKm(g.km) : ""}
                    </span>
                  </PlayerChip>
                ))}
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
