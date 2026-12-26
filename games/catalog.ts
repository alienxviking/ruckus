// Game metadata shared by the server (player limits) and the client (lobby cards).

import { meta as smuggleMeta } from "./smuggle/meta";
import { meta as hotseatMeta } from "./hotseat/meta";
import { meta as truthsMeta } from "./truths/meta";
import { meta as tugMeta } from "./tug/meta";
import { meta as flagsMeta } from "./flags/meta";
import { meta as salvoMeta } from "./salvo/meta";
import { meta as seedsMeta } from "./seeds/meta";
import { meta as flipMeta } from "./flip/meta";
import { meta as ladderMeta } from "./ladder/meta";
import { meta as doppelMeta } from "./doppel/meta";
import { meta as stackMeta } from "./stack/meta";
import { meta as pairsMeta } from "./pairs/meta";
import { meta as codewordMeta } from "./codeword/meta";
import { meta as wordwheelMeta } from "./wordwheel/meta";
import { meta as anagramMeta } from "./anagram/meta";
import { meta as nineboxMeta } from "./ninebox/meta";
import { meta as groupupMeta } from "./groupup/meta";
import { meta as deepcutMeta } from "./deepcut/meta";
import { meta as linkupMeta } from "./linkup/meta";
import { meta as miniludoMeta } from "./miniludo/meta";
import { meta as casefilesMeta } from "./casefiles/meta";
import { meta as lockedroomMeta } from "./lockedroom/meta";
import { meta as closestMeta } from "./closest/meta";
import { meta as pindropMeta } from "./pindrop/meta";
import { meta as typeraceMeta } from "./typerace/meta";

export type GameCategory = "party" | "board" | "arena" | "brain";

export interface GameMeta {
  id: string;
  name: string;
  tagline: string;
  category: GameCategory;
  minPlayers: number;
  maxPlayers: number;
  /** Rough length of one game, minutes. */
  minutes: number;
  emoji: string;
  /** Accent colour used on the card and in-game chrome. */
  accent: string;
  /** Short rules shown before starting. */
  how: string[];
  /** Ruckus original mechanics. */
  original?: boolean;
  /** Recently added: shows a NEW badge. */
  isNew?: boolean;
  /** Played in two teams (always, or as a host setting). */
  teams?: boolean;
  /** Made for friends on a video call: talking out loud is part of the game. */
  call?: boolean;
}

/**
 * Archived games: their code stays in the repo (and their tests still run), but they're off the
 * site: no listing, no page, no sitemap entry, and rooms can't start them. Delete an id here to
 * bring a game back.
 */
export const ARCHIVED: ReadonlySet<string> = new Set(["sketch", "letters", "snakes", "fib", "pixels", "outbreak", "snowball", "flags"]);

