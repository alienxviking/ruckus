import { shuffle, type GameCtx, type GameDef } from "../../shared/game";
import { readSettings } from "../../shared/settings";
import { config } from "./config";
import { THEMES } from "./data";
import {
  GRID,
  INTRO_MS,
  KEYPAD,
  LEVER_WINDOW_MS,
  PENALTY_MS,
  SAFE_DIGITS,
  SHAPES,
  SYMBOL_LEN,
  starsFor,
  type Kind,
  type LockView,
  type LockedRoomAction,
  type LockedRoomEvent,
  type LockedRoomView,
  type Phase,
  type Piece,
} from "./shared";

// Locked Room: co-op escape against one clock. A chain of puzzle locks, then a door that
// needs every lever pulled within the same second. Each puzzle lock has one holder working
// its controls; the answer is split into pieces on everyone else's phones, so the team has
// to talk. The holder rotates every lock. A wrong try costs 15 seconds.

export interface LockState {
  kind: Kind;
  /** Puzzle locks: the one player working it. Levers: everyone. */
  holders: string[];
  pieces: { holders: string[]; piece: Piece }[];
  /** Safe digits or symbol shape ids, in order. */
  code: number[];
  keypad: number[];
  /** Lit cells of the lights target. */
  target: number[];
  digits: number[];
  entered: number[];
  lit: boolean[];
  /** Lever pull time per holder (0 = not pulled). */
  pulls: number[];
}

export interface LockedRoomState {
  ids: string[];
  theme: number;
  phase: Phase;
  startedAt: number;
  endsAt: number;
  totalMs: number;
  locks: LockState[];
  cur: number;
  openedAt: number[];
  penalties: number;
  leftMs: number;
}

const isOnline = (ctx: GameCtx, id: string) => ctx.player(id)?.connected === true;
const isBot = (ctx: GameCtx, id: string) => ctx.player(id)?.bot === true;

function rnd(ctx: GameCtx): number {
  const r = ctx.random();
  return Number.isFinite(r) ? Math.min(Math.max(r, 0), 0.999999) : 0;
}
const randInt = (ctx: GameCtx, n: number) => Math.floor(rnd(ctx) * n);
const mix = <T,>(a: readonly T[], ctx: GameCtx) => shuffle(a.slice(), () => rnd(ctx));

// ---------- generation ----------

/** Who holds each of `n` pieces: every helper gets at least one, pieces get duplicated when there are more helpers. */
export function spread(n: number, helpers: string[], ctx: GameCtx): string[][] {
  const hs = mix(helpers, ctx);
  const out: string[][] = Array.from({ length: n }, () => []);
  if (!hs.length) return out;
  if (hs.length >= n) hs.forEach((h, j) => out[j % n].push(h));
  else for (let i = 0; i < n; i++) out[i].push(hs[i % hs.length]);
  return out;
}

/** Split items into k non-empty groups at random. */
function partition<T>(items: T[], k: number, ctx: GameCtx): T[][] {
  const xs = mix(items, ctx);
  const groups: T[][] = Array.from({ length: Math.max(1, Math.min(k, xs.length)) }, () => []);
  xs.forEach((x, i) => groups[i < groups.length ? i : randInt(ctx, groups.length)].push(x));
  return groups;
}

const blank = (kind: Kind, holders: string[]): LockState => ({
  kind,
  holders,
  pieces: [],
  code: [],
  keypad: [],
  target: [],
  digits: [],
  entered: [],
  lit: [],
  pulls: [],
});

export function makeLock(kind: Kind, holder: string, ids: string[], clutter: string[], ctx: GameCtx): LockState {
  if (kind === "levers") {
    const l = blank("levers", ids.slice());
    l.pulls = ids.map(() => 0);
    return l;
  }
  const helpers = ids.filter((id) => id !== holder);
  const l = blank(kind, [holder]);
  if (kind === "safe") {
    const targets = mix(clutter, ctx).slice(0, SAFE_DIGITS);
    l.code = targets.map(() => 2 + randInt(ctx, 7)); // 2..8
    l.digits = l.code.map(() => 0);
    const who = spread(SAFE_DIGITS, helpers, ctx);
    l.pieces = targets.map((target, d) => {
      const others = clutter.filter((c) => c !== target);
      const scene = [...Array.from({ length: l.code[d] }, () => target), ...Array.from({ length: 20 - l.code[d] }, () => others[randInt(ctx, others.length)])];
      return { holders: who[d], piece: { kind: "safe", digit: d, target, scene: mix(scene, ctx) } };
    });
  } else if (kind === "symbols") {
    l.keypad = mix(SHAPES.map((_, i) => i), ctx).slice(0, KEYPAD);
    l.code = mix(l.keypad, ctx).slice(0, SYMBOL_LEN);
    const groups = partition([0, 1, 2, 3], Math.min(SYMBOL_LEN, Math.max(2, helpers.length)), ctx);
    const who = spread(groups.length, helpers, ctx);
    l.pieces = groups.map((g, i) => ({
      holders: who[i],
      piece: { kind: "symbols", slots: l.code.map((c, p) => (g.includes(p) ? c : null)) },
    }));
  } else {
    l.target = mix(Array.from({ length: GRID * GRID }, (_, i) => i), ctx).slice(0, 6).sort((a, b) => a - b);
    l.lit = Array.from({ length: GRID * GRID }, () => false);
    const groups = partition(l.target, Math.min(3, Math.max(2, helpers.length)), ctx);
    const who = spread(groups.length, helpers, ctx);
    l.pieces = groups.map((g, i) => ({ holders: who[i], piece: { kind: "lights", cells: g.sort((a, b) => a - b) } }));
  }
  return l;
}

