// Locked Room: the rooms. Each names its locks and fills the counting scenes.

import type { Theme } from "./shared";

export const THEMES: Theme[] = [
  {
    title: "The Haunted Haveli",
    emoji: "🏚️",
    blurb: "The door slammed behind you and the candles lit themselves.",
    names: { safe: "Iron tijori", symbols: "Carved door panel", lights: "Floor tiles", levers: "Main gate" },
    clutter: ["🕯️", "🗝️", "🦇", "🕸️", "📜", "🪔", "💀", "🐀", "🪞", "🔔"],
  },
  {
    title: "The Principal's Office",
    emoji: "🏫",
    blurb: "Detention ran late. The cleaner locked the office with you inside.",
    names: { safe: "Principal's locker", symbols: "Filing cabinet", lights: "Notice board", levers: "Office door" },
    clutter: ["📎", "✏️", "📚", "🧾", "📐", "🔔", "🍎", "🖇️", "📏", "🗂️"],
  },
  {
    title: "The Night Train",
    emoji: "🚂",
    blurb: "Your coach got uncoupled at a dark station. Doors sealed.",
    names: { safe: "Luggage lock", symbols: "Coach panel", lights: "Berth lights", levers: "Emergency door" },
    clutter: ["🧳", "🎫", "☕", "🍪", "🧣", "🔦", "📰", "🥜", "🧦", "🛏️"],
  },
  {
    title: "The Mad Scientist's Lab",
    emoji: "🧪",
    blurb: "The experiment went wrong and the lab went into lockdown.",
    names: { safe: "Specimen safe", symbols: "Keypad", lights: "Circuit board", levers: "Blast door" },
    clutter: ["🧪", "🧫", "🔬", "⚗️", "🧲", "🔋", "🦠", "🧬", "💡", "🥽"],
  },
  {
    title: "Dadi's Storeroom",
    emoji: "🫙",
    blurb: "You went in for the achaar. The latch fell shut behind you.",
    names: { safe: "Trunk lock", symbols: "Old almirah", lights: "Fuse box", levers: "Rusty door" },
    clutter: ["🫙", "🧺", "🪣", "🧹", "🧶", "🥫", "🪔", "📦", "🧂", "🌶️"],
  },
];
