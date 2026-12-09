import { shuffle, topScorers, type GameCtx, type GameDef } from "../../shared/game";
import { readSettings } from "../../shared/settings";
import { config } from "./config";
import { CATEGORIES, type Category } from "./data";
import {
  AWAY_MS,
  MAX_ANSWER,
  MEMORY_CAP,
  POINTS,
  READY_MS,
  REVEAL_MS,
  REVEAL_VOTE_MS,
  HARD_CATEGORIES,
  display,
  gemIndices,
  matchAnswer,
  norm,
  tierBounds,
  tierOf,
  tierPoints,
  type DeepCutView,
  type LivePick,
  type Phase,
  type Pick,
  type RoundRecord,
  type Try,
} from "./shared";

export type { DeepCutAction, DeepCutView } from "./shared";

// Deep Cut (Ruckus original): one category per round, everyone names one thing that fits.
// The rarer the answer on our list, the more it scores; the same answer as someone else
// scores 1. Flow: ready (3s) -> [answer (timer, ends early once everyone has locked in)
// -> reveal (8s, 14s when the room can vote unknown answers in)] x rounds -> final.
// Per-player data lives in arrays aligned with `order`, so client ids are never object keys.

export interface DeepCutState {
  order: string[];
  /** Category ids, one per round. */
  plan: string[];
  answerMs: number;
  phase: Phase;
  /** 0-based. */
  round: number;
  endsAt: number | null;
  phaseMs: number;
  /** Current answer text per player (drafts until the reveal; the scored try from then on). */
  answers: string[];
  /** Answers each player banked this round (up to maxTries). */
  tries: string[][];
  /** The tries that weren't scored, per player (shown at the reveal). */
  alts: string[][];
  maxTries: number;
  /** Category mix: "easy" leaves the hard ones out. */
  mix: string;
  locked: boolean[];
  /** List entry each answer matched (-1 = not on the list), fixed at the reveal. */
  match: number[];
  /** allows[author] = indices of the players who allowed that (unknown) answer. */
  allows: number[][];
  ready: boolean[];
  /** Rare answers nobody gave, shown as "You could've said". */
  could: string[];
  scores: number[];
  deepCuts: number[];
  history: RoundRecord[];
  /** When each player went away (null = here). */
  awaySince: (number | null)[];
}

const GAME = "Deep Cut";
const MAX_RAW = 400;
/** Control chars, soft hyphen, zero-width chars and bidi overrides. */
const INVISIBLE = /[\u0000-\u001f\u007f-\u009f­​-‏‪-‮⁠-⁯﻿]/g;

const BY_ID: Record<string, Category> = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));

export function cleanAnswer(raw: string): string {
  const t = raw.replace(/\s+/g, " ").replace(INVISIBLE, "").replace(/ {2,}/g, " ").trim();
  return Array.from(t).slice(0, MAX_ANSWER).join("").trim();
}

/** Games saved before tries existed: one try each, everything mix. */
function upgrade(s: DeepCutState) {
  if (Array.isArray(s.tries)) return;
  s.maxTries = 1;
  s.mix = "all";
  s.tries = s.order.map(() => []);
  s.alts = s.order.map(() => []);
}

const catOf = (s: DeepCutState): Category => BY_ID[s.plan[Math.min(s.round, s.plan.length - 1)]];
const isBot = (ctx: GameCtx, id: string) => ctx.player(id)?.bot === true;
const isConnected = (ctx: GameCtx, id: string) => ctx.player(id)?.connected !== false;
const nameOf = (ctx: GameCtx, id: string) => ctx.player(id)?.name ?? "Someone";

/** Still worth waiting for: online, or only just dropped. */
function present(s: DeepCutState, ctx: GameCtx, k: number): boolean {
  if (isConnected(ctx, s.order[k])) return true;
  const away = s.awaySince[k];
  return away !== null && ctx.now() - away < AWAY_MS;
}

function humans(s: DeepCutState, ctx: GameCtx): number[] {
  return s.order.flatMap((id, k) => (isBot(ctx, id) ? [] : [k]));
}

/** The room can vote unknown answers in: two or more humans are playing. */
const canVote = (s: DeepCutState, ctx: GameCtx) => humans(s, ctx).length >= 2;

