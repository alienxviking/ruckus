import type { GameCtx, GameDef } from "../../shared/game";
import { readSettings } from "../../shared/settings";
import { config } from "./config";
import { WORDS, generateChain, linked } from "./pairs";
import {
  AWAY_MS,
  BETWEEN_MS,
  LENGTHS,
  READY_MS,
  limitFor,
  normalize,
  wordPoints,
  type BoardRow,
  type ChainResult,
  type Level,
  type LinkView,
  type MyRun,
  type NoEvent,
  type Tile,
  type WordResult,
} from "./shared";

export type { LinkAction, LinkView, LinkEvent } from "./shared";

// Link Up (Ruckus original, after the daily "word chain" puzzles).
// Everyone gets the same seeded chains, e.g. FIRE → TRUCK → STOP → SIGN → LANGUAGE → BARRIER,
// where every neighbouring pair is a common phrase. First and last words show; solve the hidden
// ones top to bottom. A wrong guess or a hint shows one more letter and costs 3 of the word's
// 10 points. Most points wins; on a tie the faster player wins.

interface Run {
  idx: number;
  /** Index into the chain of the word being solved (1 .. len-2). */
  pos: number;
  /** Letters showing on that word. */
  shown: number;
  /** Results for the hidden words solved so far on this chain. */
  got: WordResult[];
  startedAt: number;
  results: ChainResult[];
  /** Points over finished chains, and ms used. */
  points: number;
  ms: number;
  done: boolean;
  awaySince: number | null;
}

export interface LinkState {
  phase: "ready" | "play" | "over";
  startsAt: number;
  chains: string[][];
  ids: string[];
  runs: Record<string, Run>;
}

const GAME = "Link Up";
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

function nameOf(ctx: GameCtx, id: string): string {
  return ctx.player(id)?.name ?? "Someone";
}

const hiddenOf = (chain: string[]) => chain.length - 2;
const limitOf = (chain: string[]) => limitFor(hiddenOf(chain));
const runPoints = (r: Run) => r.points + r.got.reduce((t, g) => t + g.pts, 0);

function finishChain(s: LinkState, run: Run, end: ChainResult["end"], ctx: GameCtx) {
  const chain = s.chains[run.idx];
  const now = ctx.now();
  const limit = limitOf(chain);
  const used = Math.max(0, Math.min(limit, now - run.startedAt));
  // Whatever is still hidden is shown, for nothing.
  for (let i = run.got.length + 1; i < chain.length - 1; i++) run.got.push({ w: chain[i], pts: 0, how: "missed", shown: 0 });
  const pts = run.got.reduce((t, g) => t + g.pts, 0);
  run.results.push({ words: chain.slice(), got: run.got, pts, secs: Math.round(used / 1000), end });
  run.points += pts;
  run.ms += used;
  run.idx += 1;
  run.got = [];
  run.pos = 1;
  run.shown = 1;
  if (run.idx >= s.chains.length) run.done = true;
  else run.startedAt = now + BETWEEN_MS;
}

/** The current word is settled (solved or fully revealed): move down the chain. */
function settleWord(s: LinkState, run: Run, res: WordResult, ctx: GameCtx) {
  run.got.push(res);
  run.pos += 1;
  run.shown = 1;
  if (run.pos >= s.chains[run.idx].length - 1) finishChain(s, run, "linked", ctx);
}

/** One more letter shows; with every letter showing the word completes for nothing. */
function reveal(s: LinkState, run: Run, ctx: GameCtx) {
  const w = s.chains[run.idx][run.pos];
  run.shown += 1;
  if (run.shown >= w.length) settleWord(s, run, { w, pts: 0, how: "auto", shown: w.length }, ctx);
}

/** The run can act on chain c right now. */
function live(s: LinkState, run: Run | undefined, c: unknown, ctx: GameCtx): run is Run {
  return !!run && s.phase === "play" && !run.done && c === run.idx && ctx.now() >= run.startedAt;
}

function maybeEnd(s: LinkState, ctx: GameCtx): boolean {
  if (s.phase !== "play") return false;
  const now = ctx.now();
  const waiting = s.ids.some((id) => {
    const r = s.runs[id];
    return !r.done && (r.awaySince === null || now - r.awaySince < AWAY_MS);
  });
  if (waiting) return false;
  s.phase = "over";
  const n = s.chains.length;
  const limitMs = s.chains.reduce((t, c) => t + limitOf(c), 0);
  // Someone who left mid-game keeps what they solved; the rest counts as nothing, full time.
  for (const id of s.ids) {
    const r = s.runs[id];
    if (!r.done) r.ms = limitMs;
  }
  const scores: Record<string, number> = {};
  for (const id of s.ids) scores[id] = runPoints(s.runs[id]);
  // Most points wins; time only breaks a tie.
  const top = Math.max(0, ...Object.values(scores));
  const level = top > 0 ? s.ids.filter((id) => scores[id] === top) : [];
  const fastest = Math.min(...level.map((id) => s.runs[id].ms));
  const winners = level.filter((id) => s.runs[id].ms === fastest);
  let headline: string;
  if (s.ids.length === 1) {
    const id = s.ids[0];
    headline = `${nameOf(ctx, id)} linked ${plural(n, "chain")} for ${plural(scores[id], "point")}`;
  } else if (winners.length === 1) {
    headline = `${nameOf(ctx, winners[0])} wins ${GAME} with ${plural(top, "point")}${level.length > 1 ? " (faster on a tie)" : ""}`;
  } else if (winners.length > 1) {
    headline = `${winners.map((id) => nameOf(ctx, id)).join(" & ")} tie at ${GAME} on ${plural(top, "point")}`;
  } else {
    headline = "Nobody linked a word this time";
  }
  ctx.end({ winners, headline, scores });
  return true;
}

