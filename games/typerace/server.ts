import type { GameCtx, GameDef } from "../../shared/game";
import { shuffle, topScorers } from "../../shared/game";
import { readSettings } from "../../shared/settings";
import { config } from "./config";
import { FILMY, TWISTERS, WORDS } from "./data";
import {
  COUNT_MS,
  MAX_CPS,
  PASSAGE_CAP_MS,
  RESULTS_MS,
  SETTLE_MS,
  accuracyPct,
  placePoints,
  seconds,
  wpm,
  type Phase,
  type ProgressEvent,
  type RaceKind,
  type RaceResult,
  type RaceRow,
  type TypeRaceAction,
  type TypeRaceView,
} from "./shared";

// Type Race: everyone types the same text at once, progress streams live to the room.
// Phases per round: count (3-2-1) → race → results; after the last round, final.
// Typing is checked on the client (it has to feel instant); the server keeps each racer's
// correct-character count, refuses impossible speeds, and times passage finishes itself.

export const MIX: RaceKind[] = ["filmy", "t30", "twister", "t15", "filmy"];
/** Recently used passage lines the room remembers (per kind). */
export const RECENT = 16;
const SPRINT_WORDS = 260;

export interface TypeRaceState {
  ids: string[];
  phase: Phase;
  round: number;
  plan: RaceKind[];
  text: string;
  startAt: number;
  endsAt: number;
  phaseMs: number;
  pos: number[];
  keys: number[];
  errs: number[];
  /** Server time each racer finished a passage (null = not yet). */
  doneAt: (number | null)[];
  scores: number[];
  results: RaceResult[];
}

const isHere = (ctx: GameCtx, id: string) => ctx.player(id)?.connected !== false;

function recentOf(ctx: GameCtx, key: string, n: number): number[] {
  const raw = ctx.memory[key];
  return Array.isArray(raw) ? raw.filter((x): x is number => Number.isInteger(x) && x >= 0 && x < n) : [];
}

/** Lines joined until the passage is long enough, avoiding ones the room saw lately. */
function passage(lines: string[], key: string, minLen: number, ctx: GameCtx): string {
  const recent = recentOf(ctx, key, lines.length);
  const order = [...shuffle(lines.map((_, i) => i).filter((i) => !recent.includes(i)), ctx.random), ...recent];
  const used: number[] = [];
  let len = 0;
  for (const i of order) {
    if (len > minLen) break; // len counts a joining space after each line
    used.push(i);
    len += lines[i].length + 1;
  }
  ctx.memory[key] = [...recent.filter((i) => !used.includes(i)), ...used].slice(-RECENT);
  return used.map((i) => lines[i]).join(" ");
}

function sprint(ctx: GameCtx): string {
  const out: string[] = [];
  while (out.length < SPRINT_WORDS) {
    const w = WORDS[Math.floor(ctx.random() * WORDS.length)];
    if (w !== out[out.length - 1]) out.push(w);
  }
  return out.join(" ");
}

export function makeText(kind: RaceKind, ctx: GameCtx): string {
  if (kind === "filmy") return passage(FILMY, "filmy", 140, ctx);
  if (kind === "twister") return passage(TWISTERS, "twister", 120, ctx);
  return sprint(ctx);
}

function raceMs(kind: RaceKind): number {
  const sec = seconds(kind);
  return sec === null ? PASSAGE_CAP_MS : sec * 1000;
}

function startCount(s: TypeRaceState, ctx: GameCtx) {
  const kind = s.plan[s.round];
  s.phase = "count";
  s.text = makeText(kind, ctx);
  s.phaseMs = COUNT_MS;
  s.startAt = ctx.now() + COUNT_MS;
  s.endsAt = s.startAt;
  s.pos = s.ids.map(() => 0);
  s.keys = s.ids.map(() => 0);
  s.errs = s.ids.map(() => 0);
  s.doneAt = s.ids.map(() => null);
}

function startRace(s: TypeRaceState) {
  s.phase = "race";
  s.phaseMs = raceMs(s.plan[s.round]);
  s.endsAt = s.startAt + s.phaseMs;
}

/** Passage race: once every connected racer is home, wrap up shortly. */
function maybeSettle(s: TypeRaceState, ctx: GameCtx): boolean {
  if (s.phase !== "race" || seconds(s.plan[s.round]) !== null) return false;
  const waiting = s.ids.some((id, i) => s.doneAt[i] === null && isHere(ctx, id));
  if (waiting || !s.doneAt.some((d) => d !== null)) return false;
  const at = ctx.now() + SETTLE_MS;
  if (s.endsAt <= at) return false;
  s.endsAt = at;
  return true;
}

