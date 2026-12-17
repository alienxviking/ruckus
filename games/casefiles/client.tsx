"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import type { GameClientProps } from "@/shared/client-game";
import type { Player } from "@/shared/types";
import { Note, PlayerChip, TimerBar, useSecondsLeft, useTv } from "@/components/game-ui";
import { Confetti } from "@/components/Confetti";
import { feedback } from "@/lib/feedback";
import {
  ATTR_NAME,
  ATTRS,
  POINTS,
  SHARE_ROUNDS,
  factEmoji,
  factText,
  holds,
  labelsFor,
  type Attr,
  type CaseFilesAction,
  type CaseFilesView,
  type CaseResult,
  type Clue,
  type Fact,
  type Suspect,
} from "./shared";

type Props = GameClientProps<CaseFilesView, CaseFilesAction>;
type PhaseProps = Props & { view: CaseFilesView };

const MANILA = "#f5b042";
const RED = "#ff5d73";
const INK = "#16110a";

const CSS = `
.cf-folder { --stk-bg: ${MANILA}; --stk-fg: ${INK}; transform: rotate(-1deg); }
.cf-folder-in { animation: cf-drop .55s var(--ease-spring) both; }
@keyframes cf-drop { 0% { transform: translateY(-18px) rotate(-5deg) scale(1.08); opacity: 0; } 100% { transform: rotate(-1deg); opacity: 1; } }
.cf-title { font-family: var(--font-hero), var(--font-display), system-ui; font-weight: 800; letter-spacing: -.02em; line-height: 1.02; text-wrap: balance; }
.cf-mug { position: relative; border-radius: 1rem; border: 2.5px solid var(--color-line); background: var(--color-panel); box-shadow: 3px 4px 0 rgb(0 0 0 / .45);
  transition: transform .15s var(--ease-spring), opacity .2s, border-color .2s; text-align: left; }
.cf-mug:not(:disabled):hover { transform: translateY(-2px) rotate(-.6deg); }
.cf-mug:not(:disabled):active { transform: scale(.97); }
.cf-mug[data-x="true"] { opacity: .38; }
.cf-mug[data-x="true"] .cf-face::after { content: "✕"; position: absolute; inset: 0; display: grid; place-items: center; color: ${RED}; font-size: 2.6rem; font-weight: 900; }
.cf-mug[data-pick="true"] { border-color: ${MANILA}; box-shadow: 3px 4px 0 rgb(0 0 0 / .45), 0 0 0 2px ${MANILA}, 0 0 24px rgb(245 176 66 / .35); }
.cf-mug[data-aim="true"] { border-color: var(--color-paper); border-style: dashed; }
.cf-mug[data-guilty="true"] { border-color: ${RED}; opacity: 1; box-shadow: 3px 4px 0 rgb(0 0 0 / .45), 0 0 0 2px ${RED}, 0 0 30px rgb(255 93 115 / .45); }
.cf-face { position: relative; display: grid; place-items: center; border-radius: .7rem; aspect-ratio: 4 / 3;
  background: repeating-linear-gradient(180deg, rgb(255 255 255 / .07) 0 2px, transparent 2px 14px), linear-gradient(180deg, #2a2f3d, #1b1f29); }
.cf-stamp { position: absolute; top: 38%; left: 50%; transform: translate(-50%, -50%) rotate(-12deg); padding: .1rem .55rem; border: 3px solid ${RED}; border-radius: .4rem;
  color: ${RED}; font-weight: 900; letter-spacing: .08em; font-size: .9rem; background: rgb(22 17 10 / .7); animation: cf-stamp .45s cubic-bezier(.2,1.6,.4,1) both; white-space: nowrap; }
@keyframes cf-stamp { 0% { transform: translate(-50%, -50%) rotate(-12deg) scale(2.4); opacity: 0; } 100% { transform: translate(-50%, -50%) rotate(-12deg) scale(1); opacity: 1; } }
.cf-clue { position: relative; border-radius: .9rem; border: 2px solid rgb(245 176 66 / .35); text-align: left;
  background: linear-gradient(180deg, rgb(245 176 66 / .13), rgb(245 176 66 / .04)), var(--color-panel); box-shadow: 2px 3px 0 rgb(0 0 0 / .4); transition: transform .15s var(--ease-spring), border-color .2s; }
.cf-clue[data-sel="true"] { border-color: ${MANILA}; box-shadow: 2px 3px 0 rgb(0 0 0 / .4), 0 0 0 2px ${MANILA}; transform: rotate(-.8deg) scale(1.02); }
.cf-clue[data-used="true"] { opacity: .45; }
.cf-clue[data-fake="true"] { border-color: ${RED}; background: linear-gradient(180deg, rgb(255 93 115 / .16), transparent), var(--color-panel); }
.cf-clue[data-not="true"] .cf-not { color: ${RED}; }
.cf-fake { flex-shrink: 0; align-self: center; transform: rotate(-8deg); padding: 0 .4rem; border: 2.5px solid ${RED}; border-radius: .35rem; color: ${RED}; font-weight: 900; font-size: .75rem; letter-spacing: .08em; }
.cf-in { animation: cf-in .4s var(--ease-spring) both; animation-delay: calc(var(--i, 0) * 70ms); }
@keyframes cf-in { from { transform: translateY(8px) scale(.95); opacity: 0; } to { transform: none; opacity: 1; } }
.cf-seg { display: inline-flex; gap: .25rem; padding: .25rem; border-radius: .8rem; background: var(--color-panel-2); }
.cf-seg button { border-radius: .6rem; padding: .35rem .7rem; font-weight: 800; font-size: .85rem; color: var(--color-muted); }
.cf-seg button[aria-pressed="true"] { background: var(--color-panel); color: var(--color-paper); box-shadow: inset 0 0 0 2px var(--color-line); }
.cf-insider { border: 2px solid rgb(255 93 115 / .5); background: linear-gradient(135deg, rgb(255 93 115 / .18), transparent 60%), var(--color-panel); }
@media (prefers-reduced-motion: reduce) { .cf-folder-in, .cf-in, .cf-stamp { animation: none; } .cf-mug, .cf-clue { transition: none; } }
`;

