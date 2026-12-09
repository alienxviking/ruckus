"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { GameClientProps } from "@/shared/client-game";
import type { Player } from "@/shared/types";
import { Note, PlayerChip, TimerBar, useSecondsLeft } from "@/components/game-ui";
import { Confetti } from "@/components/Confetti";
import { feedback, sfx } from "@/lib/feedback";
import { MAX_ANSWER, POINTS, TIER_LABEL, type Try, type DeepCutAction, type DeepCutView, type LivePick, type Pick as AnswerPick, type Tier } from "./shared";

type Props = GameClientProps<DeepCutView, DeepCutAction>;

const CYAN = "#22d3ee";
const INK = "#05060a";

const TIER_COLOR: Record<Tier, string> = {
  common: "#9aa3b5",
  solid: "#4f7bff",
  rare: "#b07cff",
  gem: CYAN,
  unknown: "#f5a524",
  blank: "#5b6275",
};

/** Rux's one-liners for your own answer. */
function quip(p: AnswerPick): string {
  if (p.tier === "gem") return p.shared ? "deep cut, but shared! 💎🤝" : "ekdum deep cut! 💎";
  if (p.shared) return "great minds, yaar 🤝";
  if (p.tier === "rare") return "kya baat hai! ✨";
  if (p.tier === "solid") return "solid choice, boss 👌";
  if (p.tier === "common") return "sabne yahi socha 😅";
  if (p.tier === "unknown") return p.allowed ? "room ne allow kar diya! 🙌" : "hmm, ye list mein nahi hai 🤔";
  return "arre, kuch toh likho! ✍️";
}

const CSS = `
.dc-cat { --stk-bg: ${CYAN}; --stk-fg: ${INK}; transform: rotate(-1.2deg); }
.dc-cat-in { animation: dc-cat-in .55s var(--ease-spring) both; }
@keyframes dc-cat-in { 0% { transform: scale(1.3) rotate(-6deg); opacity: 0; } 60% { transform: scale(.98) rotate(-.6deg); opacity: 1; } 100% { transform: rotate(-1.2deg); } }
.dc-prompt { font-family: var(--font-hero), var(--font-display), system-ui; font-weight: 800; letter-spacing: -.02em; line-height: 1.02; font-size: clamp(1.9rem, 8.5cqi, 3.6rem); text-wrap: balance; }
.dc-badge { display: inline-flex; align-items: center; gap: .3rem; white-space: nowrap; border-radius: 999px; padding: .15rem .6rem; font-size: .75rem; font-weight: 800;
  color: var(--t); background: color-mix(in oklab, var(--t) 16%, transparent); border: 2px solid color-mix(in oklab, var(--t) 55%, transparent); }
.dc-badge[data-tier="gem"] { color: ${INK}; background: ${CYAN}; border-color: #ecfeff; box-shadow: 0 0 14px rgb(34 211 238 / .65); }
.dc-badge[data-tier="unknown"] { border-style: dashed; }
.dc-pick { position: relative; border: 2.5px solid color-mix(in oklab, var(--t) 45%, var(--color-line)); background: linear-gradient(180deg, color-mix(in oklab, var(--t) 10%, transparent), transparent 70%), var(--color-panel);
  border-radius: 1rem; box-shadow: 4px 5px 0 rgb(0 0 0 / .45); }
.dc-pick[data-me="true"] { border-color: var(--color-paper); }
.dc-pick[data-tier="gem"] { border-color: ${CYAN}; box-shadow: 4px 5px 0 rgb(0 0 0 / .45), 0 0 0 1px ${CYAN}, 0 0 28px rgb(34 211 238 / .35); }
.dc-pick[data-tier="gem"]::after { content: ""; position: absolute; inset: 0; border-radius: inherit; pointer-events: none;
  background: linear-gradient(115deg, transparent 30%, rgb(255 255 255 / .16) 45%, transparent 60%); background-size: 250% 100%; animation: dc-shine 2.4s ease-in-out infinite; }
@keyframes dc-shine { from { background-position: 120% 0; } to { background-position: -120% 0; } }
.dc-in { animation: dc-in .45s var(--ease-spring) both; animation-delay: calc(var(--i, 0) * 90ms); }
@keyframes dc-in { from { transform: translateY(10px) scale(.94) rotate(-1deg); opacity: 0; } to { transform: none; opacity: 1; } }
.dc-answer { font-family: var(--font-hero), var(--font-display), system-ui; font-weight: 800; letter-spacing: -.01em; line-height: 1.1; overflow-wrap: anywhere; }
.dc-pts { font-family: var(--font-hero), var(--font-display), system-ui; font-weight: 800; font-variant-numeric: tabular-nums; }
.dc-count { animation: dc-count 1s cubic-bezier(.2,1.6,.4,1) both; }
@keyframes dc-count { 0% { transform: scale(2.2); opacity: 0; } 30% { transform: scale(1); opacity: 1; } 100% { transform: scale(.92); opacity: .9; } }
.dc-gem-float { display: inline-block; animation: dc-float 2.6s ease-in-out infinite; }
@keyframes dc-float { 0%,100% { transform: translateY(0) rotate(-8deg); } 50% { transform: translateY(-5px) rotate(6deg); } }
.dc-side h3 { font-family: var(--font-hero), var(--font-display), system-ui; font-weight: 800; font-size: 1rem; letter-spacing: -.01em; }
@media (prefers-reduced-motion: reduce) { .dc-cat-in, .dc-in, .dc-count, .dc-gem-float, .dc-pick[data-tier="gem"]::after { animation: none; } }
`;

