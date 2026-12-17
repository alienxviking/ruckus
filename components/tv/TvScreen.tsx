"use client";

import { Maximize, Minimize, Tv } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { CATALOG_BY_ID } from "@/games/catalog";
import { GAME_CLIENTS, preloadGame } from "@/games/client-registry";
import { newRoomCode, normalizeCode, type Identity } from "@/lib/identity";
import { createRoom, roomExists } from "@/lib/rooms";
import { useRoom } from "@/lib/useRoom";
import type { Player, RoomView } from "@/shared/types";
import { Avatar } from "../Avatar";
import { GameBadge } from "../GameBadge";
import { Logo } from "../Logo";
import { QrSvg } from "../QrSvg";
import { Rux } from "../Rux";
import { TvContext, useSecondsLeft } from "../game-ui";
import { GameErrorBoundary } from "../room/GameStage";
import { GameStart } from "../room/GameStart";
import { NightChip, NightFinal, NightStandings } from "../room/GameNight";
import { PauseOverlay } from "../room/PauseOverlay";
import { ResultPodium } from "../room/ResultPodium";

// TV mode: a laptop or TV opens /tv/CODE as the room's big shared screen. It joins as a
// watcher (no seat, no secrets: it sees what spectators see) while everyone plays on phones.

const noopSubscribe = () => () => {};
const noop = () => {};
function subscribeHistory(cb: () => void) {
  window.addEventListener("popstate", cb);
  return () => window.removeEventListener("popstate", cb);
}

