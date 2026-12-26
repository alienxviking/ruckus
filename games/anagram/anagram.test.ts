import anagram, { type RushState } from "./server";
import { config } from "./config";
import { allWords, answersFor, makeRack, rackCount } from "./dict";
import { isBlocked } from "./blocked";
import { rackProblem, wordPoints, type NoEvent, type OkEvent, type RushEvent, type RushView } from "./shared";
import { readSettings } from "../../shared/settings";
import { assert, makeTestCtx } from "../../shared/testing";

// ---- scoring and the tile rule ----
assert(wordPoints("cat") === 1 && wordPoints("cats") === 2 && wordPoints("crate") === 4, "3/4/5 letters");
assert(wordPoints("teacher") === 12 && wordPoints("cheater") === 12 && wordPoints("reheat") === 6, "6 and 7 letters");
assert(rackProblem("tee", "teacher") === null, "a doubled tile can be used twice");
assert(rackProblem("teeth", "teacher") === "many", "but not three times (and only one T)");
assert(rackProblem("hatch", "teacher") === "many", "one H only");
assert(rackProblem("zoo", "teacher") === "letters", "letters not in the rack");
assert(rackProblem("ace", "teacher") === null, "fits");

// ---- every shipped rack is healthy ----
{
  const n = rackCount();
  assert(n >= 500, `enough racks (${n})`);
  const words = new Set<string>();
  for (let id = 0; id < n; id++) {
    const rk = makeRack(id, () => 0.5);
    assert(rk.letters.length === 7 && rk.letters.slice().sort().join("") === [...rk.word].sort().join(""), `rack ${id} is its word's letters`);
    assert(rk.letters.join("") !== rk.word, `rack ${id} is shuffled`);
    assert(rk.answers.length >= 15, `rack ${id} (${rk.word}) has ${rk.answers.length} answers`);
    assert(rk.answers.includes(rk.word), `rack ${id} contains its Rush word`);
    assert(rk.common >= 10 && rk.common <= rk.answers.length, `rack ${id} has common words`);
    for (const w of rk.answers) {
      assert(w.length >= 3 && w.length <= 7 && rackProblem(w, rk.word) === null, `rack ${id} answer ${w} fits`);
      words.add(w);
    }
  }
  const all = allWords();
  assert(all.length === new Set(all).size, "no duplicate words");
  assert(all.every((w) => words.has(w)), "every listed word is an answer somewhere");
  const blocked = all.filter(isBlocked);
  assert(blocked.length === 0, `no blocked words accepted (${blocked.slice(0, 5)})`);
  for (const w of ["ass", "sex", "tit", "nude", "raped", "pissed", "shitty"]) assert(isBlocked(w), `blocklist covers ${w}`);
  for (const w of ["grape", "class", "button", "spicy", "title", "sextant", "butter"]) assert(!isBlocked(w), `blocklist spares ${w}`);
  assert(answersFor("through").answers.includes("rough") && !answersFor("through").answers.includes("hutch"), "answersFor");
  console.log(`  ${n} racks, ${all.length} words`);
}

const toPlay = (t: ReturnType<typeof makeTestCtx>, s: RushState) => {
  t.advance(3100);
  anagram.tick!(s, t.ctx);
  assert(s.phase === "play", "playing");
};

