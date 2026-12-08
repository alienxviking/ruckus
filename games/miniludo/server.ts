import { shuffle, type GameCtx, type GameDef } from "../../shared/game";
import { readSettings } from "../../shared/settings";
import { config } from "./config";
import {
  ABANDON_MS,
  AUTO_MS,
  AWAY_MS,
  BASE,
  COLUMN_START,
  FLING,
  HOME,
  IDLE_STRIKES,
  LOOP,
  PASS_MS,
  POWERS,
  POWER_TILES,
  SHORTCUTS,
  TRACK_END,
  TURN_MS,
  colorsFor,
  isSafe,
  swapAllowed,
  relOf,
  tokenProgress,
  trackIndex,
  type Captured,
  type LudoAction,
  type LudoEvent,
  type LudoView,
  type Phase,
  type Power,
} from "./shared";

export type { LudoAction, LudoView } from "./shared";

// Mini Ludo: the classic race on a 15x15 cross, cut down to ~15 minutes.
// Two tokens each (four in Classic), a 6 or a 1 brings a token out, a 6 rolls again
// (three 6s in a row and the turn is over), landing on a rival sends them home and
// rolls again. Twists (on by default): shortcut tiles fling a token 6 squares on,
// power tiles hand out Double / Shield / Swap.
//
// A turn is a series of steps (roll, then move) each on its own clock. Timeouts roll
// and move for you (with the bot's judgement); a disconnected or idle player's steps
// auto-play after 2s, so the game never stalls. The first player with every token
// home wins; everyone else is ranked by progress.

export interface LudoState {
  /** Player id per seat. Seats play in order; seat i plays colour colors[i]. */
  seats: string[];
  colors: number[];
  /** Relative position of each token (see shared.ts). */
  tokens: number[][];
  shields: boolean[][];
  powers: (Power | null)[];
  doubleArmed: boolean[];
  tokenCount: number;
  twists: boolean;
  turnMs: number;
  turn: number;
  phase: Phase;
  /** Last die face (0 before the first roll). */
  face: number;
  /** Squares the last roll is worth (face, or face x2 with Double). */
  value: number;
  doubled: boolean;
  /** 6s in a row this turn. */
  sixes: number;
  /** Counts rolls, so clients animate each one once. */
  rollN: number;
  movable: number[];
  /** During "pass": the same seat rolls again afterwards. */
  again: boolean;
  stepStartedAt: number;
  endsAt: number;
  timerMs: number;
  /** When the server makes the pending pass / only move ("pass" and "move" phases). */
  autoAt: number | null;
  strikes: number[];
  seq: number;
  last: LudoEvent | null;
  turns: number;
  rolls: number;
  aloneSince: number | null;
  winner: number | null;
  ending: "home" | "abandoned" | null;
}

const GAME = "Mini Ludo";

const isConnected = (ctx: GameCtx, id: string) => ctx.player(id)?.connected === true;
const nameOf = (ctx: GameCtx, id: string) => ctx.player(id)?.name ?? "Someone";

function isAway(s: LudoState, ctx: GameCtx, seat: number) {
  return !isConnected(ctx, s.seats[seat]) || s.strikes[seat] >= IDLE_STRIKES;
}

export function progressOf(s: LudoState, seat: number) {
  return s.tokens[seat].reduce((sum, pos) => sum + tokenProgress(pos), 0);
}

function event(s: LudoState, e: Omit<LudoEvent, "n">) {
  s.seq += 1;
  s.last = { n: s.seq, ...e };
}

// ---------- rules helpers (pure) ----------

/** Can this token move with this roll? */
export function canMove(pos: number, face: number, value: number): boolean {
  if (pos === BASE) return face === 6 || face === 1;
  if (pos >= HOME) return false;
  return pos + value <= HOME;
}

export function movableTokens(s: LudoState, seat: number): number[] {
  const out: number[] = [];
  s.tokens[seat].forEach((pos, i) => {
    if (canMove(pos, s.face, s.value)) out.push(i);
  });
  return out;
}

/** Track index of a token, or -1 when it isn't on the shared track. */
function idxOf(s: LudoState, seat: number, pos: number) {
  return pos >= 0 && pos <= TRACK_END ? trackIndex(s.colors[seat], pos) : -1;
}