const playerOf = (byId: Record<string, Player>, id: string): Player =>
  byId[id] ?? { id, name: "Someone", color: "#8a91a7", avatar: "fox", connected: false };

/** Points a lock is worth right now (rounds already on the board). */
function lockWorth(v: CaseFilesView): number {
  const seen = v.phase === "brief" ? 0 : v.phase === "share" ? v.round - 1 : SHARE_ROUNDS;
  return POINTS.solveBase - seen;
}

export default function CaseFiles(props: Props) {
  const { view } = props;
  if (!view) return <Note>Opening the case file…</Note>;
  return (
    <div className="@container mx-auto flex w-full max-w-6xl flex-col gap-4 pb-20 lg:pb-6">
      <style href="ruckus-casefiles" precedence="medium">
        {CSS}
      </style>
      {view.phase === "final" ? <FinalPhase {...props} view={view} /> : <CaseScreen key={view.caseNo} {...props} view={view} />}
    </div>
  );
}

// ---------- shared bits ----------

function Hud({ view, serverNow }: Pick<PhaseProps, "view" | "serverNow">) {
  const secs = useSecondsLeft(view.endsAt, serverNow);
  const label =
    view.phase === "brief" ? "Read the file" : view.phase === "share" ? `Share round ${view.round}/${SHARE_ROUNDS}` : view.phase === "verdict" ? "Verdict" : "Case closed";
  const urgent = (view.phase === "share" || view.phase === "verdict") && secs <= 5;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="rounded-full border-2 border-line bg-panel px-3 py-0.5 font-bold">
          Case {view.caseNo}
          <span className="text-muted">/{view.cases}</span>
        </span>
        <span className="truncate font-bold">{label}</span>
        <span className={`w-9 text-right font-mono text-lg leading-none font-bold tabular-nums ${urgent ? "text-red-400 motion-safe:animate-pulse" : ""}`}>{secs}s</span>
      </div>
      <TimerBar endsAt={view.endsAt} total={view.phaseMs} serverNow={serverNow} color={urgent ? RED : MANILA} />
    </div>
  );
}

