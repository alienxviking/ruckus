import { assert, makeTestCtx } from "../../shared/testing";
import type { Settings } from "../../shared/settings";
import game, { type DeepCutState } from "./server";
import { CATEGORIES, type Category } from "./data";
import { POINTS, READY_MS, REVEAL_MS, REVEAL_VOTE_MS, display, matchAnswer, norm, tierBounds, tierOf, type DeepCutView } from "./shared";

let passed = 0;
function test(name: string, fn: () => void) {
  try {
    fn();
    passed++;
  } catch (e) {
    console.error(`✗ ${name}\n  ${(e as Error).message}`);
    process.exitCode = 1;
  }
}

const cat = (id: string): Category => {
  const c = CATEGORIES.find((x) => x.id === id);
  if (!c) throw new Error(`no category ${id}`);
  return c;
};
const entryOf = (c: Category, text: string) => {
  const i = matchAnswer(c, text);
  return i >= 0 ? display(c.answers[i]) : null;
};

function start(n: number, opts: { seed?: number; settings?: Settings; bots?: number; memory?: Record<string, unknown> } = {}) {
  const t = makeTestCtx(n, opts.seed ?? 7, opts.settings ?? {}, opts.bots ?? 0, opts.memory ?? {});
  const s: DeepCutState = game.setup(t.ctx);
  return { t, s };
}
type G = ReturnType<typeof start>;
const act = (g: G, who: string, a: unknown) => game.action(g.s, who, a, g.t.ctx);
const tick = (g: G) => game.tick!(g.s, g.t.ctx);
/** Read through a function so TypeScript doesn't narrow the phase between actions. */
const phase = (g: G): string => g.s.phase;
const view = (g: G, id: string) => game.view(g.s, id, g.t.ctx) as DeepCutView;
function begin(g: G) {
  g.t.advance(READY_MS);
  tick(g);
  assert(phase(g) === "answer", "answer phase after the countdown");
}
/** Force this round's category (for predictable scoring tests). */
const useCat = (g: G, id: string) => (g.s.plan[g.s.round] = id);
const entry = (c: Category, i: number) => display(c.answers[i]);

// ---------- matching ----------

test("normalising: accents, case, articles, punctuation, spaces", () => {
  assert(norm("The Lion King") === "lionking");
  assert(norm("  spider-MAN ") === "spiderman");
  assert(norm("Crème Brûlée") === "cremebrulee");
  assert(norm("Tom & Jerry") === "tomandjerry");
  assert(norm("A") === "a", "a lone article stays");
});

test("aliases match their entry", () => {
  assert(entryOf(cat("vegetable"), "bhindi") === "Ladyfinger");
  assert(entryOf(cat("vegetable"), "Okra") === "Ladyfinger");
  assert(entryOf(cat("bollyactor"), "SRK") === "Shah Rukh Khan");
  assert(entryOf(cat("bollyactor"), "shahrukh khan") === "Shah Rukh Khan");
  assert(entryOf(cat("europe"), "Holland") === "Netherlands");
  assert(entryOf(cat("indiancity"), "bombay") === "Mumbai");
});

test("articles, plurals and accents are tolerated", () => {
  assert(entryOf(cat("animated"), "lion king") === "The Lion King");
  assert(entryOf(cat("animated"), "The Incredibles") === "The Incredibles");
  assert(entryOf(cat("fruit"), "mangoes") === "Mango");
  assert(entryOf(cat("fruit"), "Cherries") === "Cherry");
  assert(entryOf(cat("fruit"), "bananas") === "Banana");
  assert(entryOf(cat("cheese"), "gruyere") === "Gruyère");
  assert(entryOf(cat("pokemon"), "farfetchd") === "Farfetch'd");
});