/** The puzzles in order: each kind once before any repeats, never the same kind twice in a row, then the door. */
export function planKinds(count: number, ctx: GameCtx): Kind[] {
  const base: Kind[] = ["safe", "symbols", "lights"];
  const out: Kind[] = [];
  while (out.length < count - 1) {
    const round = mix(base, ctx);
    if (out.length && round[0] === out[out.length - 1]) round.push(round.shift()!);
    out.push(...round);
  }
  return [...out.slice(0, count - 1), "levers"];
}

// ---------- flow ----------

function endGame(s: LockedRoomState, ctx: GameCtx, escaped: boolean) {
  const now = ctx.now();
  const theme = THEMES[s.theme];
  if (escaped) {
    s.phase = "escaped";
    s.leftMs = Math.max(0, s.endsAt - now);
    const secs = Math.ceil(s.leftMs / 1000);
    const left = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;
    const stars = "⭐".repeat(starsFor(s.leftMs, s.totalMs));
    ctx.end({ winners: s.ids.slice(), headline: `Escaped ${theme.title} with ${left} left ${stars}`, scores: Object.fromEntries(s.ids.map((id) => [id, secs])) });
  } else {
    s.phase = "trapped";
    s.leftMs = 0;
    ctx.end({ winners: [], headline: `Trapped in ${theme.title} (${s.cur}/${s.locks.length} locks open)` });
  }
}

function open(s: LockedRoomState, ctx: GameCtx) {
  s.openedAt[s.cur] = ctx.now();
  ctx.emit({ type: "open", i: s.cur } satisfies LockedRoomEvent);
  s.cur += 1;
  if (s.cur >= s.locks.length) endGame(s, ctx, true);
}

function wrong(s: LockedRoomState, ctx: GameCtx, by: string, kind: Kind) {
  s.endsAt -= PENALTY_MS;
  s.penalties += 1;
  ctx.emit({ type: "wrong", by, kind } satisfies LockedRoomEvent);
}

/** Keep the current lock workable when people drop: an offline holder hands over, orphaned pieces find an online helper. */
function fixHolders(s: LockedRoomState, ctx: GameCtx): boolean {
  const l = s.locks[s.cur];
  if (!l || l.kind === "levers") return false;
  const online = s.ids.filter((id) => isOnline(ctx, id));
  if (!online.length) return false;
  let changed = false;
  if (!isOnline(ctx, l.holders[0])) {
    // Prefer someone online who isn't holding any piece (so nobody holds both halves).
    const free = online.filter((id) => !l.pieces.some((p) => p.holders.includes(id)));
    l.holders = [free[0] ?? online[0]];
    changed = true;
  }
  for (const p of l.pieces) {
    if (p.holders.some((h) => isOnline(ctx, h))) continue;
    const pool = online.filter((id) => id !== l.holders[0]);
    p.holders.push((pool.length ? pool : online)[0]);
    changed = true;
  }
  return changed;
}

/** All levers that matter (online players') pulled within the window? */
function leversDone(l: LockState, ctx: GameCtx, now: number): boolean {
  const need = l.holders.map((id, i) => ({ id, i })).filter(({ id }) => isOnline(ctx, id));
  if (!need.length) return false;
  const times = need.map(({ i }) => l.pulls[i]);
  if (times.some((t) => !t)) return false;
  return Math.max(...times) - Math.min(...times) <= LEVER_WINDOW_MS && now - Math.min(...times) <= LEVER_WINDOW_MS;
}

