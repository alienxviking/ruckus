"use client";

// The Mini Ludo board: a static SVG (cross, bases, tiles, centre) with HTML tokens on top,
// positioned in board units (15 x 15) so they can hop square by square with CSS.

import { memo, type CSSProperties, type ReactNode } from "react";
import { SvgAvatar } from "@/components/Avatar";
import {
  BASE_ORIGIN,
  COLOR_DARK,
  COLOR_HEX,
  COLOR_NAMES,
  FLING,
  HOME_COLUMNS,
  LOOP,
  POWER_TILES,
  SHORTCUTS,
  STARS,
  TRACK,
  pointOf,
  startIndex,
} from "./shared";

export const INK = "#0a0d02";
export const PAPER = "#fff8e7";
const CELL_FILL = "#fffdf6";
const SHORTCUT_FILL = "#4ce0ff";
const POWER_FILL = "#ff4fa3";

const pct = (n: number) => `${(n / 15) * 100}%`;

function starPath(cx: number, cy: number, R: number, r = R * 0.45): string {
  let d = "";
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? R : r;
    d += `${i ? "L" : "M"}${(cx + Math.cos(a) * rad).toFixed(3)},${(cy + Math.sin(a) * rad).toFixed(3)}`;
  }
  return d + "Z";
}

/** Direction of travel at a track square, in degrees (0 = right). */
function travelAngle(idx: number): number {
  const [r1, c1] = TRACK[idx];
  const [r2, c2] = TRACK[(idx + 1) % LOOP];
  return (Math.atan2(r2 - r1, c2 - c1) * 180) / Math.PI;
}

export interface SeatInfo {
  color: number;
  avatar: string | undefined;
  name: string;
}