function useTvCode(): string | null {
  usePathname();
  const path = useSyncExternalStore(subscribeHistory, () => window.location.pathname, () => "");
  const m = /^\/tv\/([^/?#]+)/.exec(path);
  const code = m ? normalizeCode(decodeURIComponent(m[1])) : "";
  return code.length >= 4 ? code : null;
}

const rand = (n: number) => Array.from({ length: n }, () => Math.random().toString(36).slice(2, 3)).join("");

export function TvScreen() {
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const code = useTvCode();
  const [missing, setMissing] = useState<string | null>(null);
  useEffect(() => {
    if (!code) return;
    let live = true;
    roomExists(code).then((exists) => {
      if (live && exists === false) setMissing(code);
    });
    return () => {
      live = false;
    };
  }, [code]);
  useEffect(() => {
    document.title = code ? `TV · Room ${code} · Ruckus` : "TV mode · Ruckus";
  }, [code]);

  if (!mounted) return <div className="flex-1" />;
  if (!code) return <TvStart />;
  if (missing === code) return <TvStart missing={code} />;
  return <TvRoom key={code} code={code} />;
}

/** /tv with no code: make a room for this screen, or type the code of one that's already going. */
function TvStart({ missing }: { missing?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const create = async () => {
    setBusy(true);
    setError(null);
    const fresh = newRoomCode();
    const res = await createRoom(fresh);
    if (res.ok) {
      window.history.replaceState(null, "", `/tv/${fresh}`);
      window.dispatchEvent(new PopStateEvent("popstate"));
    } else {
      setError(res.error);
      setBusy(false);
    }
  };
  const open = (e: React.FormEvent) => {
    e.preventDefault();
    const c = normalizeCode(typed);
    if (c.length < 4) return;
    window.history.pushState(null, "", `/tv/${c}`);
    window.dispatchEvent(new PopStateEvent("popstate"));
  };
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-8 px-6 py-12">
      <Logo />
      <div className="glass lit-edge animate-rise p-6 sm:p-8" style={{ "--accent": "var(--color-brand-2)" } as CSSProperties}>
        <p className="label flex items-center gap-2 text-brand-2">
          <Tv aria-hidden className="size-4" strokeWidth={2.2} /> TV mode
        </p>
        <h1 className="mt-2 font-hero text-4xl font-extrabold tracking-[-0.03em] sm:text-5xl">One big screen, everyone on their phones.</h1>
        <p className="mt-3 text-lg text-muted">
          Open this on a laptop, or a TV hooked up to one. It shows the room code and the game for the whole couch; friends join and play
          from their phones.
        </p>
        {missing && (
          <p role="alert" className="mt-4 rounded-xl border border-brand/50 px-4 py-2 text-sm">
            There&apos;s no room called <b>{missing}</b> any more. Start a new one below.
          </p>
        )}
        <button className="stk-btn mt-6 w-full px-6 py-4 text-xl" onClick={create} disabled={busy}>
          {busy ? "Setting up…" : "Start a room on this screen"}
        </button>
        {error && <p className="mt-2 text-sm text-brand">{error}</p>}
        <form onSubmit={open} className="mt-5 flex items-center gap-2">
          <input
            className="input min-w-0 flex-1 font-mono uppercase tracking-[0.2em]"
            placeholder="Or a room code"
            aria-label="Room code"
            value={typed}
            maxLength={8}
            onChange={(e) => setTyped(e.target.value)}
          />
          <button className="btn px-5" disabled={normalizeCode(typed).length < 4}>
            Show it
          </button>
        </form>
      </div>
    </main>
  );
}

/** Bigger type on bigger screens: everything is sized in rem, so the root font scales the lot. */
function useTvScale() {
  useLayoutEffect(() => {
    const root = document.documentElement;
    const before = root.style.fontSize;
    root.style.fontSize = "clamp(16px, 1.05vw, 30px)";
    root.dataset.tv = "1";
    return () => {
      root.style.fontSize = before;
      delete root.dataset.tv;
    };
  }, []);
}

/** Keep the screen awake while the room is up (TVs and laptops dim after a few minutes). */
function useWakeLock() {
  useEffect(() => {
    let lock: { release(): Promise<void> } | null = null;
    let live = true;
    const grab = async () => {
      try {
        const wl = (navigator as Navigator & { wakeLock?: { request(t: "screen"): Promise<{ release(): Promise<void> }> } }).wakeLock;
        if (wl && document.visibilityState === "visible") lock = await wl.request("screen");
        if (!live) void lock?.release();
      } catch {
        /* not allowed: fine */
      }
    };
    void grab();
    const onVis = () => {
      if (document.visibilityState === "visible") void grab();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      live = false;
      document.removeEventListener("visibilitychange", onVis);
      void lock?.release().catch(() => {});
    };
  }, []);
}

function useFullscreen() {
  const on = useSyncExternalStore(
    (cb) => {
      document.addEventListener("fullscreenchange", cb);
      return () => document.removeEventListener("fullscreenchange", cb);
    },
    () => !!document.fullscreenElement,
    () => false,
  );
  const toggle = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    else void document.documentElement.requestFullscreen?.().catch(() => {});
  }, []);
  return { on, toggle };
}