/** Pick the categories, steering clear of ones this room saw recently. */
export function pickPlan(rounds: number, ctx: GameCtx, mix = "easy"): string[] {
  const raw = Array.isArray(ctx.memory.used) ? (ctx.memory.used as unknown[]) : [];
  const pool = CATEGORIES.map((c) => c.id).filter((id) => mix === "all" || !HARD_CATEGORIES.includes(id));
  const used = raw.filter((x): x is string => typeof x === "string" && pool.includes(x));
  const all = shuffle(pool, ctx.random);
  const fresh = all.filter((id) => !used.includes(id));
  // Not enough fresh ones: reuse the ones seen longest ago.
  const plan = [...fresh, ...used.filter((id) => all.includes(id))].slice(0, rounds);
  ctx.memory.used = [...used.filter((id) => !plan.includes(id)), ...plan].slice(-MEMORY_CAP);
  return plan;
}

function startRound(s: DeepCutState, ctx: GameCtx, round: number) {
  s.round = round;
  s.phase = "answer";
  s.phaseMs = s.answerMs;
  s.endsAt = ctx.now() + s.answerMs;
  s.answers = s.order.map(() => "");
  s.tries = s.order.map(() => []);
  s.alts = s.order.map(() => []);
  s.locked = s.order.map(() => false);
  s.match = s.order.map(() => -1);
  s.allows = s.order.map(() => []);
  s.ready = s.order.map(() => false);
  s.could = [];
}

/** Everyone still around has locked in. */
function allLocked(s: DeepCutState, ctx: GameCtx): boolean {
  let waiting = 0;
  for (let k = 0; k < s.order.length; k++) {
    if (!present(s, ctx, k)) continue;
    waiting++;
    if (!s.locked[k]) return false;
  }
  return waiting > 0;
}

/** Every connected human pressed Next (bots never hold the reveal up, nor do they end it). */
function allReady(s: DeepCutState, ctx: GameCtx): boolean {
  const here = humans(s, ctx).filter((k) => isConnected(ctx, s.order[k]));
  return here.length > 0 && here.every((k) => s.ready[k]);
}

/** A try's worth for picking the one that scores: rarer list answers first, then unknown ones. */
function worth(cat: Category, text: string): number {
  const m = matchAnswer(cat, text);
  return m < 0 ? 0 : tierPoints(tierOf(cat, m));
}

/** Already banked: the same text, or the same list entry ("apples" = "Apple"). */
function isRepeat(s: DeepCutState, k: number, text: string): boolean {
  const cat = catOf(s);
  const m = matchAnswer(cat, text);
  return s.tries[k].some((t) => norm(t) === norm(text) || (m >= 0 && matchAnswer(cat, t) === m));
}

/** Fold a half-typed answer into the tries if there's room. */
function bankDraft(s: DeepCutState, k: number) {
  const d = s.answers[k];
  if (d && s.tries[k].length < s.maxTries && !isRepeat(s, k, d)) s.tries[k].push(d);
}

function toReveal(s: DeepCutState, ctx: GameCtx) {
  const cat = catOf(s);
  // Each player's rarest try is the one that scores.
  s.order.forEach((_, k) => {
    bankDraft(s, k);
    const tries = s.tries[k];
    let best = 0;
    for (let i = 1; i < tries.length; i++) if (worth(cat, tries[i]) > worth(cat, tries[best])) best = i;
    s.answers[k] = tries[best] ?? "";
    s.alts[k] = tries.filter((_, i) => i !== best);
  });
  s.match = s.answers.map((text) => (text ? matchAnswer(cat, text) : -1));
  // "You could've said": rare entries (not the gems) nobody gave.
  const { solidEnd } = tierBounds(cat.answers.length);
  const gems = gemIndices(cat);
  const pool: number[] = [];
  for (let i = solidEnd; i < cat.answers.length; i++) if (!gems.includes(i) && !s.match.includes(i)) pool.push(i);
  s.could = shuffle(pool, ctx.random)
    .slice(0, 3)
    .sort((a, b) => a - b)
    .map((i) => display(cat.answers[i]));
  const votable = canVote(s, ctx) && s.match.some((m, k) => m < 0 && s.answers[k] !== "");
  s.phase = "reveal";
  s.phaseMs = votable ? REVEAL_VOTE_MS : REVEAL_MS;
  s.endsAt = ctx.now() + s.phaseMs;
  s.ready = s.order.map(() => false);
}