function finishRace(s: TypeRaceState, ctx: GameCtx) {
  const kind = s.plan[s.round];
  const timed = seconds(kind) !== null;
  const len = s.text.length;
  const elapsed = Math.max(1, Math.min(ctx.now(), s.startAt + raceMs(kind)) - s.startAt);
  const rows = s.ids.map((id, i): RaceRow => {
    const done = s.doneAt[i];
    const ms = timed ? raceMs(kind) : done !== null ? done - s.startAt : elapsed;
    return { id, place: 0, wpm: wpm(done !== null ? len : s.pos[i], ms), acc: accuracyPct(s.keys[i], s.errs[i]), pos: s.pos[i], finished: done !== null, points: 0 };
  });
  const doneAt = (r: RaceRow) => s.doneAt[s.ids.indexOf(r.id)] ?? Infinity;
  rows.sort((a, b) => (timed ? b.wpm - a.wpm : doneAt(a) - doneAt(b) || b.pos - a.pos) || b.acc - a.acc);
  let place = 0;
  rows.forEach((r, k) => {
    const prev = rows[k - 1];
    const tied = prev && (timed ? prev.wpm === r.wpm : prev.finished === r.finished && doneAt(prev) === doneAt(r) && prev.pos === r.pos) && prev.acc === r.acc;
    if (!tied) place = k;
    r.place = place;
    r.points = r.pos > 0 ? placePoints(place) : 0;
    s.scores[s.ids.indexOf(r.id)] += r.points;
  });
  s.results.push({ round: s.round + 1, kind, rows });
  s.phase = "results";
  s.phaseMs = RESULTS_MS;
  s.endsAt = ctx.now() + RESULTS_MS;
}

function finishGame(s: TypeRaceState, ctx: GameCtx) {
  s.phase = "final";
  s.endsAt = 0;
  s.phaseMs = 0;
  const scores = Object.fromEntries(s.ids.map((id, i) => [id, s.scores[i]]));
  const winners = topScorers(scores);
  const name = (id: string) => ctx.player(id)?.name ?? "Someone";
  const best = Math.max(0, ...s.results.flatMap((r) => r.rows.map((x) => x.wpm)));
  const fastest = best > 0 ? s.results.flatMap((r) => r.rows).find((x) => x.wpm === best) : undefined;
  let headline: string;
  if (!winners.length) headline = "Nobody typed a thing. The keyboard wins!";
  else if (winners.length === 1) headline = `${name(winners[0])} wins Type Race with ${scores[winners[0]]} points`;
  else headline = `${winners.map(name).join(" & ")} tie at ${scores[winners[0]]} points`;
  if (fastest) headline += ` · top speed ${Math.round(best)} WPM by ${name(fastest.id)}`;
  ctx.end({ winners, headline, scores });
}

// ── Bots ────────────────────────────────────────────────────────────────
interface BotRun {
  key: string;
  cps: number;
  acc: number;
  pos: number;
  keys: number;
  errs: number;
  last: number;
}
const botRuns = new WeakMap<TypeRaceState, Map<string, BotRun>>();

function botMove(s: TypeRaceState, botId: string, ctx: GameCtx): TypeRaceAction | null {
  const seat = s.ids.indexOf(botId);
  const now = ctx.now();
  if (seat < 0 || s.phase !== "race" || now < s.startAt || s.doneAt[seat] !== null) return null;
  let runs = botRuns.get(s);
  if (!runs) botRuns.set(s, (runs = new Map()));
  const key = `${s.round}`;
  let run = runs.get(botId);
  if (!run || run.key !== key) {
    // 35 to 75 WPM, 91% to 98% accurate.
    const w = 35 + ctx.random() * 40;
    run = { key, cps: (w * 5) / 60, acc: 0.91 + ctx.random() * 0.07, pos: 0, keys: 0, errs: 0, last: s.startAt + 400 + ctx.random() * 500 };
    runs.set(botId, run);
  }
  const dt = now - run.last;
  if (dt < 250) return null;
  run.last = now;
  const step = Math.max(0, (run.cps * dt) / 1000 * (0.6 + ctx.random() * 0.8));
  const typed = Math.min(s.text.length - run.pos, Math.round(step));
  if (typed <= 0) return null;
  const errs = Math.round(typed * (1 - run.acc) + (ctx.random() < 0.3 ? 1 : 0) * (1 - run.acc) * 3);
  run.pos += typed;
  run.keys += typed + errs * 2;
  run.errs += errs;
  return { type: "progress", pos: run.pos, keys: run.keys, errs: run.errs };
}