function TvRoom({ code }: { code: string }) {
  // A throwaway identity: the TV is not a player, and every screen is its own watcher.
  const [identity] = useState<Identity>(() => ({ id: `tv-${rand(10)}`, key: rand(32), name: "TV", color: "#ffffff", avatar: "fox" }));
  const r = useRoom(code, identity, true);
  useTvScale();
  useWakeLock();
  const fs = useFullscreen();
  const room = r.room;

  const byId = useMemo(() => {
    const map: Record<string, Player> = {};
    for (const p of room?.players ?? []) map[p.id] = p;
    return map;
  }, [room?.players]);

  const gameId = room?.gameId;
  useEffect(() => {
    if (gameId) preloadGame(gameId);
  }, [gameId]);

  const playing = room?.phase === "playing";
  useEffect(() => {
    const root = document.documentElement;
    if (playing) root.dataset.playing = "1";
    else delete root.dataset.playing;
    return () => {
      delete root.dataset.playing;
    };
  }, [playing]);

  const joinUrl = typeof window === "undefined" ? "" : `${window.location.origin}/r/${code}`;
  const joinText = joinUrl.replace(/^https?:\/\//, "");

  return (
    <div className="tv-screen flex min-h-dvh w-full flex-col gap-5 px-[2.5vw] py-[2vh]">
      <header className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <Logo />
          {playing && room && <TvGameTitle room={room} />}
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {room && playing && <JoinChip code={code} url={joinUrl} />}
          <button className="btn tv-chrome px-3 py-2" onClick={fs.toggle} aria-label={fs.on ? "Exit full screen" : "Full screen"} title={fs.on ? "Exit full screen" : "Full screen"}>
            {fs.on ? <Minimize aria-hidden className="size-4" /> : <Maximize aria-hidden className="size-4" />}
          </button>
        </div>
      </header>

      {r.rejected ? (
        <div className="grid flex-1 place-items-center">
          <div className="card max-w-lg p-8 text-center" role="alert">
            <p className="font-display text-2xl font-bold">This screen can&apos;t show the room</p>
            <p className="mt-2 text-muted">{r.rejected}</p>
            <Link className="btn btn-primary mt-5" href="/tv">
              Start a new TV room
            </Link>
          </div>
        </div>
      ) : !room ? (
        <div className="grid flex-1 place-items-center text-muted" role="status">
          <span className="font-mono text-sm">{r.status === "closed" ? "Can't reach the game server. Retrying…" : "Connecting the TV…"}</span>
        </div>
      ) : room.phase === "lobby" ? (
        <TvLobby room={room} code={code} url={joinUrl} urlText={joinText} />
      ) : (
        <TvStage room={room} view={r.view} me={identity.id} byId={byId} r={r} />
      )}
      {room && r.status !== "open" && (
        <div role="status" className="fixed inset-x-0 bottom-6 z-50 flex justify-center">
          <span className="rounded-full border border-yellow-400/40 bg-panel/95 px-4 py-2 text-sm">Reconnecting the TV…</span>
        </div>
      )}
    </div>
  );
}

function TvGameTitle({ room }: { room: RoomView }) {
  const meta = CATALOG_BY_ID[room.gameId];
  if (!meta) return null;
  return (
    <span className="flex min-w-0 items-center gap-3 border-l border-line pl-4">
      <GameBadge id={meta.id} accent={meta.accent} size="sm" sheen />
      <span className="truncate font-display text-2xl font-bold tracking-tight">{meta.name}</span>
      {room.night && <NightChip night={room.night} between={!!room.result} />}
    </span>
  );
}

/** Small "join" reminder in the corner while a game is on (latecomers play from the next round). */
function JoinChip({ code, url }: { code: string; url: string }) {
  return (
    <span className="flex items-center gap-3 rounded-2xl border border-line bg-panel/80 py-1.5 pr-4 pl-1.5">
      <span className="block size-14 overflow-hidden rounded-lg">{url && <QrSvg text={url} />}</span>
      <span className="leading-tight">
        <span className="label block">Join</span>
        <span className="font-mono text-2xl font-bold tracking-[0.2em] text-brand-2">{code}</span>
      </span>
    </span>
  );
}

function TvLobby({ room, code, url, urlText }: { room: RoomView; code: string; url: string; urlText: string }) {
  const people = room.players.filter((p) => !p.removed);
  const humans = people.filter((p) => !p.bot);
  const host = room.hostId ? room.players.find((p) => p.id === room.hostId) : undefined;
  const meta = CATALOG_BY_ID[room.gameId];
  return (
    <div className="grid flex-1 items-center gap-[3vw] lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <section className="glass lit-edge animate-rise flex flex-col items-center gap-5 p-[2.5vw] text-center" style={{ "--accent": "var(--color-brand-2)" } as CSSProperties}>
        <p className="label text-brand-2">Join on your phone</p>
        <div className="aspect-square w-[min(24vw,42vh)] min-w-48 overflow-hidden rounded-2xl shadow-[0_0_0_1px_var(--color-line),0_30px_80px_-30px_var(--color-brand-2)]">
          {url && <QrSvg text={url} label={`QR code to join room ${code}`} />}
        </div>
        <div>
          <div className="text-muted">Scan it, or go to</div>
          <div className="mt-1 font-mono text-xl font-bold">{urlText.replace(`/r/${code}`, "")}</div>
          <div className="mt-3 text-muted">and enter the code</div>
          <div className="mt-1 font-mono text-[clamp(2.5rem,5vw,6rem)] leading-none font-black tracking-[0.25em] text-brand-2">{code}</div>
        </div>
      </section>

      <section className="flex min-w-0 flex-col gap-6">
        {meta ? (
          <div className="card animate-rise flex items-center gap-5 p-5" style={{ borderColor: `${meta.accent}66` }}>
            <GameBadge id={meta.id} accent={meta.accent} size="xl" sheen />
            <div className="min-w-0">
              <div className="label">Up first</div>
              <div className="font-hero text-4xl font-extrabold tracking-[-0.03em]">{meta.name}</div>
              <div className="mt-1 text-lg text-muted">{meta.tagline}</div>
              <div className="mt-2 font-mono text-sm text-muted">
                {meta.minPlayers === meta.maxPlayers ? meta.minPlayers : `${meta.minPlayers}–${meta.maxPlayers}`} players · ~{meta.minutes} min
              </div>
            </div>
          </div>
        ) : null}

        <div>
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 className="font-display text-3xl font-bold">
              {humans.length ? `${people.length} in the room` : "Waiting for players…"}
            </h2>
            {host && <span className="text-muted">{host.name} is the host</span>}
          </div>
          {people.length ? (
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-3" aria-label="Players">
              {people.map((p, i) => (
                <li
                  key={p.id}
                  className="animate-pop flex flex-col items-center gap-2 rounded-2xl border border-line bg-panel/70 px-3 py-4"
                  style={{ animationDelay: `${Math.min(i, 8) * 60}ms`, opacity: p.connected ? 1 : 0.45, borderColor: `${p.color}55` } as CSSProperties}
                >
                  <span className="grid size-16 place-items-center rounded-full" style={{ background: `${p.color}22` }}>
                    <Avatar id={p.avatar} size="3rem" />
                  </span>
                  <span className="max-w-full truncate text-lg font-bold" style={{ color: p.color }}>
                    {p.name}
                  </span>
                  {(p.id === room.hostId || p.bot) && <span className="label text-[0.65rem]">{p.bot ? "bot" : "host"}</span>}
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex items-end gap-4">
              <Rux mood="grin" className="w-24" />
              <p className="mb-4 text-lg text-muted">Scan the code to jump in. The first one in is the host.</p>
            </div>
          )}
        </div>

        <p className="text-lg text-muted">
          {host ? (
            <>
              <b className="text-text">{host.name}</b> picks the game and presses Start on their phone. Everyone plays on their own phone; the
              game shows up here.
            </>
          ) : (
            "The host picks the game on their phone and it plays out here."
          )}
        </p>
      </section>
    </div>
  );
}

function TvStage({
  room,
  view,
  me,
  byId,
  r,
}: {
  room: RoomView;
  view: unknown;
  me: string;
  byId: Record<string, Player>;
  r: ReturnType<typeof useRoom>;
}) {
  const meta = CATALOG_BY_ID[room.gameId];
  const GameClient = GAME_CLIENTS[room.gameId];
  const players = useMemo(() => room.participants.map((id) => byId[id]).filter(Boolean), [room.participants, byId]);
  const pauseRef = useRef({ pause: room.pause, pausedMs: room.pausedMs });
  useLayoutEffect(() => {
    pauseRef.current = { pause: room.pause, pausedMs: room.pausedMs };
  }, [room.pause, room.pausedMs]);
  const { serverNow } = r;
  const gameNow = useCallback(() => {
    const { pause, pausedMs } = pauseRef.current;
    return (pause ? pause.at : serverNow()) - pausedMs;
  }, [serverNow]);
  const accent = meta?.accent ?? "#c6f432";

  return (
    <div className="grid flex-1 gap-5 xl:grid-cols-[minmax(0,1fr)_17rem]">
      <div className="flex min-w-0 flex-col gap-4">
        {room.result && room.night?.done && <NightFinal night={room.night} byId={byId} me={me} />}
        {room.result && (
          <ResultPodium room={room} byId={byId} me={me} accent={accent}>
            <TvNext room={room} byId={byId} serverNow={serverNow} />
          </ResultPodium>
        )}
        {room.result && room.night && !room.night.done && <NightStandings night={room.night} byId={byId} me={me} isHost={false} send={noop} />}
        <div className="tv-game relative min-h-[60vh]" data-stage>
          {!room.result && <GameStart key={`start-${room.gameSeq}`} seq={room.gameSeq} />}
          {room.pause && !room.result && <PauseOverlay pause={room.pause} byId={byId} me={me} isHost={false} serverNow={serverNow} send={noop} />}
          {GameClient ? (
            <GameErrorBoundary key={room.gameSeq} game={room.gameId}>
              <TvContext value={true}>
              <GameClient
                view={view}
                me={me}
                players={players}
                byId={byId}
                isPlayer={false}
                isHost={false}
                act={noop}
                serverNow={gameNow}
                rtt={r.ping.get}
                onEvent={r.onEvent}
                accent={accent}
              />
              </TvContext>
            </GameErrorBoundary>
          ) : (
            <p className="text-muted">Unknown game.</p>
          )}
        </div>
      </div>
      <TvScoreboard room={room} players={players} />
    </div>
  );
}

/** Between games: what's coming (quick play / Game Night countdown) or who's picking. */
function TvNext({ room, byId, serverNow }: { room: RoomView; byId: Record<string, Player>; serverNow: () => number }) {
  const next = room.next ? CATALOG_BY_ID[room.next.gameId] : undefined;
  const secs = useSecondsLeft(room.next?.at, serverNow);
  const host = room.hostId ? byId[room.hostId] : undefined;
  if (next)
    return (
      <span className="flex items-center gap-3 text-lg">
        <GameBadge id={next.id} accent={next.accent} size="sm" />
        <span>
          Up next: <b>{next.name}</b> in <span className="font-mono text-brand-2">{secs}s</span>
        </span>
      </span>
    );
  return <span className="text-lg text-muted">{host ? `${host.name} picks what's next.` : "The host picks what's next."}</span>;
}

/** Who's playing, with this room's wins, on the side of the board. */
function TvScoreboard({ room, players }: { room: RoomView; players: Player[] }) {
  const rows = [...players].sort((a, b) => (room.wins[b.id] ?? 0) - (room.wins[a.id] ?? 0));
  const watching = room.players.filter((p) => !p.removed && !p.bot && p.connected && !room.participants.includes(p.id)).length;
  return (
    <aside className="hidden min-w-0 flex-col gap-3 xl:flex">
      <div className="card p-4">
        <div className="label mb-3">Room wins</div>
        <ul className="flex flex-col gap-2">
          {rows.map((p) => (
            <li key={p.id} className="flex items-center gap-2.5" style={{ opacity: p.connected || p.bot ? 1 : 0.45 }}>
              <Avatar id={p.avatar} size="1.6rem" />
              <span className="min-w-0 flex-1 truncate font-bold" style={{ color: p.color }}>
                {p.name}
              </span>
              <span className="font-mono text-lg font-bold tabular-nums">{room.wins[p.id] ?? 0}</span>
            </li>
          ))}
        </ul>
        {watching > 0 && <div className="mt-3 text-sm text-muted">+{watching} watching, in from the next game</div>}
      </div>
    </aside>
  );
}
