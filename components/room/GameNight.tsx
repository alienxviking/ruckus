"use client";

import { Crown, Moon, RefreshCw, Shuffle } from "lucide-react";
import { useState } from "react";
import { CATALOG, CATALOG_BY_ID } from "@/games/catalog";
import { GAME_CONFIG } from "@/games/config";
import { NIGHT_SIZES, type ClientMsg, type NightView, type Player, type RoomView } from "@/shared/types";
import { Avatar } from "../Avatar";
import { GameBadge } from "../GameBadge";
import { Rux } from "../Rux";
import { ShareResult } from "./ShareResult";

// Game Night: a tournament of several games in a row, with season points for every game and a
// champion at the end. The host plans it in the lobby; the room server runs it (party/server.ts).

/** Games that fit who's here (bots count where they can play), avoiding the last few played. */
function fitting(room: RoomView): string[] {
  const humans = room.players.filter((p) => p.connected && !p.bot).length;
  const bots = room.players.filter((p) => p.connected && p.bot).length;
  return CATALOG.filter((g) => {
    const n = humans + (GAME_CONFIG[g.id]?.bots ? bots : 0);
    return n >= g.minPlayers && n <= g.maxPlayers;
  }).map((g) => g.id);
}

function shuffled<T>(a: T[]): T[] {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

function freshLineup(room: RoomView, size: number): string[] {
  const all = fitting(room);
  const recent = new Set(room.history.slice(-6).map((h) => h.gameId));
  const fresh = shuffled(all.filter((id) => !recent.has(id)));
  const rest = shuffled(all.filter((id) => recent.has(id)));
  return [...fresh, ...rest].slice(0, size);
}

/** Lobby, host only: plan a night (size, lineup with swaps) and start it. */
export function GameNightCard({ room, send }: { room: RoomView; send: (m: ClientMsg) => void }) {
  const [open, setOpen] = useState(false);
  const [size, setSize] = useState<number>(5);
  const [lineup, setLineup] = useState<string[]>([]);
  const pool = fitting(room);
  const plan = (n: number) => {
    setSize(n);
    setLineup(freshLineup(room, n));
  };
  const swap = (i: number) => {
    const spare = shuffled(pool.filter((id) => !lineup.includes(id)));
    if (!spare.length) return;
    setLineup(lineup.map((id, j) => (j === i ? spare[0] : id)));
  };
  // Someone left and a planned game no longer fits: it shows dimmed, and the night can't start.
  const ok = lineup.length >= 2 && lineup.every((id) => pool.includes(id));

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          plan(size);
        }}
        className="card group flex w-full items-center gap-3 p-4 text-left transition-colors hover:border-[#a78bfa]/70"
        style={{ background: "radial-gradient(120% 140% at 100% 0%, #a78bfa2a, transparent 60%), var(--color-panel)" }}
      >
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl border-2 border-ink bg-[#a78bfa] text-ink shadow-[3px_4px_0_#000] transition-transform group-hover:-rotate-6">
          <Moon aria-hidden className="size-6" strokeWidth={2.4} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-hero text-lg leading-tight font-extrabold tracking-tight">Game Night</span>
          <span className="block text-sm text-muted">A tournament of several games. Points every game, one champion.</span>
        </span>
        <span className="btn shrink-0 px-3 py-1.5 text-sm font-bold">Plan it</span>
      </button>
    );
  }

  return (
    <section aria-label="Plan a Game Night" className="card animate-rise flex flex-col gap-4 p-4 sm:p-5" style={{ borderColor: "#a78bfa88" }}>
      <div className="flex items-start gap-3">
        <span className="bob w-12 shrink-0" style={{ "--tilt": "-6deg" } as React.CSSProperties}>
          <Rux mood="wink" className="w-full" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="marker text-lg leading-none text-[#a78bfa]">aaj raat, full tournament 🌙</p>
          <h2 className="mt-1 font-hero text-xl font-extrabold tracking-tight">Plan a Game Night</h2>
          <p className="text-sm text-muted">Every game gives points: 1st 10, 2nd 7, 3rd 5, 4th 3, 5th 2, everyone else 1. Most points at the end is the champion.</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="label mr-1">Games</span>
        {NIGHT_SIZES.map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={size === n}
            onClick={() => plan(n)}
            className={`btn min-h-10 px-4 font-bold ${size === n ? "btn-primary" : ""}`}
          >
            {n}
          </button>
        ))}
        <span className="text-xs text-muted">≈ {size * 4}–{size * 6} min</span>
        <button type="button" onClick={() => setLineup(freshLineup(room, size))} className="btn ml-auto min-h-10 px-3 text-sm font-bold">
          <Shuffle aria-hidden className="size-4" strokeWidth={2.3} /> Shuffle
        </button>
      </div>

      <ol className="grid gap-2 sm:grid-cols-2">
        {lineup.map((id, i) => {
          const g = CATALOG_BY_ID[id];
          const fits = pool.includes(id);
          return (
            <li key={`${id}-${i}`} className={`flex items-center gap-3 rounded-xl border-2 border-line bg-panel-2 p-2 pr-1.5 ${fits ? "" : "opacity-50"}`}>
              <span className="w-5 text-center font-hero text-sm font-extrabold text-muted">{i + 1}</span>
              <GameBadge id={id} accent={g.accent} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold">{g.name}</span>
                <span className="block truncate text-xs text-muted">{fits ? `~${g.minutes} min` : "doesn't fit who's here"}</span>
              </span>
              <button type="button" onClick={() => swap(i)} aria-label={`Swap ${g.name} for another game`} title="Swap" className="grid size-9 place-items-center rounded-lg text-muted hover:bg-panel hover:text-text">
                <RefreshCw aria-hidden className="size-4" strokeWidth={2.3} />
              </button>
            </li>
          );
        })}
      </ol>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
        <button type="button" onClick={() => setOpen(false)} className="btn min-h-11 px-4 font-bold">
          Not now
        </button>
        <button type="button" disabled={!ok} onClick={() => send({ t: "night", games: lineup })} className="stk-btn flex-1 py-3 text-lg">
          <Moon aria-hidden className="size-5" strokeWidth={2.4} /> Start Game Night
        </button>
      </div>
      {!pool.length && <p className="text-sm text-muted">No games fit this many players right now.</p>}
    </section>
  );
}