function runClock(s: LockedRoomState, ctx: GameCtx): boolean {
  const now = ctx.now();
  if (s.phase === "intro") {
    if (now < s.startedAt) return false;
    s.phase = "play";
    return true;
  }
  if (s.phase !== "play") return false;
  if (now >= s.endsAt) {
    endGame(s, ctx, false);
    return true;
  }
  const l = s.locks[s.cur];
  let changed = false;
  if (l?.kind === "levers") {
    if (leversDone(l, ctx, now)) {
      open(s, ctx);
      return true;
    }
    // Levers spring back once the window has passed without everyone.
    const first = Math.min(...l.pulls.filter((t) => t > 0));
    if (Number.isFinite(first) && now - first > LEVER_WINDOW_MS) {
      l.pulls = l.pulls.map(() => 0);
      changed = true;
    }
  }
  return fixHolders(s, ctx) || changed;
}

function apply(s: LockedRoomState, who: string, a: LockedRoomAction, ctx: GameCtx): boolean {
  const l = s.locks[s.cur];
  if (!l) return false;
  if (a.type === "pull") {
    const i = l.kind === "levers" ? l.holders.indexOf(who) : -1;
    if (i < 0 || l.pulls[i]) return false;
    const now = ctx.now();
    l.pulls[i] = now;
    ctx.emit({ type: "lever", by: who } satisfies LockedRoomEvent);
    if (leversDone(l, ctx, now)) open(s, ctx);
    return true;
  }
  if (l.holders[0] !== who || l.kind === "levers") return false;
  switch (a.type) {
    case "dial": {
      if (l.kind !== "safe" || !Number.isInteger(a.i) || !Number.isInteger(a.d) || a.i < 0 || a.i >= SAFE_DIGITS || a.d < 0 || a.d > 9) return false;
      if (l.digits[a.i] === a.d) return false;
      l.digits[a.i] = a.d;
      return true;
    }
    case "key": {
      if (l.kind !== "symbols" || !Number.isInteger(a.k) || a.k < 0 || a.k >= l.keypad.length || l.entered.length >= SYMBOL_LEN) return false;
      l.entered.push(l.keypad[a.k]);
      if (l.entered.length === SYMBOL_LEN) {
        if (l.entered.every((x, i) => x === l.code[i])) open(s, ctx);
        else {
          wrong(s, ctx, who, "symbols");
          l.entered = [];
        }
      }
      return true;
    }
    case "clear": {
      if (l.kind !== "symbols" || !l.entered.length) return false;
      l.entered = [];
      return true;
    }
    case "tap": {
      if (l.kind !== "lights" || !Number.isInteger(a.cell) || a.cell < 0 || a.cell >= GRID * GRID) return false;
      l.lit[a.cell] = !l.lit[a.cell];
      return true;
    }
    case "try": {
      if (l.kind === "safe") {
        if (l.digits.every((d, i) => d === l.code[i])) open(s, ctx);
        else wrong(s, ctx, who, "safe");
        return true;
      }
      if (l.kind === "lights") {
        const ok = l.lit.every((on, i) => on === l.target.includes(i));
        if (ok) open(s, ctx);
        else wrong(s, ctx, who, "lights");
        return true;
      }
      return false;
    }
  }
  return false;
}

// ---------- bots ----------

const botWake = new WeakMap<LockedRoomState, Map<string, { key: string; at: number }>>();

/** Practice bots: their pieces are read out to everyone; holding a lock, they follow the team's directions (after a pause). */
function botMove(s: LockedRoomState, botId: string, ctx: GameCtx): LockedRoomAction | null {
  if (s.phase !== "play") return null;
  const l = s.locks[s.cur];
  if (!l) return null;
  const now = ctx.now();
  if (l.kind === "levers") {
    const i = l.holders.indexOf(botId);
    if (i < 0 || l.pulls[i]) return null;
    // Pull right after a human does.
    const human = l.holders.some((id, k) => !isBot(ctx, id) && l.pulls[k] && now - l.pulls[k] >= 250 && now - l.pulls[k] < LEVER_WINDOW_MS - 300);
    return human ? { type: "pull" } : null;
  }
  if (l.holders[0] !== botId) return null;
  let wake = botWake.get(s);
  if (!wake) botWake.set(s, (wake = new Map()));
  const key = `${s.cur}`;
  const w = wake.get(botId);
  if (!w || w.key !== key) {
    wake.set(botId, { key, at: now + 9_000 + rnd(ctx) * 9_000 });
    return null;
  }
  if (now < w.at) return null;
  if (l.kind === "safe") {
    const i = l.digits.findIndex((d, k) => d !== l.code[k]);
    return i >= 0 ? { type: "dial", i, d: l.code[i] } : { type: "try" };
  }
  if (l.kind === "symbols") return { type: "key", k: l.keypad.indexOf(l.code[l.entered.length]) };
  const cell = l.lit.findIndex((on, i) => on !== l.target.includes(i));
  return cell >= 0 ? { type: "tap", cell } : { type: "try" };
}