test("fuzzy: 1 typo from 4 letters, 2 from 8, sound-alikes, swaps", () => {
  assert(entryOf(cat("fruit"), "bananna") === "Banana", "banana +1");
  assert(entryOf(cat("fruit"), "pinaple") === "Pineapple", "pineapple -2 (9 letters)");
  assert(entryOf(cat("fruit"), "aple") === "Apple", "1 typo on a 5-letter answer");
  assert(entryOf(cat("fruit"), "fgi") === null, "3-letter answers: exact only");
  assert(entryOf(cat("fruit"), "durain") === "Durian", "a swap is one typo");
  assert(entryOf(cat("fruit"), "strawbery") === "Strawberry");
  assert(entryOf(cat("fruit"), "watermellon") === "Watermelon");
  assert(entryOf(cat("fruit"), "pinapple") === "Pineapple");
  assert(entryOf(cat("fruit"), "papya") === "Papaya");
  assert(entryOf(cat("vegetable"), "brocolli") === "Broccoli");
  assert(entryOf(cat("vegetable"), "cauliflwer") === "Cauliflower");
  assert(entryOf(cat("bollyactor"), "sharukh khan") === "Shah Rukh Khan");
  assert(entryOf(cat("bollyactor"), "hritik roshan") === "Hrithik Roshan");
  assert(entryOf(cat("europe"), "switzerlnd") === "Switzerland");
  assert(entryOf(cat("zoo"), "girafe") === "Giraffe");
  // Not too loose: different real things stay different.
  assert(entryOf(cat("fruit"), "lime") === "Lime" && entryOf(cat("fruit"), "lemon") === "Lemon");
  assert(entryOf(cat("fruit"), "pear") === "Pear" && entryOf(cat("fruit"), "peach") === "Peach");
  assert(entryOf(cat("europe"), "australia") === null, "Australia isn't Austria");
  assert(entryOf(cat("fruit"), "duriann") === "Durian");
  assert(entryOf(cat("fruit"), "skateboard") === null, "nonsense");
  assert(matchAnswer(cat("fruit"), "") === -1 && matchAnswer(cat("fruit"), "   ") === -1, "blank");
});

// ---------- data sanity ----------

test("every category: 25+ answers, gems on the rare end, no clashing aliases", () => {
  const ids = new Set<string>();
  for (const c of CATEGORIES) {
    assert(!ids.has(c.id), `duplicate id ${c.id}`);
    ids.add(c.id);
    assert(c.prompt.length > 2, `${c.id}: prompt`);
    assert(c.answers.length >= 25 && c.answers.length <= 95, `${c.id}: ${c.answers.length} answers`);
    assert(c.gems.length >= 1 && c.gems.length <= 3, `${c.id}: 1-3 gems`);
    const seen = new Map<string, number>();
    c.answers.forEach((e, i) => {
      for (const alias of e.split("|")) {
        const k = norm(alias);
        assert(k.length > 0, `${c.id}: empty alias in "${e}"`);
        const prev = seen.get(k);
        assert(prev === undefined || prev === i, `${c.id}: "${alias}" in both "${c.answers[prev ?? 0]}" and "${e}"`);
        seen.set(k, i);
      }
      // Each entry's own display form must find itself.
      assert(matchAnswer(c, display(e)) === i, `${c.id}: "${display(e)}" matches entry ${matchAnswer(c, display(e))}, not ${i}`);
    });
    const { solidEnd } = tierBounds(c.answers.length);
    for (const g of c.gems) {
      const i = matchAnswer(c, g);
      assert(i >= 0 && display(c.answers[i]) === g, `${c.id}: gem "${g}" is not an entry`);
      assert(i >= solidEnd, `${c.id}: gem "${g}" (#${i}) isn't in the rare half`);
    }
  }
  assert(CATEGORIES.length >= 55, `only ${CATEGORIES.length} categories`);
});

test("tiers: first 20% common, next 30% solid, rest rare, gems are Deep Cuts", () => {
  const c = cat("fruit");
  const { commonEnd, solidEnd } = tierBounds(c.answers.length);
  assert(tierOf(c, 0) === "common" && tierOf(c, commonEnd - 1) === "common");
  assert(tierOf(c, commonEnd) === "solid" && tierOf(c, solidEnd - 1) === "solid");
  assert(tierOf(c, solidEnd) === "rare");
  assert(tierOf(c, matchAnswer(c, "jackfruit")) === "gem");
  assert(tierOf(c, -1) === "unknown");
});

// ---------- flow & scoring ----------

