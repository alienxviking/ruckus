import type { GameCtx, GameDef } from "../../shared/game";
import { shuffle, topScorers } from "../../shared/game";
import { readSettings } from "../../shared/settings";
import { config } from "./config";
import { QUESTIONS } from "./data";
import {
  POINTS,
  READY_MS,
  REVEAL_MS,
  SETTLE_MS,
  accuracy,
  distance,
  isBullseye,
  parseGuess,
  type ClosestAction,
  type ClosestView,
  type Kind,
  type Phase,
  type RoundResult,
} from "./shared";

// Closest Guess: a number question, everyone types a guess at once, closest wins the round.
// Phases: ready (question number) → guess (timer; closes early once everyone connected has
// locked in) → reveal → next question or final. Guesses are secret until the reveal.

/** How many recently asked questions the room remembers, so the next game doesn't repeat them. */
export const RECENT = 80;

export interface ClosestState {
  ids: string[];
  phase: Phase;
  round: number;
  /** Indexes into QUESTIONS for this game, in order. */
  qs: number[];
  endsAt: number;
  phaseMs: number;
  guessMs: number;
  guesses: (number | null)[];
  scores: number[];
  results: RoundResult[];
}

const kindOf = (qi: number): Kind => QUESTIONS[qi]?.kind ?? "num";

function pickQuestions(n: number, ctx: GameCtx): number[] {
  const raw = Array.isArray(ctx.memory.recent) ? (ctx.memory.recent as unknown[]) : [];
  const recent = raw.filter((x): x is number => Number.isInteger(x) && (x as number) >= 0 && (x as number) < QUESTIONS.length);
  const all = QUESTIONS.map((_, i) => i);
  const fresh = shuffle(
    all.filter((i) => !recent.includes(i)),
    ctx.random,
  );
  // Not enough fresh ones: top up with the longest-ago asked.
  const picked = fresh.slice(0, n);
  for (const i of recent) if (picked.length < n && !picked.includes(i)) picked.push(i);
  // Mix years and numbers: no more than two year questions in a row.
  for (let i = 2; i < picked.length; i++) {
    if (kindOf(picked[i]) === "year" && kindOf(picked[i - 1]) === "year" && kindOf(picked[i - 2]) === "year") {
      const j = picked.findIndex((q, k) => k > i && kindOf(q) !== "year");
      if (j > 0) [picked[i], picked[j]] = [picked[j], picked[i]];
    }
  }
  ctx.memory.recent = [...recent.filter((i) => !picked.includes(i)), ...picked].slice(-RECENT);
  return picked;
}

function startReady(s: ClosestState, ctx: GameCtx) {
  s.phase = "ready";
  s.phaseMs = READY_MS;
  s.endsAt = ctx.now() + READY_MS;
  s.guesses = s.ids.map(() => null);
}

function startGuess(s: ClosestState, ctx: GameCtx) {
  s.phase = "guess";
  s.phaseMs = s.guessMs;
  s.endsAt = ctx.now() + s.guessMs;
}

const isHere = (ctx: GameCtx, id: string) => ctx.player(id)?.connected !== false;

/** Once everyone connected has locked in, close the question shortly. */
function maybeSettle(s: ClosestState, ctx: GameCtx): boolean {
  if (s.phase !== "guess") return false;
  const waiting = s.ids.some((id, i) => s.guesses[i] === null && isHere(ctx, id));
  const anyone = s.guesses.some((g) => g !== null);
  if (waiting || !anyone) return false;
  const at = ctx.now() + SETTLE_MS;
  if (s.endsAt <= at) return false;
  s.endsAt = at;
  return true;
}

function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const a = xs.slice().sort((x, y) => x - y);
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}

function reveal(s: ClosestState, ctx: GameCtx) {
  const qi = s.qs[s.round];
  const Q = QUESTIONS[qi];
  const kind = kindOf(qi);
  const dist = s.guesses.map((g) => (g === null ? Infinity : distance(g, Q.a, kind)));
  const best = Math.min(...dist);
  const contest = s.ids.length >= 2 && Number.isFinite(best);
  const guesses = s.ids.map((id, i) => {
    const value = s.guesses[i];
    if (value === null) return { id, value, points: 0, closest: false, bullseye: false };
    const closest = contest && dist[i] === best;
    const bullseye = isBullseye(value, Q.a, kind);
    const points = accuracy(value, Q.a, kind) + (closest ? POINTS.closest : 0) + (bullseye ? POINTS.bullseye : 0);
    s.scores[i] += points;
    return { id, value, points, closest, bullseye };
  });
  guesses.sort((a, b) => dist[s.ids.indexOf(a.id)] - dist[s.ids.indexOf(b.id)]);
  s.results.push({
    round: s.round + 1,
    q: Q.q,
    a: Q.a,
    unit: Q.unit,
    kind,
    guesses,
    median: median(s.guesses.filter((g): g is number => g !== null)),
  });
  s.phase = "reveal";
  s.phaseMs = REVEAL_MS;
  s.endsAt = ctx.now() + REVEAL_MS;
}