// ---------- the game ----------

export const lockedroom: GameDef<LockedRoomState, LockedRoomAction> = {
  id: "lockedroom",

  setup(ctx) {
    const set = readSettings(config.settings, ctx.settings);
    const ids = ctx.players.map((p) => p.id);
    const recent = Array.isArray(ctx.memory.recent) ? (ctx.memory.recent as unknown[]).filter((x): x is number => Number.isInteger(x)) : [];
    const fresh = THEMES.map((_, i) => i).filter((i) => !recent.includes(i));
    const pool = fresh.length ? fresh : THEMES.map((_, i) => i);
    const theme = pool[randInt(ctx, pool.length)];
    ctx.memory.recent = [...recent, theme].slice(-(THEMES.length - 1));
    const count = Math.max(3, Math.min(6, Number(set.locks) || 5));
    const totalMs = Math.max(4, Math.min(12, Number(set.minutes) || 8)) * 60_000;
    // Humans hold locks before bots, in a shuffled order that rotates.
    const turn = [...mix(ids.filter((id) => !isBot(ctx, id)), ctx), ...mix(ids.filter((id) => isBot(ctx, id)), ctx)];
    const kinds = planKinds(count, ctx);
    const locks = kinds.map((k, i) => makeLock(k, turn[i % turn.length], ids, THEMES[theme].clutter, ctx));
    const startedAt = ctx.now() + INTRO_MS;
    return {
      ids,
      theme,
      phase: "intro",
      startedAt,
      endsAt: startedAt + totalMs,
      totalMs,
      locks,
      cur: 0,
      openedAt: locks.map(() => 0),
      penalties: 0,
      leftMs: 0,
    };
  },

  action(s, playerId, action, ctx) {
    if (!s.ids.includes(playerId)) return false;
    const moved = runClock(s, ctx);
    if ((s.phase as Phase) !== "play") return moved;
    const a: unknown = action;
    if (!a || typeof a !== "object" || Array.isArray(a)) return moved;
    const t = (a as { type?: unknown }).type;
    if (!["dial", "key", "clear", "tap", "try", "pull"].includes(t as string)) return moved;
    return apply(s, playerId, a as LockedRoomAction, ctx) || moved;
  },

  tick(s, ctx) {
    return runClock(s, ctx);
  },
  tickMs: 200,

  bot(s, botId, ctx) {
    return botMove(s, botId, ctx);
  },

  view(s, viewerId, ctx): LockedRoomView {
    const l = s.phase === "play" || s.phase === "intro" ? s.locks[s.cur] ?? null : null;
    let lock: LockView | null = null;
    if (l) {
      lock = {
        kind: l.kind,
        name: THEMES[s.theme].names[l.kind],
        holders: l.holders,
        helpers: [...new Set(l.pieces.flatMap((p) => p.holders))],
        digits: l.kind === "safe" ? l.digits : null,
        keypad: l.kind === "symbols" ? l.keypad : null,
        entered: l.kind === "symbols" ? l.entered : null,
        lit: l.kind === "lights" ? l.lit : null,
        pulled: l.kind === "levers" ? l.holders.filter((_, i) => l.pulls[i] > 0) : null,
        botPieces: l.pieces.flatMap((p) => {
          const bot = p.holders.find((h) => isBot(ctx, h));
          return bot && !p.holders.includes(viewerId) ? [{ by: bot, piece: p.piece }] : [];
        }),
      };
    }
    return {
      phase: s.phase,
      theme: THEMES[s.theme],
      endsAt: s.phase === "play" || s.phase === "intro" ? s.endsAt : 0,
      totalMs: s.totalMs,
      startedAt: s.startedAt,
      cur: s.cur,
      count: s.locks.length,
      kinds: s.locks.map((x) => x.kind),
      openedAt: s.openedAt,
      penalties: s.penalties,
      lock,
      mine: l && s.phase === "play" ? l.pieces.filter((p) => p.holders.includes(viewerId)).map((p) => p.piece) : [],
      leftMs: s.leftMs,
      stars: s.phase === "escaped" ? starsFor(s.leftMs, s.totalMs) : 0,
      order: s.ids,
    };
  },

  playerLeft(s, _id, ctx) {
    runClock(s, ctx);
  },

  playerReturned(s, _id, ctx) {
    runClock(s, ctx);
  },
};

export default lockedroom;