test("scoring: tier points, shared answers score 1 each", () => {
  const g = start(4);
  begin(g);
  useCat(g, "fruit");
  const c = cat("fruit");
  const { commonEnd, solidEnd } = tierBounds(c.answers.length);
  act(g, "p0", { type: "lock", text: "apple" });
  act(g, "p1", { type: "lock", text: "Apples" });
  act(g, "p2", { type: "lock", text: entry(c, commonEnd) });
  act(g, "p3", { type: "lock", text: "jackfruit" });
  assert(phase(g) === "reveal", "all locked -> reveal early");
  const v = view(g, "p0");
  const [a, b, solid, gem] = v.reveal!.picks;
  assert(a.shared && b.shared && a.points === POINTS.shared && b.points === 1, "shared apple");
  assert(solid.tier === "solid" && solid.points === POINTS.solid, "solid");
  assert(gem.tier === "gem" && gem.points === POINTS.gem, "gem");
  assert(v.reveal!.common.length === 3 && v.reveal!.common[0] === "Apple");
  assert(v.reveal!.gems.includes("Jackfruit"));
  assert(v.reveal!.could.length === 3, "three could-have-saids");
  for (const name of v.reveal!.could) assert(matchAnswer(c, name) >= solidEnd && !c.gems.includes(name), `${name} is rare, not a gem`);
  g.t.advance(REVEAL_MS);
  tick(g);
  assert(g.s.round === 1 && phase(g) === "answer", "next round");
  assert(g.s.scores.join() === "1,1,3,10" && g.s.deepCuts.join() === "0,0,0,1", `scores ${g.s.scores}`);
});

test("rare answer scores 6; blank and unknown score 0", () => {
  const g = start(3);
  begin(g);
  useCat(g, "fruit");
  const c = cat("fruit");
  act(g, "p0", { type: "lock", text: entry(c, c.answers.length - 1) });
  act(g, "p1", { type: "lock", text: "Zzyzx berry" });
  g.t.advance(g.s.answerMs);
  tick(g);
  assert(phase(g) === "reveal", "timer ends the round");
  const picks = view(g, "p0").reveal!.picks;
  assert(picks[0].tier === "rare" && picks[0].points === 6);
  assert(picks[1].tier === "unknown" && picks[1].points === 0);
  assert(picks[2].tier === "blank" && picks[2].points === 0);
});

test("unknown answers: majority of the other humans allow it -> 3 points", () => {
  const g = start(4);
  begin(g);
  useCat(g, "fruit");
  act(g, "p0", { type: "lock", text: "Moon melon" });
  for (const id of ["p1", "p2", "p3"]) act(g, id, { type: "lock", text: "apple" });
  assert(g.s.phaseMs === REVEAL_VOTE_MS, "longer reveal when there's something to vote on");
  let p = view(g, "p1").reveal!.picks[0];
  assert(p.need === 2 && p.canAllow && !view(g, "p0").reveal!.picks[0].canAllow, "3 others: need 2; author can't vote");
  assert(act(g, "p0", { type: "allow", player: "p0" }) === false, "no self-allow");
  act(g, "p1", { type: "allow", player: "p0" });
  p = view(g, "p1").reveal!.picks[0];
  assert(p.votes === 1 && !p.allowed && p.points === 0 && view(g, "p1").reveal!.picks[0].mine);
  act(g, "p2", { type: "allow", player: "p0" });
  p = view(g, "p3").reveal!.picks[0];
  assert(p.allowed && p.points === POINTS.allowed, "allowed");
  act(g, "p2", { type: "allow", player: "p0" }); // take it back
  assert(!view(g, "p3").reveal!.picks[0].allowed, "vote withdrawn");
  act(g, "p2", { type: "allow", player: "p0" });
  assert(act(g, "p1", { type: "allow", player: "p1" }) === false, "can't allow a listed answer");
  g.t.advance(REVEAL_VOTE_MS);
  tick(g);
  assert(g.s.scores[0] === 3, `allowed answer banked 3, got ${g.s.scores[0]}`);
});

test("solo: no voting, unknown = 0, game ends with a score", () => {
  const g = start(1, { settings: { rounds: 5 } });
  begin(g);
  assert(!view(g, "p0").voting, "no voting solo");
  for (let r = 0; r < 5; r++) {
    assert(phase(g) === "answer" && g.s.round === r, `round ${r}`);
    const c = cat(g.s.plan[r]);
    act(g, "p0", { type: "lock", text: r === 0 ? "Not a real thing" : display(c.answers[c.answers.length - 1]) });
    assert(phase(g) === "reveal", "solo lock ends the round");
    if (r === 0) {
      assert(g.s.phaseMs === REVEAL_MS, "no vote time solo");
      assert(!view(g, "p0").reveal!.picks[0].canAllow);
    }
    act(g, "p0", { type: "next" });
  }
  assert(g.t.result !== null && phase(g) === "final", "ended");
  const score = g.t.result!.scores!.p0;
  assert(typeof score === "number" && score >= 4 * 6, `score ${score}`);
  assert(/^Player0 scored \d+ in Deep Cut/.test(g.t.result!.headline), g.t.result!.headline);
  assert(view(g, "p0").history!.length === 5);
});

