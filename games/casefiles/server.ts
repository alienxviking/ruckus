import { shuffle, topScorers, type GameCtx, type GameDef } from "../../shared/game";
import { readSettings } from "../../shared/settings";
import { config } from "./config";
import { CASES, FACES, NAMES } from "./data";
import {
  ATTRS,
  BRIEF_MS,
  HAND,
  POINTS,
  REVEAL_MS,
  SETTLE_MS,
  SHARE_MS,
  SHARE_ROUNDS,
  SUSPECTS,
  VALUES,
  VERDICT_MS,
  breaks,
  fitting,
  holds,
  isFact,
  type Attr,
  type CaseFilesAction,
  type CaseFilesView,
  type CaseInfo,
  type CaseResult,
  type Clue,
  type Fact,
  type Phase,
  type Suspect,
} from "./shared";

// Case Files: a fresh mystery each case. Six suspects, each seen somewhere, wearing
// something, carrying something. Every detective holds 3 true clue cards about the
// culprit; no single hand cracks it, all of them together point at exactly one suspect.
// Over 3 share rounds everyone posts one card to the public board. One player may secretly
// be the Insider: they know the answer and can post fake clues. Lock a suspect early for
// more points, then vote on who the Insider is.
//
// Per-player data lives in arrays indexed by seat (position in `ids`).

export interface CaseFilesState {
  ids: string[];
  cases: number;
  insiderOn: boolean;
  caseNo: number;
  phase: Phase;
  round: number;
  endsAt: number;
  phaseMs: number;
  /** When everyone connected had acted (the phase then closes SETTLE_MS later). */
  settleAt: number | null;
  caseIdx: number;
  info: CaseInfo;
  suspects: Suspect[];
  culprit: number;
  /** Seat of the Insider, -1 when there is none this case. */
  insider: number;
  hands: Fact[][];
  /** Share round each card went out in (0 = still in hand). */
  handRound: number[][];
  /** This share round's post per seat. */
  posts: (Fact | null)[];
  board: Clue[];
  /** Locked suspect per seat (-1 = none) and rounds revealed at the time. */
  lockS: number[];
  lockSeen: number[];
  /** Insider vote per seat (target seat, -1 = none). */
  votes: number[];
  scores: number[];
  insiderTimes: number[];
  usedCases: number[];
  results: CaseResult[];
}

const isOnline = (ctx: GameCtx, id: string) => ctx.player(id)?.connected === true;

function rnd(ctx: GameCtx): number {
  const r = ctx.random();
  return Number.isFinite(r) ? Math.min(Math.max(r, 0), 0.999999) : 0;
}
const randInt = (ctx: GameCtx, n: number) => Math.floor(rnd(ctx) * n);

// ---------- case generation ----------

function makeSuspects(ctx: GameCtx): Suspect[] {
  const names = shuffle(NAMES, () => rnd(ctx)).slice(0, SUSPECTS);
  const faces = shuffle(FACES, () => rnd(ctx));
  const seen = new Set<string>();
  const out: Suspect[] = [];
  for (let i = 0; i < SUSPECTS; i++) {
    let t: [number, number, number];
    do t = [randInt(ctx, VALUES), randInt(ctx, VALUES), randInt(ctx, VALUES)];
    while (seen.has(t.join()));
    seen.add(t.join());
    out.push({ name: names[i], face: faces[i % faces.length], t });
  }
  return out;
}

/** Every true fact about the culprit that rules out at least one other suspect. */
function usefulFacts(suspects: Suspect[], culprit: number): Fact[] {
  const out: Fact[] = [];
  for (const a of ATTRS) {
    for (let v = 0; v < VALUES; v++) {
      for (const not of [false, true]) {
        const f: Fact = { a: a as Attr, v, not };
        if (!holds(suspects[culprit], f)) continue;
        if (suspects.some((s, i) => i !== culprit && !holds(s, f))) out.push(f);
      }
    }
  }
  return out;
}

function deal(pool: Fact[], players: number, ctx: GameCtx): Fact[][] {
  let deck: Fact[] = [];
  return Array.from({ length: players }, () => {
    const hand: Fact[] = [];
    let guard = 0;
    while (hand.length < HAND && guard++ < 50) {
      if (!deck.length) deck = shuffle(pool, () => rnd(ctx));
      const f = deck.pop()!;
      if (!hand.some((h) => h.a === f.a && h.v === f.v && h.not === f.not)) hand.push(f);
    }
    return hand;
  });
}

