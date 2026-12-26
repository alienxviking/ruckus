import { topScorers, type GameCtx, type GameDef } from "../../shared/game";
import { readSettings } from "../../shared/settings";
import { config } from "./config";
import { makeRack, pickRacks, type Rack } from "./dict";
import {
  AWAY_MS,
  BETWEEN_MS,
  MIN_LEN,
  RACK_LEN,
  READY_MS,
  rackProblem,
  wordPoints,
  type MyRush,
  type NoEvent,
  type OkEvent,
  type RackReveal,
  type RushEvent,
  type RushRow,
  type RushView,
} from "./shared";

export type { RushAction, RushView, AnagramEvent } from "./shared";

// Anagram Rush (a Ruckus original). Seven tiles from one common word; make words of 3+
// letters, each tile once per word. Short rounds, same racks for everyone, the board shows
// counts and points but never words. When a rack ends, a word exactly one player found
// scores double for them (2+ players), and everyone sees who found what.

interface Seat {
  /** Words found, per rack. */
  found: string[][];
  /** Points from the words themselves, per rack. */
  base: number[];
  /** Extra points from doubled (unique) words, per rack; set when the rack ends. */
  bonus: number[];
  finished: boolean;
  awaySince: number | null;
}

export interface RushState {
  phase: "ready" | "play" | "between" | "over";
  round: number;
  racks: Rack[];
  roundMs: number;
  /** Current rack's clock (or, between racks, when the next one starts). */
  startsAt: number;
  endsAt: number;
  ids: string[];
  seats: Record<string, Seat>;
}

const GAME = "Anagram Rush";
const RECENT_MAX = 300;
const MISSED_MAX = 12;

function nameOf(ctx: GameCtx, id: string): string {
  return ctx.player(id)?.name ?? "Someone";
}

const sum = (a: number[]) => a.reduce((t, x) => t + x, 0);
const roundPts = (seat: Seat, r: number) => seat.base[r] + seat.bonus[r];
const totalPts = (seat: Seat) => sum(seat.base) + sum(seat.bonus);

/** How many players found each word on rack `r`. */
function finders(s: RushState, r: number): Map<string, number> {
  const m = new Map<string, number>();
  for (const id of s.ids) for (const w of s.seats[id].found[r]) m.set(w, (m.get(w) ?? 0) + 1);
  return m;
}

/** With 2+ players, words only one player found score double. */
function settleDoubles(s: RushState) {
  const r = s.round;
  if (s.ids.length < 2) return;
  const by = finders(s, r);
  for (const id of s.ids) {
    const seat = s.seats[id];
    seat.bonus[r] = sum(seat.found[r].filter((w) => by.get(w) === 1).map(wordPoints));
  }
}

function endRound(s: RushState, ctx: GameCtx) {
  const now = ctx.now();
  settleDoubles(s);
  if (s.round + 1 >= s.racks.length) {
    s.phase = "over";
    s.endsAt = now;
    const scores: Record<string, number> = {};
    const words = (id: string) => sum(s.seats[id].found.map((f) => f.length));
    for (const id of s.ids) scores[id] = totalPts(s.seats[id]);
    const winners = topScorers(scores);
    let headline: string;
    if (s.ids.length === 1) {
      const id = s.ids[0];
      headline = words(id)
        ? `${nameOf(ctx, id)} found ${words(id)} word${words(id) === 1 ? "" : "s"} for ${scores[id]} points`
        : `${nameOf(ctx, id)} didn't find a word this time`;
    } else if (winners.length === 1) {
      headline = `${nameOf(ctx, winners[0])} wins ${GAME} with ${scores[winners[0]]} points (${words(winners[0])} words)`;
    } else if (winners.length > 1) {
      headline = `${winners.map((id) => nameOf(ctx, id)).join(" & ")} tie at ${GAME} on ${scores[winners[0]]} points`;
    } else {
      headline = "Nobody found a word this time";
    }
    ctx.end({ winners, headline, scores });
    return;
  }
  s.phase = "between";
  s.startsAt = now + BETWEEN_MS;
  s.endsAt = s.startsAt + s.roundMs;
}