const playerOf = (byId: Record<string, Player>, id: string): Player =>
  byId[id] ?? { id, name: "Someone", color: "#8a91a7", avatar: "fox", connected: false };

export default function DeepCut(props: Props) {
  const { view } = props;
  if (!view) return <Note>Digging for categories…</Note>;
  return (
    <div className="@container mx-auto flex w-full max-w-5xl flex-col gap-4 pb-20 lg:pb-6">
      <style href="ruckus-deepcut" precedence="medium">
        {CSS}
      </style>
      {view.phase === "ready" && <ReadyPhase {...props} view={view} />}
      {view.phase === "answer" && <AnswerPhase key={view.round} {...props} view={view} />}
      {view.phase === "reveal" && <RevealPhase key={view.round} {...props} view={view} />}
      {view.phase === "final" && <FinalPhase {...props} view={view} />}
    </div>
  );
}

type PhaseProps = Props & { view: DeepCutView };

// ---------- bits ----------

function TierBadge({ tier, big }: { tier: Tier; big?: boolean }) {
  return (
    <span className={`dc-badge ${big ? "text-sm" : ""}`} data-tier={tier} style={{ "--t": TIER_COLOR[tier] } as CSSProperties}>
      {tier === "gem" && <span aria-hidden>💎</span>}
      {TIER_LABEL[tier]}
    </span>
  );
}

/** Tier key: what each tier is worth. Easy to learn at a glance. */
function Legend() {
  const rows: [Tier, number][] = [
    ["common", POINTS.common],
    ["solid", POINTS.solid],
    ["rare", POINTS.rare],
    ["gem", POINTS.gem],
  ];
  return (
    <ul className="flex flex-wrap items-center justify-center gap-1.5" aria-label="Points per tier">
      {rows.map(([t, pts]) => (
        <li key={t} className="flex items-center gap-1">
          <TierBadge tier={t} />
          <span className="font-mono text-xs font-bold text-muted">{pts}</span>
        </li>
      ))}
    </ul>
  );
}

