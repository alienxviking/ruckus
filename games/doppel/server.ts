import { shuffle, topScorers, type GameCtx, type GameDef } from "../../shared/game";
import { readSettings } from "../../shared/settings";
import { config } from "./config";
import { PHRASES, alternatives, judge, norm, type Phrase } from "./data";
import {
  AWAY_MS,
  BETWEEN_MS,
  BOOSTS,
  GUESSES,
  HINTS,
  LIMIT_MS,
  READY_MS,
  phrasePoints,
  type BoardRow,
  type DoppelView,
  type MyRun,
  type NoEvent,
  type PhraseResult,
} from "./shared";

export type { DoppelAction, DoppelView, DoppelEvent } from "./shared";

// Doppelword (Ruckus original): everyone gets the same plain phrases ("tasty supper") and
// races to restate each one as a same-meaning pair whose words share a first letter
// ("delicious dinner"). Two guesses a phrase; letter hints and boosts come from a small pool
// shared across the whole game. Most points wins.

interface Run {
  idx: number;
  startedAt: number;
  misses: string[];
  reveal: number;
  hintsLeft: number;
  boostsLeft: number;
  usedHintHere: boolean;
  results: PhraseResult[];
  total: number;
  done: boolean;
  awaySince: number | null;
}

export interface DoppelState {
  phase: "ready" | "play" | "over";
  startsAt: number;
  /** Indexes into PHRASES. */
  phrases: number[];
  ids: string[];
  runs: Record<string, Run>;
}

const GAME = "Doppelword";
const phraseOf = (s: DoppelState, i: number): Phrase => PHRASES[s.phrases[i]];
const nameOf = (ctx: GameCtx, id: string) => ctx.player(id)?.name ?? "Someone";
const maxReveal = (p: Phrase) => Math.min(p.answer[0].length, p.answer[1].length) - 1;

function finishPhrase(s: DoppelState, run: Run, got: string | null, ctx: GameCtx) {
  const p = phraseOf(s, run.idx);
  const now = ctx.now();
  const answer = `${p.answer[0]} ${p.answer[1]}`;
  const creative = !!got && got !== answer;
  const tries = run.misses.length + (got ? 1 : 0);
  const points = phrasePoints(!!got, tries, creative, run.reveal, run.startedAt + LIMIT_MS - now);
  run.results.push({ ok: !!got, clue: p.clue, got, answer, creative, points, alts: alternatives(p, 3), tries });
  run.total += points;
  run.idx += 1;
  run.misses = [];
  run.reveal = 0;
  run.usedHintHere = false;
  if (run.idx >= s.phrases.length) run.done = true;
  else run.startedAt = now + BETWEEN_MS;
}

function live(s: DoppelState, run: Run | undefined, p: unknown, ctx: GameCtx): run is Run {
  return !!run && s.phase === "play" && !run.done && p === run.idx && ctx.now() >= run.startedAt;
}

function maybeEnd(s: DoppelState, ctx: GameCtx): boolean {
  if (s.phase !== "play") return false;
  const now = ctx.now();
  const waiting = s.ids.some((id) => {
    const r = s.runs[id];
    return !r.done && (r.awaySince === null || now - r.awaySince < AWAY_MS);
  });
  if (waiting) return false;
  s.phase = "over";
  const scores: Record<string, number> = {};
  for (const id of s.ids) scores[id] = s.runs[id].total;
  const winners = topScorers(scores);
  const solved = (id: string) => s.runs[id].results.filter((r) => r.ok).length;
  const n = s.phrases.length;
  let headline: string;
  if (s.ids.length === 1) {
    const id = s.ids[0];
    headline = `${nameOf(ctx, id)} twisted ${solved(id)} of ${n} phrases for ${scores[id]} points`;
  } else if (winners.length === 1) {
    headline = `${nameOf(ctx, winners[0])} wins ${GAME} with ${scores[winners[0]]} points (${solved(winners[0])}/${n} twisted)`;
  } else if (winners.length > 1) {
    headline = `${winners.map((id) => nameOf(ctx, id)).join(" & ")} tie at ${GAME} on ${scores[winners[0]]} points`;
  } else {
    headline = `Nobody found a twist this time`;
  }
  ctx.end({ winners, headline, scores });
  return true;
}

function toMyRun(s: DoppelState, r: Run): MyRun {
  const p = phraseOf(s, Math.min(r.idx, s.phrases.length - 1));
  return {
    idx: r.idx,
    clue: p.clue,
    shown: r.done ? ["", ""] : [p.answer[0].slice(0, r.reveal), p.answer[1].slice(0, r.reveal)],
    misses: r.misses,
    guessesLeft: GUESSES - r.misses.length,
    hintsLeft: r.hintsLeft,
    boostsLeft: r.boostsLeft,
    canHint: !r.done && r.reveal === 0 && r.hintsLeft > 0,
    canBoost: !r.done && r.boostsLeft > 0 && r.reveal < maxReveal(p),
    startedAt: r.startedAt,
    endsAt: r.startedAt + LIMIT_MS,
    results: r.results,
    total: r.total,
    done: r.done,
  };
}

// ---------- practice bot ----------

const botPlans = new WeakMap<DoppelState, Map<string, { key: string; at: number }>>();