/** Everyone still here (bots aside) has pressed "I'm done". */
function allFinished(s: RushState, ctx: GameCtx): boolean {
  const now = ctx.now();
  const blocking = s.ids.filter((id) => {
    const seat = s.seats[id];
    if (ctx.player(id)?.bot) return false;
    return seat.awaySince === null || now - seat.awaySince < AWAY_MS;
  });
  return blocking.length > 0 && blocking.every((id) => s.seats[id].finished);
}

function reveal(s: RushState): RackReveal {
  const r = s.round;
  const rack = s.racks[r];
  const by = finders(s, r);
  const doubled = s.ids.length >= 2;
  const rows = s.ids
    .map((id) => {
      const seat = s.seats[id];
      return {
        id,
        words: seat.found[r]
          .slice()
          .sort((a, b) => b.length - a.length || a.localeCompare(b))
          .map((w) => {
            const unique = doubled && by.get(w) === 1;
            return { w, pts: wordPoints(w) * (unique ? 2 : 1), unique };
          }),
        pts: roundPts(seat, r),
        bonus: seat.bonus[r],
      };
    })
    .sort((a, b) => b.pts - a.pts);
  const sevens = rack.answers.filter((w) => w.length === RACK_LEN);
  const gotRush = sevens.some((w) => by.has(w));
  return {
    rows,
    missed: rack.answers
      .slice(0, rack.common)
      .filter((w) => w.length < RACK_LEN && !by.has(w))
      .slice(0, MISSED_MAX),
    rushMissed: gotRush ? [] : [rack.word, ...sevens.filter((w) => w !== rack.word && rack.answers.indexOf(w) < rack.common)],
    doubled,
    count: rack.answers.length,
  };
}

// ---------- practice bot ----------

const botPlans = new WeakMap<RushState, Map<string, { key: string; at: number }>>();

/**
 * A human-paced word finder: a few seconds to get going, then a word every 3.5-8 seconds
 * (slowing as the easy ones run out), leaning towards the commonest, shortest words.
 */
function botMove(s: RushState, botId: string, ctx: GameCtx) {
  const seat = s.seats[botId];
  if (!seat || s.phase !== "play") return null;
  const now = ctx.now();
  if (now < s.startsAt) return null;
  let plans = botPlans.get(s);
  if (!plans) botPlans.set(s, (plans = new Map()));
  const found = seat.found[s.round];
  const key = `${s.round}:${found.length}`;
  const plan = plans.get(botId);
  if (!plan || plan.key !== key) {
    const first = found.length === 0 ? 2500 : 0;
    plans.set(botId, { key, at: now + first + (3500 + ctx.random() * 4500) * (1 + found.length / 12) });
    return null;
  }
  if (now < plan.at) return null;
  plan.at = now + 3000;
  const rack = s.racks[s.round];
  // Mostly common words; now and then a rarer one.
  const pool = ctx.random() < 0.85 ? rack.answers.slice(0, rack.common) : rack.answers;
  const left = pool.filter((w) => !found.includes(w));
  if (!left.length) return null;
  const r = ctx.random();
  return { type: "word", r: s.round, w: left[Math.min(left.length - 1, Math.floor(r * r * left.length))] };
}

// ---------- the game ----------