function finish(s: ClosestState, ctx: GameCtx) {
  s.phase = "final";
  s.endsAt = 0;
  s.phaseMs = 0;
  const scores = Object.fromEntries(s.ids.map((id, i) => [id, s.scores[i]]));
  const winners = topScorers(scores);
  const name = (id: string) => ctx.player(id)?.name ?? "Someone";
  const top = winners.length ? scores[winners[0]] : 0;
  let headline: string;
  if (!winners.length) headline = "Nobody scored. The numbers win this time!";
  else if (winners.length === 1) headline = `${name(winners[0])} wins Closest Guess with ${top} points`;
  else headline = `${winners.map(name).join(" & ")} tie at ${top} points`;
  ctx.end({ winners, headline, scores });
}

// ── Bots ────────────────────────────────────────────────────────────────
const botAt = new WeakMap<ClosestState, Map<string, number>>();

function gauss(r: () => number): number {
  const u = Math.max(1e-9, r());
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r());
}

/** Round to 2 significant figures, like a person would ("about 1,50,000"). */
function roughly(n: number): number {
  if (n <= 0) return 0;
  const p = Math.pow(10, Math.floor(Math.log10(n)) - 1);
  return Math.round(n / p) * p;
}

function botGuess(qi: number, r: () => number): string {
  const Q = QUESTIONS[qi];
  if (kindOf(qi) === "year") return String(Math.round(Q.a + gauss(r) * 9));
  const v = roughly(Q.a * Math.exp(gauss(r) * 0.45));
  return String(Math.max(Q.a < 10 ? 1 : 0, Number(v.toPrecision(3))));
}

export const closest: GameDef<ClosestState, ClosestAction> = {
  id: "closest",

  setup(ctx) {
    const settings = readSettings(config.settings, ctx.settings);
    const ids = ctx.players.map((p) => p.id);
    const n = Math.max(1, Math.min(QUESTIONS.length, Number(settings.rounds) || 8));
    const s: ClosestState = {
      ids,
      phase: "ready",
      round: 0,
      qs: pickQuestions(n, ctx),
      endsAt: 0,
      phaseMs: 0,
      guessMs: (Number(settings.time) || 30) * 1000,
      guesses: ids.map(() => null),
      scores: ids.map(() => 0),
      results: [],
    };
    startReady(s, ctx);
    return s;
  },

  action(s, playerId, action, ctx) {
    const seat = s.ids.indexOf(playerId);
    if (seat < 0 || s.phase !== "guess" || s.guesses[seat] !== null) return false;
    if (!action || typeof action !== "object" || (action as { type?: unknown }).type !== "guess") return false;
    const text = (action as { text?: unknown }).text;
    if (typeof text !== "string") return false;
    const v = parseGuess(text);
    if (v === null) return false;
    s.guesses[seat] = kindOf(s.qs[s.round]) === "year" ? Math.round(v) : v;
    maybeSettle(s, ctx);
    return true;
  },

  tick(s, ctx) {
    if (s.phase === "final") return false;
    if (s.phase === "guess" && maybeSettle(s, ctx)) return true;
    if (ctx.now() < s.endsAt) return false;
    if (s.phase === "ready") startGuess(s, ctx);
    else if (s.phase === "guess") reveal(s, ctx);
    else if (s.round + 1 >= s.qs.length) finish(s, ctx);
    else {
      s.round += 1;
      startReady(s, ctx);
    }
    return true;
  },
  tickMs: 250,

  bot(s, botId, ctx) {
    const seat = s.ids.indexOf(botId);
    if (seat < 0 || s.phase !== "guess" || s.guesses[seat] !== null) return null;
    let plans = botAt.get(s);
    if (!plans) botAt.set(s, (plans = new Map()));
    const key = `${botId}:${s.round}`;
    let at = plans.get(key);
    if (at === undefined) {
      at = ctx.now() + Math.min(s.guessMs - 2_000, 3_000 + ctx.random() * 12_000);
      plans.set(key, at);
    }
    if (ctx.now() < at) return null;
    return { type: "guess", text: botGuess(s.qs[s.round], ctx.random) };
  },

  view(s, viewerId): ClosestView {
    const seat = s.ids.indexOf(viewerId);
    const qi = s.qs[s.round];
    const Q = QUESTIONS[qi];
    const asking = s.phase === "guess" || s.phase === "reveal";
    return {
      phase: s.phase,
      round: s.round + 1,
      rounds: s.qs.length,
      endsAt: s.endsAt,
      phaseMs: s.phaseMs,
      question: asking && Q ? { q: Q.q, unit: Q.unit, kind: kindOf(qi) } : null,
      order: s.ids,
      locked: s.phase === "guess" ? s.ids.filter((_, i) => s.guesses[i] !== null) : [],
      mine: seat >= 0 && s.phase === "guess" ? s.guesses[seat] : null,
      scores: Object.fromEntries(s.ids.map((id, i) => [id, s.scores[i]])),
      results: s.phase === "reveal" ? s.results.slice(-1) : s.phase === "final" ? s.results : [],
    };
  },

  playerLeft(s, _id, ctx) {
    maybeSettle(s, ctx);
  },
};

export default closest;
