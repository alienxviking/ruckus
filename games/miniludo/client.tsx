"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { GameClientProps } from "@/shared/client-game";
import type { Player } from "@/shared/types";
import { Note, TimerBar, useSecondsLeft } from "@/components/game-ui";
import { Avatar } from "@/components/Avatar";
import { feedback, sfx } from "@/lib/feedback";
import { BOARD_CSS, BoardArt, Effects, INK, Pawn, Tokens, type BoardFx, type SeatInfo, type TokenDraw } from "./board";
import {
  BASE,
  COLOR_DARK,
  COLOR_HEX,
  COLOR_NAMES,
  HOME,
  MAX_TOKEN_PROGRESS,
  POWER_INFO,
  TRACK_END,
  pointOf,
  swapAllowed,
  type LudoAction,
  type LudoEvent,
  type LudoView,
  type Power,
} from "./shared";

type Props = GameClientProps<LudoView, LudoAction>;

const HOP_MS = 90;
const FLY_MS = 420;
const TUMBLE_MS = 560;

export default function MiniLudo(props: Props) {
  return (
    <div className="@container mx-auto w-full max-w-6xl">
      <style href="ruckus-miniludo" precedence="medium">
        {BOARD_CSS + CSS}
      </style>
      {props.view ? <Game {...props} view={props.view} /> : <Note>Setting up the board…</Note>}
    </div>
  );
}

const fallback = (id: string, i: number): Player => ({ id, name: `Player ${i + 1}`, color: "#8a91a7", avatar: "🙂", connected: false });

type Anim = {
  n: number;
  seat: number;
  token: number;
  pts: [number, number][];
  i: number;
  fly: boolean;
  captured: { seat: number; token: number; x: number; y: number }[];
};
type Pick = { power: "shield" } | { power: "swap"; mine: number | null };

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