function Folder({ view, small }: { view: CaseFilesView; small?: boolean }) {
  return (
    <div className={`cf-folder cf-folder-in stk relative ${small ? "px-4 py-2.5" : "px-5 pt-4 pb-5 @md:px-7"}`}>
      <div className="flex items-center justify-between gap-2 text-xs font-extrabold tracking-wide uppercase opacity-70">
        <span>Case file #{String(view.caseNo).padStart(3, "0")}</span>
        <span aria-hidden className={small ? "text-base" : "text-2xl"}>
          {view.info.emoji}
        </span>
      </div>
      <h2 className={`cf-title ${small ? "text-xl @md:text-2xl" : "mt-1 text-[clamp(1.7rem,6cqi,2.8rem)]"}`}>{view.info.title}</h2>
      {!small && <p className="mt-1 font-semibold opacity-80">{view.info.blurb}</p>}
    </div>
  );
}

function ClueCard({
  info,
  fact,
  by,
  sel,
  used,
  fake,
  onClick,
  i = 0,
  tag,
}: {
  info: CaseFilesView["info"];
  fact: Fact;
  by?: Player;
  sel?: boolean;
  used?: boolean;
  fake?: boolean;
  onClick?: () => void;
  i?: number;
  tag?: ReactNode;
}) {
  const text = factText(info, fact);
  const [head, tail] = fact.not ? text.split(" NOT ") : [text, null];
  const body = (
    <>
      <span aria-hidden className="text-2xl leading-none">
        {factEmoji(info, fact)}
      </span>
      <span className="min-w-0 flex-1">
        {by && (
          <span className="mb-0.5 block">
            <PlayerChip player={by} size="sm" />
          </span>
        )}
        <span className="block text-[0.95rem] leading-snug font-bold">
          {tail !== null ? (
            <>
              {head} <span className="cf-not font-extrabold">NOT</span> {tail}
            </>
          ) : (
            text
          )}
        </span>
      </span>
      {tag}
      {fake && <span className="cf-fake">FAKE</span>}
    </>
  );
  const cls = "cf-clue cf-in flex w-full items-center gap-3 px-3 py-2.5";
  const attrs = { "data-sel": sel ? "true" : undefined, "data-used": used ? "true" : undefined, "data-fake": fake ? "true" : undefined, "data-not": fact.not ? "true" : undefined, style: { "--i": i } as CSSProperties };
  return onClick ? (
    <button type="button" className={cls} onClick={onClick} aria-pressed={sel} {...attrs}>
      {body}
    </button>
  ) : (
    <div className={cls} {...attrs}>
      {body}
    </div>
  );
}

function Mug({
  view,
  s,
  i,
  crossed,
  pick,
  aim,
  guilty,
  onClick,
}: {
  view: CaseFilesView;
  s: Suspect;
  i: number;
  crossed?: boolean;
  pick?: boolean;
  aim?: boolean;
  guilty?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      className="cf-mug cf-in flex flex-col gap-1.5 p-1.5 @md:p-2"
      data-x={crossed && !guilty ? "true" : undefined}
      data-pick={pick ? "true" : undefined}
      data-aim={aim ? "true" : undefined}
      data-guilty={guilty ? "true" : undefined}
      style={{ "--i": i } as CSSProperties}
      onClick={onClick}
      disabled={!onClick}
      aria-label={`${s.name}: ${ATTRS.map((a) => labelsFor(view.info, a)[s.t[a]].name).join(", ")}${crossed ? ", crossed off" : ""}`}
    >
      <span className="cf-face">
        <span className="text-[2.6rem] leading-none @md:text-5xl">{s.face}</span>
        {guilty && <span className="cf-stamp">GUILTY</span>}
        {pick && !guilty && <span className="absolute top-1 right-1 rounded-full bg-[#f5b042] px-1.5 text-[0.65rem] font-extrabold whitespace-nowrap text-[#16110a]">🔒 YOUR PICK</span>}
      </span>
      <span className="px-0.5 font-hero text-base leading-tight font-extrabold">{s.name}</span>
      <span className="flex flex-col gap-0.5 px-0.5 pb-0.5">
        {ATTRS.map((a) => {
          const l = labelsFor(view.info, a)[s.t[a]];
          return (
            <span key={a} className="flex min-w-0 items-center gap-1 text-[0.72rem] leading-tight font-semibold text-muted @md:text-xs">
              <span aria-hidden className="w-4 shrink-0 text-center">
                {l.emoji}
              </span>
              <span className="truncate">{a === 0 ? l.name : l.name.replace(/^an? /, "")}</span>
            </span>
          );
        })}
      </span>
    </button>
  );
}

