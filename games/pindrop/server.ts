import type { GameCtx, GameDef } from "../../shared/game";
import { shuffle, topScorers } from "../../shared/game";
import { readSettings } from "../../shared/settings";
import { config } from "./config";
import { PLACES } from "./data";
import {
  BULLSEYE_KM,
  POINTS,
  READY_MS,
  REVEAL_MS,
  SETTLE_MS,
  accuracy,
  inBounds,
  inPack,
  km,
  packOf,
  type PackId,
  type Phase,
  type Pin,
  type PinDropAction,
  type PinDropView,
  type RoundResult,
} from "./shared";

// Pin Drop India: a place comes up, everyone drops a pin on a blank India map, nearest wins.
// Phases: ready → guess (timer; closes early once everyone connected has locked in) → reveal
// → next place or final. Pins are secret until the reveal. A pin that's placed but not locked
// still counts when the timer runs out.

/** How many recent places the room remembers, so the next game doesn't repeat them. */
export const RECENT = 100;
/** Two places in one game are at least this far apart (no Golden Temple + Jallianwala Bagh). */
export const MIN_APART_KM = 60;

export interface PinDropState {
  ids: string[];
  phase: Phase;
  round: number;
  pack: PackId;
  /** Indexes into PLACES for this game, in order. */
  qs: number[];
  endsAt: number;
  phaseMs: number;
  guessMs: number;
  pins: (Pin | null)[];
  locked: boolean[];
  scores: number[];
  results: RoundResult[];
}

const apart = (a: number, b: number) => km(PLACES[a].lat, PLACES[a].lon, PLACES[b].lat, PLACES[b].lon) >= MIN_APART_KM;

export function pickPlaces(n: number, ctx: GameCtx, pack: PackId = "all"): number[] {
  const pool = PLACES.map((_, i) => i).filter((i) => inPack(PLACES[i], pack));
  const raw = Array.isArray(ctx.memory.recent) ? (ctx.memory.recent as unknown[]) : [];
  const recentAll = raw.filter((x): x is number => Number.isInteger(x) && (x as number) >= 0 && (x as number) < PLACES.length);
  const recent = recentAll.filter((i) => pool.includes(i));
  const fresh = shuffle(
    pool.filter((i) => !recent.includes(i)),
    ctx.random,
  );
  const picked: number[] = [];
  // Fresh first, then the longest-ago asked. Skip ones too close to a pick, and no more
  // than two "Drop a pin on <city>" in a row (unless the pack is all cities).
  for (const i of [...fresh, ...recent]) {
    if (picked.length >= n) break;
    if (picked.includes(i) || !picked.every((j) => apart(i, j))) continue;
    const L = picked.length;
    if (pack !== "cities" && L >= 2 && PLACES[i].tag === "City" && PLACES[picked[L - 1]].tag === "City" && PLACES[picked[L - 2]].tag === "City") continue;
    picked.push(i);
  }
  // A small pack may run out of far-apart places: fill up with whatever is left.
  for (const i of [...fresh, ...recent]) if (picked.length < n && !picked.includes(i)) picked.push(i);
  ctx.memory.recent = [...recentAll.filter((i) => !picked.includes(i)), ...picked].slice(-RECENT);
  return picked;
}

function startReady(s: PinDropState, ctx: GameCtx) {
  s.phase = "ready";
  s.phaseMs = READY_MS;
  s.endsAt = ctx.now() + READY_MS;
  s.pins = s.ids.map(() => null);
  s.locked = s.ids.map(() => false);
}

function startGuess(s: PinDropState, ctx: GameCtx) {
  s.phase = "guess";
  s.phaseMs = s.guessMs;
  s.endsAt = ctx.now() + s.guessMs;
}

const isHere = (ctx: GameCtx, id: string) => ctx.player(id)?.connected !== false;

/** Once everyone connected has locked in, close the round shortly. */
function maybeSettle(s: PinDropState, ctx: GameCtx): boolean {
  if (s.phase !== "guess") return false;
  const waiting = s.ids.some((id, i) => !s.locked[i] && isHere(ctx, id));
  const anyone = s.locked.some(Boolean);
  if (waiting || !anyone) return false;
  const at = ctx.now() + SETTLE_MS;
  if (s.endsAt <= at) return false;
  s.endsAt = at;
  return true;
}

function reveal(s: PinDropState, ctx: GameCtx) {
  const P = PLACES[s.qs[s.round]];
  const dist = s.pins.map((g) => (g ? km(g.lat, g.lon, P.lat, P.lon) : Infinity));
  const best = Math.min(...dist);
  const contest = s.ids.length >= 2 && Number.isFinite(best);
  const guesses = s.ids.map((id, i) => {
    const pin = s.pins[i];
    if (!pin) return { id, pin: null, km: null, points: 0, closest: false, bullseye: false };
    const d = dist[i];
    const closest = contest && d === best;
    const bullseye = d <= BULLSEYE_KM;
    const points = accuracy(d) + (closest ? POINTS.closest : 0) + (bullseye ? POINTS.bullseye : 0);
    s.scores[i] += points;
    return { id, pin, km: Math.round(d), points, closest, bullseye };
  });
  guesses.sort((a, b) => (a.km ?? Infinity) - (b.km ?? Infinity));
  s.results.push({ round: s.round + 1, q: P.q, name: P.name, state: P.state, tag: P.tag, at: { lat: P.lat, lon: P.lon }, guesses });
  s.phase = "reveal";
  s.phaseMs = REVEAL_MS;
  s.endsAt = ctx.now() + REVEAL_MS;
}