function Hud({ view, serverNow, children }: Pick<PhaseProps, "view" | "serverNow"> & { children?: ReactNode }) {
  const secs = useSecondsLeft(view.endsAt, serverNow);
  const urgent = view.phase === "answer" && view.endsAt !== null && secs <= 5;
  const yourScore = view.you >= 0 ? view.scores[view.you] : null;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="rounded-full border-2 border-line bg-panel px-3 py-0.5 font-bold">
          Round {view.round}
          <span className="text-muted">/{view.rounds}</span>
        </span>
        {children}
        <span className="flex items-center gap-2">
          {yourScore !== null && (
            <span className="rounded-full border-2 border-line bg-panel px-3 py-0.5 font-bold">
              <span className="text-muted">You </span>
              <span className="font-mono tabular-nums">{yourScore}</span>
            </span>
          )}
          {view.endsAt !== null && (
            <span className={`w-9 text-right font-mono text-lg leading-none font-bold tabular-nums ${urgent ? "text-red-400 motion-safe:animate-pulse" : ""}`}>
              {secs}s
            </span>
          )}
        </span>
      </div>
      <TimerBar endsAt={view.endsAt} total={view.phaseMs} serverNow={serverNow} color={urgent ? "#f87171" : CYAN} />
    </div>
  );
}

function CategoryCard({ prompt, sub, small }: { prompt: string; sub: string; small?: boolean }) {
  return (
    <div className={`dc-cat stk dc-cat-in relative ${small ? "px-4 py-3" : "px-5 pt-4 pb-6 @md:px-8 @md:pt-6 @md:pb-8"}`}>
      <div className="flex items-center justify-between gap-2 text-xs font-extrabold tracking-wide uppercase opacity-70">
        <span>{sub}</span>
        <span aria-hidden className="dc-gem-float text-lg">
          💎
        </span>
      </div>
      <h2 className={`dc-prompt ${small ? "mt-0.5 !text-[clamp(1.3rem,5cqi,2rem)]" : "mt-1"}`}>{prompt}</h2>
    </div>
  );
}

// ---------- ready ----------

function ReadyPhase({ view, serverNow }: PhaseProps) {
  const secs = useSecondsLeft(view.endsAt, serverNow);
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-5 py-6 text-center">
      <div className="dc-cat stk dc-cat-in px-6 py-4">
        <div className="font-hero text-4xl font-extrabold tracking-tight @md:text-5xl">Deep Cut 💎</div>
      </div>
      <p className="text-lg font-semibold text-balance">Name something nobody else will. Rarer answers score more.</p>
      <div key={secs} className="dc-count font-hero text-7xl font-extrabold" style={{ color: CYAN }} aria-live="polite">
        {secs > 0 ? secs : "Go!"}
      </div>
      <Legend />
      <p className="text-sm text-muted">Same answer as someone else? You each get just 1 point.</p>
    </div>
  );
}

// ---------- answer ----------

const DEBOUNCE_MS = 350;
const FLUSH_BEFORE_MS = 900;

/** Live spell-check under the input: the server says how the list spells your answer (rarity stays secret). */
function AnswerCheck({ view, text }: { view: DeepCutView; text: string }) {
  const synced = text.trim() !== "" && text.trim() === (view.mine ?? "").trim();
  if (!synced || view.check === null)
    return (
      <p className="text-center text-xs text-muted">
        {view.maxTries > 1
          ? `Up to ${view.maxTries} answers. Your rarest one on the list is the one that scores. Typos are fine.`
          : "Skip the obvious one. Everyone else thought of it too. Typos are fine."}
      </p>
    );
  if (view.check)
    return (
      <p className="dc-in text-center text-sm font-semibold" style={{ color: CYAN }} aria-live="polite">
        ✓ On the list{view.check.toLowerCase() !== text.trim().toLowerCase() ? <> as <b>{view.check}</b></> : null}
      </p>
    );
  return (
    <p className="dc-in text-center text-sm font-semibold text-amber-300" aria-live="polite">
      {view.voting ? "Not on our list. Check the spelling, or the room can still allow it." : "Not on our list, so it won't score. Try another?"}
    </p>
  );
}