/** Opponent tokens a landing on track index `idx` would capture. */
function victimsAt(s: LudoState, seat: number, idx: number): Captured[] {
  if (idx < 0 || isSafe(idx)) return [];
  const out: Captured[] = [];
  s.seats.forEach((_, o) => {
    if (o === seat) return;
    s.tokens[o].forEach((pos, t) => {
      if (idxOf(s, o, pos) === idx && !s.shields[o][t]) out.push({ seat: o, token: t, from: pos });
    });
  });
  return out;
}

export interface MoveOutcome {
  from: number;
  land: number;
  to: number;
  fling: boolean;
  captured: Captured[];
  powerTile: boolean;
}

/** Where a move ends up and what it does, without changing anything. */
export function previewMove(s: LudoState, seat: number, token: number): MoveOutcome {
  const from = s.tokens[seat][token];
  const land = from === BASE ? 0 : from + s.value;
  const captured = victimsAt(s, seat, idxOf(s, seat, land));
  let to = land;
  let fling = false;
  const landIdx = idxOf(s, seat, land);
  if (s.twists && landIdx >= 0 && SHORTCUTS.includes(landIdx) && land + FLING <= TRACK_END) {
    to = land + FLING;
    fling = true;
    for (const v of victimsAt(s, seat, idxOf(s, seat, to))) {
      if (!captured.some((c) => c.seat === v.seat && c.token === v.token)) captured.push(v);
    }
  }
  const toIdx = idxOf(s, seat, to);
  const powerTile = s.twists && !fling && toIdx >= 0 && POWER_TILES.includes(toIdx);
  return { from, land, to, fling, captured, powerTile };
}

/** Squares from which an opponent could hit track index `idx` with one normal roll. */
function threatsTo(s: LudoState, seat: number, idx: number, ignore?: { seat: number; token: number }): number {
  if (idx < 0 || isSafe(idx)) return 0;
  let n = 0;
  s.seats.forEach((_, o) => {
    if (o === seat) return;
    s.tokens[o].forEach((pos, t) => {
      if (ignore && ignore.seat === o && ignore.token === t) return;
      const oi = idxOf(s, o, pos);
      if (oi < 0) return;
      const d = (idx - oi + LOOP) % LOOP;
      if (d >= 1 && d <= 6 && pos + d <= TRACK_END) n += 1;
    });
  });
  return n;
}

function inDanger(s: LudoState, seat: number, token: number): boolean {
  if (s.shields[seat][token]) return false;
  return threatsTo(s, seat, idxOf(s, seat, s.tokens[seat][token])) > 0;
}

/** Bot / auto-move judgement for one candidate move (higher is better). */
function moveScore(s: LudoState, seat: number, token: number): number {
  const o = previewMove(s, seat, token);
  let score = 0;
  if (o.captured.length) score += 100 + o.captured.reduce((n, c) => n + c.from, 0) / 2;
  if (o.to === HOME) score += 80;
  if (o.from === BASE) score += 35;
  const wasDanger = o.from >= 0 && o.from <= TRACK_END && inDanger(s, seat, token);
  const toIdx = idxOf(s, seat, o.to);
  const captured = o.captured[0];
  const willDanger = toIdx >= 0 && !s.shields[seat][token] && threatsTo(s, seat, toIdx, captured) > 0;
  if (wasDanger && !willDanger) score += 40 + o.from / 3;
  if (willDanger) score -= 30 + o.to / 2;
  if (o.to >= COLUMN_START && o.from <= TRACK_END) score += 20;
  if (toIdx >= 0 && isSafe(toIdx)) score += 10;
  if (o.fling) score += 25;
  if (o.powerTile) score += s.powers[seat] ? 4 : 15;
  score += Math.max(0, o.from) / 10;
  return score;
}

export function bestMove(s: LudoState, seat: number): number {
  let best = s.movable[0] ?? 0;
  let bestScore = -Infinity;
  for (const t of s.movable) {
    const sc = moveScore(s, seat, t);
    if (sc > bestScore) {
      bestScore = sc;
      best = t;
    }
  }
  return best;
}