/** The static board art. Re-renders only when the seating changes. */
export const BoardArt = memo(function BoardArt({ seats, twists }: { seats: SeatInfo[]; twists: boolean }) {
  const byColor = new Map(seats.map((s) => [s.color, s]));
  const starSet = new Set(STARS);
  const starts = new Map([0, 1, 2, 3].map((c) => [startIndex(c), c]));
  return (
    <svg viewBox="0 0 15 15" className="block h-full w-full" aria-hidden>
      <defs>
        <radialGradient id="ml-yard" cx="50%" cy="40%" r="70%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor={PAPER} />
        </radialGradient>
      </defs>
      <rect x="0" y="0" width="15" height="15" fill={PAPER} />

      {/* Bases */}
      {[0, 1, 2, 3].map((color) => {
        const [r0, c0] = BASE_ORIGIN[color];
        const seat = byColor.get(color);
        const fill = seat ? COLOR_HEX[color] : "#c9c3b2";
        const dark = seat ? COLOR_DARK[color] : "#8c8676";
        return (
          <g key={color}>
            <rect x={c0} y={r0} width="6" height="6" fill={fill} stroke={INK} strokeWidth="0.08" />
            <rect x={c0 + 0.55} y={r0 + 0.55} width="4.9" height="4.9" rx="0.9" fill="url(#ml-yard)" stroke={INK} strokeWidth="0.1" />
            <rect x={c0 + 0.55} y={r0 + 0.55} width="4.9" height="4.9" rx="0.9" fill="none" stroke={dark} strokeOpacity="0.35" strokeWidth="0.06" transform={`translate(0.08 0.1)`} />
            {seat ? (
              <>
                <circle cx={c0 + 3} cy={r0 + 3} r="0.92" fill={fill} stroke={INK} strokeWidth="0.09" />
                <SvgAvatar id={seat.avatar} x={c0 + 3} y={r0 + 3} size={1.45} />
              </>
            ) : (
              <text x={c0 + 3} y={r0 + 3.15} textAnchor="middle" fontSize="0.55" fontWeight="800" fill="#8c8676">
                {COLOR_NAMES[color].toUpperCase()}
              </text>
            )}
          </g>
        );
      })}

      {/* Track squares */}
      {TRACK.map(([r, c], idx) => {
        const startOf = starts.get(idx);
        const shortcut = twists && SHORTCUTS.includes(idx);
        const power = twists && POWER_TILES.includes(idx);
        const fill =
          startOf !== undefined ? (byColor.has(startOf) ? COLOR_HEX[startOf] : "#d8d2c1") : shortcut ? SHORTCUT_FILL : power ? POWER_FILL : CELL_FILL;
        return <rect key={idx} x={c} y={r} width="1" height="1" fill={fill} stroke={INK} strokeWidth="0.05" />;
      })}

      {/* Home columns */}
      {HOME_COLUMNS.map((cells, color) =>
        cells.map(([r, c], i) => (
          <rect
            key={`${color}-${i}`}
            x={c}
            y={r}
            width="1"
            height="1"
            fill={byColor.has(color) ? COLOR_HEX[color] : "#d8d2c1"}
            stroke={INK}
            strokeWidth="0.05"
          />
        )),
      )}

      {/* Stars (safe) and start squares (safe) */}
      {TRACK.map(([r, c], idx) => {
        if (starSet.has(idx))
          return <path key={idx} d={starPath(c + 0.5, r + 0.5, 0.36)} fill="#ffd23f" stroke={INK} strokeWidth="0.05" strokeLinejoin="round" />;
        if (starts.has(idx))
          return <path key={idx} d={starPath(c + 0.5, r + 0.5, 0.3)} fill="#ffffff" fillOpacity="0.9" stroke={INK} strokeWidth="0.04" strokeLinejoin="round" />;
        return null;
      })}

      {/* Twist tiles */}
      {twists &&
        SHORTCUTS.map((idx) => {
          const [r, c] = TRACK[idx];
          const [lr, lc] = TRACK[(idx + FLING) % LOOP];
          return (
            <g key={`s${idx}`}>
              {/* Where the shortcut lands you: a cyan target ring. */}
              <circle cx={lc + 0.5} cy={lr + 0.5} r="0.3" fill="none" stroke={SHORTCUT_FILL} strokeWidth="0.11" />
              <circle cx={lc + 0.5} cy={lr + 0.5} r="0.3" fill="none" stroke={INK} strokeWidth="0.03" strokeOpacity="0.6" />
              <g transform={`translate(${c + 0.5} ${r + 0.5}) rotate(${travelAngle(idx)})`}>
                <path d="M-0.3,-0.22L-0.08,0L-0.3,0.22M0.02,-0.22L0.24,0L0.02,0.22" fill="none" stroke={INK} strokeWidth="0.11" strokeLinecap="round" strokeLinejoin="round" />
              </g>
            </g>
          );
        })}
      {twists &&
        POWER_TILES.map((idx) => {
          const [r, c] = TRACK[idx];
          return (
            <g key={`p${idx}`}>
              <path d={starPath(c + 0.5, r + 0.5, 0.36, 0.1)} fill="#ffffff" stroke={INK} strokeWidth="0.045" strokeLinejoin="round" />
              <circle cx={c + 0.8} cy={r + 0.22} r="0.07" fill="#ffffff" />
            </g>
          );
        })}

      {/* Centre: four home triangles */}
      {(
        [
          [0, "6,6 6,9 7.5,7.5"],
          [1, "6,6 9,6 7.5,7.5"],
          [2, "9,6 9,9 7.5,7.5"],
          [3, "6,9 9,9 7.5,7.5"],
        ] as const
      ).map(([color, pts]) => (
        <polygon
          key={color}
          points={pts}
          fill={byColor.has(color) ? COLOR_HEX[color] : "#d8d2c1"}
          stroke={INK}
          strokeWidth="0.07"
          strokeLinejoin="round"
        />
      ))}
      <circle cx="7.5" cy="7.5" r="0.32" fill={PAPER} stroke={INK} strokeWidth="0.06" />

      {/* Outer frame lines around the cross */}
      <rect x="0" y="0" width="15" height="15" fill="none" stroke={INK} strokeWidth="0.16" />
    </svg>
  );
});

export interface TokenDraw {
  key: string;
  seat: number;
  token: number;
  color: number;
  x: number;
  y: number;
  /** Glowing: can be tapped now. */
  active: boolean;
  /** Picked as the first half of a swap. */
  selected?: boolean;
  /** Dimmed (e.g. not a valid target while picking). */
  dim?: boolean;
  shield: boolean;
  /** Mid-hop: changes on every step so the hop animation restarts. */
  hop?: number;
  fly?: boolean;
  home?: boolean;
  slow?: boolean;
  label: string;
  onClick?: () => void;
}

/** A glossy pawn disc. */
export function Pawn({ color, size, children }: { color: number; size?: number; children?: ReactNode }) {
  return (
    <span
      className="ml-pawn"
      style={
        {
          "--c": COLOR_HEX[color],
          "--d": COLOR_DARK[color],
          ...(size ? { width: size, height: size, position: "relative", display: "inline-block" } : {}),
        } as CSSProperties
      }
    >
      {children}
    </span>
  );
}