test("lock, edit, drafts and early end (1 try)", () => {
  const g = start(2, { settings: { tries: 1 } });
  assert(act(g, "p0", { type: "lock", text: "apple" }) === false, "no answers during the countdown");
  begin(g);
  useCat(g, "fruit");
  assert(act(g, "p0", { type: "lock" }) === false, "can't lock a blank");
  act(g, "p0", { type: "draft", text: "  kiwi  " });
  assert(view(g, "p0").mine === "kiwi" && view(g, "p1").mine === "", "drafts are private");
  assert(view(g, "spec").mine === null, "spectators see no answers");
  act(g, "p0", { type: "lock" });
  assert(view(g, "p1").locked[0] && view(g, "spec").locked[0], "everyone sees who locked");
  assert(act(g, "p0", { type: "draft", text: "mango" }) === false, "locked: no drafts");
  act(g, "p0", { type: "unlock" });
  act(g, "p0", { type: "lock", text: "mango" });
  assert(phase(g) === "answer", "p1 still thinking");
  act(g, "p1", { type: "lock", text: "fig" });
  assert(phase(g) === "reveal", "everyone locked -> reveal");
  assert(view(g, "spec").reveal!.picks[0].text === "mango");
});

test("timeout: unlocked drafts still count", () => {
  const g = start(2);
  begin(g);
  useCat(g, "fruit");
  act(g, "p0", { type: "draft", text: "papaya" });
  g.t.advance(g.s.answerMs - 1);
  tick(g);
  assert(phase(g) === "answer");
  g.t.advance(1);
  tick(g);
  assert(phase(g) === "reveal" && view(g, "p1").reveal!.picks[0].canon === "Papaya");
  assert(act(g, "p1", { type: "lock", text: "fig" }) === false, "too late");
});

test("away players stop holding the round after 30s", () => {
  const g = start(3);
  begin(g);
  act(g, "p0", { type: "lock", text: "apple" });
  act(g, "p1", { type: "lock", text: "banana" });
  g.t.ctx.players[2].connected = false;
  game.playerLeft!(g.s, "p2", g.t.ctx);
  tick(g);
  assert(phase(g) === "answer", "just dropped: still waiting");
  g.t.advance(29_000);
  tick(g);
  assert(phase(g) === "answer");
  g.t.advance(1_500);
  tick(g);
  assert(phase(g) === "reveal", "gone 30s+: round moves on");
});

test("reveal ends early once every connected human presses Next; bots don't count", () => {
  const g = start(3, { bots: 1 });
  begin(g);
  for (const id of ["p0", "p1"]) act(g, id, { type: "lock", text: "apple" });
  act(g, "bot-0", { type: "lock", text: "fig" });
  assert(phase(g) === "reveal");
  act(g, "p0", { type: "next" });
  assert(phase(g) === "reveal");
  act(g, "p1", { type: "next" });
  assert(phase(g) === "answer" && g.s.round === 1);
});

test("bots finish a whole game with sensible answers", () => {
  const g = start(4, { bots: 4, seed: 3 });
  let guard = 0;
  while (!g.t.result && guard++ < 10_000) {
    g.t.advance(250);
    tick(g);
    for (const id of g.t.ids) {
      const a = game.bot!(g.s, id, g.t.ctx);
      if (a) act(g, id, a);
    }
  }
  assert(g.t.result, "game ended");
  assert(g.s.history.length === 5, "five rounds");
  for (const r of g.s.history) for (const p of r.picks) assert(p.tier !== "unknown" && p.tier !== "blank", `bot answer "${p.text}" ${p.tier}`);
  assert(/wins Deep Cut|tie on|Nobody/.test(g.t.result!.headline), g.t.result!.headline);
});

