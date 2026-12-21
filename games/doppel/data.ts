// Doppelword phrases. Each clue is an adjective + noun; the twist is a same-meaning pair whose
// two words start with the same letter. `answer` is the intended pair (used for letter hints);
// any adjective from `adj` with any noun from `noun` that share a first letter also counts
// (a "creative twist"), as long as neither word is one of the clue's own words.

export interface Phrase {
  clue: [string, string];
  answer: [string, string];
  adj: string[];
  noun: string[];
  /** 1 easy, 2 medium, 3 hard. */
  tier: 1 | 2 | 3;
}

const P = (clue: string, answer: string, tier: 1 | 2 | 3, adj: string, noun: string): Phrase => {
  const [ca, cn] = clue.split(" ");
  const [aa, an] = answer.split(" ");
  const list = (s: string) => s.split(/\s*,\s*/).filter(Boolean);
  return { clue: [ca, cn], answer: [aa, an], tier, adj: [...new Set([aa, ...list(adj)])], noun: [...new Set([an, ...list(noun)])] };
};

export const PHRASES: Phrase[] = [
  // ---- easy ----
  P("little rock", "small stone", 1, "tiny, wee, petite, puny, mini, miniature", "pebble"),
  P("huge mistake", "big blunder", 1,
    "giant, gigantic, grave, great, massive, major, monumental, colossal, enormous, serious, bad, terrible",
    "error, gaffe, slip, goof, misstep, oversight, fault"),
  P("hard work", "tough task", 1,
    "taxing, tiring, difficult, demanding, laborious, arduous, strenuous, grueling, gruelling, heavy, punishing, challenging",
    "labor, labour, toil, job, chore, effort, graft, slog, grind, duty"),
  P("fast runner", "speedy sprinter", 1, "swift, quick, rapid, nimble, fleet, brisk, zippy", "racer, jogger, athlete, harrier, dasher"),
  P("pretty flower", "beautiful blossom", 1,
    "bonny, lovely, gorgeous, attractive, elegant, stunning, charming, exquisite, fair, dainty, delicate, cute, bright",
    "bloom, bud, posy, floret"),
  P("scary monster", "creepy creature", 1,
    "chilling, frightening, terrifying, spooky, eerie, horrifying, menacing, fearsome, ghastly, ghoulish, gruesome, hideous, dreadful, frightful",
    "beast, fiend, ogre, demon, brute, ghoul, freak, horror"),
  P("large house", "massive mansion", 1,
    "huge, big, giant, grand, enormous, mammoth, palatial, spacious, vast, hulking, monumental",
    "home, residence, dwelling, manor, villa, palace, estate, homestead, hall"),
  // ---- medium ----
  P("tasty supper", "delicious dinner", 2,
    "delectable, divine, scrumptious, savory, savoury, yummy, flavorful, flavourful, mouthwatering, luscious, fine",
    "meal, feast, dish, spread, banquet, fare"),
  P("angry boss", "mad manager", 2,
    "furious, irate, livid, cross, enraged, fuming, incensed, heated, raging, cranky, sore",
    "chief, supervisor, head, employer, foreman, leader, superior, director, captain"),
  P("brave soldier", "fearless fighter", 2,
    "bold, courageous, valiant, daring, heroic, gallant, gutsy, intrepid, plucky, fierce",
    "warrior, trooper, combatant, private, veteran, infantryman, serviceman"),
  P("silly joke", "goofy gag", 2,
    "foolish, daft, dumb, ridiculous, absurd, wacky, zany, corny, cheesy, lame, playful, groan-worthy",
    "pun, jest, quip, wisecrack, prank, crack, joke"),
  P("sad song", "melancholy melody", 2,
    "mournful, gloomy, sorrowful, somber, sombre, doleful, dismal, tearful, blue, wistful, plaintive, morose, bleak, moody",
    "tune, ballad, air, ditty, number, track, lament, dirge, hymn"),
  P("loud party", "boisterous bash", 2,
    "booming, blaring, noisy, rowdy, raucous, wild, rambunctious, uproarious, deafening, lively, rocking",
    "rave, shindig, celebration, gathering, fiesta, soiree, jamboree, gala, festivity, blowout, bash, ball"),
  P("rude reply", "curt comeback", 2,
    "cheeky, snarky, snippy, impolite, insolent, brusque, blunt, sharp, saucy, sassy, flippant, rough",
    "response, answer, retort, riposte, rejoinder, rebuttal, comeback"),
  P("sleepy cat", "fatigued feline", 2,
    "tired, drowsy, dozy, weary, sluggish, lethargic, languid, snoozy, exhausted, lazy, knackered",
    "kitty, kitten, tabby, moggy, puss, pussycat, tomcat, mouser"),
  P("little dog", "petite pooch", 2,
    "puny, small, tiny, wee, miniature, mini, pint-sized, diminutive, pocket",
    "pup, puppy, doggy, doggie, hound, mutt, canine, pooch"),
  // ---- hard ----
  P("happy child", "jolly juvenile", 3,
    "glad, joyful, joyous, jovial, cheerful, merry, content, chipper, blissful, beaming, sunny, upbeat, jubilant, bubbly, bright",
    "kid, youngster, youth, minor, tot, toddler, babe, baby, junior, kiddo, bairn, juvenile"),
  P("smart student", "sharp scholar", 3,
    "clever, bright, brilliant, intelligent, gifted, astute, wise, brainy, savvy, keen, learned, sage",
    "pupil, learner, trainee, schoolkid, scholar"),
  P("old story", "ancient account", 3,
    "aged, antique, archaic, timeworn, olden, bygone, venerable, primeval, legendary, traditional, folk",
    "tale, legend, myth, fable, saga, yarn, narrative, lore, chronicle"),
  P("strange noise", "curious clatter", 3,
    "odd, weird, bizarre, peculiar, eerie, uncanny, unusual, funny, freaky, baffling, creepy",
    "racket, din, clamor, clamour, sound, clatter, rumble, hum, buzz, clang, creak, wail, whine"),
  P("calm sea", "windless waters", 3,
    "placid, tranquil, still, serene, peaceful, quiet, smooth, glassy, flat, gentle, waveless, motionless",
    "ocean, water, deep, main, brine, waves, tide"),
  P("quick look", "swift scan", 3,
    "brief, fast, fleeting, hasty, short, rapid, cursory, passing, speedy, glancing",
    "glance, glimpse, peek, peep, squint, gander, scan"),
  P("shiny coin", "polished penny", 3,
    "gleaming, glittering, glossy, bright, sparkling, lustrous, brilliant, burnished, radiant, glinting, glowing",
    "piece, token, cent, nickel, dime, quarter"),
  P("cheap gift", "paltry present", 3,
    "inexpensive, budget, bargain, measly, chintzy, tacky, shoddy, thrifty, economical, petty, poor, trashy",
    "offering, token, favor, favour, gesture, giveaway, treat"),
  P("funny man", "comical clown", 3,
    "comic, hilarious, humorous, witty, amusing, droll, zany, wacky, jokey, goofy, giggly",
    "guy, fellow, chap, comedian, joker, jester, wit, gent, gentleman, clown"),
  P("fast car", "speedy sedan", 3,
    "swift, quick, rapid, zippy, nippy, racy, souped-up, ripping",
    "auto, automobile, vehicle, coupe, ride, motor, roadster, racer, sportster"),
];