export function Tokens({ tokens }: { tokens: TokenDraw[] }) {
  // Tokens sharing a square fan out a little so every one stays visible and tappable.
  const groups = new Map<string, TokenDraw[]>();
  for (const t of tokens) {
    if (t.hop !== undefined || t.fly) continue;
    const k = `${t.x.toFixed(2)},${t.y.toFixed(2)}`;
    const g = groups.get(k);
    if (g) g.push(t);
    else groups.set(k, [t]);
  }
  const offset = new Map<string, [number, number, number]>();
  const FAN: [number, number][] = [
    [-0.2, -0.17],
    [0.2, 0.17],
    [0.2, -0.17],
    [-0.2, 0.17],
  ];
  for (const g of groups.values()) {
    if (g.length < 2 || g.some((t) => t.home)) continue;
    g.forEach((t, i) => {
      const [dx, dy] = FAN[i % FAN.length];
      offset.set(t.key, [dx, dy, 0.78]);
    });
  }
  return (
    <>
      {tokens.map((t) => {
        const [dx, dy, scale] = offset.get(t.key) ?? [0, 0, t.home ? 0.62 : 1];
        const style = {
          left: pct(t.x + dx),
          top: pct(t.y + dy),
          "--s": scale,
          "--c": COLOR_HEX[t.color],
          "--d": COLOR_DARK[t.color],
          zIndex: t.hop !== undefined || t.fly ? 30 : t.active ? 20 : 10,
        } as CSSProperties;
        const inner = (
          <>
            {t.shield && <span className="ml-shield-ring" aria-hidden />}
            <span key={t.hop ?? "still"} className={`ml-pawn ${t.hop !== undefined ? "ml-hop" : ""} ${t.fly ? "ml-flyer" : ""}`} />
            {t.shield && (
              <span className="ml-shield" aria-hidden>
                🛡️
              </span>
            )}
          </>
        );
        const cls = `ml-tok ${t.active ? "ml-active" : ""} ${t.selected ? "ml-selected" : ""} ${t.dim ? "ml-dim" : ""} ${t.fly ? "ml-fly" : ""} ${t.slow ? "ml-slow" : ""}`;
        return t.onClick ? (
          <button key={t.key} type="button" className={cls} style={style} onClick={t.onClick} aria-label={t.label}>
            {inner}
          </button>
        ) : (
          <span key={t.key} className={cls} style={style} aria-hidden>
            {inner}
          </span>
        );
      })}
    </>
  );
}

/** One-shot effects drawn over the board (capture poofs, home bursts). */
export interface BoardFx {
  id: string;
  kind: "poof" | "home" | "power" | "fling";
  x: number;
  y: number;
  color: number;
}

const BURST = Array.from({ length: 10 }, (_, i) => {
  const a = (i / 10) * Math.PI * 2;
  return { dx: Math.cos(a), dy: Math.sin(a), delay: (i % 3) * 25 };
});

export function Effects({ fx }: { fx: BoardFx[] }) {
  return (
    <>
      {fx.map((f) => (
        <span
          key={f.id}
          className={`ml-fx ml-fx-${f.kind}`}
          style={{ left: pct(f.x), top: pct(f.y), "--c": COLOR_HEX[f.color] } as CSSProperties}
          aria-hidden
        >
          {f.kind === "poof" && <span className="ml-fx-word">💥</span>}
          {f.kind === "power" && <span className="ml-fx-word">✨</span>}
          {BURST.map((b, i) => (
            <span
              key={i}
              className="ml-spark"
              style={{ "--dx": b.dx, "--dy": b.dy, animationDelay: `${b.delay}ms` } as CSSProperties}
            />
          ))}
        </span>
      ))}
    </>
  );
}

export { pointOf };