/**
 * A solvable case: all the detectives' cards together leave exactly one suspect, while
 * any one hand on its own leaves at least two (three when there are only two detectives,
 * so talking matters). Retries until it finds one; the last try is used as a fallback.
 */
export function makeCase(detectives: number, ctx: GameCtx): { suspects: Suspect[]; culprit: number; hands: Fact[][] } {
  const need = detectives <= 2 ? 3 : 2;
  let last: { suspects: Suspect[]; culprit: number; hands: Fact[][] } | null = null;
  for (let attempt = 0; attempt < 60; attempt++) {
    const suspects = makeSuspects(ctx);
    const culprit = randInt(ctx, SUSPECTS);
    const pool = usefulFacts(suspects, culprit);
    if (pool.length < HAND) continue;
    for (let tries = 0; tries < 80; tries++) {
      const hands = deal(pool, detectives, ctx);
      last = { suspects, culprit, hands };
      const all = fitting(suspects, hands.flat());
      if (all.length !== 1 || all[0] !== culprit) continue;
      if (detectives > 1 && hands.some((h) => fitting(suspects, h).length < need)) continue;
      return last;
    }
  }
  // Practically unreachable; still a playable (if easier) case.
  if (last) {
    // The 3 "is" facts always single out the culprit (no two suspects match on all three).
    if (fitting(last.suspects, last.hands.flat()).length !== 1) last.hands[0] = usefulFacts(last.suspects, last.culprit).filter((f) => !f.not).slice(0, HAND);
    return last;
  }
  const suspects = makeSuspects(ctx);
  return { suspects, culprit: 0, hands: Array.from({ length: detectives }, () => usefulFacts(suspects, 0).slice(0, HAND)) };
}

// ---------- flow ----------

function chooseInsider(s: CaseFilesState, ctx: GameCtx): number {
  if (!s.insiderOn || s.ids.length < 3) return -1;
  const seats = s.ids.map((_, i) => i);
  const online = seats.filter((i) => isOnline(ctx, s.ids[i]));
  const pool = online.length >= 3 ? online : seats;
  // Each earlier turn as the Insider halves the chance: it rotates, but nobody can rule themselves out.
  const weights = pool.map((i) => 0.5 ** (s.insiderTimes[i] ?? 0));
  let x = rnd(ctx) * weights.reduce((a, b) => a + b, 0);
  for (let k = 0; k < pool.length; k++) {
    x -= weights[k];
    if (x < 0) return pool[k];
  }
  return pool[pool.length - 1];
}

function pickCase(s: CaseFilesState, ctx: GameCtx): number {
  let pool = CASES.map((_, i) => i).filter((i) => !s.usedCases.includes(i));
  if (!pool.length) {
    s.usedCases = [];
    pool = CASES.map((_, i) => i);
  }
  const i = pool[randInt(ctx, pool.length)];
  s.usedCases.push(i);
  ctx.memory.used = s.usedCases.slice();
  return i;
}

function setPhase(s: CaseFilesState, ctx: GameCtx, phase: Phase, ms: number) {
  s.phase = phase;
  s.phaseMs = ms;
  s.endsAt = ms ? ctx.now() + ms : 0;
  s.settleAt = null;
}

function startCase(s: CaseFilesState, ctx: GameCtx) {
  s.caseNo += 1;
  s.caseIdx = pickCase(s, ctx);
  s.info = CASES[s.caseIdx];
  s.insider = chooseInsider(s, ctx);
  if (s.insider >= 0) s.insiderTimes[s.insider] += 1;
  const detectives = s.ids.map((_, i) => i).filter((i) => i !== s.insider);
  const c = makeCase(detectives.length, ctx);
  s.suspects = c.suspects;
  s.culprit = c.culprit;
  s.hands = s.ids.map(() => []);
  detectives.forEach((seat, k) => (s.hands[seat] = c.hands[k]));
  s.handRound = s.hands.map((h) => h.map(() => 0));
  s.posts = s.ids.map(() => null);
  s.board = [];
  s.lockS = s.ids.map(() => -1);
  s.lockSeen = s.ids.map(() => 0);
  s.votes = s.ids.map(() => -1);
  s.round = 0;
  setPhase(s, ctx, "brief", BRIEF_MS);
}

function startShare(s: CaseFilesState, ctx: GameCtx, round: number) {
  s.round = round;
  s.posts = s.ids.map(() => null);
  setPhase(s, ctx, "share", SHARE_MS);
  syncSettle(s, ctx);
}