function botMove(s: DoppelState, botId: string, ctx: GameCtx) {
  const run = s.runs[botId];
  if (!run || s.phase !== "play" || run.done) return null;
  const now = ctx.now();
  if (now < run.startedAt) return null;
  let plans = botPlans.get(s);
  if (!plans) botPlans.set(s, (plans = new Map()));
  const key = `${run.idx}:${run.misses.length}`;
  const plan = plans.get(botId);
  if (!plan || plan.key !== key) {
    plans.set(botId, { key, at: now + 6000 + ctx.random() * 14000 });
    return null;
  }
  if (now < plan.at) return null;
  const p = phraseOf(s, run.idx);
  const tier = p.tier;
  const odds = tier === 1 ? 0.75 : tier === 2 ? 0.55 : 0.4;
  if (ctx.random() < odds) {
    const pool = [`${p.answer[0]} ${p.answer[1]}`, ...alternatives(p, 6)];
    const [a, n] = pool[Math.floor(ctx.random() * pool.length) % pool.length].split(" ");
    return { type: "guess", p: run.idx, a, n };
  }
  if (run.misses.length === 0 || ctx.random() < 0.5) {
    // A plausible wrong guess: right first letter, wrong words.
    const l = p.answer[0][0];
    return { type: "guess", p: run.idx, a: `${l}ood`, n: `${l}uess${run.misses.length}` };
  }
  return { type: "skip", p: run.idx };
}

// ---------- the game ----------

/** How many phrases of each tier to deal, easy first. */
function mix(count: number): [number, number, number] {
  if (count <= 3) return [1, 1, 1];
  if (count <= 5) return [2, 2, 1];
  return [3, 3, 2];
}

export const doppel: GameDef<DoppelState, unknown> = {
  id: "doppel",

  setup(ctx) {
    const set = readSettings(config.settings, ctx.settings);
    const count = Math.max(3, Math.min(8, Number(set.phrases) || 5));
    const recent = Array.isArray(ctx.memory.recent) ? (ctx.memory.recent as number[]) : [];
    const phrases: number[] = [];
    mix(count).forEach((want, t) => {
      const all = PHRASES.map((p, i) => ({ p, i })).filter((x) => x.p.tier === t + 1);
      const fresh = all.filter((x) => !recent.includes(x.i));
      // Unseen phrases first; only when a tier runs dry do older ones come back.
      const pool = [...shuffle(fresh, ctx.random), ...shuffle(all.filter((x) => recent.includes(x.i)), ctx.random)];
      phrases.push(...pool.slice(0, want).map((x) => x.i));
    });
    ctx.memory.recent = [...phrases, ...recent].slice(0, 100);
    const startsAt = ctx.now() + READY_MS;
    const ids = ctx.players.map((p) => p.id);
    const runs: Record<string, Run> = {};
    for (const id of ids) {
      runs[id] = {
        idx: 0,
        startedAt: startsAt,
        misses: [],
        reveal: 0,
        hintsLeft: HINTS,
        boostsLeft: BOOSTS,
        usedHintHere: false,
        results: [],
        total: 0,
        done: false,
        awaySince: ctx.player(id)?.connected === false ? ctx.now() : null,
      };
    }
    return { phase: "ready", startsAt, phrases, ids, runs };
  },

  action(s, playerId, raw, ctx) {
    if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return false;
    const a = raw as Record<string, unknown>;
    const run = s.runs[playerId];
    if (!live(s, run, a.p, ctx)) return false;
    const p = phraseOf(s, run.idx);

    switch (a.type) {
      case "guess": {
        if (typeof a.a !== "string" || typeof a.n !== "string" || a.a.length > 30 || a.n.length > 30) return false;
        const adj = norm(a.a);
        const noun = norm(a.n);
        const guess = `${adj} ${noun}`;
        const no = (why: NoEvent["why"]) => {
          ctx.emit({ t: "no", why, guess } satisfies NoEvent, { to: playerId });
        };
        if (run.misses.includes(guess)) {
          no("repeat");
          return false;
        }
        const v = judge(p, adj, noun);
        if (v === "letters" || v === "clue") {
          no(v);
          return false;
        }
        if (v === "ok") {
          // Show the canonical spelling when it matches the intended twist.
          const main = `${norm(p.answer[0])} ${norm(p.answer[1])}`;
          const nounS = noun.endsWith("s") && main === `${adj} ${noun.slice(0, -1)}`;
          finishPhrase(s, run, main === guess || nounS ? `${p.answer[0]} ${p.answer[1]}` : guess, ctx);
        } else {
          run.misses.push(guess);
          no("wrong");
          if (run.misses.length >= GUESSES) finishPhrase(s, run, null, ctx);
        }
        maybeEnd(s, ctx);
        return true;
      }
      case "hint": {
        if (run.reveal > 0 || run.hintsLeft <= 0) return false;
        run.hintsLeft -= 1;
        run.reveal = 1;
        return true;
      }
      case "boost": {
        if (run.boostsLeft <= 0 || run.reveal >= maxReveal(p)) return false;
        run.boostsLeft -= 1;
        run.reveal += 1;
        return true;
      }
      case "skip": {
        finishPhrase(s, run, null, ctx);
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
      if (!run.done && now >= run.startedAt + LIMIT_MS) {
        finishPhrase(s, run, null, ctx);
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

  view(s, viewerId): DoppelView {
    const board: BoardRow[] = s.ids.map((id) => {
      const r = s.runs[id];
      return { id, total: r.total, idx: r.idx, solved: r.results.filter((x) => x.ok).length, done: r.done };
    });
    const mine = s.runs[viewerId];
    let watch: DoppelView["watch"] = null;
    if (!mine && s.ids.length) {
      const lead = s.ids.slice().sort((a, b) => s.runs[b].total - s.runs[a].total || s.runs[b].idx - s.runs[a].idx)[0];
      watch = { id: lead, run: toMyRun(s, s.runs[lead]) };
    }
    return { phase: s.phase, startsAt: s.startsAt, n: s.phrases.length, board, me: mine ? toMyRun(s, mine) : null, watch };
  },
};

export default doppel;