export const BOARD_CSS = `
.ml-board { container-type: inline-size; position: relative; aspect-ratio: 1; width: 100%; border: 3px solid ${INK}; border-radius: 18px; background: ${PAPER};
  box-shadow: 6px 7px 0 rgb(0 0 0 / .6); }
.ml-board-art { position: absolute; inset: 0; border-radius: 15px; overflow: hidden; }
.ml-tok { position: absolute; width: calc(100% / 15 * .82); aspect-ratio: 1; transform: translate(-50%, -58%) scale(var(--s, 1));
  transition: left .085s linear, top .085s linear, transform .2s ease, opacity .2s; padding: 0; border: 0; background: none; border-radius: 50%; }
button.ml-tok { cursor: pointer; -webkit-tap-highlight-color: transparent; }
button.ml-tok::before { content: ""; position: absolute; inset: -35%; border-radius: 50%; }
.ml-tok.ml-slow { transition: left .45s cubic-bezier(.5,0,.3,1.3), top .45s cubic-bezier(.5,0,.3,1.3); }
.ml-tok.ml-fly { transition: left .42s cubic-bezier(.4,0,.2,1), top .42s cubic-bezier(.4,0,.2,1); }
.ml-pawn { position: absolute; inset: 0; border-radius: 50%; border: 2px solid ${INK};
  background: radial-gradient(circle at 34% 28%, rgb(255 255 255 / .95) 0 9%, rgb(255 255 255 / 0) 24%), radial-gradient(circle at 50% 45%, var(--c) 0 55%, var(--d) 100%);
  box-shadow: 0 2.5px 0 ${INK}, inset 0 -2px 0 rgb(0 0 0 / .18); }
.ml-pawn::after { content: ""; position: absolute; inset: 27%; border-radius: 50%; border: 1.5px solid rgb(255 255 255 / .75); box-shadow: inset 0 1px 0 rgb(0 0 0 / .15); }
.ml-active .ml-pawn { animation: ml-bob .75s ease-in-out infinite; }
.ml-active::after { content: ""; position: absolute; inset: -22%; border-radius: 50%; border: 3px solid #c6f432; box-shadow: 0 0 0 2px ${INK}, 0 0 14px #c6f432;
  animation: ml-ring 1s ease-in-out infinite; pointer-events: none; }
.ml-selected::after { content: ""; position: absolute; inset: -24%; border-radius: 50%; border: 3px solid #ffffff; box-shadow: 0 0 0 2px ${INK}, 0 0 12px #ffffff; pointer-events: none; }
.ml-dim { opacity: .45; }
.ml-shield-ring { position: absolute; inset: -20%; border-radius: 50%; border: 2.5px solid #4ce0ff; box-shadow: 0 0 10px #4ce0ff; pointer-events: none; }
.ml-shield { position: absolute; right: -38%; top: -42%; font-size: 9px; line-height: 1; filter: drop-shadow(0 1px 0 ${INK}); z-index: 2; }
@container (min-width: 30rem) { .ml-shield { font-size: 12px; } }
.ml-hop { animation: ml-hop .09s ease-out; }
.ml-flyer { animation: ml-flyer .42s ease-in-out; }
@keyframes ml-hop { 0% { transform: translateY(0) } 45% { transform: translateY(-38%) scale(1.06) } 100% { transform: translateY(0) } }
@keyframes ml-flyer { 0% { transform: scale(1) } 50% { transform: translateY(-30%) scale(1.75) rotate(-12deg) } 100% { transform: scale(1) } }
@keyframes ml-bob { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-16%) } }
@keyframes ml-ring { 0%,100% { transform: scale(.92); opacity: .95 } 50% { transform: scale(1.08); opacity: .6 } }
.ml-fx { position: absolute; width: 0; height: 0; z-index: 40; pointer-events: none; }
.ml-fx-word { position: absolute; left: 0; top: 0; transform: translate(-50%, -50%); font-size: clamp(18px, 6cqi, 44px); animation: ml-word .9s ease-out forwards; }
.ml-spark { position: absolute; width: max(7px, 1.3cqi); aspect-ratio: 1; translate: -50% -50%; border-radius: 50%; background: var(--c); border: 1.5px solid ${INK};
  animation: ml-spark .7s cubic-bezier(.2,.7,.3,1) forwards; }
.ml-fx-poof::before, .ml-fx-home::before { content: ""; position: absolute; left: 0; top: 0; width: 15cqi; aspect-ratio: 1; translate: -50% -50%; border-radius: 50%;
  border: 3px solid var(--c); box-shadow: 0 0 0 2px ${INK}; animation: ml-shock .6s ease-out forwards; }
.ml-fx-home::before { border-color: #ffd23f; }
@keyframes ml-shock { 0% { transform: scale(.15); opacity: 1 } 100% { transform: scale(1); opacity: 0 } }
.ml-fx-home .ml-spark { background: #ffd23f; border-radius: 2px; }
.ml-fx-power .ml-spark { background: #ff4fa3; }
.ml-fx-fling .ml-spark { background: #4ce0ff; }
@keyframes ml-spark { 0% { transform: translate(0,0) scale(1); opacity: 1 } 100% { transform: translate(calc(var(--dx) * max(30px, 8cqi)), calc(var(--dy) * max(30px, 8cqi))) scale(.3); opacity: 0 } }
@keyframes ml-word { 0% { transform: translate(-50%, -50%) scale(.4); opacity: 0 } 25% { transform: translate(-50%, -60%) scale(1.25); opacity: 1 } 100% { transform: translate(-50%, -120%) scale(1); opacity: 0 } }
@media (prefers-reduced-motion: reduce) { .ml-active .ml-pawn, .ml-active::after, .ml-hop, .ml-flyer, .ml-spark, .ml-fx-word, .ml-fx::before { animation: none; } .ml-tok { transition: none; } }
`;