/** Swap targets: [my token, their seat, their token, my gain in squares]. */
export function swapOptions(s: LudoState, seat: number): [number, number, number, number][] {
  const out: [number, number, number, number][] = [];
  s.tokens[seat].forEach((mine, t) => {
    const myIdx = idxOf(s, seat, mine);
    if (myIdx < 0) return;
    s.seats.forEach((_, o) => {
      if (o === seat) return;
      s.tokens[o].forEach((theirs, u) => {
        const swapIdx = swapCheck(s, seat, t, o, u);
        if (swapIdx === null) return;
        out.push([t, o, u, relOf(s.colors[seat], idxOf(s, o, theirs)) - mine]);
      });
    });
  });
  return out;
}

function swapCheck(s: LudoState, seat: number, t: number, o: number, u: number): [number, number] | null {
  if (o < 0 || o >= s.seats.length) return null;
  return swapAllowed(s.colors, s.tokens, s.shields, seat, t, o, u);
}

// ---------- flow ----------

function setClock(s: LudoState, ctx: GameCtx) {
  const now = ctx.now();
  s.stepStartedAt = now;
  s.timerMs = isAway(s, ctx, s.turn) ? AWAY_MS : s.turnMs;
  s.endsAt = now + s.timerMs;
}

function beginTurn(s: LudoState, ctx: GameCtx, seat: number) {
  s.turn = seat;
  s.sixes = 0;
  s.turns += 1;
  s.shields[seat] = s.shields[seat].map(() => false); // a shield lasts until your next turn
  s.phase = "roll";
  s.movable = [];
  s.autoAt = null;
  s.again = false;
  setClock(s, ctx);
}

function rollAgain(s: LudoState, ctx: GameCtx) {
  s.phase = "roll";
  s.movable = [];
  s.autoAt = null;
  s.again = false;
  setClock(s, ctx);
}

const nextSeat = (s: LudoState) => (s.turn + 1) % s.seats.length;

function roll(s: LudoState, ctx: GameCtx, auto: boolean) {
  const seat = s.turn;
  const face = Math.min(6, 1 + Math.floor(ctx.random() * 6));
  const doubled = s.doubleArmed[seat];
  s.doubleArmed[seat] = false;
  s.face = face;
  s.doubled = doubled;
  s.value = doubled ? face * 2 : face;
  s.rolls += 1;
  s.rollN += 1;
  const six = face === 6 && !doubled;
  s.sixes = six ? s.sixes + 1 : 0;
  const now = ctx.now();
  if (s.sixes >= 3) {
    s.phase = "pass";
    s.again = false;
    s.movable = [];
    s.autoAt = now + PASS_MS;
    event(s, { kind: "triple", seat, face, value: s.value, auto });
    return;
  }
  s.movable = movableTokens(s, seat);
  if (s.movable.length === 0) {
    s.phase = "pass";
    s.again = six;
    s.autoAt = now + PASS_MS;
    event(s, { kind: "roll", seat, face, value: s.value, doubled, none: true, again: six, auto });
    return;
  }
  s.phase = "move";
  const distinct = new Set(s.movable.map((t) => s.tokens[seat][t]));
  s.autoAt = distinct.size === 1 ? now + AUTO_MS : null;
  setClock(s, ctx);
  event(s, { kind: "roll", seat, face, value: s.value, doubled, again: six, auto });
}

function move(s: LudoState, ctx: GameCtx, token: number, auto: boolean) {
  const seat = s.turn;
  const o = previewMove(s, seat, token);
  s.tokens[seat][token] = o.to;
  for (const c of o.captured) {
    s.tokens[c.seat][c.token] = BASE;
    s.shields[c.seat][c.token] = false;
  }
  if (o.to > TRACK_END) s.shields[seat][token] = false; // shields only matter on the track
  let gained: Power | null = null;
  if (o.powerTile) {
    gained = POWERS[Math.min(POWERS.length - 1, Math.floor(ctx.random() * POWERS.length))];
    s.powers[seat] = gained;
  }
  const extra = (s.face === 6 && !s.doubled) || o.captured.length > 0;
  event(s, {
    kind: "move",
    seat,
    token,
    from: o.from,
    land: o.land,
    to: o.to,
    fling: o.fling,
    captured: o.captured,
    gained,
    home: o.to === HOME,
    extra,
    auto,
  });
  if (s.tokens[seat].every((p) => p === HOME)) return finish(s, ctx, seat);
  if (extra) rollAgain(s, ctx);
  else beginTurn(s, ctx, nextSeat(s));
}