/** Close a share round: detectives who didn't post send their next card; everything goes on the board. */
function closeShare(s: CaseFilesState, ctx: GameCtx) {
  s.ids.forEach((_, seat) => {
    if (seat === s.insider || s.posts[seat]) return;
    const k = s.handRound[seat].findIndex((r) => r === 0);
    if (k >= 0) {
      s.handRound[seat][k] = s.round;
      s.posts[seat] = s.hands[seat][k];
    }
  });
  s.posts.forEach((f, seat) => {
    if (f) s.board.push({ by: s.ids[seat], fact: f, round: s.round });
  });
  s.posts = s.ids.map(() => null);
  if (s.round < SHARE_ROUNDS) startShare(s, ctx, s.round + 1);
  else {
    setPhase(s, ctx, "verdict", VERDICT_MS);
    syncSettle(s, ctx);
  }
}

/** Share rounds the players have already seen on the board. */
function revealed(s: CaseFilesState): number {
  if (s.phase === "brief") return 0;
  if (s.phase === "share") return s.round - 1;
  return SHARE_ROUNDS;
}

function acted(s: CaseFilesState, seat: number): boolean {
  if (s.phase === "share") return s.posts[seat] !== null || (seat !== s.insider && s.handRound[seat].every((r) => r > 0));
  if (s.phase === "verdict") return s.lockS[seat] >= 0 && (s.insider < 0 || s.votes[seat] >= 0);
  return false;
}

/** Keep `settleAt` in step with "everyone connected has acted". */
function syncSettle(s: CaseFilesState, ctx: GameCtx): boolean {
  if (s.phase !== "share" && s.phase !== "verdict") return false;
  const online = s.ids.map((_, i) => i).filter((i) => isOnline(ctx, s.ids[i]));
  const allIn = online.length > 0 && online.every((i) => acted(s, i));
  const before = s.settleAt;
  if (!allIn) s.settleAt = null;
  else if (s.settleAt === null) s.settleAt = ctx.now();
  return before !== s.settleAt;
}

const deadline = (s: CaseFilesState) => (s.settleAt === null ? s.endsAt : Math.min(s.endsAt, s.settleAt + SETTLE_MS));

function scoreCase(s: CaseFilesState, ctx: GameCtx) {
  const points = s.ids.map(() => 0);
  const counts = s.ids.map(() => 0);
  for (const t of s.votes) if (t >= 0) counts[t] += 1;
  const max = Math.max(0, ...counts);
  const top = max > 0 && counts.filter((c) => c === max).length === 1 ? counts.indexOf(max) : -1;
  const unmasked = s.insider >= 0 && top === s.insider;
  let fooled = 0;
  s.ids.forEach((_, seat) => {
    if (seat === s.insider) return;
    if (s.lockS[seat] === s.culprit) points[seat] += POINTS.solveBase - s.lockSeen[seat];
    else fooled += 1;
    if (s.insider >= 0 && s.votes[seat] === s.insider) points[seat] += POINTS.unmask;
  });
  if (s.insider >= 0) points[s.insider] = fooled * POINTS.fooled + (unmasked ? 0 : POINTS.escape);
  points.forEach((p, i) => (s.scores[i] += p));
  const culprit = s.suspects[s.culprit];
  s.results.push({
    caseNo: s.caseNo,
    title: s.info.title,
    culprit: s.culprit,
    culpritName: `${culprit.face} ${culprit.name}`,
    insider: s.insider >= 0 ? s.ids[s.insider] : null,
    accused: s.ids.map((id, i) => ({ by: id, suspect: s.lockS[i], seen: s.lockSeen[i] })),
    votes: s.votes.flatMap((t, v) => (t >= 0 ? [{ voter: s.ids[v], target: s.ids[t] }] : [])),
    unmasked,
    points: Object.fromEntries(s.ids.map((id, i) => [id, points[i]])),
    fakes: s.board.flatMap((c, i) => (holds(culprit, c.fact) ? [] : [i])),
  });
  setPhase(s, ctx, "reveal", REVEAL_MS);
}

function endGame(s: CaseFilesState, ctx: GameCtx) {
  setPhase(s, ctx, "final", 0);
  const scores = Object.fromEntries(s.ids.map((id, i) => [id, s.scores[i]]));
  const winners = topScorers(scores);
  const name = (id: string) => ctx.player(id)?.name ?? "Someone";
  const best = winners.length ? scores[winners[0]] : 0;
  const pts = `${best} point${best === 1 ? "" : "s"}`;
  let headline: string;
  if (!winners.length) headline = "Nobody cracked a case in Case Files";
  else if (winners.length === 1) headline = `${name(winners[0])} wins Case Files with ${pts}`;
  else headline = `${winners.length} detectives tie in Case Files with ${pts}`;
  ctx.end({ winners, headline, scores });
}