/** The viewer's banked tries, each marked on / not on the list. */
function TryList({ tries, onRemove }: { tries: Try[]; onRemove?: (i: number) => void }) {
  if (!tries.length) return null;
  return (
    <ul className="flex flex-wrap justify-center gap-1.5" aria-label="Your answers">
      {tries.map((t, i) => (
        <li
          key={`${i}-${t.text}`}
          className="dc-in flex items-center gap-1.5 rounded-full border py-1 pl-3 pr-1.5 text-sm font-bold"
          style={t.check ? { borderColor: `${CYAN}80`, background: `${CYAN}14` } : { borderColor: "rgb(252 211 77 / .5)", background: "rgb(252 211 77 / .08)" }}
        >
          <span aria-hidden style={{ color: t.check ? CYAN : "rgb(252 211 77)" }}>{t.check ? "✓" : "?"}</span>
          <span className="max-w-[14ch] truncate">{t.check || t.text}</span>
          {!t.check && <span className="sr-only">(not on our list)</span>}
          {onRemove ? (
            <button
              type="button"
              className="grid size-6 place-items-center rounded-full text-muted hover:bg-white/10 hover:text-white"
              aria-label={`Remove ${t.text}`}
              onClick={() => onRemove(i)}
            >
              ×
            </button>
          ) : (
            <span className="w-1" />
          )}
        </li>
      ))}
    </ul>
  );
}