// ---- full solo game: rejections, every answer, no doubling ----
{
  const t = makeTestCtx(1);
  const s = anagram.setup(t.ctx) as RushState;
  assert(s.racks.length === 3 && s.roundMs === 60_000, "defaults: 3 racks, 60 s");
  const id = t.ids[0];
  const rk = s.racks[0];
  assert(anagram.action(s, id, { type: "word", r: 0, w: rk.answers[0] }, t.ctx) === false, "countdown");
  toPlay(t, s);
  const v0 = anagram.view(s, id, t.ctx) as RushView;
  assert(v0.reveal === null && v0.count === rk.answers.length, "answers hidden during play");
  assert(!JSON.stringify(v0).includes(`"${rk.word}"`), "the Rush word doesn't leak");
  for (const junk of [null, 5, "x", [], {}, { type: "word" }, { type: "word", r: 0, w: 7 }, { type: "word", r: 1, w: rk.answers[0] }, { type: "word", r: 0, w: "a".repeat(5000) }, { type: "finish", r: "0" }])
    assert(anagram.action(s, id, junk, t.ctx) === false, `junk ${JSON.stringify(junk)}`);
  const why = (w: string) => {
    const n = t.events.length;
    assert(anagram.action(s, id, { type: "word", r: 0, w }, t.ctx) === false, `refuse ${w}`);
    return (t.events[n].event as NoEvent).why;
  };
  const off = [..."abcdefghijklmnopqrstuvwxyz"].find((c) => !rk.word.includes(c))!;
  assert(why(rk.word.slice(0, 2) + off) === "letters", "letters");
  const single = [...rk.word].find((c) => rk.word.split(c).length === 2)!;
  assert(why(single + single + single) === "many", "used too often");
  assert(why(rk.word.slice(0, 2)) === "short", "short");
  const nonsense = [rk.word[6], rk.word[5], rk.word[4], rk.word[3], rk.word[2], rk.word[1], rk.word[0]].join("");
  if (!rk.answers.includes(nonsense)) assert(why(nonsense) === "word", "not a word");
  let expect = 0;
  for (const w of rk.answers) {
    const n = t.events.length;
    assert(anagram.action(s, id, { type: "word", r: 0, w: w.toUpperCase() }, t.ctx) !== false, `accept ${w}`);
    const ok = t.events[n].event as OkEvent;
    assert(ok.t === "ok" && ok.pts === wordPoints(w) && ok.rush === (w.length === 7), "ok event");
    expect += wordPoints(w);
  }
  assert(why(rk.answers[0]) === "dup", "dup");
  assert(t.events.filter((e) => (e.event as RushEvent).t === "rush").every((e) => e.except === id), "the Rush shout skips the finder");
  anagram.action(s, id, { type: "finish", r: 0 }, t.ctx);
  assert((s.phase as string) === "between", "finishing alone ends the rack");
  const v = anagram.view(s, id, t.ctx) as RushView;
  assert(v.me!.pts === expect && v.reveal!.rows[0].bonus === 0 && !v.reveal!.doubled, "solo: no doubling");
  assert(v.reveal!.missed.length === 0 && v.reveal!.rushMissed.length === 0, "nothing missed");
  // Play out the rest.
  for (let r = 1; r < 3; r++) {
    t.advance(12_100);
    anagram.tick!(s, t.ctx);
    assert(s.round === r && s.phase === "play", `rack ${r + 1}`);
    t.advance(60_000);
    anagram.tick!(s, t.ctx);
  }
  assert(t.result && t.result.scores![id] === expect && t.result.winners[0] === id, "solo result");
  const end = anagram.view(s, id, t.ctx) as RushView;
  assert(end.phase === "over" && end.reveal!.rushMissed[0] === s.racks[2].word, "missed Rush word revealed");
  assert(end.reveal!.missed.length > 0 && end.reveal!.missed.length <= 12 && end.reveal!.missed.every((w) => s.racks[2].answers.indexOf(w) < s.racks[2].common), "missed: common words only, max 12");
  console.log(`  solo: ${rk.answers.length} words, ${expect} points — ${t.result.headline}`);
}