/** Score the revealed round as it stands (allow votes can still change it). */
function judge(s: DeepCutState, ctx: GameCtx): Pick[] {
  const cat = catOf(s);
  const voting = canVote(s, ctx);
  const online = s.order.map((id) => isConnected(ctx, id));
  const humanSet = new Set(humans(s, ctx));
  const picks: Pick[] = s.order.map((_, k) => {
    const text = s.answers[k];
    const m = s.match[k];
    const alts = s.alts[k] ?? [];
    if (!text) return { text, canon: "", tier: "blank", points: 0, shared: false, allowed: false, votes: 0, need: 0, alts };
    if (m >= 0) {
      const tier = tierOf(cat, m);
      return { text, canon: display(cat.answers[m]), tier, points: tierPoints(tier), shared: false, allowed: false, votes: 0, need: 0, alts };
    }
    // Not on the list: the other online humans can vote it in (a majority of them).
    const others = [...humanSet].filter((j) => j !== k && online[j]);
    const need = voting && others.length ? Math.floor(others.length / 2) + 1 : 0;
    const votes = s.allows[k].filter((j) => j !== k && online[j] && humanSet.has(j)).length;
    const allowed = need > 0 && votes >= need;
    return { text, canon: "", tier: "unknown", points: allowed ? POINTS.allowed : 0, shared: false, allowed, votes, need, alts };
  });
  // Same answer as someone else (same list entry, or the same allowed unknown answer): 1 each.
  const keys = picks.map((p, k) => (p.points <= 0 ? null : s.match[k] >= 0 ? `e${s.match[k]}` : `u${norm(p.text)}`));
  picks.forEach((p, k) => {
    if (keys[k] !== null && keys.some((x, j) => j !== k && x === keys[k])) {
      p.shared = true;
      p.points = POINTS.shared;
    }
  });
  return picks;
}

