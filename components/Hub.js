"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { foundLetters, LETTER_SPOTS, setScene } from "@/lib/eggs";
import { play, setTrack } from "@/lib/sound";
import { AutoTextarea, Button, Card, ErrorNote, HiddenStamp, Postmark, Stamp } from "@/components/ui";
import { WaxSeal } from "@/components/art";
import { BadgeResults, BadgeVote } from "@/components/BadgeVote";

const LETTERS = ["A", "B", "C", "D"];

// How many gifts sit under the tree: the agent's own progress through the game.
function giftsFor(g) {
  const c = g.credits || {};
  return Math.min(11, 4 + (g.opened ? 2 : 0) + (g.target ? 2 : 0) + (c.earned || 0) + (c.used || 0));
}

export default function Hub({ code, onSignOut }) {
  const [g, setG] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const act = useCallback(async (fn) => {
    setBusy(true);
    setError("");
    try {
      setG(await fn());
    } catch (e) {
      play("nope");
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    act(() => api.game(code));
  }, [act, code]);

  useEffect(() => {
    if (!g) return;
    const night = g.settings?.phase === "mystery_night";
    setScene({ gifts: giftsFor(g), mode: night ? "arrive" : undefined });
    window.__npTrack = night ? "night" : "main";
    setTrack(window.__npTrack);
  }, [g]);

  // Sound cues come from what changed between one game state and the next.
  const prev = useRef(null);
  useEffect(() => {
    if (!g) return;
    const p = prev.current;
    prev.current = g;
    const once = (k) => {
      try {
        if (window.sessionStorage.getItem(k)) return false;
        window.sessionStorage.setItem(k, "1");
      } catch {}
      return true;
    };
    if (!p) {
      if (g.sealed && !g.opened && once("ss26_letterbox")) play("letterbox");
      if (g.my_santa && once("ss26_reveal")) play("drumroll");
      return;
    }
    const unlocked = (x) => (x.target?.hints || []).filter((h) => h.item).length;
    const statuses = (x) => Object.fromEntries((x.missions || []).map((m) => [m.n, m.status]));
    const before = statuses(p);
    const after = statuses(g);
    if (!p.opened && g.opened) play("carriage");
    else if (!p.guess?.solved && g.guess?.solved) play("right");
    else if ((g.guess?.wrong || 0) > (p.guess?.wrong || 0)) play("wrong");
    else if (unlocked(g) > unlocked(p)) play("peel");
    else if (Object.keys(after).some((n) => after[n] === "approved" && before[n] !== "approved")) play("approved");
    else if (Object.keys(after).some((n) => after[n] === "pending" && before[n] !== "pending")) play("morse");
    if (!p.my_santa && g.my_santa) play("drumroll");
  }, [g]);

  if (!g) {
    return error ? (
      <Card>
        <ErrorNote>{error}</ErrorNote>
      </Card>
    ) : (
      <p className="text-center font-type text-sky-ink">Decrypting your dossier…</p>
    );
  }

  const s = g.settings || {};
  const night = s.phase === "mystery_night";

  return (
    <div className="grid gap-6">
      {error ? (
        <div className="sticky top-2 z-30">
          <ErrorNote>{error}</ErrorNote>
        </div>
      ) : null}

      {s.badges_open === "true" ? <BadgeVote code={code} ownTag={g.target?.gift_tag} /> : null}

      {night ? <MysteryNight g={g} /> : <FreeStamp g={g} />}

      {s.reveal_badges === "true" ? <BadgeResults code={code} g={g} /> : null}

      <Dossier g={g} busy={busy} onOpen={() => act(() => api.openDossier(code))} />

      {g.opened ? <Identify g={g} busy={busy} onGuess={(n) => act(() => api.guess(code, n))} /> : null}

      {g.target ? <Target g={g} busy={busy} onUnlock={(i) => act(() => api.unlock(code, i))} /> : null}

      {g.opened && !night ? <Missions g={g} busy={busy} onSubmit={(n, p) => act(() => api.submitMission(code, n, p))} /> : null}

      {!night ? <Ticket g={g} /> : null}

      <FoundStamps />

      <div className="flex justify-center gap-4 text-xs text-sky-ink">
        <button onClick={() => act(() => api.game(code))} className="underline underline-offset-4 hover:opacity-80">
          Refresh
        </button>
        <button onClick={onSignOut} className="underline underline-offset-4 hover:opacity-80">
          Not {g.agent.name}? Sign out
        </button>
      </div>
    </div>
  );
}

function Kicker({ children, tone = "text-berry" }) {
  return <p className={`font-type text-xs uppercase tracking-[0.25em] ${tone}`}>{children}</p>;
}

function Envelope({ opening = false, children, wiggle = false }) {
  // Layers, back to front: envelope back, open flap, letter, front pockets, closed flap, seal.
  return (
    <div className={`relative mx-auto h-48 w-full max-w-xs [perspective:800px] ${opening ? "opening" : ""} ${wiggle ? "wiggle" : ""}`}>
      <div className="absolute inset-0 z-0 rounded-sm bg-[#c9a466] shadow-[0_16px_30px_-14px_rgba(20,30,45,0.6)]" />
      <div className="flap absolute inset-x-0 top-0 z-30 h-28" style={{ clipPath: "polygon(0 0, 100% 0, 50% 100%)", background: "#c79d58" }} />
      <div className="letter absolute inset-x-5 top-3 z-10 h-40 rounded-sm bg-paper shadow-sm">
        <div className="space-y-2 p-4">
          <p className="font-type text-[10px] uppercase tracking-[0.3em] text-berry">Classified</p>
          <div className="h-2 w-2/3 rounded bg-ink/15" />
          <div className="h-2 w-full rounded bg-ink/10" />
          <div className="h-2 w-5/6 rounded bg-ink/10" />
        </div>
      </div>
      <div className="absolute inset-0 z-20" style={{ clipPath: "polygon(0 100%, 50% 48%, 100% 100%)", background: "#d9b77a" }} />
      <div className="absolute inset-0 z-20" style={{ clipPath: "polygon(0 0, 46% 52%, 0 100%)", background: "#d4af6f" }} />
      <div className="absolute inset-0 z-20" style={{ clipPath: "polygon(100% 0, 54% 52%, 100% 100%)", background: "#d4af6f" }} />
      <div
        className="absolute inset-x-0 bottom-0 z-20 h-2"
        style={{ background: "repeating-linear-gradient(-45deg,#b4232f 0 10px,#f7f0e1 10px 16px,#4f7ea3 16px 26px,#f7f0e1 26px 32px)" }}
      />
      <div className="absolute inset-0 z-40">{children}</div>
    </div>
  );
}

function Dossier({ g, busy, onOpen }) {
  const [opening, setOpening] = useState(false);

  if (!g.sealed) {
    return (
      <Card airmail className="text-center">
        <Kicker tone="text-ink-soft">Your dossier</Kicker>
        <h2 className="mt-2 font-display text-3xl font-bold">In the sorting office</h2>
        <div className="mt-5">
          <Envelope wiggle>
            <Postmark size={64} className="absolute right-3 top-3" label="SORTING · PLEASE WAIT ·" />
          </Envelope>
        </div>
        <p className="mt-5 text-sm text-ink-soft">The organisers are writing the clues. It goes out by return post when the draw is announced.</p>
      </Card>
    );
  }
  if (!g.opened) {
    return (
      <Card airmail className="overflow-hidden text-center">
        <Kicker tone="text-ink-soft">Special delivery</Kicker>
        <h2 className="mt-1 font-display text-3xl font-bold">Your dossier has arrived</h2>
        <div className="mt-5">
          <Envelope opening={opening}>
            <div className="seal absolute left-1/2 top-[76px] -translate-x-1/2">
              <WaxSeal size={64} />
            </div>
            <p className="absolute inset-x-0 bottom-5 font-type text-sm tracking-[0.3em] text-ink/80">CLASSIFIED</p>
          </Envelope>
        </div>
        <p className="mx-auto mt-5 max-w-xs text-sm text-ink-soft">
          Inside are the clues to the teammate you&apos;re gifting. Open it somewhere nobody can see your screen.
        </p>
        <Button
          className="mt-5 w-full py-4 text-base"
          disabled={busy || opening}
          onClick={async () => {
            setOpening(true);
            play("seal");
            const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            await new Promise((r) => setTimeout(r, reduce ? 0 : 1100));
            onOpen();
          }}
        >
          {busy || opening ? "Breaking the seal…" : "Break the seal"}
        </Button>
      </Card>
    );
  }
  const d = g.dossier || {};
  return (
    <Card airmail>
      <div className="flex items-start justify-between gap-3">
        <div>
          <Kicker>Classified dossier</Kicker>
          <h2 className="mt-1 font-display text-3xl font-bold">Who is your target?</h2>
        </div>
        <span className="stamp stamp-in shrink-0 text-xs">Opened</span>
      </div>
      <p className="mt-2 text-sm text-ink-soft">One of these clues is a red herring. Watch, listen and chat around the studio.</p>
      <ol className="mt-5 grid gap-3">
        {(d.clues || []).map((c, i) => (
          <li key={i} className="flex gap-3 border-b border-dashed border-ink/20 pb-3 last:border-0">
            <span className="font-type text-lg text-berry">{LETTERS[i]}.</span>
            <p className="font-type text-[15px] leading-relaxed">{c}</p>
          </li>
        ))}
        {(d.clues || []).length === 0 ? <p className="text-sm italic text-ink-soft">HQ is still writing your clues.</p> : null}
      </ol>
      <div className={`mt-4 rounded-md border-2 border-dashed p-3 ${d.level3 ? "border-gold bg-gold/15" : "border-ink/15 bg-ink/5"}`}>
        <p className="font-type text-xs uppercase tracking-[0.2em] text-ink-soft">Final clue</p>
        {d.level3 ? (
          <p className="mt-1 font-type text-[15px]">{d.level3}</p>
        ) : (
          <p className="mt-1 text-sm text-ink-soft">Sealed. HQ releases it later, or it arrives if your first guess misses.</p>
        )}
      </div>
      <div className="mt-4 flex justify-end">
        <HiddenStamp spot="dossier" />
      </div>
    </Card>
  );
}

function Identify({ g, busy, onGuess }) {
  const [pick, setPick] = useState("");
  const q = g.guess || {};
  const open = g.settings?.guess_open === "true";

  if (q.solved) {
    return (
      <Card airmail className="text-center">
        <span className="stamp stamp-in text-xl">Target confirmed</span>
        <h2 className="mt-4 font-display text-4xl font-black">{g.target?.name}</h2>
        <p className="mt-2 text-sm text-ink-soft">Nice work, Agent. Keep it to yourself.</p>
      </Card>
    );
  }
  if (q.revealed) {
    return (
      <Card airmail className="text-center">
        <Kicker tone="text-ink-soft">Out of guesses</Kicker>
        <p className="mt-2 text-sm text-ink-soft">HQ has revealed your target, at the cost of one unlock.</p>
        <h2 className="mt-2 font-display text-4xl font-black">{g.target?.name}</h2>
      </Card>
    );
  }
  return (
    <Card airmail>
      <Kicker>Identify your target</Kicker>
      <h2 className="mt-1 font-display text-2xl font-bold">Address the envelope</h2>
      {!open ? (
        <p className="mt-2 text-sm text-ink-soft">Guessing opens when HQ gives the signal. Keep snooping until then.</p>
      ) : (
        <>
          <p className="mt-2 text-sm text-ink-soft">
            {q.wrong === 0
              ? "You get two tries. Get it right first time and you earn a bonus stamp. Miss, and HQ sends you the final clue."
              : "Not quite. Your final clue is now unlocked above. One try left."}
          </p>
          <div className="mt-4 flex items-end gap-3 border-b border-ink/30 pb-1">
            <span className="font-type text-sm text-ink-soft">To:</span>
            <span className="min-h-9 font-hand text-3xl font-bold leading-none text-berry">{pick || " "}</span>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4">
            {(g.names || []).map((n) => (
              <button
                key={n}
                onClick={() => setPick(n)}
                aria-pressed={pick === n}
                className={`rounded-md border px-2 py-2.5 text-sm font-medium transition ${
                  pick === n ? "border-berry bg-berry text-snow" : "border-ink/20 bg-snow/60 hover:border-ink/40"
                }`}
              >
                {n}
              </button>
            ))}
          </div>
          <Button
            className="mt-4 w-full"
            disabled={busy || !pick}
            onClick={() => {
              if (confirm(`Lock in ${pick} as your target?`)) onGuess(pick);
            }}
          >
            {busy ? "Checking…" : pick ? `Post it: ${pick}` : "Pick a name"}
          </Button>
          <p className="mt-2 text-center text-xs text-ink-soft">
            {q.left} {q.left === 1 ? "try" : "tries"} left
          </p>
        </>
      )}
    </Card>
  );
}

const ALBUM = [
  { bg: "#b4232f", edge: "#f7f0e1", icon: "M20 6 L32 28 L26 28 L34 42 L6 42 L14 28 L8 28 Z" },
  { bg: "#2c5338", edge: "#b4232f", icon: "M12 8 h12 v14 q8 2 8 10 q0 10 -12 10 h-8 Z" },
  { bg: "#4f7ea3", edge: "#f7f0e1", icon: "M20 8 a14 14 0 1 0 0.1 0 Z M20 14 v20 M10 24 h20" },
];

// HQ's free stamp: says it's there, and what to do to spend it. Gone once it's spent.
function FreeStamp({ g }) {
  const c = g.credits || {};
  if (!c.free || (g.target && c.available < 1)) return null;
  return (
    <Card airmail blue>
      <div className="flex items-start gap-4">
        <Stamp edge={ALBUM[0].edge} bg={ALBUM[0].bg} rotate={-4} value="Free" className="h-[76px] w-[60px] shrink-0 text-snow">
          <svg viewBox="0 0 40 50" className="h-full w-full p-2" aria-hidden>
            <path d={ALBUM[0].icon} fill="none" stroke="#f7f0e1" strokeWidth="3" strokeLinejoin="round" />
          </svg>
        </Stamp>
        <div className="min-w-0 flex-1">
          <Kicker>Special delivery from HQ</Kicker>
          <h2 className="mt-1 font-display text-2xl font-bold">A free stamp for every agent</h2>
          <p className="mt-2 text-sm text-ink-soft">
            {g.target
              ? "Stick it on one of your target's wishes to see exactly what they asked for."
              : g.opened
                ? "It's saved for you. Name your target, then use it to see exactly what they asked for."
                : "It's saved for you. Open your dossier and name your target, then use it to see exactly what they asked for."}
          </p>
          {g.target ? (
            <Button className="mt-4" onClick={() => document.getElementById("wishlist")?.scrollIntoView({ block: "start" })}>
              Choose a wish
            </Button>
          ) : null}
        </div>
      </div>
    </Card>
  );
}

function Target({ g, busy, onUnlock }) {
  const t = g.target;
  const c = g.credits || {};
  return (
    <Card airmail>
      <Kicker>Intel on {t.name}</Kicker>
      <h2 id="wishlist" className="mt-1 scroll-mt-6 font-display text-2xl font-bold">Their postcard to Santa</h2>
      <p className="mt-2 text-sm text-ink-soft">
        You can read the vague hints. Each stamp reveals one exact wish. Earn stamps with approved missions, plus a bonus one for naming your target on the first try. Buying from the list is optional.
      </p>
      <div className="mt-3 flex flex-wrap gap-2 text-xs">
        <span className="rounded-full bg-pine px-3 py-1 font-semibold text-snow">
          {c.available} stamp{c.available === 1 ? "" : "s"} to spend
        </span>
        <span className="rounded-full bg-ink/10 px-3 py-1">{c.earned} from missions</span>
        {c.bonus ? <span className="rounded-full bg-gold/25 px-3 py-1">+1 for a first-try guess</span> : null}
        {c.free ? <span className="rounded-full bg-gold/25 px-3 py-1">+1 from HQ</span> : null}
        {c.caught ? <span className="rounded-full bg-berry/15 px-3 py-1 text-berry-deep">Caught {c.caught}×</span> : null}
        {c.missed ? <span className="rounded-full bg-berry/15 px-3 py-1 text-berry-deep">−1 for missed guesses</span> : null}
      </div>
      <ul className="mt-5 grid gap-4">
        {(t.hints || []).map((w, k) => {
          const a = ALBUM[k % ALBUM.length];
          return (
            <li key={w.idx} className="flex gap-4 border-b border-dashed border-ink/20 pb-4 last:border-0">
              <Stamp edge={a.edge} bg={w.item ? a.bg : "#d9cdb2"} rotate={k % 2 ? 3 : -3} value={`No.${w.idx}`} className="h-[76px] w-[60px] shrink-0 text-snow">
                {w.item ? (
                  <svg viewBox="0 0 40 50" className="h-full w-full p-2" aria-hidden>
                    <path d={a.icon} fill="none" stroke="#f7f0e1" strokeWidth="3" strokeLinejoin="round" />
                  </svg>
                ) : (
                  <span className="flex h-full items-center justify-center font-type text-xs text-ink/50">empty</span>
                )}
              </Stamp>
              <div className="min-w-0 flex-1">
                <p className="font-type text-[11px] uppercase tracking-[0.2em] text-ink-soft">Wish no. {w.idx}</p>
                <p className="mt-1 font-hand text-2xl leading-tight text-ink">&ldquo;{w.hint}&rdquo;</p>
                {w.item ? (
                  <p className="mt-1 font-semibold">
                    {w.item}
                    {w.link ? (
                      <a href={w.link} target="_blank" rel="noreferrer" className="ml-2 text-sm font-normal text-berry underline">
                        link
                      </a>
                    ) : null}
                  </p>
                ) : (
                  <Button variant="ghost" className="mt-2 !py-2 text-xs" disabled={busy || c.available < 1} onClick={() => onUnlock(w.idx)}>
                    {c.available < 1 ? "Earn a stamp with a mission" : "Stick a stamp to reveal"}
                  </Button>
                )}
              </div>
            </li>
          );
        })}
        {(t.hints || []).length === 0 ? <p className="text-sm italic text-ink-soft">They haven&apos;t sent a postcard.</p> : null}
      </ul>
      <div className="mt-5 rounded-sm border-2 border-dashed border-ink/40 bg-snow/70 p-4">
        <div className="flex items-center justify-between gap-3">
          <p className="font-type text-xs uppercase tracking-[0.2em] text-ink-soft">Parcel label · write only this</p>
          <span className="font-type text-[10px] uppercase tracking-[0.2em] text-berry">Fragile</span>
        </div>
        <p className="mt-1 font-type text-3xl tracking-[0.15em] text-ink">{t.gift_tag}</p>
        <p className="mt-1 text-xs text-ink-soft">No names on the gift, theirs or yours. Budget: up to {g.settings?.budget || "the limit"}.</p>
      </div>
    </Card>
  );
}

function Missions({ g, busy, onSubmit }) {
  const ms = g.missions || [];
  const [drafts, setDrafts] = useState({});
  if (ms.length === 0) {
    return (
      <Card tone="telegram">
        <Kicker>Telegrams from HQ</Kicker>
        <p className="mt-2 text-sm text-ink-soft">No missions are live yet. HQ wires them one at a time.</p>
      </Card>
    );
  }
  const STATUS = {
    pending: ["Waiting for HQ", "bg-gold/40 text-ink"],
    approved: ["Approved · +1 stamp", "bg-pine text-snow"],
    rejected: ["Not accepted, try again", "bg-berry/15 text-berry-deep"],
  };
  return (
    <Card tone="telegram">
      <div className="-mx-5 -mt-6 mb-4 flex items-center justify-between gap-3 border-b-2 border-ink/70 px-5 py-2 font-type text-[11px] uppercase tracking-[0.3em] text-ink sm:-mx-7 sm:px-7">
        <span>North Pole Telegraph</span>
        <HiddenStamp spot="missions" className="-my-2 scale-75" />
      </div>
      <Kicker>Intel missions · optional</Kicker>
      <h2 className="mt-1 font-display text-2xl font-bold">Earn your stamps</h2>
      <p className="mt-2 text-sm text-ink-soft">Each approved mission earns one stamp. If your target catches you in the act, you lose one.</p>
      <div className="mt-5 grid gap-4">
        {ms.map((m) => (
          <div key={m.n} className="rounded-sm border border-ink/25 bg-snow/50 p-4">
            <div className="flex items-start justify-between gap-2">
              <p className="font-type text-[11px] uppercase tracking-[0.25em] text-ink-soft">Urgent · No. {String(m.n).padStart(2, "0")}</p>
              {m.status ? <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${STATUS[m.status][1]}`}>{STATUS[m.status][0]}</span> : null}
            </div>
            <p className="mt-1 font-display text-lg font-bold">{m.title}</p>
            <p className="mt-1 font-type text-sm text-ink">
              {m.brief} <span className="tracking-[0.2em] text-ink-soft">STOP</span>
            </p>
            {m.status === "approved" ? (
              <p className="mt-2 text-sm italic">&ldquo;{m.proof}&rdquo;</p>
            ) : (
              <>
                <div className="mt-3">
                  <AutoTextarea
                    value={drafts[m.n] ?? m.proof ?? ""}
                    placeholder="Wire HQ: what did you do, what did you learn?"
                    aria-label={`Report for mission ${m.n}`}
                    maxLength={600}
                    onChange={(v) => setDrafts((d) => ({ ...d, [m.n]: v }))}
                  />
                </div>
                <Button
                  variant="dark"
                  className="mt-3 !py-2 text-xs"
                  disabled={busy || !(drafts[m.n] ?? "").trim()}
                  onClick={() => onSubmit(m.n, drafts[m.n])}
                >
                  {m.status ? "Resend report" : "Send report"}
                </Button>
              </>
            )}
          </div>
        ))}
      </div>
    </Card>
  );
}

// The claim ticket, with a tear-off stub.
function Ticket({ g, big = false }) {
  return (
    <section className="airmail" aria-label="Your Mystery Night ticket">
      <div className="paper flex rounded-sm">
        <div className="min-w-0 flex-1 px-5 py-5 sm:px-6">
          <p className="font-type text-[11px] uppercase tracking-[0.3em] text-berry">Admit one · Mystery Night</p>
          <p className={`mt-2 font-display font-black uppercase leading-none text-ink ${big ? "text-4xl" : "text-3xl"}`}>Claim ticket</p>
          <p className="mt-3 text-xs text-ink-soft">
            On Mystery Night ({g.settings?.mystery_night || "TBC"}), find the gift with this tag. Keep it secret till then.
          </p>
        </div>
        <div className="perforation w-0.5 shrink-0" aria-hidden />
        <div className="flex w-36 shrink-0 flex-col items-center justify-center gap-2 px-3 py-4 text-center sm:w-44">
          <p className="font-type text-[10px] uppercase tracking-[0.25em] text-ink-soft">Your tag</p>
          <p className="whitespace-nowrap font-type text-xl tracking-[0.08em] text-berry">{g.agent.gift_tag}</p>
          <HiddenStamp spot="ticket" className="scale-75" />
        </div>
      </div>
    </section>
  );
}

function FoundStamps() {
  const [found, setFound] = useState([]);
  useEffect(() => {
    const sync = () => setFound(foundLetters());
    sync();
    window.addEventListener("np-stamps", sync);
    return () => window.removeEventListener("np-stamps", sync);
  }, []);
  if (found.length === 0) return null;
  const total = Object.keys(LETTER_SPOTS).length;
  const done = found.length === total;
  return (
    <div className="rounded-md bg-paper/90 px-4 py-3 text-center shadow-sm">
      <p className="font-type text-[11px] uppercase tracking-[0.25em] text-ink-soft">
        {done ? "Master detective · all hidden stamps found" : `Hidden stamps · ${found.length} of ${total}`}
      </p>
      <div className="mt-2 flex justify-center gap-1.5">
        {found.map((spot) => (
          <Stamp key={spot} edge="#ecdfc4" bg="#2c5338" className="h-9 w-7">
            <span className="flex h-full items-center justify-center font-display text-sm font-black text-snow">{LETTER_SPOTS[spot]}</span>
          </Stamp>
        ))}
        {Array.from({ length: total - found.length }, (_, i) => (
          <span key={i} className="h-9 w-7 rounded-sm border-2 border-dashed border-ink/25" />
        ))}
      </div>
      {done ? <p className="mt-2 text-xs text-ink-soft">Unscramble them and whisper the word to HQ on Mystery Night.</p> : null}
    </div>
  );
}

function MysteryNight({ g }) {
  return (
    <div className="grid gap-4">
      <Card airmail className="text-center">
        <span className="stamp stamp-in text-xl">Mystery Night</span>
        <h2 className="mt-4 font-display text-3xl font-bold">Santa has landed</h2>
        <p className="mt-2 text-sm text-ink-soft">Find the gift tagged with the code on your ticket.</p>
        {g.my_santa ? (
          <div className="mt-6 border-t border-dashed border-ink/20 pt-5">
            <p className="font-type text-xs uppercase tracking-[0.2em] text-ink-soft">Your Santa was</p>
            <p className="stamp-in mt-2 font-display text-4xl font-black">{g.my_santa}</p>
          </div>
        ) : (
          <p className="mt-4 text-sm text-ink-soft">Before you open it: who do you think your Santa is? HQ reveals all at the end.</p>
        )}
      </Card>
      <Ticket g={g} big />
    </div>
  );
}