function runClock(s: CaseFilesState, ctx: GameCtx): boolean {
  if (s.phase === "final") return false;
  if (ctx.now() < deadline(s)) return false;
  switch (s.phase) {
    case "brief":
      startShare(s, ctx, 1);
      break;
    case "share":
      closeShare(s, ctx);
      break;
    case "verdict":
      scoreCase(s, ctx);
      break;
    case "reveal":
      if (s.caseNo >= s.cases) endGame(s, ctx);
      else startCase(s, ctx);
      break;
  }
  return true;
}

// ---------- bots ----------

interface BotPlan {
  key: string;
  at: number;
}
const botPlans = new WeakMap<CaseFilesState, Map<string, BotPlan>>();

/** The suspect that breaks the fewest posted clues (the bot's own cards are certain). */
function botSuspect(s: CaseFilesState, seat: number, ctx: GameCtx): number {
  const mine = s.hands[seat] ?? [];
  const sure = fitting(s.suspects, mine);
  const pool = sure.length ? sure : s.suspects.map((_, i) => i);
  const br = breaks(s.suspects, s.board.map((c) => c.fact));
  const best = Math.min(...pool.map((i) => br[i]));
  const top = pool.filter((i) => br[i] === best);
  return top[randInt(ctx, top.length)];
}

function botMove(s: CaseFilesState, botId: string, ctx: GameCtx): CaseFilesAction | null {
  const seat = s.ids.indexOf(botId);
  if (seat < 0 || (s.phase !== "share" && s.phase !== "verdict")) return null;
  if (acted(s, seat)) return null;
  let plans = botPlans.get(s);
  if (!plans) botPlans.set(s, (plans = new Map()));
  const key = `${s.caseNo}:${s.phase}:${s.round}`;
  const plan = plans.get(botId);
  const now = ctx.now();
  if (!plan || plan.key !== key) {
    const room = (s.phase === "share" ? SHARE_MS : VERDICT_MS) - 4_000;
    plans.set(botId, { key, at: now + Math.min(room, 3_000 + rnd(ctx) * 9_000) });
    return null;
  }
  if (now < plan.at) return null;
  const insider = seat === s.insider;
  if (s.phase === "share") {
    if (!insider) {
      const k = s.handRound[seat].findIndex((r) => r === 0);
      return k >= 0 ? { type: "post", card: k } : null;
    }
    // Frame someone: a false fact that's true of a random innocent.
    const innocents = s.suspects.map((_, i) => i).filter((i) => i !== s.culprit);
    const framed = s.suspects[innocents[randInt(ctx, innocents.length)]];
    const a = ATTRS[randInt(ctx, 3)];
    const fact: Fact = { a, v: framed.t[a], not: false };
    if (!holds(s.suspects[s.culprit], fact)) return { type: "plant", fact };
    return { type: "plant", fact: { a, v: s.suspects[s.culprit].t[a], not: true } };
  }
  if (s.lockS[seat] < 0) {
    const pick = insider ? (s.culprit + 1 + randInt(ctx, SUSPECTS - 1)) % SUSPECTS : botSuspect(s, seat, ctx);
    return { type: "lock", suspect: pick };
  }
  // Vote for whoever posted the most clues the bot's suspect breaks.
  const mySuspect = s.suspects[insider ? s.culprit : s.lockS[seat]];
  const others = s.ids.map((_, i) => i).filter((i) => i !== seat);
  const blame = others.map((i) => s.board.filter((c) => c.by === s.ids[i] && !holds(mySuspect, c.fact)).length);
  const worst = Math.max(...blame);
  const cands = others.filter((_, k) => blame[k] === worst);
  return { type: "vote", target: s.ids[cands[randInt(ctx, cands.length)]] };
}

// ---------- the game ----------