const isCount = (x: unknown, max: number): x is number => typeof x === "number" && Number.isInteger(x) && x >= 0 && x <= max;

export const typerace: GameDef<TypeRaceState, TypeRaceAction> = {
  id: "typerace",

  setup(ctx) {
    const settings = readSettings(config.settings, ctx.settings);
    const ids = ctx.players.map((p) => p.id);
    const rounds = Math.max(1, Math.min(5, Number(settings.rounds) || 3));
    const mode = String(settings.mode) as RaceKind | "mix";
    const plan = Array.from({ length: rounds }, (_, i) => (mode === "mix" ? MIX[i % MIX.length] : mode));
    const s: TypeRaceState = {
      ids,
      phase: "count",
      round: 0,
      plan,
      text: "",
      startAt: 0,
      endsAt: 0,
      phaseMs: 0,
      pos: [],
      keys: [],
      errs: [],
      doneAt: [],
      scores: ids.map(() => 0),
      results: [],
    };
    startCount(s, ctx);
    return s;
  },

  action(s, playerId, action, ctx) {
    const seat = s.ids.indexOf(playerId);
    if (seat < 0 || s.phase !== "race" || s.doneAt[seat] !== null) return false;
    if (!action || typeof action !== "object" || (action as { type?: unknown }).type !== "progress") return false;
    const { pos, keys, errs } = action as { pos?: unknown; keys?: unknown; errs?: unknown };
    const len = s.text.length;
    if (!isCount(pos, len) || !isCount(keys, 100_000) || !isCount(errs, 100_000) || errs > keys) return false;
    const now = ctx.now();
    if (now < s.startAt) return false;
    // No faster than MAX_CPS since the start (plus a little slack for clock drift).
    if (pos > ((now - s.startAt) / 1000) * MAX_CPS + 12) return false;
    s.pos[seat] = pos;
    s.keys[seat] = Math.max(s.keys[seat], keys);
    s.errs[seat] = Math.max(s.errs[seat], errs);
    const ev: ProgressEvent = { k: "p", id: playerId, pos };
    ctx.emit(ev, { except: playerId });
    if (pos === len && seconds(s.plan[s.round]) === null) {
      s.doneAt[seat] = now;
      maybeSettle(s, ctx);
      return true;
    }
    return false;
  },

  tick(s, ctx) {
    if (s.phase === "final") return false;
    if (s.phase === "race" && maybeSettle(s, ctx)) return true;
    if (ctx.now() < s.endsAt) return false;
    if (s.phase === "count") startRace(s);
    else if (s.phase === "race") finishRace(s, ctx);
    else if (s.round + 1 >= s.plan.length) finishGame(s, ctx);
    else {
      s.round += 1;
      startCount(s, ctx);
    }
    return true;
  },
  tickMs: 250,

  bot(s, botId, ctx) {
    return botMove(s, botId, ctx);
  },

  view(s, viewerId): TypeRaceView {
    const seat = s.ids.indexOf(viewerId);
    return {
      phase: s.phase,
      round: s.round + 1,
      rounds: s.plan.length,
      kind: s.plan[s.round],
      text: s.phase === "final" ? "" : s.text,
      startAt: s.startAt,
      endsAt: s.endsAt,
      phaseMs: s.phaseMs,
      order: s.ids,
      pos: Object.fromEntries(s.ids.map((id, i) => [id, s.pos[i]])),
      done: Object.fromEntries(s.ids.flatMap((id, i) => (s.doneAt[i] === null ? [] : [[id, s.doneAt[i] as number]]))),
      mine: seat >= 0 ? { pos: s.pos[seat], keys: s.keys[seat], errs: s.errs[seat] } : null,
      scores: Object.fromEntries(s.ids.map((id, i) => [id, s.scores[i]])),
      results: s.phase === "results" ? s.results.slice(-1) : s.phase === "final" ? s.results : [],
    };
  },

  playerLeft(s, _id, ctx) {
    maybeSettle(s, ctx);
  },
};

export default typerace;