function endPass(s: LudoState, ctx: GameCtx) {
  if (s.again) rollAgain(s, ctx);
  else beginTurn(s, ctx, nextSeat(s));
}

function scoreRecord(s: LudoState): Record<string, number> {
  const scores: Record<string, number> = {};
  s.seats.forEach((id, seat) => (scores[id] = progressOf(s, seat)));
  return scores;
}

function settle(s: LudoState, winner: number | null, ending: "home" | "abandoned") {
  s.phase = "over";
  s.winner = winner;
  s.ending = ending;
  s.movable = [];
  s.autoAt = null;
  s.endsAt = 0;
  s.timerMs = 0;
  s.aloneSince = null;
}

function finish(s: LudoState, ctx: GameCtx, seat: number) {
  settle(s, seat, "home");
  const name = nameOf(ctx, s.seats[seat]);
  const all = s.tokenCount === 2 ? "both tokens" : `all ${s.tokenCount} tokens`;
  ctx.end({ winners: [s.seats[seat]], headline: `${name} wins ${GAME}, ${all} home first`, scores: scoreRecord(s) });
}

function abandon(s: LudoState, ctx: GameCtx) {
  const present = s.seats.map((_, i) => i).filter((i) => isConnected(ctx, s.seats[i]));
  const winner = present.length === 1 ? present[0] : null;
  settle(s, winner, "abandoned");
  const headline =
    winner === null ? `${GAME} ended, everyone left` : `${nameOf(ctx, s.seats[winner])} wins ${GAME}, the others left`;
  ctx.end({ winners: winner === null ? [] : [s.seats[winner]], headline, scores: scoreRecord(s) });
}

function updatePresence(s: LudoState, ctx: GameCtx): boolean {
  const need = Math.min(2, s.seats.length);
  const online = s.seats.filter((id) => isConnected(ctx, id)).length;
  if (online < need) {
    if (s.aloneSince !== null) return false;
    s.aloneSince = ctx.now();
    return true;
  }
  if (s.aloneSince === null) return false;
  s.aloneSince = null;
  return true;
}

/** The clock ran out (or the mover is away): roll and move for them. */
function autoStep(s: LudoState, ctx: GameCtx) {
  const seat = s.turn;
  if (isConnected(ctx, s.seats[seat])) s.strikes[seat] = Math.min(9, s.strikes[seat] + 1);
  if (s.phase === "roll") roll(s, ctx, true);
  if (s.phase === "move" && s.turn === seat) move(s, ctx, bestMove(s, seat), true);
}

// ---------- powers ----------

function playPower(s: LudoState, ctx: GameCtx, seat: number, a: Record<string, unknown>): boolean {
  const power = s.powers[seat];
  if (!power || a.power !== power) return false;
  const int = (v: unknown) => (typeof v === "number" && Number.isInteger(v) ? v : -1);
  if (power === "double") {
    s.doubleArmed[seat] = true;
    s.powers[seat] = null;
    event(s, { kind: "power", seat, power });
    return true;
  }
  if (power === "shield") {
    const t = int(a.token);
    const pos = s.tokens[seat][t];
    if (pos === undefined || pos < 0 || pos > TRACK_END) return false;
    s.shields[seat][t] = true;
    s.powers[seat] = null;
    event(s, { kind: "power", seat, power, token: t, target: { seat, token: t } });
    return true;
  }
  const t = int(a.token);
  const o = int(a.seat);
  const u = int(a.other);
  if (t < 0 || o < 0 || u < 0) return false;
  const ok = swapCheck(s, seat, t, o, u);
  if (!ok) return false;
  const [mineIdx, theirIdx] = ok;
  const mineFrom = s.tokens[seat][t];
  s.tokens[seat][t] = relOf(s.colors[seat], theirIdx);
  s.tokens[o][u] = relOf(s.colors[o], mineIdx);
  s.powers[seat] = null;
  event(s, { kind: "power", seat, power, token: t, from: mineFrom, to: s.tokens[seat][t], target: { seat: o, token: u } });
  return true;
}