export const anagram: GameDef<RushState, unknown> = {
  id: "anagram",

  setup(ctx) {
    const set = readSettings(config.settings, ctx.settings);
    const rounds = [3, 5].includes(Number(set.rounds)) ? Number(set.rounds) : 3;
    const roundMs = [45, 60, 90].includes(Number(set.time)) ? Number(set.time) * 1000 : 60_000;
    const mem = ctx.memory as { recent?: unknown };
    const recent = Array.isArray(mem.recent) ? (mem.recent.filter((x) => typeof x === "number") as number[]) : [];
    const ids = pickRacks(rounds, ctx.random, new Set(recent));
    mem.recent = [...recent, ...ids].slice(-RECENT_MAX);
    const racks = ids.map((id) => makeRack(id, ctx.random));
    const startsAt = ctx.now() + READY_MS;
    const players = ctx.players.map((p) => p.id);
    const seats: Record<string, Seat> = {};
    for (const id of players) {
      seats[id] = {
        found: racks.map(() => []),
        base: racks.map(() => 0),
        bonus: racks.map(() => 0),
        finished: false,
        awaySince: ctx.player(id)?.connected === false ? ctx.now() : null,
      };
    }
    return { phase: "ready", round: 0, racks, roundMs, startsAt, endsAt: startsAt + roundMs, ids: players, seats };
  },

  action(s, playerId, raw, ctx) {
    if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return false;
    const a = raw as Record<string, unknown>;
    const seat = s.seats[playerId];
    if (!seat || s.phase !== "play" || a.r !== s.round || ctx.now() < s.startsAt) return false;
    const rack = s.racks[s.round];

    if (a.type === "word") {
      if (typeof a.w !== "string" || a.w.length > 40) return false;
      if (seat.finished) return false;
      const w = a.w.toLowerCase().trim();
      const no = (why: NoEvent["why"]) => {
        ctx.emit({ t: "no", w: w.slice(0, RACK_LEN + 3), why } satisfies NoEvent, { to: playerId });
        return false;
      };
      if (!/^[a-z]+$/.test(w)) return no("letters");
      const problem = rackProblem(w, rack.word);
      if (problem) return no(problem);
      if (w.length < MIN_LEN) return no("short");
      const found = seat.found[s.round];
      if (found.includes(w)) return no("dup");
      if (!rack.answers.includes(w)) return no("word");
      const pts = wordPoints(w);
      found.push(w);
      seat.base[s.round] += pts;
      const rush = w.length === RACK_LEN;
      ctx.emit({ t: "ok", w, pts, rush } satisfies OkEvent, { to: playerId });
      if (rush) ctx.emit({ t: "rush", id: playerId } satisfies RushEvent, { except: playerId });
      return true;
    }
    if (a.type === "finish") {
      if (seat.finished) return false;
      seat.finished = true;
      if (allFinished(s, ctx)) endRound(s, ctx);
      return true;
    }
    return false;
  },

  tick(s, ctx) {
    const now = ctx.now();
    if (s.phase === "ready" || s.phase === "between") {
      if (now < s.startsAt) return false;
      if (s.phase === "between") {
        s.round += 1;
        for (const id of s.ids) s.seats[id].finished = false;
      }
      s.phase = "play";
      return true;
    }
    if (s.phase === "play" && (now >= s.endsAt || allFinished(s, ctx))) {
      endRound(s, ctx);
      return true;
    }
    return false;
  },
  tickMs: 250,

  playerLeft(s, playerId, ctx) {
    const seat = s.seats[playerId];
    if (seat && seat.awaySince === null) seat.awaySince = ctx.now();
  },

  playerReturned(s, playerId) {
    const seat = s.seats[playerId];
    if (seat) seat.awaySince = null;
  },

  bot(s, botId, ctx) {
    return botMove(s, botId, ctx);
  },

  view(s, viewerId): RushView {
    const rack = s.racks[s.round];
    const r = s.round;
    const ended = s.phase === "between" || s.phase === "over";
    const board: RushRow[] = s.ids.map((id) => {
      const seat = s.seats[id];
      return {
        id,
        words: seat.found[r].length,
        pts: roundPts(seat, r),
        total: totalPts(seat),
        finished: seat.finished,
        rush: seat.found[r].some((w) => w.length === RACK_LEN),
      };
    });
    const seat = s.seats[viewerId];
    const me: MyRush | null = seat
      ? {
          found: seat.found[r],
          pts: roundPts(seat, r),
          total: totalPts(seat),
          finished: seat.finished,
          history: s.racks
            .slice(0, ended ? r + 1 : r)
            .map((_, i) => ({ words: seat.found[i].length, pts: roundPts(seat, i) })),
        }
      : null;
    return {
      phase: s.phase,
      round: r,
      rounds: s.racks.length,
      startsAt: s.startsAt,
      endsAt: s.endsAt,
      roundMs: s.roundMs,
      letters: rack.letters,
      count: rack.answers.length,
      me,
      board,
      reveal: ended ? reveal(s) : null,
    };
  },
};

export default anagram;