function finish(s: PinDropState, ctx: GameCtx) {
  s.phase = "final";
  s.endsAt = 0;
  s.phaseMs = 0;
  const scores = Object.fromEntries(s.ids.map((id, i) => [id, s.scores[i]]));
  const winners = topScorers(scores);
  const name = (id: string) => ctx.player(id)?.name ?? "Someone";
  const top = winners.length ? scores[winners[0]] : 0;
  let headline: string;
  if (!winners.length) headline = "Nobody scored. India wins this time!";
  else if (winners.length === 1) headline = `${name(winners[0])} wins Pin Drop with ${top} points`;
  else headline = `${winners.map(name).join(" & ")} tie at ${top} points`;
  ctx.end({ winners, headline, scores });
}

// ── Bots ────────────────────────────────────────────────────────────────
const botAt = new WeakMap<PinDropState, Map<string, number>>();

function gauss(r: () => number): number {
  const u = Math.max(1e-9, r());
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r());
}

/** A bot's pin: usually within a couple of hundred km, sometimes way off. */
function botPin(qi: number, r: () => number): Pin {
  const P = PLACES[qi];
  const spreadKm = r() < 0.15 ? 600 : 60 + r() * 220;
  const dLat = (gauss(r) * spreadKm) / 111;
  const dLon = (gauss(r) * spreadKm) / (111 * Math.cos((P.lat * Math.PI) / 180));
  const clamp = (v: number, lo: number, hi: number) => Math.round(Math.min(hi, Math.max(lo, v)) * 1000) / 1000;
  return { lat: clamp(P.lat + dLat, 6, 37), lon: clamp(P.lon + dLon, 67, 97.5) };
}

export const pindrop: GameDef<PinDropState, PinDropAction> = {
  id: "pindrop",

  setup(ctx) {
    const settings = readSettings(config.settings, ctx.settings);
    const ids = ctx.players.map((p) => p.id);
    const pack = packOf(settings.pack).id;
    const n = Math.max(1, Number(settings.rounds) || 8);
    const s: PinDropState = {
      ids,
      phase: "ready",
      round: 0,
      pack,
      qs: pickPlaces(n, ctx, pack),
      endsAt: 0,
      phaseMs: 0,
      guessMs: (Number(settings.time) || 25) * 1000,
      pins: ids.map(() => null),
      locked: ids.map(() => false),
      scores: ids.map(() => 0),
      results: [],
    };
    startReady(s, ctx);
    return s;
  },

  action(s, playerId, action, ctx) {
    const seat = s.ids.indexOf(playerId);
    if (seat < 0 || s.phase !== "guess" || s.locked[seat]) return false;
    if (!action || typeof action !== "object" || (action as { type?: unknown }).type !== "pin") return false;
    const { lat, lon, lock } = action as { lat?: unknown; lon?: unknown; lock?: unknown };
    if (typeof lat !== "number" || typeof lon !== "number" || !inBounds(lat, lon)) return false;
    s.pins[seat] = { lat: Math.round(lat * 1000) / 1000, lon: Math.round(lon * 1000) / 1000 };
    if (lock !== true) return false; // a draft: nobody else needs to hear about it
    s.locked[seat] = true;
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
    if (seat < 0 || s.phase !== "guess" || s.locked[seat]) return null;
    let plans = botAt.get(s);
    if (!plans) botAt.set(s, (plans = new Map()));
    const key = `${botId}:${s.round}`;
    let at = plans.get(key);
    if (at === undefined) {
      at = ctx.now() + Math.min(s.guessMs - 2_000, 3_000 + ctx.random() * 10_000);
      plans.set(key, at);
    }
    if (ctx.now() < at) return null;
    return { type: "pin", ...botPin(s.qs[s.round], ctx.random), lock: true };
  },

  view(s, viewerId): PinDropView {
    const seat = s.ids.indexOf(viewerId);
    const P = PLACES[s.qs[s.round]];
    const asking = s.phase === "guess" || s.phase === "reveal";
    return {
      phase: s.phase,
      pack: s.pack && s.pack !== "all" ? { label: packOf(s.pack).label, emoji: packOf(s.pack).emoji } : null,
      round: s.round + 1,
      rounds: s.qs.length,
      endsAt: s.endsAt,
      phaseMs: s.phaseMs,
      question: asking && P ? { q: P.q, tag: P.tag } : null,
      order: s.ids,
      locked: s.phase === "guess" ? s.ids.filter((_, i) => s.locked[i]) : [],
      mine: seat >= 0 && s.phase === "guess" ? s.pins[seat] : null,
      mineLocked: seat >= 0 && s.phase === "guess" && s.locked[seat],
      scores: Object.fromEntries(s.ids.map((id, i) => [id, s.scores[i]])),
      results: s.phase === "reveal" ? s.results.slice(-1) : s.phase === "final" ? s.results : [],
    };
  },

  playerLeft(s, _id, ctx) {
    maybeSettle(s, ctx);
  },
};

export default pindrop;