// ---- 2 players: unique words double, shared ones don't; settings ----
{
  const t = makeTestCtx(2, 9, { rounds: 5, time: 45 });
  const s = anagram.setup(t.ctx) as RushState;
  assert(s.racks.length === 5 && s.roundMs === 45_000, "settings honoured");
  assert(new Set(s.racks.map((r) => r.id)).size === 5, "different racks");
  assert(readSettings(config.settings, { time: 7 }).time === 60, "bad setting falls back");
  toPlay(t, s);
  const [a, b] = t.ids;
  const rk = s.racks[0];
  const threes = rk.answers.filter((w) => w.length === 3);
  const fours = rk.answers.filter((w) => w.length >= 4 && w.length < 7);
  const shared = threes[0];
  const aOnly = fours[0];
  const bOnly = threes[1] ?? fours[1];
  for (const w of [shared, aOnly]) assert(anagram.action(s, a, { type: "word", r: 0, w }, t.ctx) !== false, `a plays ${w}`);
  for (const w of [shared, bOnly]) assert(anagram.action(s, b, { type: "word", r: 0, w }, t.ctx) !== false, `b plays ${w}`);
  // b sees a's count and points, not the words.
  const vb = anagram.view(s, b, t.ctx) as RushView;
  const rowA = vb.board.find((r) => r.id === a)!;
  assert(rowA.words === 2 && rowA.pts === wordPoints(shared) + wordPoints(aOnly), "board: counts and base points");
  assert(!JSON.stringify(vb).includes(`"${aOnly}"`), "board never shows words");
  const spec = anagram.view(s, "watcher", t.ctx) as RushView;
  assert(spec.me === null && spec.board.length === 2 && spec.letters.length === 7, "spectator view");
  // The Rush word is announced to everyone else.
  const n0 = t.events.length;
  anagram.action(s, a, { type: "word", r: 0, w: rk.word }, t.ctx);
  const shout = t.events.slice(n0).find((e) => (e.event as RushEvent).t === "rush");
  assert(shout && (shout.event as RushEvent).id === a && shout.except === a, "public Rush event");
  // Clock ends the rack: doubles settle.
  anagram.action(s, a, { type: "finish", r: 0 }, t.ctx);
  assert(s.phase === "play", "waits for b");
  t.advance(45_000);
  anagram.tick!(s, t.ctx);
  assert((s.phase as string) === "between", "clock ends the rack");
  const v = anagram.view(s, a, t.ctx) as RushView;
  const ra = v.reveal!.rows.find((r) => r.id === a)!;
  const rb = v.reveal!.rows.find((r) => r.id === b)!;
  assert(v.reveal!.doubled, "doubling on");
  assert(ra.bonus === wordPoints(aOnly) + 12 && ra.pts === wordPoints(shared) + 2 * wordPoints(aOnly) + 24, `a's unique words doubled (${ra.pts})`);
  assert(rb.bonus === wordPoints(bOnly) && rb.pts === wordPoints(shared) + 2 * wordPoints(bOnly), "b's unique word doubled");
  assert(!ra.words.find((w) => w.w === shared)!.unique && ra.words.find((w) => w.w === aOnly)!.unique, "unique flags");
  assert(v.reveal!.rushMissed.length === 0 && !v.reveal!.missed.includes(shared), "found words aren't 'missed'");
  assert(v.me!.total === ra.pts && v.board.find((r) => r.id === a)!.total === ra.pts, "totals include doubles");
  assert(anagram.action(s, b, { type: "word", r: 0, w: threes[2] }, t.ctx) === false, "no words between racks");
  t.advance(12_100);
  anagram.tick!(s, t.ctx);
  assert((s.phase as string) === "play" && s.round === 1 && !s.seats[a].finished, "rack 2");
  // b drops out; a finishing still waits 30 s for them.
  anagram.playerLeft!(s, b, t.ctx);
  anagram.action(s, a, { type: "finish", r: 1 }, t.ctx);
  assert((s.phase as string) === "play", "away player still counted for a while");
  t.advance(31_000);
  anagram.tick!(s, t.ctx);
  assert((s.phase as string) === "between", "leaver doesn't soft-lock");
}

// ---- memory: ~300 racks without repeats; determinism ----
{
  const memory: Record<string, unknown> = {};
  const seen = new Set<number>();
  for (let g = 0; g < 60; g++) {
    const s = anagram.setup(makeTestCtx(1, 100 + g, { rounds: 5 }, 0, memory).ctx) as RushState;
    for (const r of s.racks) {
      assert(!seen.has(r.id), `no repeats (game ${g})`);
      seen.add(r.id);
    }
  }
  assert((memory.recent as number[]).length === 300, "memory capped at 300");
  const x = anagram.setup(makeTestCtx(1, 5).ctx) as RushState;
  const y = anagram.setup(makeTestCtx(1, 5).ctx) as RushState;
  assert(JSON.stringify(x.racks) === JSON.stringify(y.racks), "deterministic (daily)");
}

// ---- bots play valid words at a human pace ----
{
  const t = makeTestCtx(3, 21, {}, 2);
  const s = anagram.setup(t.ctx) as RushState;
  let guard = 0;
  let firstAt = 0;
  let refused = 0;
  const start = t.ctx.now();
  while (!t.result && guard++ < 10_000) {
    t.advance(250);
    anagram.tick!(s, t.ctx);
    for (const id of ["bot-0", "bot-1"]) {
      const act = anagram.bot!(s, id, t.ctx);
      if (!act) continue;
      if (anagram.action(s, id, act, t.ctx) === false) refused++;
      else if (!firstAt) firstAt = t.ctx.now() - start;
    }
  }
  assert(t.result, "bots finish");
  assert(refused === 0, `bots only play valid words (${refused} refused)`);
  const counts = ["bot-0", "bot-1"].map((id) => s.seats[id].found.map((f) => f.length));
  const per = counts.flat();
  const answers = s.racks.map((r) => r.answers.length);
  assert(per.every((n) => n >= 4), `bots find words ${per}`);
  assert(per.every((n, i) => n <= Math.max(10, answers[i % 3] * 0.6)), `bots leave plenty to find ${per} of ${answers}`);
  assert(firstAt >= 3000 + 2500 + 3500, `bots think first (${firstAt})`);
  const v = anagram.view(s, "bot-0", t.ctx) as RushView;
  assert(v.reveal!.doubled && v.reveal!.rows.length === 3, "bot game reveal");
  console.log(`  bots found ${JSON.stringify(counts)} of ${answers}`);
}

console.log("✓ anagram");