export const casefiles: GameDef<CaseFilesState, CaseFilesAction> = {
  id: "casefiles",

  setup(ctx) {
    const set = readSettings(config.settings, ctx.settings);
    const ids = ctx.players.map((p) => p.id);
    const used = Array.isArray(ctx.memory.used) ? (ctx.memory.used as unknown[]).filter((x): x is number => Number.isInteger(x) && (x as number) >= 0 && (x as number) < CASES.length) : [];
    const s: CaseFilesState = {
      ids,
      cases: Math.max(1, Math.min(3, Number(set.cases) || 2)),
      insiderOn: set.insider !== "off",
      caseNo: 0,
      phase: "brief",
      round: 0,
      endsAt: 0,
      phaseMs: 0,
      settleAt: null,
      caseIdx: 0,
      info: CASES[0],
      suspects: [],
      culprit: 0,
      insider: -1,
      hands: [],
      handRound: [],
      posts: [],
      board: [],
      lockS: [],
      lockSeen: [],
      votes: [],
      scores: ids.map(() => 0),
      insiderTimes: ids.map(() => 0),
      usedCases: used.length >= CASES.length ? [] : used,
      results: [],
    };
    startCase(s, ctx);
    return s;
  },

  action(s, playerId, action, ctx) {
    if (s.phase === "final") return false;
    const seat = s.ids.indexOf(playerId);
    if (seat < 0) return false;
    const moved = runClock(s, ctx);
    const a: unknown = action;
    if (!a || typeof a !== "object" || Array.isArray(a)) return moved;
    const { type } = a as { type?: unknown };
    const phase = s.phase as Phase;
    let done = false;
    if (type === "post") {
      const card = (a as { card?: unknown }).card;
      if (phase === "share" && seat !== s.insider && !s.posts[seat] && Number.isInteger(card)) {
        const k = card as number;
        if (k >= 0 && k < s.hands[seat].length && s.handRound[seat][k] === 0) {
          s.handRound[seat][k] = s.round;
          s.posts[seat] = s.hands[seat][k];
          done = true;
        }
      }
    } else if (type === "plant") {
      const fact = (a as { fact?: unknown }).fact;
      if (phase === "share" && seat === s.insider && !s.posts[seat] && isFact(fact)) {
        s.posts[seat] = { a: fact.a, v: fact.v, not: fact.not };
        done = true;
      }
    } else if (type === "lock") {
      const sus = (a as { suspect?: unknown }).suspect;
      if ((phase === "brief" || phase === "share" || phase === "verdict") && s.lockS[seat] < 0 && Number.isInteger(sus) && (sus as number) >= 0 && (sus as number) < s.suspects.length) {
        s.lockS[seat] = sus as number;
        s.lockSeen[seat] = revealed(s);
        done = true;
      }
    } else if (type === "vote") {
      const t = s.ids.indexOf((a as { target?: unknown }).target as string);
      if (phase === "verdict" && s.insider >= 0 && t >= 0 && t !== seat && s.votes[seat] !== t) {
        s.votes[seat] = t;
        done = true;
      }
    }
    if (done) syncSettle(s, ctx);
    return moved || done;
  },

  tick(s, ctx) {
    if (s.phase === "final") return false;
    const changed = syncSettle(s, ctx);
    return runClock(s, ctx) || changed;
  },
  tickMs: 250,

  bot(s, botId, ctx) {
    return botMove(s, botId, ctx);
  },

  view(s, viewerId): CaseFilesView {
    const seat = s.ids.indexOf(viewerId);
    const me = seat >= 0;
    const insider = me && seat === s.insider;
    const over = s.phase === "reveal" || s.phase === "final";
    return {
      phase: s.phase,
      caseNo: s.caseNo,
      cases: s.cases,
      round: s.phase === "brief" ? 0 : s.round,
      endsAt: s.phase === "final" ? 0 : deadline(s),
      phaseMs: s.phaseMs,
      info: s.info,
      suspects: s.suspects,
      order: s.ids,
      insiderMode: s.insider >= 0,
      board: s.board,
      posted: s.phase === "share" ? s.ids.filter((_, i) => acted(s, i)) : [],
      locked: s.ids.filter((_, i) => s.lockS[i] >= 0),
      voted: s.phase === "verdict" ? s.ids.filter((_, i) => s.votes[i] >= 0) : [],
      role: me ? (insider ? "insider" : "detective") : null,
      hand: me && !insider ? s.hands[seat] : null,
      handRound: me && !insider ? s.handRound[seat] : null,
      myPost: me ? s.posts[seat] ?? null : null,
      myLock: me && s.lockS[seat] >= 0 ? { suspect: s.lockS[seat], seen: s.lockSeen[seat] } : null,
      myVote: me && s.votes[seat] >= 0 ? s.ids[s.votes[seat]] : null,
      culprit: insider || over ? s.culprit : null,
      scores: Object.fromEntries(s.ids.map((id, i) => [id, s.scores[i]])),
      results: s.phase === "reveal" ? s.results.slice(-1) : s.phase === "final" ? s.results : [],
    };
  },

  playerLeft(s, _id, ctx) {
    runClock(s, ctx);
    syncSettle(s, ctx);
  },

  playerReturned(s, _id, ctx) {
    runClock(s, ctx);
    syncSettle(s, ctx);
  },
};

export default casefiles;