/** Letters only, lower case ("Souped-Up" → "soupedup"). */
export const norm = (w: string) => w.toLowerCase().replace(/[^a-z]/g, "");

const has = (list: string[], w: string) => list.some((x) => norm(x) === w);

export type Verdict = "ok" | "letters" | "clue" | "wrong";

/** Judge a guess against a phrase. "letters" (first letters differ) and "clue" don't cost a guess. */
export function judge(p: Phrase, adj: string, noun: string): Verdict {
  const a = norm(adj);
  let n = norm(noun);
  if (!a || !n) return "letters";
  if (a[0] !== n[0]) return "letters";
  if (a === norm(p.clue[0]) || n === norm(p.clue[1])) return "clue";
  // Accept simple plurals of the noun.
  if (!has(p.noun, n) && n.endsWith("s") && has(p.noun, n.slice(0, -1))) n = n.slice(0, -1);
  return has(p.adj, a) && has(p.noun, n) ? "ok" : "wrong";
}

/** Every valid twist for a phrase (other than the intended answer), for the reveal. */
export function alternatives(p: Phrase, max = 4): string[] {
  const out: string[] = [];
  const main = `${p.answer[0]} ${p.answer[1]}`;
  for (const a of p.adj)
    for (const n of p.noun) {
      const pair = `${a} ${n}`;
      if (pair !== main && judge(p, a, n) === "ok" && out.length < max) out.push(pair);
    }
  return out;
}