function tilesFor(chain: string[], run: Run): Tile[] {
  return chain.map((w, i): Tile => {
    if (i === 0 || i === chain.length - 1) return { w, len: w.length, shown: w, s: "given", pts: 0 };
    const g = run.got[i - 1];
    if (g) return { w, len: w.length, shown: w, s: g.how === "solved" ? "solved" : "auto", pts: g.pts };
    if (i === run.pos) return { w: null, len: w.length, shown: w.slice(0, run.shown), s: "active", pts: 0 };
    return { w: null, len: w.length, shown: w[0], s: "locked", pts: 0 };
  });
}

function toMyRun(s: LinkState, r: Run): MyRun {
  const chain = s.chains[Math.min(r.idx, s.chains.length - 1)];
  const limit = limitOf(chain);
  return {
    idx: r.idx,
    pos: r.pos,
    tiles: r.done ? [] : tilesFor(chain, r),
    startedAt: r.startedAt,
    endsAt: r.startedAt + limit,
    limit,
    results: r.results,
    points: runPoints(r),
    done: r.done,
  };
}

// ---------- practice bot ----------

interface BotPlan {
  key: string;
  at: number;
  wrong: boolean;
  hint: boolean;
}
const botPlans = new WeakMap<LinkState, Map<string, BotPlan>>();

/** A wrong guess a person might make: a real word of the same length matching the letters showing. */
function decoy(target: string, prefix: string, ctx: GameCtx): string | null {
  const pool = WORDS.filter((w) => w.length === target.length && w.startsWith(prefix) && w !== target);
  if (pool.length) return pool[Math.floor(ctx.random() * pool.length) % pool.length];
  // No real word fits: a muddled spelling, like a person mistyping.
  const muddled = prefix + [...target.slice(prefix.length)].reverse().join("");
  return muddled !== target ? muddled : null;
}

/** Thinks 5–14 s per word, sometimes guesses wrong first or takes a hint, then gets it. */
function botMove(s: LinkState, botId: string, ctx: GameCtx) {
  const run = s.runs[botId];
  if (!run || s.phase !== "play" || run.done) return null;
  const now = ctx.now();
  if (now < run.startedAt) return null;
  let plans = botPlans.get(s);
  if (!plans) botPlans.set(s, (plans = new Map()));
  const key = `${run.idx}:${run.pos}`;
  let plan = plans.get(botId);
  if (!plan || plan.key !== key) {
    plan = { key, at: now + 5_000 + ctx.random() * 9_000, wrong: ctx.random() < 0.25, hint: ctx.random() < 0.12 };
    plans.set(botId, plan);
    return null;
  }
  if (now < plan.at) return null;
  const chain = s.chains[run.idx];
  const target = chain[run.pos];
  const c = run.idx;
  const p = run.pos;
  if (plan.hint) {
    plan.hint = false;
    plan.at = now + 2_000 + ctx.random() * 3_000;
    return { type: "hint", c, p };
  }
  if (plan.wrong) {
    plan.wrong = false;
    plan.at = now + 2_500 + ctx.random() * 4_000;
    const w = decoy(target, target.slice(0, run.shown), ctx);
    if (w) return { type: "guess", c, p, w };
  }
  return { type: "guess", c, p, w: target };
}

/** How many words from earlier games in the room to steer away from. */
const RECENT_WORDS = 120;

// ---------- the game ----------