function Who({ view, byId }: Pick<PhaseProps, "view" | "byId">) {
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Players">
      {view.order.map((id) => {
        const p = playerOf(byId, id);
        const posted = view.posted.includes(id);
        const locked = view.locked.includes(id);
        const voted = view.voted.includes(id);
        return (
          <li key={id}>
            <PlayerChip player={p} size="sm" dim={!p.connected}>
              {view.phase === "share" && <span className={`text-xs ${posted ? "" : "opacity-30"}`}>{posted ? "✓" : "…"}</span>}
              {view.phase === "verdict" && view.insiderMode && <span className={`text-xs ${voted ? "" : "opacity-30"}`}>🗳️</span>}
              {locked && <span className="text-xs" title="Locked a suspect">🔒</span>}
              <span className="font-mono text-xs text-muted">{view.scores[id] ?? 0}</span>
            </PlayerChip>
          </li>
        );
      })}
    </ul>
  );
}

// ---------- one case ----------

function CaseScreen(props: PhaseProps) {
  const { view, act, isPlayer } = props;
  const tv = useTv();
  const [crossed, setCrossed] = useState<number[]>([]);
  const [aiming, setAiming] = useState(false);
  const [aim, setAim] = useState<number | null>(null);
  const result = view.phase === "reveal" ? view.results[0] ?? null : null;
  const canLock = isPlayer && !view.myLock && (view.phase === "brief" || view.phase === "share" || view.phase === "verdict");
  const accusing = canLock && (aiming || view.phase === "verdict");

  const tapSuspect = (i: number) => {
    if (accusing) {
      setAim(i === aim ? null : i);
      feedback("pop");
      return;
    }
    setCrossed((c) => (c.includes(i) ? c.filter((x) => x !== i) : [...c, i]));
  };
  const lock = () => {
    if (aim === null) return;
    act({ type: "lock", suspect: aim });
    feedback("score");
    setAiming(false);
    setAim(null);
  };

  return (
    <>
      <Hud {...props} />
      {result && <Verdict {...props} view={view} result={result} />}
      <div className="grid gap-4 @4xl:grid-cols-[minmax(0,1fr)_minmax(19rem,25rem)]">
        <div className="flex min-w-0 flex-col gap-4">
          {!result && <Folder view={view} small={view.phase !== "brief"} />}
          <section className="@container/sus flex flex-col gap-2" aria-label="Suspects">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-hero text-lg font-extrabold">Suspects</h3>
              {isPlayer && !result && (
                <span className="text-xs font-semibold text-muted">{accusing ? "Tap who you're accusing" : "Tap to cross off (only you see this)"}</span>
              )}
            </div>
            <div className={`grid gap-2 ${tv ? "grid-cols-6" : "grid-cols-3 @3xl/sus:grid-cols-6"}`}>
              {view.suspects.map((s, i) => (
                <Mug
                  key={i}
                  view={view}
                  s={s}
                  i={i}
                  crossed={crossed.includes(i)}
                  pick={view.myLock?.suspect === i}
                  aim={accusing && aim === i}
                  guilty={view.culprit === i && (result !== null || view.role === "insider")}
                  onClick={isPlayer && !result ? () => tapSuspect(i) : undefined}
                />
              ))}
            </div>
            {canLock && (
              <div className="flex flex-wrap items-center gap-2">
                {accusing ? (
                  <>
                    <button type="button" className="btn btn-primary" disabled={aim === null} onClick={lock}>
                      {aim === null ? "Pick a suspect" : `Lock in ${view.suspects[aim].name} · worth ${lockWorth(view)}`}
                    </button>
                    {view.phase !== "verdict" && (
                      <button type="button" className="btn" onClick={() => (setAiming(false), setAim(null))}>
                        Not yet
                      </button>
                    )}
                  </>
                ) : (
                  <button type="button" className="btn" onClick={() => setAiming(true)}>
                    🔒 Name a suspect now · worth {lockWorth(view)}
                  </button>
                )}
              </div>
            )}
            {view.myLock && !result && (
              <p className="text-sm font-semibold text-muted">
                You locked in <b className="text-paper">{view.suspects[view.myLock.suspect].name}</b>
                {view.role === "insider" ? " (for show: Insiders don't score for this)" : ` · worth ${POINTS.solveBase - view.myLock.seen} if right`}
              </p>
            )}
          </section>
          {!tv && <Board view={view} byId={props.byId} result={result} />}
        </div>
        <aside className="flex min-w-0 flex-col gap-3 @max-4xl:order-first">
          <Who view={view} byId={props.byId} />
          {tv && <Board view={view} byId={props.byId} result={result} />}
          {view.role === "insider" && <InsiderPanel {...props} view={view} />}
          {view.role === "detective" && <DetectivePanel {...props} view={view} />}
          {view.phase === "verdict" && view.insiderMode && isPlayer && <VotePanel {...props} view={view} />}
          {!isPlayer && !result && !tv && (
            <p className="card p-3 text-sm text-muted">
              {view.insiderMode ? "Detectives are pooling clues. One of them is the Insider, posting fakes." : "Detectives are pooling their clues."}
            </p>
          )}
        </aside>
      </div>
    </>
  );
}