// ---------- practice bot ----------

/** When each bot may act next (by state), so it "thinks" like a person. */
const botTimers = new WeakMap<LudoState, Map<string, { seq: number; at: number }>>();

/** The power a bot would play now, or null. */
function botPower(s: LudoState, seat: number, random: () => number): LudoAction | null {
  const power = s.powers[seat];
  if (!power) return null;
  const mine = s.tokens[seat];
  if (power === "shield") {
    // Shield the most advanced token in danger.
    let best = -1;
    mine.forEach((pos, t) => {
      if (pos >= 0 && pos <= TRACK_END && inDanger(s, seat, t) && (best < 0 || pos > mine[best])) best = t;
    });
    return best >= 0 && mine[best] >= 6 ? { type: "power", power: "shield", token: best } : null;
  }
  if (power === "swap") {
    const opts = swapOptions(s, seat).filter((o) => o[3] >= 12);
    if (!opts.length) return null;
    const [t, o, u] = opts.reduce((a, b) => (b[3] > a[3] ? b : a));
    return { type: "power", power: "swap", token: t, seat: o, other: u };
  }
  // Double: when behind, or when a capture sits 7-12 squares ahead of a token.
  const onTrack = mine.some((p) => p >= 0 && p < HOME);
  if (!onTrack) return null;
  const me = progressOf(s, seat);
  const lead = Math.max(...s.seats.map((_, o) => (o === seat ? 0 : progressOf(s, o))));
  let reach = false;
  mine.forEach((pos) => {
    const idx = idxOf(s, seat, pos);
    if (idx < 0) return;
    for (let d = 7; d <= 12 && !reach; d++) {
      if (pos + d <= TRACK_END && victimsAt(s, seat, trackIndex(s.colors[seat], pos + d)).length) reach = true;
    }
  });
  return reach || me + 10 < lead || random() < 0.25 ? { type: "power", power: "double" } : null;
}

function botAct(s: LudoState, botId: string, ctx: GameCtx): LudoAction | null {
  if (s.phase === "over" || s.phase === "pass" || s.seats[s.turn] !== botId) return null;
  let timers = botTimers.get(s);
  if (!timers) botTimers.set(s, (timers = new Map()));
  const now = ctx.now();
  const t = timers.get(botId);
  if (!t || t.seq !== s.seq) {
    // A quick follow-up roll right after playing a power.
    const think = s.last?.kind === "power" && s.last.seat === s.turn ? 500 + ctx.random() * 500 : 1000 + ctx.random() * 1500;
    timers.set(botId, { seq: s.seq, at: now + think });
    return null;
  }
  if (now < t.at) return null;
  const seat = s.turn;
  if (s.phase === "roll") return botPower(s, seat, ctx.random) ?? { type: "roll" };
  return { type: "move", token: bestMove(s, seat) };
}

// ---------- the game ----------