function AnswerPhase({ view, byId, act, serverNow, isPlayer }: PhaseProps) {
  const you = view.you;
  const playing = isPlayer && you >= 0;
  const locked = playing && !!view.locked[you];
  const [text, setText] = useState(() => view.mine ?? "");
  const inputRef = useRef<HTMLInputElement>(null);
  const sent = useRef(view.mine ?? "");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const latest = useRef(text);

  const send = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = undefined;
    if (latest.current === sent.current) return;
    sent.current = latest.current;
    act({ type: "draft", text: latest.current });
  }, [act]);

  // Get a half-typed answer in just before the buzzer.
  useEffect(() => {
    const endsAt = view.endsAt;
    if (endsAt === null || !playing) return;
    const id = setInterval(() => {
      if (endsAt - serverNow() < FLUSH_BEFORE_MS && timer.current !== undefined) send();
    }, 200);
    return () => clearInterval(id);
  }, [view.endsAt, serverNow, send, playing]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const round = view.round;
  useEffect(() => {
    if (playing) feedback("go");
  }, [playing, round]);

  const edit = (v: string) => {
    setText(v);
    latest.current = v;
    clearTimeout(timer.current);
    timer.current = setTimeout(send, DEBOUNCE_MS);
  };

  const tries = view.tries ?? [];
  const multi = view.maxTries > 1;

  const clearInput = () => {
    clearTimeout(timer.current);
    timer.current = undefined;
    setText("");
    latest.current = "";
    sent.current = "";
  };

  const lockIn = () => {
    const t = text.trim();
    if (locked || (!t && !tries.length)) return;
    if (multi) clearInput();
    else {
      clearTimeout(timer.current);
      timer.current = undefined;
      sent.current = t;
    }
    act(t ? { type: "lock", text: t } : { type: "lock" });
    feedback("pop");
  };

  /** Enter / the main button: bank another try (3-try mode) or lock the only one. */
  const submit = () => {
    const t = text.trim();
    if (!multi) return lockIn();
    if (!t || locked) return;
    clearInput();
    act({ type: "add", text: t });
    feedback("pop");
    queueMicrotask(() => inputRef.current?.focus());
  };

  const unlock = () => {
    act({ type: "unlock" });
    sfx("pop");
    queueMicrotask(() => inputRef.current?.focus());
  };

  const lockedCount = view.locked.filter(Boolean).length;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <Hud view={view} serverNow={serverNow} />
      <CategoryCard prompt={view.prompt ?? ""} sub={`Round ${view.round} · ${multi ? `name up to ${view.maxTries}` : "name one"}`} />

      {playing ? (
        locked ? (
          <div className="card dc-in flex flex-col gap-3 p-3 @md:p-4" style={{ borderColor: `${CYAN}80` }} aria-live="polite">
            <div className="flex items-center gap-3">
              <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full text-lg font-black" style={{ background: CYAN, color: INK }}>
                ✓
              </span>
              <div className="min-w-0 flex-1">
                <div className="label">Locked</div>
                {multi ? (
                  <div className="text-sm text-muted">Your rarest answer on the list scores.</div>
                ) : (
                  <div className="dc-answer truncate text-xl">{tries[0]?.check || tries[0]?.text || view.mine || text}</div>
                )}
              </div>
              <button type="button" className="btn shrink-0 px-4" onClick={unlock}>
                Edit
              </button>
            </div>
            {multi && <TryList tries={tries} />}
          </div>
        ) : (
          <form
            className="flex flex-col gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            {multi && <TryList tries={tries} onRemove={(i) => act({ type: "remove", i })} />}
            <div className="flex gap-2">
              <input
                ref={inputRef}
                className="input min-w-0 flex-1 text-lg font-semibold"
                value={text}
                maxLength={MAX_ANSWER}
                placeholder={multi && tries.length ? `Answer ${tries.length + 1} of ${view.maxTries}…` : "Your answer…"}
                aria-label={`Your answer: ${view.prompt ?? ""}`}
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="go"
                autoFocus
                onChange={(e) => edit(e.target.value)}
                onBlur={send}
              />
              <button type="submit" className="btn btn-primary shrink-0 px-4 @md:px-6" disabled={!text.trim()}>
                {multi ? (tries.length + 1 >= view.maxTries ? "Add & lock" : "Add") : "Lock in"}
              </button>
            </div>
            <AnswerCheck view={view} text={text} />
            {multi && tries.length > 0 && !(text.trim() && tries.length + 1 >= view.maxTries) && (
              <button type="button" className="btn mx-auto px-5" onClick={lockIn}>
                {text.trim() ? "Add this & lock in" : `Lock in ${tries.length === 1 ? "my answer" : `these ${tries.length}`}`}
              </button>
            )}
          </form>
        )
      ) : (
        <Note>You&apos;re watching. Answers stay secret until the reveal.</Note>
      )}

      <div className="flex flex-col items-center gap-2">
        <div className="label">
          {lockedCount}/{view.order.length} locked in
        </div>
        <ul className="flex flex-wrap justify-center gap-1.5" aria-label="Players">
          {view.order.map((id, k) => {
            const p = playerOf(byId, id);
            const done = !!view.locked[k];
            return (
              <li key={id} className={done ? "rounded-md ring-2 ring-cyan-300/70" : undefined}>
                <PlayerChip player={p} size="sm" dim={!p.connected}>
                  <span key={String(done)} className="animate-pop text-xs font-black" style={{ color: done ? CYAN : undefined }}>
                    {!p.connected ? "💤" : done ? "✓" : "💭"}
                    <span className="sr-only">{done ? " locked in" : " thinking"}</span>
                  </span>
                </PlayerChip>
              </li>
            );
          })}
        </ul>
      </div>
      <Legend />
    </div>
  );
}

// ---------- reveal ----------