function Game({ view, byId, act, serverNow }: Props & { view: LudoView }) {
  const you = view.you;
  const people = view.seats.map((id, i) => byId[id] ?? fallback(id, i));
  const nameOf = (seat: number) => (seat === you ? "You" : (people[seat]?.name ?? "Someone"));
  const over = view.phase === "over";
  const myTurn = !over && you >= 0 && view.turn === you;
  const canRoll = myTurn && view.phase === "roll";
  const canMove = myTurn && view.phase === "move";
  const myPower = you >= 0 ? view.powers[you] : null;
  const canPower = canRoll && myPower !== null;
  const turnColor = view.colors[view.turn] ?? 0;

  // ---------- motion: dice tumble, token hops, effects ----------
  const [tumble, setTumble] = useState<number | null>(null);
  const [anim, setAnim] = useState<Anim | null>(null);
  const [fx, setFx] = useState<BoardFx[]>([]);
  const seenRoll = useRef(view.rollN);
  const rollAt = useRef(0);
  const seenEvent = useRef(view.last?.n ?? 0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const hopTimers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    const all = timers.current;
    const hops = hopTimers.current;
    return () => {
      all.forEach(clearTimeout);
      hops.forEach(clearTimeout);
    };
  }, []);

  const later = (fn: () => void, ms: number, bucket = timers.current) => {
    bucket.push(setTimeout(fn, ms));
  };
  const addFx = (f: BoardFx[]) => {
    if (!f.length) return;
    setFx((cur) => [...cur, ...f]);
    later(() => setFx((cur) => cur.filter((x) => !f.some((y) => y.id === x.id))), 1000);
  };

  const { rollN, face } = view;
  useEffect(() => {
    if (rollN <= seenRoll.current) return;
    seenRoll.current = rollN;
    rollAt.current = performance.now();
    sfx("pop");
    const faces = [3, 5, 2, 6, 1, 4];
    let k = 0;
    const id = setInterval(() => setTumble(faces[k++ % faces.length]), 70);
    later(() => {
      clearInterval(id);
      setTumble(null);
      if (face === 6) sfx("score");
    }, TUMBLE_MS);
  }, [rollN, face]);

  const last = view.last;
  const { colors, tokenCount } = view;
  useEffect(() => {
    if (!last || last.n <= seenEvent.current) return;
    seenEvent.current = last.n;
    if (last.kind === "power") {
      sfx(last.power === "swap" ? "bump" : "pop");
      return;
    }
    if (last.kind === "triple") {
      later(() => feedback("error"), TUMBLE_MS);
      return;
    }
    if (last.kind !== "move" || last.token === undefined || last.from === undefined || last.to === undefined) return;
    const seat = last.seat;
    const token = last.token;
    const color = colors[seat];
    const land = last.land ?? last.to;
    const steps: number[] = last.from === BASE ? [BASE, 0] : [];
    if (last.from !== BASE) for (let p = last.from; p <= land; p++) steps.push(p);
    const pts = steps.map((p) => pointOf(color, p, token, tokenCount));
    const captured = (last.captured ?? []).map((c) => {
      const [x, y] = pointOf(colors[c.seat], c.from, c.token, tokenCount);
      return { seat: c.seat, token: c.token, x, y };
    });
    // A roll that came in with this move (auto-play): let the die land first.
    const delay = Math.max(0, TUMBLE_MS - 60 - (performance.now() - rollAt.current));
    hopTimers.current.forEach(clearTimeout);
    hopTimers.current = [];
    const base: Omit<Anim, "i" | "fly"> = { n: last.n, seat, token, pts, captured };
    pts.forEach((_, i) =>
      later(
        () => {
          setAnim({ ...base, i, fly: false });
          if (i > 0) sfx("bump");
        },
        delay + i * HOP_MS,
        hopTimers.current,
      ),
    );
    let end = delay + pts.length * HOP_MS;
    if (last.fling) {
      const flyTo = pointOf(color, last.to, token, tokenCount);
      later(
        () => {
          setAnim({ ...base, pts: [...pts, flyTo], i: pts.length, fly: true });
          sfx("go");
          addFx([{ id: `f${last.n}`, kind: "fling", x: pts[pts.length - 1][0], y: pts[pts.length - 1][1], color }]);
        },
        end,
        hopTimers.current,
      );
      end += FLY_MS;
    }
    later(
      () => {
        setAnim(null);
        const f: BoardFx[] = [];
        if (captured.length) {
          captured.forEach((c) => f.push({ id: `c${last.n}-${c.seat}-${c.token}`, kind: "poof", x: c.x, y: c.y, color: colors[c.seat] }));
          feedback(captured.some((c) => c.seat === you) ? "out" : "hit");
        }
        if (last.home) {
          const [x, y] = pointOf(color, HOME, token, tokenCount);
          f.push({ id: `h${last.n}`, kind: "home", x, y, color });
          sfx("score");
        }
        if (last.gained) {
          const [x, y] = pointOf(color, last.to!, token, tokenCount);
          f.push({ id: `p${last.n}`, kind: "power", x, y, color });
          if (seat === you) feedback("score");
        }
        addFx(f);
      },
      end,
      hopTimers.current,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [last, colors, tokenCount, you]);

  // Chime when a new turn of ours starts.
  const turns = view.turns;
  useEffect(() => {
    if (myTurn) feedback("turn");
  }, [myTurn, turns]);

  // ---------- power targeting ----------
  const [pick, setPick] = useState<Pick | null>(null);
  const activePick = canPower && pick && pick.power === myPower ? pick : null;

  const doRoll = () => {
    if (!canRoll) return;
    setPick(null);
    act({ type: "roll" });
  };

  const playPower = () => {
    if (!canPower || !myPower) return;
    if (myPower === "double") act({ type: "power", power: "double" });
    else if (myPower === "shield") setPick({ power: "shield" });
    else setPick({ power: "swap", mine: null });
  };

  // Keyboard: Space / Enter rolls, 1-4 moves that token.
  const movable = view.movable;
  useEffect(() => {
    if (!canRoll && !canMove) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
      if (canRoll && (e.key === " " || e.key === "Enter")) {
        if (e.target instanceof HTMLButtonElement) return; // the focused button handles it
        e.preventDefault();
        act({ type: "roll" });
      } else if (canMove && /^[1-4]$/.test(e.key)) {
        const t = Number(e.key) - 1;
        if (!movable.includes(t)) return;
        e.preventDefault();
        act({ type: "move", token: t });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canRoll, canMove, movable, act]);

  // ---------- tokens to draw ----------
  const swapTargets = (mine: number) => {
    const out: [number, number][] = [];
    view.seats.forEach((_, o) =>
      view.tokens[o]?.forEach((_, u) => {
        if (swapAllowed(view.colors, view.tokens, view.shields, you, mine, o, u)) out.push([o, u]);
      }),
    );
    return out;
  };

  const draws: TokenDraw[] = [];
  const animLive = anim && last && anim.n === last.n ? anim : null;
  view.seats.forEach((_, seat) => {
    const color = view.colors[seat];
    view.tokens[seat].forEach((pos, t) => {
      let [x, y] = pointOf(color, pos, t, view.tokenCount);
      let hop: number | undefined;
      let fly = false;
      if (animLive && animLive.seat === seat && animLive.token === t) {
        [x, y] = animLive.pts[Math.min(animLive.i, animLive.pts.length - 1)];
        hop = animLive.fly ? undefined : animLive.i;
        fly = animLive.fly;
      } else if (animLive) {
        const c = animLive.captured.find((c) => c.seat === seat && c.token === t);
        if (c) [x, y] = [c.x, c.y];
      }
      const mine = seat === you;
      let active = false;
      let selected = false;
      let dim = false;
      let onClick: (() => void) | undefined;
      if (activePick?.power === "shield") {
        const ok = mine && pos >= 0 && pos <= TRACK_END;
        active = ok;
        dim = !ok;
        if (ok) onClick = () => act({ type: "power", power: "shield", token: t });
      } else if (activePick?.power === "swap") {
        if (activePick.mine === null) {
          const ok = mine && swapTargets(t).length > 0;
          active = ok;
          dim = !ok;
          if (ok) onClick = () => setPick({ power: "swap", mine: t });
        } else if (mine) {
          const ok = swapTargets(t).length > 0;
          selected = t === activePick.mine;
          dim = !ok;
          if (ok) onClick = () => setPick({ power: "swap", mine: t });
        } else {
          const ok = swapTargets(activePick.mine).some(([o, u]) => o === seat && u === t);
          active = ok;
          dim = !ok;
          const m = activePick.mine;
          if (ok) onClick = () => act({ type: "power", power: "swap", token: m, seat, other: t });
        }
      } else if (canMove && mine && view.movable.includes(t)) {
        active = view.autoAt === null;
        onClick = () => act({ type: "move", token: t });
      }
      const where = pos === BASE ? "in base" : pos >= HOME ? "home" : pos > TRACK_END ? "in the home column" : `${pos} squares out`;
      draws.push({
        key: `${seat}-${t}`,
        seat,
        token: t,
        color,
        x,
        y,
        active,
        selected,
        dim,
        shield: view.shields[seat][t],
        hop,
        fly,
        home: pos >= HOME,
        slow: last?.kind === "power" && last.power === "swap",
        label: `${COLOR_NAMES[color]} token ${t + 1}, ${where}`,
        onClick,
      });
    });
  });

  const seatInfoKey = view.seats.map((id, i) => `${view.colors[i]}:${people[i].avatar}`).join("|");
  const seatInfos: SeatInfo[] = useMemo(
    () =>
      seatInfoKey.split("|").map((part, i) => {
        const [c, avatar] = part.split(":");
        return { color: Number(c), avatar, name: String(i) };
      }),
    [seatInfoKey],
  );

  // ---------- words ----------
  const pickHint =
    activePick?.power === "shield"
      ? "Tap one of your tokens on the track to shield it"
      : activePick?.power === "swap"
        ? activePick.mine === null
          ? "Tap your token to swap"
          : "Now tap a rival token to swap with"
        : null;

  let headline: ReactNode;
  let sub: ReactNode = null;
  if (over) {
    headline =
      view.winner === null ? (
        "Game over"
      ) : view.winner === you ? (
        <>You win! 🏆</>
      ) : (
        <>{people[view.winner].name} wins!</>
      );
    sub = view.ending === "abandoned" ? "The others left" : "First with every token home";
  } else if (myTurn) {
    if (view.phase === "roll") headline = view.doubleArmed[you] ? "Your roll · ×2" : "Your roll";
    else if (view.phase === "move") headline = view.autoAt !== null ? "Moving…" : "Pick a token";
    else headline = last?.kind === "triple" ? "Three 6s, turn over" : "No move";
    sub = pickHint ?? (view.phase === "roll" && view.away[you] ? "Auto-playing for you. Roll to take over." : null);
  } else {
    const n = people[view.turn]?.name ?? "Someone";
    headline =
      view.phase === "roll" ? `${n} is rolling…` : view.phase === "move" ? `${n} is moving…` : last?.kind === "triple" ? "Three 6s, turn over" : `${n}: no move`;
    if (view.away[view.turn]) sub = `${n} is away · auto-play`;
    else if (you < 0) sub = "Watching live";
  }

  const shownFace = tumble ?? view.face;
  const rolling = tumble !== null;

  return (
    <div className="ml-layout">
      <p className="sr-only" aria-live="polite">
        {logText(last, nameOf, people, view)}
      </p>
      <div className="ml-area-players">
        <Players view={view} people={people} you={you} />
      </div>

      <div className="ml-area-board">
        <div className="ml-board-wrap">
          <div className="ml-board" style={{ "--turn": COLOR_HEX[turnColor] } as CSSProperties}>
            <div className="ml-board-art">
              <BoardArt seats={seatInfos} twists={view.twists} />
            </div>
            <Tokens tokens={draws} />
            <Effects fx={fx} />
          </div>
        </div>
      </div>

      <div className="ml-area-dice">
        <section
          className="ml-panel"
          style={{ "--tc": COLOR_HEX[turnColor], "--td": COLOR_DARK[turnColor] } as CSSProperties}
          aria-label="Dice"
        >
          <div className="flex items-center gap-3">
            <Die
              face={shownFace}
              rollN={view.rollN}
              rolling={rolling}
              color={turnColor}
              doubled={!rolling && view.doubled && view.face > 0}
              armed={!over && view.doubleArmed[view.turn] && view.phase === "roll"}
              canRoll={canRoll}
              onRoll={doRoll}
            />
            <div className="min-w-0 flex-1">
              <div key={`${view.turn}-${view.phase}-${over}`} className="ml-head truncate">
                {headline}
              </div>
              {sub && <div className="mt-0.5 text-xs leading-4 text-muted">{sub}</div>}
              {!over && (
                <div className="mt-2 flex items-center gap-2">
                  <div className="flex-1">
                    {view.phase === "pass" || view.autoAt !== null ? (
                      <div className="h-2 rounded-full bg-panel-2" />
                    ) : (
                      <TimerBar endsAt={view.endsAt} total={view.timerMs} serverNow={serverNow} color={COLOR_HEX[turnColor]} />
                    )}
                  </div>
                  {view.phase !== "pass" && view.autoAt === null && <Seconds endsAt={view.endsAt} serverNow={serverNow} urgent={myTurn} />}
                </div>
              )}
            </div>
          </div>
          {canRoll && (
            <button
              type="button"
              className="stk-btn mt-3 w-full py-2.5 text-xl"
              style={{ "--btn-bg": COLOR_HEX[you >= 0 ? view.colors[you] : 0], "--stk-shade": COLOR_DARK[you >= 0 ? view.colors[you] : 0] } as CSSProperties}
              onClick={doRoll}
            >
              Roll
            </button>
          )}
          {you >= 0 && myPower && !over && (
            <PowerCard power={myPower} canUse={canPower} picking={activePick !== null} onUse={playPower} onCancel={() => setPick(null)} />
          )}
          {you >= 0 && !over && view.doubleArmed[you] && !myPower && (
            <p className="mt-2 text-center text-xs font-bold text-brand-2">×2 armed: your next roll counts double</p>
          )}
        </section>
      </div>

      <div className="ml-area-log">
        <LogLine last={last} nameOf={nameOf} people={people} view={view} />
        {over && <Standings view={view} people={people} you={you} />}
        {!over && (
          <p className="mt-2 text-center text-[11px] leading-4 text-muted">
            6 or 1 to come out · 6 rolls again · stars are safe
            {view.twists ? " · arrows fling 6 · sparkles give a power" : ""}
          </p>
        )}
      </div>
    </div>
  );
}

// ---------- pieces ----------

const PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function Die({
  face,
  rollN,
  rolling,
  color,
  doubled,
  armed,
  canRoll,
  onRoll,
}: {
  face: number;
  rollN: number;
  rolling: boolean;
  color: number;
  doubled: boolean;
  armed: boolean;
  canRoll: boolean;
  onRoll: () => void;
}) {
  const pips = PIPS[face] ?? PIPS[6];
  return (
    <button
      type="button"
      className={`ml-die ${canRoll ? "ml-die-go" : ""}`}
      style={{ "--c": COLOR_HEX[color], "--d": COLOR_DARK[color] } as CSSProperties}
      onClick={onRoll}
      disabled={!canRoll}
      aria-label={canRoll ? "Roll the die" : face ? `Die shows ${face}` : "Die"}
    >
      <span key={rollN} className={`ml-die-face ${rolling ? "ml-die-tumble" : ""} ${face ? "" : "opacity-40"}`}>
        {Array.from({ length: 9 }, (_, i) => (
          <span key={i} className={pips.includes(i) ? "ml-pip" : undefined} />
        ))}
      </span>
      {(doubled || armed) && <span className="ml-x2">×2</span>}
    </button>
  );
}

function Seconds({ endsAt, serverNow, urgent }: { endsAt: number; serverNow: () => number; urgent: boolean }) {
  const s = useSecondsLeft(endsAt, serverNow);
  return <span className={`w-8 text-right font-mono text-xs tabular-nums ${urgent && s <= 5 ? "font-bold text-brand" : "text-muted"}`}>{s}s</span>;
}

function PowerCard({
  power,
  canUse,
  picking,
  onUse,
  onCancel,
}: {
  power: Power;
  canUse: boolean;
  picking: boolean;
  onUse: () => void;
  onCancel: () => void;
}) {
  const info = POWER_INFO[power];
  return (
    <div className="ml-power mt-3 flex items-center gap-3 px-3 py-2.5" data-power={power}>
      <span className="ml-power-icon" aria-hidden>
        {info.icon}
      </span>
      <div className="min-w-0 flex-1">
        <div className="font-hero text-base leading-5 font-extrabold">{info.name}</div>
        <div className="text-xs leading-4 opacity-80">{info.text}</div>
      </div>
      {picking ? (
        <button type="button" className="btn px-3 py-1.5 text-sm" onClick={onCancel}>
          Cancel
        </button>
      ) : (
        <button type="button" className="btn btn-primary px-3 py-1.5 text-sm" disabled={!canUse} onClick={onUse} title={canUse ? undefined : "Use it on your turn, before rolling"}>
          Use
        </button>
      )}
    </div>
  );
}

function Players({ view, people, you }: { view: LudoView; people: Player[]; you: number }) {
  return (
    <ul className="ml-players" aria-label="Players">
      {view.seats.map((id, seat) => {
        const color = view.colors[seat];
        const p = people[seat];
        const turn = view.phase !== "over" && view.turn === seat;
        const won = view.winner === seat;
        const home = view.tokens[seat].filter((pos) => pos >= HOME).length;
        const power = view.phase === "over" ? null : view.powers[seat];
        return (
          <li
            key={id}
            className={`ml-seat ${turn ? "ml-seat-turn" : ""} ${view.away[seat] ? "opacity-60" : ""}`}
            style={{ "--c": COLOR_HEX[color], "--d": COLOR_DARK[color] } as CSSProperties}
          >
            <span className="ml-seat-avatar" aria-hidden>
              <Avatar id={p.avatar} size="1.6em" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1 truncate text-sm leading-5 font-bold">
                <span className="truncate">{p.name}</span>
                {seat === you && <span className="shrink-0 text-[10px] font-semibold text-muted">you</span>}
              </span>
              <span className="flex items-center gap-1 text-[11px] leading-4 text-muted">
                <span className="flex gap-0.5" aria-label={`${home} of ${view.tokenCount} home`}>
                  {view.tokens[seat].map((_, i) => (
                    <span key={i} className="ml-dot" data-on={i < home} />
                  ))}
                </span>
                <span className="truncate">{won ? "" : view.away[seat] ? "away" : turn ? (seat === you ? "your turn" : "to play") : ""}</span>
              </span>
            </span>
            {power && (
              <span className="ml-seat-power" title={POWER_INFO[power].name} data-power={power}>
                {POWER_INFO[power].icon}
              </span>
            )}
            {won && <span aria-label="Winner">🏆</span>}
          </li>
        );
      })}
    </ul>
  );
}

function quip(last: LudoEvent | null, you: number): string | null {
  if (!last) return null;
  if (last.kind === "triple") return "teen chakke? bas! 🙅";
  if (last.kind === "power") return last.power === "swap" ? "jagah badal li! 🔄" : last.power === "shield" ? "suraksha kavach on 🛡️" : "double dhamaka! ✌️";
  if (last.kind === "move") {
    if (last.captured?.length) return last.captured.some((c) => c.seat === you) ? "arre yaar, kat gaya 😭" : "kat gaya! 💥";
    if (last.home) return "ghar pahunch gaya! 🏠";
    if (last.fling) return "shortcut maar diya! 🚀";
    if (last.gained) return "power mil gaya! ✨";
  }
  if (last.kind === "roll" && last.face === 6 && !last.doubled) return "chakka! 🎲";
  return null;
}

function logText(last: LudoEvent | null, nameOf: (seat: number) => string, people: Player[], view: LudoView): string {
  if (!last) return "";
  const who = nameOf(last.seat);
  const victim = (seat: number) => (seat === view.you ? "you" : (people[seat]?.name ?? "someone"));
  switch (last.kind) {
    case "start":
      return `${who === "You" ? "You roll" : `${who} rolls`} first. Roll a 6 or a 1 to come out.`;
    case "triple":
      return `${who} rolled three 6s. Turn over!`;
    case "roll":
      if (last.none) return `${who} rolled ${last.doubled ? `${last.face}×2` : `a ${last.face}`}: no move${last.again ? ", roll again" : ""}`;
      return `${who} rolled ${last.doubled ? `${last.face}×2 = ${last.value}` : `a ${last.face}`}${last.again ? ", roll again after moving" : ""}`;
    case "power": {
      const name = POWER_INFO[last.power ?? "double"].name;
      if (last.power === "swap" && last.target) return `${who} swapped places with ${victim(last.target.seat)} 🔄`;
      return `${who} used ${name}`;
    }
    case "move": {
      const parts: string[] = [];
      if (last.captured?.length) parts.push(`${who} captured ${[...new Set(last.captured.map((c) => victim(c.seat)))].join(" & ")}! 💥`);
      else if (last.home) parts.push(`${who} got a token home! 🏠`);
      else if (last.from === BASE) parts.push(`${who} brought a token out`);
      else if (last.fling) parts.push(`${who} took a shortcut! 🚀`);
      else parts.push(`${who} moved ${(last.land ?? 0) - (last.from ?? 0)}`);
      if (last.gained) parts.push(`picked up ${POWER_INFO[last.gained].name} ✨`);
      if (last.extra) parts.push("roll again");
      return parts.join(" · ");
    }
  }
}

function LogLine({
  last,
  nameOf,
  people,
  view,
}: {
  last: LudoEvent | null;
  nameOf: (seat: number) => string;
  people: Player[];
  view: LudoView;
}) {
  const q = quip(last, view.you);
  const color = last ? view.colors[last.seat] : 0;
  return (
    <div className="flex min-h-[3.25rem] flex-col items-center justify-center gap-1 text-center">
      <p key={last?.n} className="ml-log animate-rise flex items-center gap-1.5 text-sm">
        {last && last.kind !== "start" && <Pawn color={color} size={12} />}
        <span>{logText(last, nameOf, people, view)}</span>
      </p>
      {q && (
        <p key={`q${last?.n}`} className="marker slap text-lg leading-6 text-sun" style={{ rotate: "-2deg" }}>
          {q}
        </p>
      )}
    </div>
  );
}

function Standings({ view, people, you }: { view: LudoView; people: Player[]; you: number }) {
  const order = view.seats.map((_, i) => i).sort((a, b) => (a === view.winner ? -1 : b === view.winner ? 1 : view.progress[b] - view.progress[a]));
  const max = MAX_TOKEN_PROGRESS * view.tokenCount;
  return (
    <section className="card animate-rise mt-2 p-3" aria-label="Final standings">
      <div className="label mb-2">Final standings · progress</div>
      <ol className="space-y-1.5">
        {order.map((seat, i) => {
          const c = view.colors[seat];
          return (
            <li key={seat} className="flex items-center gap-2 rounded-xl px-2 py-1.5" style={seat === view.winner ? { background: `${COLOR_HEX[c]}22`, boxShadow: `inset 0 0 0 1px ${COLOR_HEX[c]}66` } : undefined}>
              <span className="w-5 text-center text-sm font-bold text-muted">{seat === view.winner ? "🏆" : i + 1}</span>
              <Pawn color={c} size={16} />
              <Avatar id={people[seat].avatar} />
              <span className="min-w-0 flex-1 truncate font-semibold">
                {people[seat].name}
                {seat === you && <span className="ml-1 text-xs font-normal text-muted">(you)</span>}
              </span>
              <span className="h-1.5 w-16 overflow-hidden rounded-full bg-panel-2">
                <span className="block h-full rounded-full" style={{ width: `${(view.progress[seat] / max) * 100}%`, background: COLOR_HEX[c] }} />
              </span>
              <span className="w-8 text-right font-mono font-bold tabular-nums">{view.progress[seat]}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

const CSS = `
.ml-layout { display: grid; gap: .8rem; grid-template-columns: minmax(0, 1fr); grid-template-areas: "players" "board" "dice" "log"; }
.ml-area-players { grid-area: players; min-width: 0; }
.ml-area-board { grid-area: board; min-width: 0; }
.ml-area-dice { grid-area: dice; min-width: 0; }
.ml-area-log { grid-area: log; min-width: 0; }
.ml-board-wrap { width: 100%; margin-inline: auto; padding: 0 6px 6px 0; }
@container (min-width: 50rem) {
  .ml-layout { grid-template-columns: minmax(0, 1fr) 19rem; grid-template-rows: auto auto 1fr; grid-template-areas: "board players" "board dice" "board log"; column-gap: 1.5rem; align-items: start; }
  .ml-board-wrap { max-width: min(100%, calc(100dvh - 10rem)); }
}
.ml-players { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .5rem; }
@container (min-width: 50rem) { .ml-players { grid-template-columns: minmax(0, 1fr); } }
.ml-seat { display: flex; align-items: center; gap: .5rem; padding: .35rem .55rem .35rem .4rem; border-radius: .9rem; background: var(--color-panel);
  border: 2px solid var(--color-line); box-shadow: 3px 4px 0 rgb(0 0 0 / .35); transition: border-color .25s, box-shadow .25s, transform .25s var(--ease-spring); }
.ml-seat-turn { border-color: var(--c); box-shadow: 3px 4px 0 var(--d); transform: translateY(-2px); background: linear-gradient(180deg, color-mix(in oklab, var(--c) 16%, transparent), transparent 80%), var(--color-panel); }
.ml-seat-avatar { display: grid; place-items: center; width: 2.25rem; height: 2.25rem; flex-shrink: 0; border-radius: 999px; background: var(--c); border: 2.5px solid ${INK}; box-shadow: 0 2px 0 ${INK}; }
.ml-dot { width: .55rem; height: .55rem; border-radius: 999px; border: 1.5px solid var(--c); }
.ml-dot[data-on="true"] { background: var(--c); }
.ml-seat-power { display: grid; place-items: center; min-width: 1.6rem; height: 1.6rem; padding: 0 .2rem; border-radius: .5rem; font-weight: 900; font-size: .8rem;
  background: #ff4fa3; color: ${INK}; border: 2px solid ${INK}; box-shadow: 0 2px 0 ${INK}; }
.ml-panel { background: var(--color-panel); border: 2px solid var(--color-line); border-radius: 1.1rem; padding: .85rem; box-shadow: 4px 5px 0 rgb(0 0 0 / .4);
  background-image: linear-gradient(180deg, color-mix(in oklab, var(--tc) 12%, transparent), transparent 60%); }
.ml-head { font-family: var(--font-hero), var(--font-display), system-ui; font-weight: 800; font-size: 1.3rem; line-height: 1.15; letter-spacing: -.01em; animation: rise .35s var(--ease-spring) both; }
.ml-die { position: relative; flex-shrink: 0; width: 4.6rem; height: 4.6rem; border-radius: 1.1rem; padding: 0; border: 3px solid ${INK};
  background: linear-gradient(145deg, #ffffff 0%, #f6f0df 55%, #e3dbc4 100%);
  box-shadow: 0 6px 0 var(--d), 0 6px 0 3px ${INK}, inset 0 -5px 0 rgb(0 0 0 / .08), inset 3px 3px 0 #ffffff;
  transform: translateY(-3px); transition: transform .1s ease, box-shadow .1s ease; -webkit-tap-highlight-color: transparent; }
.ml-die:disabled { cursor: default; }
.ml-die-go { cursor: pointer; animation: ml-nudge 1.6s ease-in-out infinite; }
.ml-die-go:hover { transform: translateY(-5px) rotate(-3deg); }
.ml-die-go:active { transform: translateY(3px); box-shadow: 0 0 0 var(--d), 0 0 0 3px ${INK}, inset 0 -5px 0 rgb(0 0 0 / .08); }
.ml-die-face { position: absolute; inset: 12%; display: grid; grid-template-columns: repeat(3, 1fr); grid-template-rows: repeat(3, 1fr); place-items: center; }
.ml-pip { width: 72%; height: 72%; border-radius: 50%; background: radial-gradient(circle at 40% 35%, #3a3f52, ${INK} 70%); box-shadow: 0 1px 0 rgb(255 255 255 / .8); }
.ml-die-tumble { animation: ml-tumble .56s cubic-bezier(.3,.7,.4,1); }
.ml-x2 { position: absolute; right: -.55rem; top: -.6rem; padding: 0 .35rem; border-radius: .5rem; background: #c6f432; color: ${INK}; border: 2px solid ${INK};
  font-weight: 900; font-size: .8rem; line-height: 1.2rem; box-shadow: 0 2px 0 ${INK}; transform: rotate(8deg); }
@keyframes ml-tumble { 0% { transform: rotate(0) scale(1) } 30% { transform: rotate(-200deg) scale(.82) translateY(-8%) } 65% { transform: rotate(-330deg) scale(1.08) } 100% { transform: rotate(-360deg) scale(1) } }
@keyframes ml-nudge { 0%, 80%, 100% { rotate: 0deg } 86% { rotate: -6deg } 93% { rotate: 5deg } }
.ml-power { border-radius: 1rem; border: 3px solid ${INK}; color: ${INK}; background: #ff4fa3; box-shadow: 4px 5px 0 rgb(0 0 0 / .55); rotate: -1deg; animation: slap-in .5s var(--ease-spring) both; }
.ml-power[data-power="shield"] { background: #4ce0ff; }
.ml-power[data-power="double"] { background: #c6f432; }
.ml-power .btn { color: var(--color-text); }
.ml-power .btn-primary { color: #0a0d02; background: #fff8e7; box-shadow: 0 3px 0 ${INK}; border-color: ${INK}; }
.ml-power-icon { display: grid; place-items: center; width: 2.4rem; height: 2.4rem; flex-shrink: 0; border-radius: .7rem; background: #fff8e7; border: 2.5px solid ${INK}; font-weight: 900; font-size: 1.1rem; }
.ml-log { color: var(--color-text); }
@media (prefers-reduced-motion: reduce) { .ml-die-go, .ml-die-tumble, .ml-head, .ml-power { animation: none; } }
`;