function Board({ view, byId, result }: { view: CaseFilesView; byId: Record<string, Player>; result: CaseResult | null }) {
  const rounds = Array.from({ length: SHARE_ROUNDS }, (_, r) => r + 1).filter((r) => view.board.some((c) => c.round === r));
  const latest = Math.max(0, ...view.board.map((c) => c.round));
  const tv = useTv();
  return (
    <section className="card flex flex-col gap-2 p-3 @md:p-4" aria-label="Evidence board">
      <h3 className="font-hero text-lg font-extrabold">Evidence board</h3>
      {!rounds.length && <p className="text-sm text-muted">Posted clues show up here when round 1 closes, with who posted each one.</p>}
      {rounds
        .slice()
        .reverse()
        .map((r) => (
          <div key={r} className="flex flex-col gap-1.5">
            <div className="text-xs font-extrabold tracking-wide text-muted uppercase">
              Round {r}
              {r === latest && view.phase !== "reveal" && <span className="ml-2 rounded-full bg-[#f5b042] px-1.5 text-[#16110a]">new</span>}
            </div>
            <div className={`grid gap-1.5 ${tv ? "" : "@2xl:grid-cols-2"}`}>
              {view.board.map((c: Clue, idx) =>
                c.round === r ? <ClueCard key={idx} i={idx} info={view.info} fact={c.fact} by={playerOf(byId, c.by)} fake={result?.fakes.includes(idx)} /> : null,
              )}
            </div>
          </div>
        ))}
    </section>
  );
}

function DetectivePanel({ view, act }: PhaseProps) {
  const [sel, setSel] = useState<number | null>(null);
  const hand = view.hand ?? [];
  const used = view.handRound ?? [];
  const canPost = view.phase === "share" && !view.myPost && used.some((r) => r === 0);
  const pick = sel !== null && used[sel] === 0 ? sel : null;
  return (
    <section className="card flex flex-col gap-2 p-3" aria-label="Your clues">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-hero text-lg font-extrabold">🕵️ Your clues</h3>
        <span className="text-xs font-semibold text-muted">all true</span>
      </div>
      <p className="text-sm text-muted">
        {view.phase === "brief"
          ? "Only you can see these. Share one each round."
          : canPost
            ? "Pick a clue to post to the board."
            : view.myPost
              ? "Posted. Waiting for the others…"
              : view.phase === "share"
                ? "All your clues are out."
                : "Every clue is on the board now."}
        {view.insiderMode && " Someone posting is the Insider."}
      </p>
      <div className="flex flex-col gap-1.5">
        {hand.map((f, k) => (
          <ClueCard
            key={k}
            i={k}
            info={view.info}
            fact={f}
            sel={pick === k}
            used={used[k] > 0}
            onClick={canPost && used[k] === 0 ? () => setSel(k) : undefined}
            tag={used[k] > 0 ? <span className="shrink-0 text-xs font-bold text-muted">R{used[k]}</span> : undefined}
          />
        ))}
      </div>
      {canPost && (
        <button
          type="button"
          className="btn btn-primary"
          disabled={pick === null}
          onClick={() => {
            if (pick === null) return;
            act({ type: "post", card: pick });
            feedback("score");
          }}
        >
          {pick === null ? "Pick a clue" : "Post this clue"}
        </button>
      )}
    </section>
  );
}