export const miniludo: GameDef<LudoState, LudoAction> = {
  id: "miniludo",

  setup(ctx) {
    const set = readSettings(config.settings, ctx.settings);
    const tokenCount = Number(set.tokens) === 4 ? 4 : 2;
    const twists = set.twists !== "off";
    const turnMs = (Number(set.turn) || TURN_MS / 1000) * 1000;
    // Fresh seating every game, not lobby join order.
    const seats = shuffle(
      ctx.players.map((p) => p.id),
      ctx.random,
    ).slice(0, 4);
    const colors = colorsFor(seats.length);
    const now = ctx.now();
    const s: LudoState = {
      seats,
      colors,
      tokens: seats.map(() => Array<number>(tokenCount).fill(BASE)),
      shields: seats.map(() => Array<boolean>(tokenCount).fill(false)),
      powers: seats.map(() => null),
      doubleArmed: seats.map(() => false),
      tokenCount,
      twists,
      turnMs,
      turn: 0,
      phase: "roll",
      face: 0,
      value: 0,
      doubled: false,
      sixes: 0,
      rollN: 0,
      movable: [],
      again: false,
      stepStartedAt: now,
      endsAt: now + turnMs,
      timerMs: turnMs,
      autoAt: null,
      strikes: seats.map(() => 0),
      seq: 0,
      last: null,
      turns: 0,
      rolls: 0,
      aloneSince: null,
      winner: null,
      ending: null,
    };
    if (seats.length) beginTurn(s, ctx, 0);
    event(s, { kind: "start", seat: 0 });
    updatePresence(s, ctx);
    return s;
  },

  action(s, playerId, raw, ctx) {
    if (s.phase === "over") return false;
    const seat = s.seats.indexOf(playerId);
    if (seat < 0 || seat !== s.turn) return false;
    if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return false;
    const a = raw as Record<string, unknown>;
    let ok = false;
    if (a.type === "roll" && s.phase === "roll") {
      s.strikes[seat] = 0;
      roll(s, ctx, false);
      ok = true;
    } else if (a.type === "move" && s.phase === "move") {
      const t = a.token;
      if (typeof t !== "number" || !Number.isInteger(t) || !s.movable.includes(t)) return false;
      s.strikes[seat] = 0;
      move(s, ctx, t, false);
      ok = true;
    } else if (a.type === "power" && s.phase === "roll") {
      ok = playPower(s, ctx, seat, a);
      if (ok && s.strikes[seat] > 0) {
        s.strikes[seat] = 0;
        setClock(s, ctx); // back from idle: full clock again
      }
    }
    return ok;
  },

  tick(s, ctx) {
    if (s.phase === "over") return false;
    let changed = updatePresence(s, ctx);
    const now = ctx.now();
    if (s.aloneSince !== null && now >= s.aloneSince + ABANDON_MS) {
      abandon(s, ctx);
      return true;
    }
    if (s.phase === "pass") {
      if (s.autoAt !== null && now >= s.autoAt) {
        endPass(s, ctx);
        changed = true;
      }
      return changed;
    }
    if (s.phase === "move" && s.autoAt !== null && now >= s.autoAt) {
      move(s, ctx, s.movable[0], true);
      return true;
    }
    if (now >= s.endsAt) {
      autoStep(s, ctx);
      changed = true;
    }
    return changed;
  },
  tickMs: 200,

  view(s, viewerId, ctx): LudoView {
    return {
      seats: s.seats,
      colors: s.colors,
      tokens: s.tokens,
      shields: s.shields,
      powers: s.powers,
      doubleArmed: s.doubleArmed,
      tokenCount: s.tokenCount,
      twists: s.twists,
      turn: s.turn,
      phase: s.phase,
      face: s.face,
      value: s.value,
      doubled: s.doubled,
      sixes: s.sixes,
      rollN: s.rollN,
      movable: s.movable,
      endsAt: s.endsAt,
      timerMs: s.timerMs,
      autoAt: s.autoAt,
      seq: s.seq,
      last: s.last,
      turns: s.turns,
      winner: s.winner,
      ending: s.ending,
      away: s.seats.map((_, i) => s.phase !== "over" && isAway(s, ctx, i)),
      progress: s.seats.map((_, i) => progressOf(s, i)),
      you: s.seats.indexOf(viewerId),
    };
  },

  playerLeft(s, playerId, ctx) {
    if (s.phase === "over") return;
    const seat = s.seats.indexOf(playerId);
    if (seat < 0) return;
    updatePresence(s, ctx);
    // Their steps now auto-play soon instead of making everyone wait.
    if (s.turn === seat && (s.phase === "roll" || s.phase === "move")) {
      const soon = ctx.now() + AWAY_MS;
      if (soon < s.endsAt) {
        s.endsAt = soon;
        s.timerMs = AWAY_MS;
      }
    }
  },

  playerReturned(s, playerId, ctx) {
    if (s.phase === "over") return;
    const seat = s.seats.indexOf(playerId);
    if (seat < 0) return;
    s.strikes[seat] = 0;
    updatePresence(s, ctx);
    if (s.turn === seat && (s.phase === "roll" || s.phase === "move")) {
      const full = s.stepStartedAt + s.turnMs;
      if (full > s.endsAt) {
        s.endsAt = full;
        s.timerMs = s.turnMs;
      }
    }
  },

  bot: botAct,
};

export default miniludo;