function endReveal(s: DeepCutState, ctx: GameCtx) {
  const picks = judge(s, ctx);
  picks.forEach((p, k) => {
    s.scores[k] += p.points;
    if (p.tier === "gem") s.deepCuts[k] += 1;
  });
  s.history.push({ round: s.round + 1, prompt: catOf(s).prompt, picks });
  if (s.round + 1 >= s.plan.length) finish(s, ctx);
  else startRound(s, ctx, s.round + 1);
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function finish(s: DeepCutState, ctx: GameCtx) {
  if (s.phase === "final") return;
  s.phase = "final";
  s.endsAt = null;
  const scores = Object.fromEntries(s.order.map((id, k) => [id, s.scores[k]]));
  const winners = topScorers(scores);
  const cuts = (k: number) => (s.deepCuts[k] > 0 ? ` (${plural(s.deepCuts[k], "Deep Cut")}!)` : "");
  let headline: string;
  if (s.order.length === 1) {
    headline = `${nameOf(ctx, s.order[0])} scored ${s.scores[0]} in ${GAME}${cuts(0)}`;
  } else if (winners.length === 1) {
    const k = s.order.indexOf(winners[0]);
    headline = `${nameOf(ctx, winners[0])} wins ${GAME} with ${plural(s.scores[k], "point")}${cuts(k)}`;
  } else if (winners.length > 1) {
    const top = s.scores[s.order.indexOf(winners[0])];
    const who = winners.length > 3 ? `A ${winners.length}-way tie` : winners.map((id) => nameOf(ctx, id)).join(" & ");
    headline = `${who} ${winners.length > 3 ? "on" : "tie on"} ${plural(top, "point")} in ${GAME}`;
  } else {
    headline = `Nobody scored in ${GAME}. Too mainstream?`;
  }
  ctx.end({ winners, headline, scores });
}

// ---------- practice bot ----------

const botPlans = new WeakMap<DeepCutState, Map<string, { round: number; at: number; text: string }>>();

/** A bot's answer: mostly common stuff, sometimes rare, very occasionally a gem. */
function botAnswer(cat: Category, random: () => number): string {
  const n = cat.answers.length;
  const { commonEnd, solidEnd } = tierBounds(n);
  const gems = gemIndices(cat);
  const from = (lo: number, hi: number) => {
    const pool: number[] = [];
    for (let i = lo; i < hi; i++) if (!gems.includes(i)) pool.push(i);
    return pool.length ? pool[Math.floor(random() * pool.length)] : 0;
  };
  // Sometimes the obvious one everybody else is about to say.
  if (random() < 0.1) return display(cat.answers[Math.floor(random() * Math.min(3, n))]);
  const r = random();
  let idx: number;
  if (r < 0.45) idx = from(0, commonEnd);
  else if (r < 0.8) idx = from(commonEnd, solidEnd);
  else if (r < 0.97 || !gems.length) idx = from(solidEnd, n);
  else idx = gems[Math.floor(random() * gems.length)];
  return display(cat.answers[idx]);
}

function botMove(s: DeepCutState, botId: string, ctx: GameCtx) {
  const k = s.order.indexOf(botId);
  if (k < 0 || s.phase !== "answer" || s.locked[k]) return null;
  let plans = botPlans.get(s);
  if (!plans) botPlans.set(s, (plans = new Map()));
  const plan = plans.get(botId);
  const now = ctx.now();
  if (!plan || plan.round !== s.round) {
    // 4-14s of "thinking", but always in before the buzzer.
    const think = Math.min(4_000 + ctx.random() * 10_000, Math.max(1_000, s.answerMs - 2_000));
    plans.set(botId, { round: s.round, at: now + think, text: botAnswer(catOf(s), ctx.random) });
    return null;
  }
  if (now < plan.at) return null;
  return { type: "lock", text: plan.text };
}

// ---------- the game ----------

export const deepcut: GameDef<DeepCutState, unknown> = {
  id: "deepcut",

  setup(ctx) {
    const set = readSettings(config.settings, ctx.settings);
    const rounds = Math.max(1, Math.min(CATEGORIES.length, Number(set.rounds) || 5));
    const answerMs = (Number(set.answerSec) || 30) * 1000;
    const maxTries = Number(set.tries) === 1 ? 1 : 3;
    const mix = set.mix === "all" ? "all" : "easy";
    const order = ctx.players.map((p) => p.id);
    const s: DeepCutState = {
      order,
      plan: pickPlan(rounds, ctx, mix),
      answerMs,
      maxTries,
      mix,
      tries: order.map(() => []),
      alts: order.map(() => []),
      phase: "ready",
      round: 0,
      endsAt: ctx.now() + READY_MS,
      phaseMs: READY_MS,
      answers: order.map(() => ""),
      locked: order.map(() => false),
      match: order.map(() => -1),
      allows: order.map(() => []),
      ready: order.map(() => false),
      could: [],
      scores: order.map(() => 0),
      deepCuts: order.map(() => 0),
      history: [],
      awaySince: order.map((id) => (isConnected(ctx, id) ? null : ctx.now())),
    };
    return s;
  },

  action(s, playerId, raw, ctx) {
    upgrade(s);
    if (s.phase === "final" || s.phase === "ready") return false;
    const k = s.order.indexOf(playerId);
    if (k < 0) return false;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return false;
    const a = raw as Record<string, unknown>;
    const open = s.endsAt !== null && ctx.now() < s.endsAt;
    if (!open) return false;

    switch (a.type) {
      case "draft": {
        if (s.phase !== "answer" || s.locked[k] || typeof a.text !== "string" || a.text.length > MAX_RAW) return false;
        const text = cleanAnswer(a.text);
        if (text === s.answers[k]) return false;
        s.answers[k] = text;
        // Drafts are private: nobody else's view changes, but the writer's own copy does.
        return true;
      }
      case "add": {
        if (s.phase !== "answer" || s.locked[k] || typeof a.text !== "string" || a.text.length > MAX_RAW) return false;
        const text = cleanAnswer(a.text);
        if (!text || s.tries[k].length >= s.maxTries || isRepeat(s, k, text)) return false;
        s.tries[k].push(text);
        s.answers[k] = "";
        if (s.tries[k].length >= s.maxTries) {
          s.locked[k] = true;
          if (allLocked(s, ctx)) toReveal(s, ctx);
        }
        return true;
      }
      case "remove": {
        if (s.phase !== "answer" || s.locked[k] || typeof a.i !== "number" || !s.tries[k][a.i]) return false;
        s.tries[k].splice(a.i, 1);
        return true;
      }
      case "lock": {
        if (s.phase !== "answer" || s.locked[k]) return false;
        if (a.text !== undefined) {
          if (typeof a.text !== "string" || a.text.length > MAX_RAW) return false;
          s.answers[k] = cleanAnswer(a.text);
        }
        bankDraft(s, k);
        s.answers[k] = "";
        if (!s.tries[k].length) return false;
        s.locked[k] = true;
        if (allLocked(s, ctx)) toReveal(s, ctx);
        return true;
      }
      case "unlock": {
        if (s.phase !== "answer" || !s.locked[k]) return false;
        s.locked[k] = false;
        // One try: editing takes it back into the box.
        if (s.maxTries === 1 && s.tries[k].length) s.answers[k] = s.tries[k].pop()!;
        return true;
      }
      case "allow": {
        if (s.phase !== "reveal" || typeof a.player !== "string" || isBot(ctx, playerId) || !canVote(s, ctx)) return false;
        const author = s.order.indexOf(a.player);
        if (author < 0 || author === k || s.match[author] >= 0 || !s.answers[author]) return false;
        const voters = s.allows[author];
        const at = voters.indexOf(k);
        if (at >= 0) voters.splice(at, 1);
        else voters.push(k);
        return true;
      }
      case "next": {
        if (s.phase !== "reveal" || s.ready[k]) return false;
        s.ready[k] = true;
        if (allReady(s, ctx)) endReveal(s, ctx);
        return true;
      }
      default:
        return false;
    }
  },

  tick(s, ctx) {
    upgrade(s);
    const due = s.endsAt !== null && ctx.now() >= s.endsAt;
    switch (s.phase) {
      case "ready":
        if (!due) return false;
        startRound(s, ctx, 0);
        return true;
      case "answer":
        if (!due && !allLocked(s, ctx)) return false;
        toReveal(s, ctx);
        return true;
      case "reveal":
        if (!due) return false;
        endReveal(s, ctx);
        return true;
      default:
        return false;
    }
  },
  tickMs: 250,

  playerLeft(s, playerId, ctx) {
    const k = s.order.indexOf(playerId);
    if (k < 0) return;
    if (s.awaySince[k] === null) s.awaySince[k] = ctx.now();
    // They might have been the last one everyone was waiting on.
    if (s.phase === "reveal" && allReady(s, ctx)) endReveal(s, ctx);
  },

  playerReturned(s, playerId) {
    const k = s.order.indexOf(playerId);
    if (k >= 0) s.awaySince[k] = null;
  },

  bot(s, botId, ctx) {
    return botMove(s, botId, ctx);
  },

  view(s, viewerId, ctx): DeepCutView {
    upgrade(s);
    const you = s.order.indexOf(viewerId);
    const cat = catOf(s);
    const v: DeepCutView = {
      phase: s.phase,
      round: Math.min(s.round + 1, s.plan.length),
      rounds: s.plan.length,
      endsAt: s.endsAt,
      phaseMs: s.phaseMs,
      prompt: s.phase === "ready" ? null : cat.prompt,
      order: s.order,
      you,
      locked: s.locked,
      ready: s.ready,
      mine: null,
      check: null,
      tries: null,
      maxTries: s.maxTries,
      scores: s.scores,
      deepCuts: s.deepCuts,
      reveal: null,
      history: null,
      voting: canVote(s, ctx),
    };
    // Answering: each player sees only their own answer. Everything is public from the reveal on.
    if (s.phase === "answer") {
      v.mine = you >= 0 ? s.answers[you] : null;
      const spell = (t: string) => {
        const m = matchAnswer(cat, t);
        return m >= 0 ? display(cat.answers[m]) : "";
      };
      if (v.mine) v.check = spell(v.mine);
      if (you >= 0) v.tries = s.tries[you].map((text): Try => ({ text, check: spell(text) }));
    }
    else if (s.phase === "reveal") {
      const viewerHuman = you >= 0 && !isBot(ctx, viewerId);
      const picks: LivePick[] = judge(s, ctx).map((p, k) => ({
        ...p,
        canAllow: viewerHuman && k !== you && p.tier === "unknown" && p.need > 0,
        mine: you >= 0 && s.allows[k].includes(you),
      }));
      v.reveal = {
        picks,
        common: cat.answers.slice(0, 3).map(display),
        gems: gemIndices(cat).map((i) => display(cat.answers[i])),
        could: s.could,
        size: cat.answers.length,
      };
    } else if (s.phase === "final") v.history = s.history;
    return v;
  },
};

export default deepcut;