/** Every game ever built, archived ones included. Use CATALOG for anything players see. */
export const ALL_GAMES: GameMeta[] = [
  {
    id: "sketch",
    name: "Sketch Storm",
    tagline: "One draws, everyone races to guess.",
    category: "party",
    minPlayers: 2,
    maxPlayers: 12,
    minutes: 8,
    emoji: "🎨",
    accent: "#f472b6",
    how: [
      "Take turns drawing: pick one of three secret words and sketch it in 80 seconds.",
      "Everyone else races to type the word. Faster guesses score more, and letter hints appear over time.",
      "The artist earns 60 points per correct guess. Most points once everyone has drawn wins.",
    ],
  },
  {
    id: "trivia",
    name: "Trivia Rush",
    tagline: "Same question, everyone at once. Speed counts.",
    category: "brain",
    minPlayers: 1,
    maxPlayers: 12,
    minutes: 5,
    emoji: "⚡",
    accent: "#facc15",
    teams: true,
    how: [
      "10 questions from 10 categories, 15 seconds each. Everyone gets the same question at once.",
      "Tap an answer or press 1–4 / A–D. One pick per question, no take-backs.",
      "Right answers score 500–1,000 (faster = more); answer streaks add up to +300 more.",
    ],
  },
  {
    id: "letters",
    name: "Letter Rush",
    tagline: "One letter, six categories, ninety seconds.",
    category: "party",
    minPlayers: 2,
    maxPlayers: 12,
    minutes: 6,
    emoji: "🔤",
    accent: "#fb923c",
    how: [
      "Each round: one letter, six categories, 90 seconds to write an answer for each that starts with it.",
      "Then review everyone's answers and 👎 veto any that don't fit. Half the others' vetoes knock one out.",
      "Unique answers score 10, shared ones 5. Three rounds, highest total wins.",
    ],
  },
  {
    id: "snakes",
    name: "Snake Brawl",
    tagline: "Real-time snakes. Cut them off, take their length.",
    category: "arena",
    minPlayers: 2,
    maxPlayers: 8,
    minutes: 3,
    emoji: "🐍",
    accent: "#4ade80",
    how: [
      "Steer with arrow keys or WASD. On phones, swipe the board or use the on-screen pad.",
      "Eat glowing pellets to grow (gold stars give +3). Hit a wall or any snake, even yourself, and you're out.",
      "Last snake standing takes the round, or the longest after 90s. First to 2 round wins takes the match.",
    ],
  },
  {
    id: "impostor",
    name: "Odd One Out",
    tagline: "Everyone has the same word. Except one.",
    category: "party",
    minPlayers: 3,
    maxPlayers: 12,
    minutes: 10,
    emoji: "🕵️",
    accent: "#a78bfa",
    original: true,
    how: [
      "Everyone gets the same secret word, except one player, who gets a related one and does not know it.",
      "Give one-word clues in two laps around the table, then vote for whoever seems to have the odd word.",
      "Odd one escapes: +3. Caught: guess the real word for +2, or everyone else scores (+1 more for a right vote).",
    ],
  },
  {
    id: "fib",
    name: "Fib Finder",
    tagline: "Write convincing lies. Find the strange truth.",
    category: "party",
    minPlayers: 3,
    maxPlayers: 10,
    minutes: 10,
    emoji: "🤥",
    accent: "#34d399",
    original: true,
    how: [
      "Everyone gets a strange-but-true fact with a blank. Fill it with a fib that sounds true.",
      "Then spot the real answer among everyone's fibs: finding the truth scores +500.",
      "Every friend who falls for your fib earns you +250. Most points after 6 rounds wins.",
    ],
  },
  {
    id: "mindmeld",
    name: "Mind Meld",
    tagline: "Co-op: keep going until everyone says the same word.",
    category: "brain",
    minPlayers: 2,
    maxPlayers: 12,
    minutes: 4,
    emoji: "🧠",
    accent: "#e879f9",
    original: true,
    how: [
      "Round 1: everyone secretly types any word, then all the words flip over at once.",
      "Every round after, find the one word linking the last round's words. Earlier words can't be reused.",
      "All words match = Mind Meld and you all win. You get 8 rounds; fewer rounds earn a better rating.",
    ],
  },
  {
    id: "dial",
    name: "On the Dial",
    tagline: "One clue, a hidden target, everyone else drags a live dial.",
    category: "party",
    minPlayers: 2,
    maxPlayers: 12,
    minutes: 8,
    emoji: "🎚️",
    accent: "#22d3ee",
    original: true,
    how: [
      "Take turns as clue-giver: only you see a hidden target on a scale like Cold ↔ Hot, and give a clue that sits there.",
      "Everyone else drags a needle live. Closest scores most (up to 4); the clue-giver earns the average.",
      "With 2 players you are a team: score 8 of 16 together to win.",
    ],
  },
  {
    id: "dots",
    name: "Dots & Boxes",
    tagline: "Draw lines, close boxes, steal the board.",
    category: "board",
    minPlayers: 2,
    maxPlayers: 4,
    minutes: 6,
    emoji: "🔳",
    accent: "#60a5fa",
    how: [
      "On your turn, draw one line between two neighbouring dots. You have 30 seconds per move.",
      "Close the fourth side of a box to claim it and move again. Careful: a third side hands it over.",
      "Most boxes when the grid is full wins. Idle or disconnected players' moves are auto-played.",
    ],
  },
  {
    id: "fourrow",
    name: "Four in a Row",
    tagline: "Drop discs. Connect four. Classic.",
    category: "board",
    minPlayers: 2,
    maxPlayers: 2,
    minutes: 5,
    emoji: "🔴",
    accent: "#ef4444",
    how: [
      "Drop discs into the 7 columns. Four in a row across, down or diagonally wins the game.",
      "First to 2 game wins takes the match. Draws don't count, 5 games max. Starter swaps each game.",
      "30s per move or a random disc drops for you. Keys 1–7 work too. Extra players watch.",
    ],
  },
  {
    id: "tictactoe",
    name: "Tic-Tac-Toe",
    tagline: "The quick classic. Best of 5.",
    category: "board",
    minPlayers: 2,
    maxPlayers: 2,
    minutes: 2,
    emoji: "❌",
    accent: "#60a5fa",
    how: [
      "Take turns placing X or O.",
      "Three in a row wins the round. First to 3 rounds wins.",
      "Starting player alternates each round. Disconnect for 20 seconds and you forfeit.",
    ],
  },
  {
    id: "garble",
    name: "Garble",
    tagline: "Write it, draw it, describe it. Watch it fall apart.",
    category: "party",
    minPlayers: 3,
    maxPlayers: 12,
    minutes: 10,
    emoji: "📞",
    accent: "#fda4af",
    how: [
      "Everyone writes a prompt. Books pass along: draw the words you get, then describe the drawing you get.",
      "You only ever see the page before yours, so the message garbles as it travels.",
      "Then every book is revealed page by page. React with 😂🔥😮❤️; the most-loved pages win.",
    ],
  },
  {
    id: "barrage",
    name: "Barrage",
    tagline: "Everyone aims in secret. Every shell flies at once.",
    category: "arena",
    minPlayers: 2,
    maxPlayers: 8,
    minutes: 6,
    emoji: "💣",
    accent: "#f59e0b",
    original: true,
    how: [
      "Drag back from your tank like a slingshot (or use the sliders), pick a shell and lock in your shot.",
      "When everyone's locked in, every shell flies at once. The dotted guide ignores the wind, so read the gauge.",
      "Blasts dig craters (fall into the abyss and you're out). Last tank rolling wins, or most armour at turn 15.",
    ],
  },
  {
    id: "blitz",
    name: "Blitz",
    tagline: "28 kinds of microgame, a few seconds each, with twists. Go go go!",
    category: "brain",
    minPlayers: 1,
    maxPlayers: 12,
    minutes: 3,
    emoji: "🕹️",
    accent: "#818cf8",
    original: true,
    how: [
      "A rapid run of tiny games drawn from 28 kinds: reflexes, memory, maths, words, whack-a-mole and more.",
      "Everyone plays each one at once; faster right answers score more. Watch for twists: reverse, speed up, double points.",
      "It gets harder as it goes and the finale counts extra. Highest total wins. Keys 1–9, arrows and Space work too.",
    ],
  },
  {
    id: "warlords",
    name: "Warlords",
    tagline: "Split 100 troops, outguess everyone, beware the dragon.",
    category: "brain",
    minPlayers: 2,
    maxPlayers: 12,
    minutes: 5,
    emoji: "🏰",
    accent: "#d6a35c",
    original: true,
    how: [
      "Each round, secretly split 100 troops across five castles worth 2–9 points.",
      "Biggest army takes a castle (ties split). One hidden castle has a dragon: beat it too or nobody scores it.",
      "Five rounds; everyone's past armies are public, so read the patterns. Most points wins.",
    ],
  },
  {
    id: "incognito",
    name: "Incognito",
    tagline: "Blend into a crowd of bots. Snipe the humans.",
    category: "arena",
    minPlayers: 3,
    maxPlayers: 8,
    minutes: 5,
    emoji: "🥸",
    accent: "#a78bfa",
    original: true,
    how: [
      "You are one trench-coated walker among 36 identical bots. Walk like them: straight lines, short pauses.",
      "Stand on a glowing landmark for 1.5s to light it. Light all 5 to win the round, but every pulse draws eyes.",
      "3 darts a round: hit a human for +2 and they are out; hit a bot and you flash in your colour. 3 rounds.",
    ],
  },
  {
    id: "potato",
    name: "Hot Potato",
    tagline: "Solve it, throw it, pray it doesn't blow up on you.",
    category: "party",
    minPlayers: 3,
    maxPlayers: 12,
    minutes: 5,
    emoji: "🥔",
    accent: "#f97316",
    original: true,
    how: [
      "The potato has a hidden fuse. Holding it? Solve a tiny puzzle, then tap a player to throw it.",
      "No throwing straight back. If it blows mid-air, the thrower pays. Don't hold it too long!",
      "Holding it when it goes BOOM costs a life (1 life at 9+ players). Last one standing wins.",
    ],
  },
  {
    id: "putt",
    name: "Putt Panic",
    tagline: "Chaos mini golf where everyone putts at once.",
    category: "arena",
    minPlayers: 2,
    maxPlayers: 8,
    minutes: 7,
    emoji: "⛳",
    accent: "#86efac",
    original: true,
    how: [
      "Drag back anywhere on the course to aim, then lock in. Aims stay secret until every ball rolls at once.",
      "Balls collide, so knock rivals into the water. Mind sand, bumpers, portals, boost pads and windmills.",
      "Six holes, fewest strokes wins. Six strokes without holing out and you pick up with an 8.",
    ],
  },
  {
    id: "pixels",
    name: "Canvas Clash",
    tagline: "Paint your secret emblem. Wreck everyone else's.",
    category: "arena",
    minPlayers: 2,
    maxPlayers: 8,
    minutes: 5,
    emoji: "👾",
    accent: "#f0abfc",
    original: true,
    teams: true,
    how: [
      "Everyone gets a secret 5×5 pixel emblem. Tap or drag to paint it anywhere on the shared canvas.",
      "Every pixel flashes in its painter's colour. Work out whose emblem is whose and paint over it.",
      "When time's up, your best copy scores a point per matching pixel, +5 if perfect. 3 rounds, most points wins.",
    ],
  },
  {
    id: "doublecross",
    name: "Double Cross",
    tagline: "Promise to split in private. Then decide.",
    category: "party",
    minPlayers: 3,
    maxPlayers: 10,
    minutes: 6,
    emoji: "🤝",
    accent: "#fca5a5",
    original: true,
    how: [
      "Each round you get a partner (a trio if odd) and a private chat to promise, bluff or beg.",
      "Then both secretly pick Split or Steal: split shares the pot, a lone thief takes it all, two thieves get 0.",
      "Every choice goes public after the flip. Round 6 is the Heist: one table, one big pot, one thief max.",
    ],
  },
  {
    id: "outbreak",
    name: "Outbreak",
    tagline: "One zombie. Everyone else runs. Not for long.",
    category: "arena",
    minPlayers: 3,
    maxPlayers: 12,
    minutes: 5,
    emoji: "🧟",
    accent: "#84cc16",
    isNew: true,
    original: true,
    how: [
      "One player starts as patient zero. Touch a survivor to infect them; they join the horde.",
      "Survivors slip through striped doors zombies can't fit, grab 💉 to cure a zombie, and 🔦 to stun them.",
      "Human at the bell +5, each bite +2, each cure +2. Zombies can LUNGE. Three rounds, most points wins.",
    ],
  },
  {
    id: "snowball",
    name: "Snowball Showdown",
    tagline: "Real-time snowball fights behind melting forts.",
    category: "arena",
    minPlayers: 2,
    maxPlayers: 8,
    minutes: 5,
    emoji: "❄️",
    accent: "#bae6fd",
    isNew: true,
    original: true,
    teams: true,
    how: [
      "Walk with WASD or your left thumb; aim at a spot and throw. Long lobs arc right over the walls.",
      "Snow walls crumble as they take hits. Scoop ❄ piles for 5 snowballs and grab ☃️ ❄️ power-ups.",
      "Three hits and you're out (one in the blizzard). Last one standing wins the round; first to 3 wins.",
    ],
  },
  {
    id: "defuse",
    name: "Defuse",
    tagline: "Co-op chaos: one sees the bomb, everyone holds a torn manual.",
    category: "brain",
    minPlayers: 2,
    maxPlayers: 8,
    minutes: 10,
    emoji: "💣",
    accent: "#ef4444",
    isNew: true,
    original: true,
    how: [
      "One defuser sees the bomb. Everyone else holds different torn pages of a manual that's new every game.",
      "Describe wires, glyphs, flashes and the dial; pool your pages and call the move fast.",
      "Three bombs, 3:00 each. Strikes speed up the clock and three blow it up. Defuse two to win together.",
    ],
  },
  {
    id: "emojicharades",
    name: "Emoji Charades",
    tagline: "Act it out in emoji. Guess the phrase first.",
    category: "party",
    minPlayers: 3,
    maxPlayers: 12,
    minutes: 8,
    emoji: "🎬",
    accent: "#facc15",
    isNew: true,
    original: true,
    how: [
      "Your turn: pick a secret phrase and describe it using only emoji from the emoji keyboard.",
      "Everyone else races to type the phrase. Faster guesses score more, and letter hints appear over time.",
      "The clue-giver scores for every right guess. Most points after everyone's turn wins.",
    ],
  },
  {
    id: "mashup",
    name: "Monster Mashup",
    tagline: "Draw a head, a body, legs. Meet your monster.",
    category: "party",
    minPlayers: 3,
    maxPlayers: 12,
    minutes: 10,
    emoji: "🧌",
    accent: "#a78bfa",
    isNew: true,
    original: true,
    how: [
      "Draw a head, a body and legs for three different monsters, seeing only a sliver of the part above yours.",
      "Name two monsters, then watch every creature snap together in the big reveal.",
      "Vote ⭐ for the best monster and 🏷️ the best name: artists and namers score. Two rounds, most points wins.",
    ],
  },
  // Newer games keep their catalog entry in their own folder (games/<id>/meta.ts).
  smuggleMeta,
  hotseatMeta,
  truthsMeta,
  tugMeta,
  flagsMeta,
  salvoMeta,
  seedsMeta,
  flipMeta,
  ladderMeta,
  stackMeta,
  pairsMeta,
  codewordMeta,
  wordwheelMeta,
  anagramMeta,
  nineboxMeta,
  groupupMeta,
  deepcutMeta,
  linkupMeta,
  miniludoMeta,
  casefilesMeta,
  lockedroomMeta,
  closestMeta,
  pindropMeta,
  typeraceMeta,
  doppelMeta,
];

/** The games on the site. */
export const CATALOG: GameMeta[] = ALL_GAMES.filter((g) => !ARCHIVED.has(g.id));

export const CATALOG_BY_ID: Record<string, GameMeta> = Object.fromEntries(
  CATALOG.map((g) => [g.id, g]),
);

export const CATEGORY_LABEL: Record<GameCategory, string> = {
  party: "Party",
  board: "Board",
  arena: "Real-time",
  brain: "Brain",
};