export const linkup: GameDef<LinkState, unknown> = {
  id: "linkup",

  setup(ctx) {
    const set = readSettings(config.settings, ctx.settings);
    const level = (["easy", "normal", "hard"].includes(String(set.level)) ? set.level : "normal") as Level;
    const count = Number(set.chains) === 5 ? 5 : 3;
    // Words from this room's last few games are skipped too, as long as a full-length chain
    // can still be made without them.
    const recent = Array.isArray(ctx.memory.recent) ? (ctx.memory.recent as unknown[]).filter((w): w is string => typeof w === "string") : [];
    const avoid = new Set<string>();
    const chains: string[][] = [];
    for (let i = 0; i < count; i++) {
      let chain = generateChain(ctx.random, LENGTHS[level], new Set([...avoid, ...recent]));
      if (chain.length < LENGTHS[level]) chain = generateChain(ctx.random, LENGTHS[level], avoid);
      for (const w of chain) avoid.add(w);
      chains.push(chain);
    }
    ctx.memory.recent = [...recent.filter((w) => !avoid.has(w)), ...avoid].slice(-RECENT_WORDS);
    const startsAt = ctx.now() + READY_MS;
    const ids = ctx.players.map((p) => p.id);
    const runs: Record<string, Run> = {};
    for (const id of ids) {
      runs[id] = {
        idx: 0,
        pos: 1,
        shown: 1,
        got: [],
        startedAt: startsAt,
        results: [],
        points: 0,
        ms: 0,
        done: false,
        awaySince: ctx.player(id)?.connected === false ? ctx.now() : null,
      };
    }
    return { phase: "ready", startsAt, chains, ids, runs };
  },

  action(s, playerId, raw, ctx) {
    if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return false;
    const a = raw as Record<string, unknown>;
    const run = s.runs[playerId];
    if (a.type === "next") {
      // Skip the rest of the between-chains pause.
      if (!run || s.phase !== "play" || run.done || a.c !== run.idx || run.results.length === 0) return false;
      if (ctx.now() >= run.startedAt) return false;
      run.startedAt = ctx.now();
      return true;
    }
    if (!live(s, run, a.c, ctx)) return false;
    const chain = s.chains[run.idx];

    switch (a.type) {
      case "guess": {
        if (a.p !== run.pos || typeof a.w !== "string" || a.w.length > 40) return false;
        const target = chain[run.pos];
        const w = normalize(a.w);
        // Must fit the tile: right length, starting with the letters already showing.
        if (w.length !== target.length || !w.startsWith(target.slice(0, run.shown))) return false;
        // The answer, or anything else that links both neighbours.
        if (w === target || (linked(chain[run.pos - 1], w) && linked(w, chain[run.pos + 1]))) {
          settleWord(s, run, { w: target, pts: wordPoints(run.shown), how: "solved", shown: run.shown }, ctx);
        } else {
          ctx.emit({ t: "no", c: run.idx, p: run.pos, w } satisfies NoEvent, { to: playerId });
          reveal(s, run, ctx);
        }
        maybeEnd(s, ctx);
        return true;
      }
      case "hint": {
        if (a.p !== run.pos) return false;
        reveal(s, run, ctx);
        maybeEnd(s, ctx);
        return true;
      }
      case "giveup": {
        finishChain(s, run, "gaveup", ctx);
        maybeEnd(s, ctx);
        return true;
      }
    }
    return false;
  },

  tick(s, ctx) {
    if (s.phase === "over") return false;
    const now = ctx.now();
    let changed = false;
    if (s.phase === "ready") {
      if (now < s.startsAt) return false;
      s.phase = "play";
      changed = true;
    }
    for (const id of s.ids) {
      const run = s.runs[id];
      if (run.done) continue;
      if (now >= run.startedAt + limitOf(s.chains[run.idx])) {
        finishChain(s, run, "time", ctx);
        changed = true;
      }
    }
    return maybeEnd(s, ctx) || changed;
  },
  tickMs: 250,

  playerLeft(s, playerId, ctx) {
    const run = s.runs[playerId];
    if (run && run.awaySince === null) run.awaySince = ctx.now();
  },

  playerReturned(s, playerId) {
    const run = s.runs[playerId];
    if (run) run.awaySince = null;
  },

  bot(s, botId, ctx) {
    return botMove(s, botId, ctx);
  },

  view(s, viewerId): LinkView {
    const board: BoardRow[] = s.ids.map((id) => {
      const r = s.runs[id];
      const chain = s.chains[Math.min(r.idx, s.chains.length - 1)];
      return {
        id,
        points: runPoints(r),
        idx: r.idx,
        solved: r.done ? 0 : r.got.length,
        hidden: hiddenOf(chain),
        linked: r.results.reduce((t, c) => t + c.got.filter((g) => g.how === "solved").length, 0) + r.got.filter((g) => g.how === "solved").length,
        secs: Math.round(r.ms / 1000),
        done: r.done,
      };
    });
    const mine = s.runs[viewerId];
    let watch: LinkView["watch"] = null;
    if (!mine && s.ids.length) {
      // Spectators follow whoever leads: most points, then furthest along.
      const lead = s.ids
        .slice()
        .sort((a, b) => runPoints(s.runs[b]) - runPoints(s.runs[a]) || s.runs[b].idx - s.runs[a].idx || s.runs[b].pos - s.runs[a].pos)[0];
      watch = { id: lead, run: toMyRun(s, s.runs[lead]) };
    }
    return {
      phase: s.phase,
      startsAt: s.startsAt,
      n: s.chains.length,
      len: s.chains[0]?.length ?? 0,
      board,
      me: mine ? toMyRun(s, mine) : null,
      watch,
    };
  },
};

export default linkup;
