// Case Files: the cases (story + the 4 places) and the suspect name pool.

import type { CaseInfo } from "./shared";

export const CASES: CaseInfo[] = [
  {
    title: "The Missing Mess Biryani",
    blurb: "The whole Sunday biryani was gone before the lunch bell.",
    emoji: "🍛",
    places: [
      { name: "Mess", emoji: "🍽️" },
      { name: "Library", emoji: "📚" },
      { name: "Rooftop", emoji: "🌇", prep: "on" },
      { name: "Common room", emoji: "🛋️" },
    ],
  },
  {
    title: "The Wedding Ring Mix-up",
    blurb: "The ring vanished an hour before the pheras.",
    emoji: "💍",
    places: [
      { name: "Mandap", emoji: "🪔", prep: "at" },
      { name: "Buffet", emoji: "🍲", prep: "at" },
      { name: "Dance floor", emoji: "💃", prep: "on" },
      { name: "Parking lot", emoji: "🚗" },
    ],
  },
  {
    title: "The Leaked Question Paper",
    blurb: "The mid-sem paper is all over the class group, a day early.",
    emoji: "📝",
    places: [
      { name: "Staff room", emoji: "🧑‍🏫" },
      { name: "Print shop", emoji: "🖨️" },
      { name: "Canteen", emoji: "🥤" },
      { name: "Lab", emoji: "🧪" },
    ],
  },
  {
    title: "The Stolen Cricket Trophy",
    blurb: "The inter-hostel trophy is missing from its cabinet.",
    emoji: "🏆",
    places: [
      { name: "Pavilion", emoji: "🏟️" },
      { name: "Nets", emoji: "🥅", prep: "at" },
      { name: "Scoreboard", emoji: "🔢", prep: "at" },
      { name: "Dressing room", emoji: "🚪" },
    ],
  },
  {
    title: "Who Changed the Wi-Fi Password?",
    blurb: "The whole third floor has been offline since midnight.",
    emoji: "📶",
    places: [
      { name: "Server room", emoji: "🖥️" },
      { name: "Corridor", emoji: "🚶", prep: "in" },
      { name: "Terrace", emoji: "🌙", prep: "on" },
      { name: "Warden's office", emoji: "🗂️" },
    ],
  },
  {
    title: "The Diwali Sweets Raid",
    blurb: "Two full boxes of kaju katli, gone without a crumb.",
    emoji: "🪔",
    places: [
      { name: "Kitchen", emoji: "🍳" },
      { name: "Balcony", emoji: "🌿", prep: "on" },
      { name: "Pooja room", emoji: "🛕" },
      { name: "Garage", emoji: "🔧" },
    ],
  },
  {
    title: "The Coffee Machine Sabotage",
    blurb: "Someone filled the office coffee machine with salt.",
    emoji: "☕",
    places: [
      { name: "Pantry", emoji: "🥪" },
      { name: "Boss's cabin", emoji: "💼" },
      { name: "Reception", emoji: "🛎️", prep: "at" },
      { name: "Meeting room", emoji: "📊" },
    ],
  },
  {
    title: "The Fest Poster Vandal",
    blurb: "Every fest poster on campus now has a moustache drawn on it.",
    emoji: "🎨",
    places: [
      { name: "Art room", emoji: "🖌️" },
      { name: "Main gate", emoji: "⛩️", prep: "at" },
      { name: "Auditorium", emoji: "🎭" },
      { name: "Parking lot", emoji: "🛵" },
    ],
  },
];

export const NAMES = [
  "Bunty", "Pinky", "Chintu", "Dolly", "Golu", "Monty", "Rinku", "Sweety", "Babloo", "Guddu",
  "Meenu", "Lucky", "Sonu", "Tanya", "Raju", "Bittu", "Chiku", "Nikki", "Pappi", "Munna",
  "Rocky", "Simmi", "Happy", "Tinku",
];

export const FACES = ["🧔", "👩", "👨‍🦱", "👩‍🦰", "👴", "👵", "🧑‍🦲", "👱‍♀️", "👨‍🦳", "🧕", "👳", "🧑‍🦱", "👱", "👩‍🦱"];