function RevealPhase({ view, byId, act, serverNow, isPlayer }: PhaseProps) {
  const reveal = view.reveal;
  const you = view.you;
  const mine = reveal && you >= 0 ? reveal.picks[you] : null;
  const myTier = mine?.tier ?? null;

  // One sound for your own result as the round is revealed.
  useEffect(() => {
    if (!myTier) return;
    if (myTier === "gem") feedback("win");
    else if (myTier === "rare") feedback("score");
    else if (myTier === "unknown" || myTier === "blank") sfx("bump");
    else sfx("pop");
  }, [myTier]);

  if (!reveal) return null;
  const order = view.order.map((id, k) => ({ id, k, p: reveal.picks[k] }));
  // Biggest scores first; you first among equals.
  order.sort((a, b) => b.p.points - a.p.points || (a.k === you ? -1 : b.k === you ? 1 : a.k - b.k));
  const ready = you >= 0 && view.ready[you];
  const last = view.round >= view.rounds;
  const voting = reveal.picks.some((p) => p.canAllow);

  return (
    <div className="flex flex-col gap-4">
      <Hud view={view} serverNow={serverNow} />
      <div className="grid gap-4 @3xl:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="flex min-w-0 flex-col gap-3">
          <CategoryCard prompt={view.prompt ?? ""} sub={`Round ${view.round} · the reveal`} small />
          {mine && <YourResult pick={mine} />}
          {voting && <Note>Not on our list but should count? Tap Allow. A majority of the others makes it worth 3.</Note>}
          <ul className="grid gap-2.5 @xl:grid-cols-2" aria-label="Answers">
            {order.map(({ id, k, p }, i) => (
              <PickCard
                key={id}
                i={i}
                player={playerOf(byId, id)}
                pick={p}
                me={k === you}
                onAllow={p.canAllow ? () => act({ type: "allow", player: id }) : undefined}
              />
            ))}
          </ul>
        </div>
        <SidePanel reveal={reveal} />
      </div>
      {isPlayer && you >= 0 && (
        <div className="sticky bottom-3 z-10 flex justify-center">
          <button
            type="button"
            className={`btn px-6 ${ready ? "" : "btn-primary"}`}
            disabled={ready}
            onClick={() => {
              act({ type: "next" });
              sfx("pop");
            }}
          >
            {ready ? "Waiting for the others…" : last ? "See final scores →" : "Next round →"}
          </button>
        </div>
      )}
    </div>
  );
}

function YourResult({ pick }: { pick: LivePick }) {
  const gem = pick.tier === "gem";
  return (
    <div className="relative" aria-live="polite">
      {gem && <Confetti pieces={36} />}
      <div
        className="dc-in flex items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3"
        style={{
          borderColor: `${TIER_COLOR[pick.tier]}88`,
          background: `linear-gradient(100deg, ${TIER_COLOR[pick.tier]}26, transparent 75%)`,
        }}
      >
        <div className="min-w-0">
          <div className="label">Your answer</div>
          <div className="marker text-xl leading-tight @md:text-2xl" style={{ color: pick.tier === "common" || pick.tier === "blank" ? "var(--color-text)" : TIER_COLOR[pick.tier] }}>
            {quip(pick)}
          </div>
        </div>
        <div className="dc-pts shrink-0 text-4xl" style={{ color: pick.points > 0 ? "var(--color-brand-2)" : "var(--color-muted)" }}>
          +{pick.points}
        </div>
      </div>
    </div>
  );
}