/** Header chip while a night runs. */
export function NightChip({ night, between }: { night: NightView; between: boolean }) {
  const n = night.lineup.length;
  // On a result screen the game just counted is done: still "Game 1/3", not the next one.
  const at = between ? night.idx : night.idx + 1;
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#a78bfa]/60 bg-[#a78bfa]/15 px-2 py-0.5 text-xs font-bold text-[#c4b5fd]">
      <Moon aria-hidden className="size-3" strokeWidth={2.6} />
      {night.done ? "Night over" : `Game ${Math.max(1, Math.min(n, at))}/${n}`}
    </span>
  );
}

/** Season standings, sorted (ties keep join order). */
function standings(night: NightView, byId: Record<string, Player>) {
  return Object.entries(night.points)
    .filter(([id]) => byId[id])
    .sort((a, b) => b[1] - a[1]);
}

/** Between games: the season so far, with what each player just earned. */
export function NightStandings({
  night,
  byId,
  me,
  isHost,
  send,
}: {
  night: NightView;
  byId: Record<string, Player>;
  me: string;
  isHost: boolean;
  send: (m: ClientMsg) => void;
}) {
  const rows = standings(night, byId);
  const n = night.lineup.length;
  return (
    <section aria-label="Game Night standings" className="card animate-rise p-4" style={{ borderColor: "#a78bfa88" }}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Moon aria-hidden className="size-5 text-[#a78bfa]" strokeWidth={2.4} />
        <h2 className="font-hero text-lg font-extrabold tracking-tight">Game Night standings</h2>
        <span className="text-sm text-muted">
          {night.idx} of {n} played
        </span>
        <span className="ml-auto flex gap-1">
          {night.lineup.map((id, i) => (
            <span key={`${id}-${i}`} className={i < night.idx ? "opacity-45" : i === night.idx ? "" : "opacity-80"} title={CATALOG_BY_ID[id]?.name}>
              <GameBadge id={id} accent={CATALOG_BY_ID[id]?.accent ?? "#c6f432"} size="sm" />
            </span>
          ))}
        </span>
      </div>
      <ol className="flex flex-col gap-1.5">
        {rows.map(([id, pts], i) => {
          const p = byId[id];
          const got = night.last?.[id];
          return (
            <li
              key={id}
              className={`flex items-center gap-3 rounded-xl px-2.5 py-1.5 ${id === me ? "bg-[#a78bfa]/15 shadow-[inset_3px_0_0_#a78bfa]" : "bg-panel-2"}`}
            >
              <span className="w-5 text-center font-hero font-extrabold text-muted">{i === 0 && pts > 0 ? "👑" : i + 1}</span>
              <Avatar id={p.avatar} size="1.4rem" />
              <span className="min-w-0 flex-1 truncate font-bold" style={{ color: p.color }}>
                {id === me ? "You" : p.name}
              </span>
              {got !== undefined && <span className="animate-pop font-mono text-sm font-bold text-brand-2">+{got}</span>}
              <span className="w-10 text-right font-hero text-lg font-extrabold tabular-nums">{pts}</span>
            </li>
          );
        })}
      </ol>
      {isHost && !night.done && (
        <div className="mt-3 flex justify-end">
          <button type="button" onClick={() => send({ t: "night", end: true })} className="btn min-h-9 px-3 text-xs font-bold">
            End the night here
          </button>
        </div>
      )}
    </section>
  );
}