function InsiderPanel({ view, act }: PhaseProps) {
  const [a, setA] = useState<Attr>(0);
  const culprit = view.culprit !== null ? view.suspects[view.culprit] : null;
  const [v, setV] = useState(() => (culprit ? (culprit.t[0] + 1) % 4 : 0));
  const [not, setNot] = useState(false);
  const fact: Fact = { a, v, not };
  const isTrue = culprit ? holds(culprit, fact) : false;
  const canPost = view.phase === "share" && !view.myPost;
  return (
    <section className="cf-insider flex flex-col gap-2 rounded-2xl p-3" aria-label="Insider">
      <h3 className="font-hero text-lg font-extrabold">🎭 You’re the Insider</h3>
      {culprit && (
        <p className="text-sm font-semibold">
          <b style={{ color: RED }}>
            {culprit.face} {culprit.name}
          </b>{" "}
          did it. Post clues that point somewhere else, and don’t get caught.
        </p>
      )}
      {view.phase === "brief" && <p className="text-sm text-muted">You have no real clues. From round 1, write your own each round.</p>}
      {canPost && (
        <>
          <div className="cf-seg" role="group" aria-label="Clue about">
            {ATTRS.map((x) => (
              <button
                key={x}
                type="button"
                aria-pressed={a === x}
                onClick={() => {
                  setA(x);
                  setV(culprit ? (culprit.t[x] + 1) % 4 : 0);
                }}
              >
                {ATTR_NAME[x]}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {labelsFor(view.info, a).map((l, k) => (
              <button key={k} type="button" className={`btn !justify-start !px-2 text-sm ${v === k ? "btn-primary" : ""}`} aria-pressed={v === k} onClick={() => setV(k)}>
                <span aria-hidden>{l.emoji}</span> <span className="truncate">{l.name.replace(/^an? /, "")}</span>
              </button>
            ))}
          </div>
          <div className="cf-seg self-start" role="group" aria-label="Is or is not">
            <button type="button" aria-pressed={!not} onClick={() => setNot(false)}>
              was
            </button>
            <button type="button" aria-pressed={not} onClick={() => setNot(true)}>
              was NOT
            </button>
          </div>
          <ClueCard info={view.info} fact={fact} tag={<span className={`shrink-0 text-xs font-extrabold ${isTrue ? "text-muted" : ""}`} style={isTrue ? undefined : { color: RED }}>{isTrue ? "true" : "fake"}</span>} />
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              act({ type: "plant", fact });
              feedback("score");
            }}
          >
            Post this clue
          </button>
        </>
      )}
      {view.phase === "share" && view.myPost && <p className="text-sm text-muted">Posted. Act natural…</p>}
      {view.phase === "verdict" && <p className="text-sm text-muted">Lock in a suspect and vote like a detective would.</p>}
    </section>
  );
}

function VotePanel({ view, act, me, byId }: PhaseProps) {
  return (
    <section className="card flex flex-col gap-2 p-3" aria-label="Vote for the Insider">
      <h3 className="font-hero text-lg font-extrabold">🗳️ Who’s the Insider?</h3>
      <p className="text-sm text-muted">Whose clues don’t add up? +{POINTS.unmask} if you’re right. You can change your vote until time’s up.</p>
      <div className="flex flex-col gap-1.5">
        {view.order
          .filter((id) => id !== me)
          .map((id) => {
            const p = playerOf(byId, id);
            const on = view.myVote === id;
            return (
              <button
                key={id}
                type="button"
                className="btn !justify-between"
                style={on ? { borderColor: MANILA, background: "rgb(245 176 66 / .16)", boxShadow: `0 0 0 2px ${MANILA}` } : undefined}
                aria-pressed={on}
                onClick={() => {
                  act({ type: "vote", target: id });
                  feedback("pop");
                }}
              >
                <PlayerChip player={p} size="sm" />
                <span className="text-xs font-bold">{on ? "🗳️ your vote" : `${view.board.filter((c) => c.by === id).length} clues`}</span>
              </button>
            );
          })}
      </div>
    </section>
  );
}

// ---------- reveal ----------

function Verdict({ view, byId, me, result }: PhaseProps & { result: CaseResult }) {
  const s = view.suspects[result.culprit];
  const mine = result.points[me];
  const right = result.accused.find((x) => x.by === me)?.suspect === result.culprit;
  const insider = result.insider ? playerOf(byId, result.insider) : null;
  return (
    <section className="flex flex-col gap-3">
      {right && me !== result.insider && <Confetti />}
      <div className="cf-folder cf-folder-in stk px-5 py-4 text-center">
        <div className="text-xs font-extrabold tracking-wide uppercase opacity-70">{view.info.title}</div>
        <div className="cf-title mt-1 text-[clamp(1.8rem,7cqi,3rem)]">
          It was {s.name}! <span aria-hidden>{s.face}</span>
        </div>
        {insider && (
          <div className="marker mt-1 text-lg leading-tight">
            {insider.name} was the Insider · {result.unmasked ? "pakda gaya! 🚨" : "bach nikla 😏"}
          </div>
        )}
        {mine !== undefined && <div className="mt-1 font-hero text-xl font-extrabold">+{mine} for you</div>}
      </div>
      <ul className="grid gap-1.5 @md:grid-cols-2" aria-label="Points this case">
        {result.accused.map((x, i) => {
          const p = playerOf(byId, x.by);
          const isIns = x.by === result.insider;
          return (
            <li key={x.by} className="cf-in flex items-center gap-2 rounded-xl border-2 border-line bg-panel px-3 py-2" style={{ "--i": i } as CSSProperties}>
              <PlayerChip player={p} size="sm" />
              <span className="min-w-0 flex-1 truncate text-sm font-semibold text-muted">
                {isIns ? "🎭 Insider" : x.suspect < 0 ? "named nobody" : `${view.suspects[x.suspect].name} ${x.suspect === result.culprit ? "✓" : "✗"}`}
              </span>
              <span className="font-hero font-extrabold">+{result.points[x.by] ?? 0}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ---------- final ----------

function FinalPhase({ view, byId, me }: PhaseProps) {
  const rows = view.order.map((id) => ({ id, pts: view.scores[id] ?? 0 })).sort((a, b) => b.pts - a.pts);
  const rank = (pts: number) => 1 + rows.filter((r) => r.pts > pts).length;
  const top = rows.filter((r) => r.pts > 0 && rank(r.pts) === 1);
  const line = top.length === 1 ? `${playerOf(byId, top[0].id).name}, asli jasoos! 🕵️` : top.length > 1 ? "it's a tie, detectives! 🤝" : "case unsolved, yaar 😅";
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <div className="cf-folder cf-folder-in stk px-5 py-4 text-center">
        <div className="text-xs font-extrabold tracking-wide uppercase opacity-70">Case Files · all cases closed</div>
        <div className="cf-title text-3xl @md:text-4xl">Final standings</div>
        <div className="marker mt-0.5 text-lg leading-tight">{line}</div>
      </div>
      <ol className="flex flex-col gap-2" aria-label="Standings">
        {rows.map((r, i) => (
          <li
            key={r.id}
            className={`cf-in flex items-center gap-3 rounded-2xl border-2 bg-panel px-3 py-2.5 shadow-[3px_4px_0_rgb(0_0_0/.35)] ${r.id === me ? "border-brand-2" : "border-line"}`}
            style={{ "--i": i } as CSSProperties}
          >
            <span className={`grid size-8 shrink-0 place-items-center rounded-full font-hero text-sm font-extrabold ${rank(r.pts) === 1 && r.pts > 0 ? "bg-sun text-ink" : "bg-panel-2 text-muted"}`}>
              {rank(r.pts)}
            </span>
            <span className="min-w-0 flex-1">
              <PlayerChip player={playerOf(byId, r.id)} size="sm" />
            </span>
            <span className="font-hero text-2xl font-extrabold tabular-nums">{r.pts}</span>
          </li>
        ))}
      </ol>
      <section className="card p-3 @md:p-4">
        <h3 className="font-hero text-lg font-extrabold">The cases</h3>
        <ol className="mt-2 divide-y-2 divide-line">
          {view.results.map((r) => (
            <li key={r.caseNo} className="flex flex-col gap-0.5 py-2 text-sm">
              <span className="font-bold">
                {r.caseNo}. {r.title}
              </span>
              <span className="text-muted">
                Culprit: <b className="text-paper">{r.culpritName}</b>
                {r.insider && (
                  <>
                    {" "}· Insider: <b className="text-paper">{playerOf(byId, r.insider).name}</b> {r.unmasked ? "(caught)" : "(got away)"}
                  </>
                )}
              </span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