function PickCard({ i, player, pick, me, onAllow }: { i: number; player: Player; pick: LivePick; me: boolean; onAllow?: () => void }) {
  const t = TIER_COLOR[pick.tier];
  const showCanon = pick.canon && pick.canon.toLowerCase() !== pick.text.toLowerCase();
  return (
    <li className="dc-pick dc-in flex flex-col gap-2 p-3" data-tier={pick.tier} data-me={me} style={{ "--t": t, "--i": i } as CSSProperties}>
      <div className="flex items-center justify-between gap-2">
        <PlayerChip player={player} size="sm" dim={!player.connected}>
          {me && <span className="text-xs font-bold text-muted">(you)</span>}
        </PlayerChip>
        <span className="dc-pts text-2xl" style={{ color: pick.points > 0 ? "var(--color-brand-2)" : "var(--color-muted)" }}>
          +{pick.points}
        </span>
      </div>
      <div className="min-w-0">
        <div className={`dc-answer text-xl @md:text-2xl ${pick.tier === "blank" ? "text-muted italic" : ""}`}>{pick.text || "No answer"}</div>
        {showCanon && <div className="text-xs font-semibold text-muted">counted as {pick.canon}</div>}
        {!!pick.alts?.length && <div className="truncate text-xs text-muted">also said {pick.alts.join(" · ")}</div>}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {pick.tier !== "blank" && <TierBadge tier={pick.tier} />}
        {pick.shared && (
          <span className="dc-badge" style={{ "--t": "#ffd23f" } as CSSProperties}>
            🤝 Shared
          </span>
        )}
        {pick.allowed && (
          <span className="dc-badge" style={{ "--t": "#34d399" } as CSSProperties}>
            ✓ Allowed by the room
          </span>
        )}
        {pick.tier === "unknown" && pick.need > 0 && (
          <span className="ml-auto flex items-center gap-2">
            <span className="font-mono text-xs font-bold text-muted">
              {pick.votes}/{pick.need}
            </span>
            {onAllow && (
              <button
                type="button"
                aria-pressed={pick.mine}
                onClick={onAllow}
                className={`btn px-3 py-1 text-sm ${pick.mine ? "border-green-400/70 bg-green-400/15 text-green-200" : ""}`}
              >
                {pick.mine ? "✓ Allowed" : "Allow"}
              </button>
            )}
          </span>
        )}
      </div>
    </li>
  );
}

