// Pin Drop India: constants, wire types, the map projection and the pure helpers
// (distance, scoring) shared by the server and the client.

export const READY_MS = 3_500;
export const REVEAL_MS = 9_000;
/** Once everyone connected has locked in, the round closes this much later. */
export const SETTLE_MS = 1_200;

export const POINTS = {
  /** Most points for distance in a round (a pin right on it). */
  accuracy: 10,
  /** Closest in the room (ties all get it). Only with 2+ players. */
  closest: 3,
  /** Within BULLSEYE_KM. */
  bullseye: 2,
} as const;

export const BULLSEYE_KM = 25;
/** Distance points fall off with this scale: 100 km ≈ 8, 250 km ≈ 5, 500 km ≈ 2. */
export const FALLOFF_KM = 350;

// ── Projection (matches map.ts, which was generated with the same numbers) ─────────────
export const LON0 = 66.5;
export const LON1 = 98.0;
export const LAT0 = 5.5;
export const LAT1 = 37.6;
const K = Math.cos((22 * Math.PI) / 180);
const S = 20;

/** lat/lon → map units (x right, y down). */
export function project(lat: number, lon: number): { x: number; y: number } {
  return { x: (lon - LON0) * K * S, y: (LAT1 - lat) * S };
}

/** Map units → lat/lon, rounded to 3 decimals (about 100 m). */
export function unproject(x: number, y: number): { lat: number; lon: number } {
  const r = (n: number) => Math.round(n * 1000) / 1000;
  return { lat: r(LAT1 - y / S), lon: r(LON0 + x / (K * S)) };
}

export function inBounds(lat: number, lon: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lon) && lat >= LAT0 && lat <= LAT1 && lon >= LON0 && lon <= LON1;
}

/** Great-circle distance in km. */
export function km(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const R = 6371;
  const rad = Math.PI / 180;
  const dLat = (bLat - aLat) * rad;
  const dLon = (bLon - aLon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Distance points, 0..10. */
export function accuracy(distKm: number): number {
  if (!Number.isFinite(distKm) || distKm < 0) return 0;
  return Math.round(POINTS.accuracy * Math.exp(-distKm / FALLOFF_KM));
}

/** "12 km", "1,240 km". */
export function fmtKm(d: number): string {
  return `${Math.round(d).toLocaleString("en-IN")} km`;
}

export interface Place {
  /** The clue shown to players. */
  q: string;
  /** Shown at the reveal. */
  name: string;
  state: string;
  lat: number;
  lon: number;
  tag: Tag;
}

export type Tag = "City" | "Landmark" | "Nature" | "History" | "Pilgrimage" | "Cricket" | "Famous for" | "Mountains";

export type Phase = "ready" | "guess" | "reveal" | "final";

/** Themed packs the host can pick. "all" plays from every place. */
export const PACKS = [
  { id: "all", label: "Everything", emoji: "🗺️" },
  { id: "cities", label: "Cities", emoji: "🏙️" },
  { id: "wonders", label: "Monuments & history", emoji: "🏛️" },
  { id: "wild", label: "Nature & mountains", emoji: "🏔️" },
  { id: "faith", label: "Pilgrimage", emoji: "🛕" },
  { id: "northeast", label: "Northeast", emoji: "🌿" },
  { id: "south", label: "South India", emoji: "🌴" },
] as const;
export type PackId = (typeof PACKS)[number]["id"];

const NORTHEAST = ["Assam", "Meghalaya", "Manipur", "Mizoram", "Nagaland", "Arunachal", "Tripura", "Sikkim"];
const SOUTH = ["Tamil Nadu", "Kerala", "Karnataka", "Andhra Pradesh", "Telangana", "Puducherry", "Lakshadweep", "Andaman", "Nicobar"];

export function packOf(id: unknown): (typeof PACKS)[number] {
  return PACKS.find((p) => p.id === id) ?? PACKS[0];
}

export function inPack(p: Place, pack: PackId): boolean {
  switch (pack) {
    case "cities":
      return p.tag === "City";
    case "wonders":
      return p.tag === "Landmark" || p.tag === "History" || p.tag === "Famous for";
    case "wild":
      return p.tag === "Nature" || p.tag === "Mountains";
    case "faith":
      return p.tag === "Pilgrimage";
    case "northeast":
      return NORTHEAST.some((s) => p.state.includes(s));
    case "south":
      return SOUTH.some((s) => p.state.includes(s));
    default:
      return true;
  }
}

export interface Pin {
  lat: number;
  lon: number;
}

export interface RoundGuess {
  id: string;
  pin: Pin | null;
  /** km from the answer (null with no pin). */
  km: number | null;
  points: number;
  closest: boolean;
  bullseye: boolean;
}

export interface RoundResult {
  round: number;
  q: string;
  name: string;
  state: string;
  tag: Tag;
  at: Pin;
  guesses: RoundGuess[];
}

export interface PinDropView {
  phase: Phase;
  /** The pack's label and emoji, or null for "Everything". */
  pack: { label: string; emoji: string } | null;
  round: number;
  rounds: number;
  endsAt: number;
  phaseMs: number;
  question: { q: string; tag: Tag } | null;
  order: string[];
  /** Who has locked in this round (not where). */
  locked: string[];
  /** The viewer's own pin this round (draft or locked). */
  mine: Pin | null;
  mineLocked: boolean;
  scores: Record<string, number>;
  /** The round just revealed (reveal) or every round (final). */
  results: RoundResult[];
}

/** `lock: false` is a draft: it counts if the timer runs out, and can still move. */
export type PinDropAction = { type: "pin"; lat: number; lon: number; lock: boolean };