/** The night is over: the champion and the final table. */
export function NightFinal({ night, byId, me }: { night: NightView; byId: Record<string, Player>; me: string }) {
  const rows = standings(night, byId);
  const best = rows[0]?.[1] ?? 0;
  const champs = rows.filter(([, p]) => p === best && best > 0).map(([id]) => id);
  const iWon = champs.includes(me);
  const names = champs.map((id) => (id === me ? "You" : byId[id].name));
  return (
    <section
      aria-label="Game Night champion"
      className="stk animate-rise relative overflow-hidden p-5 text-center sm:p-6"
      style={{ background: "radial-gradient(90% 120% at 50% 0%, #a78bfa40, transparent 65%), var(--color-panel)", boxShadow: "6px 7px 0 #4c3d84" }}
    >
      <p className="marker text-xl text-[#c4b5fd]">{iWon ? "raat ke raja tum ho! 👑" : "kya raat thi yaar 🌙"}</p>
      <div className="mt-2 flex items-end justify-center gap-3">
        <span className="slap w-20 sm:w-24" style={{ "--tilt": "-6deg" } as React.CSSProperties}>
          <Rux mood="shout" megaphone className="w-full" />
        </span>
        <div className="flex flex-col items-center">
          <Crown aria-hidden className="size-9 text-sun drop-shadow-[2px_3px_0_#000]" strokeWidth={2.4} />
          <div className="flex -space-x-2">
            {champs.map((id) => (
              <span key={id} className="grid size-16 place-items-center rounded-2xl border-[3px] border-paper bg-panel-2 text-4xl shadow-[3px_4px_0_#000]">
                <Avatar id={byId[id].avatar} size="1em" />
              </span>
            ))}
          </div>
        </div>
      </div>
      <h2 className="mt-3 font-hero text-2xl leading-tight font-extrabold tracking-tight sm:text-3xl">
        {champs.length ? `${names.join(" & ")} ${champs.length > 1 || names[0] === "You" ? "are" : "is"} the Game Night champion${champs.length > 1 ? "s" : ""}!` : "Game Night over"}
      </h2>
      <p className="mt-1 text-sm text-muted">
        {night.played.length} game{night.played.length === 1 ? "" : "s"}: {night.played.map((g) => CATALOG_BY_ID[g.gameId]?.name).join(" · ")}
      </p>
      <ol className="mx-auto mt-4 flex max-w-md flex-col gap-1.5 text-left">
        {rows.map(([id, pts], i) => (
          <li key={id} className={`flex items-center gap-3 rounded-xl px-3 py-2 ${id === me ? "bg-[#a78bfa]/15" : "bg-panel-2"}`}>
            <span className="w-6 text-center font-hero font-extrabold">{champs.includes(id) ? "👑" : i + 1}</span>
            <Avatar id={byId[id].avatar} size="1.4rem" />
            <span className="min-w-0 flex-1 truncate font-bold" style={{ color: byId[id].color }}>
              {id === me ? "You" : byId[id].name}
            </span>
            <span className="font-hero text-lg font-extrabold tabular-nums">{pts}</span>
          </li>
        ))}
      </ol>
      <div className="mt-4 flex justify-center">
        <ShareResult
          gameId="night"
          label="Game Night"
          path="/"
          title="Share the night"
          me={me}
          allWon={false}
          gameKey={`night-${night.played.length}`}
          players={rows.map(([id, pts]) => ({ id, name: byId[id].name, color: byId[id].color, score: pts, won: champs.includes(id) }))}
        />
      </div>
    </section>
  );
}