function SidePanel({ reveal }: { reveal: NonNullable<DeepCutView["reveal"]> }) {
  return (
    <aside className="dc-side grid content-start gap-3 @xl:grid-cols-3 @3xl:grid-cols-1" aria-label="From our list">
      <section className="card p-3">
        <h3>Most common</h3>
        <ol className="mt-1.5 space-y-1 text-sm">
          {reveal.common.map((a, i) => (
            <li key={a} className="flex items-center gap-2">
              <span className="grid size-5 shrink-0 place-items-center rounded-full bg-panel-2 text-xs font-bold text-muted">{i + 1}</span>
              <span className="font-semibold">{a}</span>
            </li>
          ))}
        </ol>
      </section>
      <section className="card relative overflow-hidden p-3" style={{ borderColor: `${CYAN}aa`, boxShadow: `3px 4px 0 rgb(0 0 0 / .35), 0 0 22px ${CYAN}33` }}>
        <h3 style={{ color: CYAN }}>
          <span aria-hidden className="dc-gem-float mr-1">
            💎
          </span>
          The Deep Cut
        </h3>
        <ul className="mt-1.5 space-y-0.5">
          {reveal.gems.map((g) => (
            <li key={g} className="dc-answer text-lg">
              {g}
            </li>
          ))}
        </ul>
      </section>
      {reveal.could.length > 0 && (
        <section className="card p-3" style={{ borderColor: `${TIER_COLOR.rare}66` }}>
          <h3 style={{ color: TIER_COLOR.rare }}>You could&apos;ve said</h3>
          <ul className="mt-1.5 flex flex-wrap gap-1.5">
            {reveal.could.map((c) => (
              <li key={c} className="rounded-full border-2 px-2.5 py-0.5 text-sm font-semibold" style={{ borderColor: `${TIER_COLOR.rare}55`, background: `${TIER_COLOR.rare}14` }}>
                {c}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted">Our list has {reveal.size} answers for this one.</p>
        </section>
      )}
    </aside>
  );
}

// ---------- final ----------

function FinalPhase({ view, byId }: PhaseProps) {
  const rows = view.order.map((id, k) => ({ id, k, pts: view.scores[k], cuts: view.deepCuts[k] }));
  rows.sort((a, b) => b.pts - a.pts || b.cuts - a.cuts);
  const rank = (pts: number) => 1 + rows.filter((r) => r.pts > pts).length;
  const history = view.history ?? [];
  const you = view.you;
  const solo = view.order.length === 1;
  const winners = rows.filter((r) => r.pts > 0 && rank(r.pts) === 1);
  const myCuts = you >= 0 ? view.deepCuts[you] : 0;
  let line: string;
  if (solo) line = myCuts > 0 ? `${myCuts} Deep Cut${myCuts === 1 ? "" : "s"}, ekdum deep! 💎` : "chalo, next time aur deep jaana 😄";
  else if (winners.length === 1) line = `${playerOf(byId, winners[0].id).name} takes it! 🏆`;
  else if (winners.length > 1) line = "it's a tie, yaar! 🤝";
  else line = "too mainstream, sab log 😅";
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <p className="sr-only" aria-live="polite">
        Game over. Final standings.
      </p>
      <div className="dc-cat stk dc-cat-in px-5 py-4 text-center">
        <div className="text-xs font-extrabold tracking-wide uppercase opacity-70">Deep Cut · final</div>
        <div className="font-hero text-3xl font-extrabold tracking-tight @md:text-4xl">{solo ? `${view.scores[0]} points` : "Final standings"}</div>
        <div className="marker mt-0.5 text-lg leading-tight">{line}</div>
      </div>
      {!solo && (
        <ol className="flex flex-col gap-2" aria-label="Standings">
          {rows.map((r, i) => {
            const p = playerOf(byId, r.id);
            const top = rank(r.pts) === 1 && r.pts > 0;
            return (
              <li
                key={r.id}
                className={`dc-in flex items-center gap-3 rounded-2xl border-2 bg-panel px-3 py-2.5 shadow-[3px_4px_0_rgb(0_0_0/.35)] ${
                  r.k === you ? "border-brand-2" : "border-line"
                }`}
                style={{ "--i": i } as CSSProperties}
              >
                <span className={`grid size-8 shrink-0 place-items-center rounded-full font-hero text-sm font-extrabold ${top ? "bg-sun text-ink" : "bg-panel-2 text-muted"}`}>
                  {rank(r.pts)}
                </span>
                <span className="min-w-0 flex-1">
                  <PlayerChip player={p} size="sm" dim={!p.connected}>
                    {r.k === you && <span className="text-xs font-bold text-muted">(you)</span>}
                  </PlayerChip>
                </span>
                {r.cuts > 0 && (
                  <span className="dc-badge" data-tier="gem" title={`${r.cuts} Deep Cut${r.cuts === 1 ? "" : "s"}`}>
                    💎 ×{r.cuts}
                  </span>
                )}
                <span className="dc-pts w-14 text-right text-2xl">{r.pts}</span>
              </li>
            );
          })}
        </ol>
      )}
      {history.length > 0 && (
        <section className="card p-3 @md:p-4">
          <h3 className="font-hero text-lg font-extrabold">{you >= 0 ? "Your rounds" : "Round by round"}</h3>
          <ol className="mt-2 divide-y-2 divide-line">
            {history.map((r) => {
              const picks = you >= 0 ? [{ k: you, p: r.picks[you] }] : r.picks.map((p, k) => ({ k, p }));
              return (
                <li key={r.round} className="flex flex-col gap-1.5 py-2.5 @md:flex-row @md:items-center @md:gap-3">
                  <span className="text-sm font-semibold text-muted @md:w-56 @md:shrink-0">
                    {r.round}. {r.prompt}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                    {picks.map(({ k, p }) => (
                      <span key={k} className="flex min-w-0 items-center gap-2">
                        {you < 0 && <span className="w-20 shrink-0 truncate text-xs font-bold text-muted">{playerOf(byId, view.order[k]).name}</span>}
                        <span className={`dc-answer min-w-0 flex-1 truncate text-base ${p.text ? "" : "text-muted italic"}`}>{p.text || "No answer"}</span>
                        {p.tier !== "blank" && <TierBadge tier={p.tier} />}
                        <span className="dc-pts w-9 shrink-0 text-right" style={{ color: p.points > 0 ? "var(--color-brand-2)" : "var(--color-muted)" }}>
                          +{p.points}
                        </span>
                      </span>
                    ))}
                  </span>
                </li>
              );
            })}
          </ol>
        </section>
      )}
    </div>
  );
}