test("determinism: same seed, same categories; memory avoids repeats", () => {
  const a = start(1, { seed: 99 });
  const b = start(1, { seed: 99 });
  const c = start(1, { seed: 100 });
  assert(a.s.plan.join() === b.s.plan.join(), "same seed same plan");
  assert(a.s.plan.join() !== c.s.plan.join(), "different seed differs");
  assert(new Set(a.s.plan).size === a.s.plan.length, "no repeats in a game");
  const memory: Record<string, unknown> = {};
  const first = start(2, { seed: 1, memory }).s.plan;
  const second = start(2, { seed: 1, memory }).s.plan;
  assert(!second.some((id) => first.includes(id)), "next game avoids the last one's categories");
  assert((memory.used as string[]).length === 10);
  const many = start(1, { settings: { rounds: 10, answerSec: 45 } });
  assert(many.s.plan.length === 10 && many.s.answerMs === 45_000, "settings");
  const bad = start(1, { settings: { rounds: 7 } });
  assert(bad.s.plan.length === 5, "invalid setting -> default");
});

test("bad actions are ignored", () => {
  const g = start(2);
  begin(g);
  for (const a of [null, 3, "x", [], { type: "nope" }, { type: "draft", text: 5 }, { type: "lock", text: "x".repeat(500) }, { type: "allow", player: "p1" }])
    assert(act(g, "p0", a) === false, `rejected ${JSON.stringify(a)}`);
  assert(act(g, "stranger", { type: "lock", text: "apple" }) === false, "non-participant");
  act(g, "p0", { type: "lock", text: "a".repeat(60) });
  assert(g.s.tries[0][0].length === 40, "capped at 40");
});

test("3 tries: add, remove, auto-lock at 3, rarest one scores", () => {
  const g = start(2);
  begin(g);
  useCat(g, "fruit");
  const c = cat("fruit");
  assert(view(g, "p0").maxTries === 3, "3 tries by default");
  assert(act(g, "p0", { type: "add", text: "apple" }) && act(g, "p0", { type: "add", text: "  durian " }), "add two");
  assert(act(g, "p0", { type: "add", text: "Apples" }) === false, "same answer twice");
  const tries = view(g, "p0").tries!;
  assert(tries.length === 2 && tries[0].check === "Apple" && tries[1].check === "Durian", "each try is spell-checked");
  assert(view(g, "p1").tries!.length === 0 && view(g, "spec").tries === null, "tries are private");
  assert(act(g, "p0", { type: "remove", i: 0 }) && view(g, "p0").tries!.length === 1, "remove");
  act(g, "p0", { type: "add", text: "banana" });
  assert(!view(g, "p0").locked[0], "2 tries: still open");
  act(g, "p0", { type: "add", text: "zzqx fruit" });
  assert(view(g, "p0").locked[0], "3rd try locks in");
  assert(act(g, "p0", { type: "add", text: "kiwi" }) === false, "no 4th");
  act(g, "p1", { type: "draft", text: "mango" });
  act(g, "p1", { type: "lock" });
  assert(phase(g) === "reveal");
  const picks = view(g, "spec").reveal!.picks;
  const durian = tierOf(c, matchAnswer(c, "durian"));
  assert(picks[0].canon === "Durian" && picks[0].points === POINTS[durian === "gem" ? "gem" : durian === "rare" ? "rare" : durian === "solid" ? "solid" : "common"], "rarest try scores");
  assert(picks[0].alts!.join() === "banana,zzqx fruit", "other tries shown");
  assert(picks[1].canon === "Mango", "a lone draft counts on lock");
});

test("easy mix leaves the hard categories out; Everything brings them back", () => {
  for (let seed = 1; seed < 40; seed++) {
    const g = start(1, { seed, settings: { rounds: 10 } });
    for (const id of g.s.plan) assert(!["element", "greekgod", "painter", "eurocapital", "usstate"].includes(id), `easy mix picked ${id}`);
  }
  let hard = false;
  for (let seed = 1; seed < 40 && !hard; seed++) hard = start(1, { seed, settings: { rounds: 10, mix: "all" } }).s.plan.some((id) => ["element", "greekgod", "painter"].includes(id));
  assert(hard, "Everything includes hard ones");
});

console.log(`${process.exitCode ? "✗" : "✓"} deepcut: ${passed} tests passed`);
