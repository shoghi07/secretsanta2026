"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { AutoTextarea, Button, Card, ErrorNote } from "@/components/ui";

const LETTERS = ["A", "B", "C", "D"];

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
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    act(() => api.game(code));
  }, [act, code]);

  if (!g) {
    return error ? (
      <Card>
        <ErrorNote>{error}</ErrorNote>
      </Card>
    ) : (
      <p className="text-center font-type text-snow/70">Decrypting your dossier…</p>
    );
  }

  const s = g.settings || {};
  const night = s.phase === "mystery_night";

  return (
    <div className="grid gap-5">
      {error ? (
        <div className="sticky top-2 z-30">
          <ErrorNote>{error}</ErrorNote>
        </div>
      ) : null}

      {night ? <MysteryNight g={g} /> : null}

      <Dossier g={g} busy={busy} onOpen={() => act(() => api.openDossier(code))} />

      {g.opened ? <Identify g={g} busy={busy} onGuess={(n) => act(() => api.guess(code, n))} /> : null}

      {g.target ? <Target g={g} busy={busy} onUnlock={(i) => act(() => api.unlock(code, i))} /> : null}

      {g.opened && !night ? <Missions g={g} busy={busy} onSubmit={(n, p) => act(() => api.submitMission(code, n, p))} /> : null}

      <ClaimTag g={g} />

      <div className="flex justify-center gap-4 text-xs text-snow/50">
        <button onClick={() => act(() => api.game(code))} className="underline underline-offset-4 hover:text-snow">
          Refresh
        </button>
        <button onClick={onSignOut} className="underline underline-offset-4 hover:text-snow">
          Not {g.agent.name}? Sign out
        </button>
      </div>
    </div>
  );
}

function Kicker({ children, tone = "text-berry" }) {
  return <p className={`font-type text-xs uppercase tracking-[0.25em] ${tone}`}>{children}</p>;
}

function Dossier({ g, busy, onOpen }) {
  if (!g.sealed) {
    return (
      <Card className="text-center">
        <Kicker tone="text-ink-soft">Your dossier</Kicker>
        <h2 className="mt-2 font-display text-3xl font-bold">Being sealed at HQ</h2>
        <p className="mt-2 text-sm text-ink-soft">The organisers are writing the clues. Check back when the draw is announced.</p>
      </Card>
    );
  }
  if (!g.opened) {
    return (
      <Card className="overflow-hidden text-center">
        <Kicker tone="text-ink-soft">Your dossier has arrived</Kicker>
        <div className="relative mx-auto mt-5 h-44 w-full max-w-xs">
          <div className="absolute inset-0 rounded-sm bg-[#d9b77a] shadow-[0_14px_30px_-12px_rgba(0,0,0,0.5)]" />
          <div
            className="absolute inset-x-0 top-0 h-24 bg-[#cfa864]"
            style={{ clipPath: "polygon(0 0, 100% 0, 50% 100%)" }}
          />
          <div className="absolute left-1/2 top-[70px] flex h-16 w-16 -translate-x-1/2 items-center justify-center rounded-full bg-berry text-2xl text-snow shadow-lg ring-4 ring-berry-deep/40">
            ✦
          </div>
          <p className="absolute inset-x-0 bottom-4 font-type text-sm tracking-[0.3em] text-ink/70">CLASSIFIED</p>
        </div>
        <p className="mx-auto mt-5 max-w-xs text-sm text-ink-soft">Inside are the clues to the teammate you're gifting. Open it somewhere nobody can see your screen.</p>
        <Button className="mt-5 w-full py-4 text-base" disabled={busy} onClick={onOpen}>
          {busy ? "Breaking the seal…" : "Break the seal"}
        </Button>
      </Card>
    );
  }
  const d = g.dossier || {};
  return (
    <Card>
      <div className="flex items-start justify-between gap-3">
        <div>
          <Kicker>Dossier</Kicker>
          <h2 className="mt-1 font-display text-3xl font-bold">Who is your target?</h2>
        </div>
        <span className="stamp stamp-in shrink-0 text-xs">Opened</span>
      </div>
      <p className="mt-2 text-sm text-ink-soft">One of these clues is a red herring. Watch, listen and chat around the studio.</p>
      <ol className="mt-5 grid gap-3">
        {(d.clues || []).map((c, i) => (
          <li key={i} className="flex gap-3 rounded-md border border-dashed border-ink/20 bg-snow/50 p-3">
            <span className="font-type text-lg text-berry">{LETTERS[i]}</span>
            <p className="text-[15px] leading-relaxed">{c}</p>
          </li>
        ))}
        {(d.clues || []).length === 0 ? <p className="text-sm italic text-ink-soft">HQ is still writing your clues.</p> : null}
      </ol>
      <div className={`mt-4 rounded-md p-3 ${d.level3 ? "bg-gold/20" : "bg-ink/5"}`}>
        <p className="font-type text-xs uppercase tracking-[0.2em] text-ink-soft">Final clue</p>
        {d.level3 ? (
          <p className="mt-1 text-[15px] font-medium">{d.level3}</p>
        ) : (
          <p className="mt-1 text-sm text-ink-soft">Locked. HQ releases it later, or you'll get it if your first guess misses.</p>
        )}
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
      <Card className="text-center">
        <span className="stamp stamp-in text-xl">Target confirmed</span>
        <h2 className="mt-4 font-display text-4xl font-black">{g.target?.name}</h2>
        <p className="mt-2 text-sm text-ink-soft">Nice work, Agent. Keep it to yourself.</p>
      </Card>
    );
  }
  if (q.revealed) {
    return (
      <Card className="text-center">
        <Kicker tone="text-ink-soft">Out of guesses</Kicker>
        <p className="mt-2 text-sm text-ink-soft">HQ has revealed your target, at the cost of one unlock.</p>
        <h2 className="mt-2 font-display text-4xl font-black">{g.target?.name}</h2>
      </Card>
    );
  }
  return (
    <Card>
      <Kicker>Identify your target</Kicker>
      <h2 className="mt-1 font-display text-2xl font-bold">Name your target</h2>
      {!open ? (
        <p className="mt-2 text-sm text-ink-soft">Guessing opens when HQ gives the signal. Keep snooping until then.</p>
      ) : (
        <>
          <p className="mt-2 text-sm text-ink-soft">
            {q.wrong === 0
              ? "You get two tries. Miss the first and HQ sends you the final clue."
              : "Not quite. Your final clue is now unlocked above. One try left."}
          </p>
          <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4">
            {(g.names || []).map((n) => (
              <button
                key={n}
                onClick={() => setPick(n)}
                className={`rounded-md border px-2 py-2.5 text-sm font-medium transition ${
                  pick === n ? "border-berry bg-berry text-snow" : "border-ink/20 bg-snow/50 hover:border-ink/40"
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
            {busy ? "Checking…" : pick ? `Lock in ${pick}` : "Pick a name"}
          </Button>
          <p className="mt-2 text-center text-xs text-ink-soft">
            {q.left} {q.left === 1 ? "try" : "tries"} left
          </p>
        </>
      )}
    </Card>
  );
}

function Target({ g, busy, onUnlock }) {
  const t = g.target;
  const c = g.credits || {};
  return (
    <Card>
      <Kicker>Intel on {t.name}</Kicker>
      <h2 className="mt-1 font-display text-2xl font-bold">Their wishlist</h2>
      <p className="mt-2 text-sm text-ink-soft">
        You can see the vague hints. Each completed mission earns an unlock that reveals one exact item. Buying from the list is optional.
      </p>
      <div className="mt-3 flex flex-wrap gap-2 text-xs">
        <span className="rounded-full bg-pine px-3 py-1 font-semibold text-snow">{c.available} unlock{c.available === 1 ? "" : "s"} available</span>
        <span className="rounded-full bg-ink/10 px-3 py-1">{c.earned} earned</span>
        {c.caught ? <span className="rounded-full bg-berry/15 px-3 py-1 text-berry-deep">Caught {c.caught}×</span> : null}
        {c.missed ? <span className="rounded-full bg-berry/15 px-3 py-1 text-berry-deep">−1 for missed guesses</span> : null}
      </div>
      <ul className="mt-5 grid gap-3">
        {(t.hints || []).map((w) => (
          <li key={w.idx} className="rounded-md border border-dashed border-ink/20 bg-snow/50 p-4">
            <p className="font-type text-[11px] uppercase tracking-[0.2em] text-ink-soft">Wish {w.idx}</p>
            <p className="mt-1 text-[15px] italic">"{w.hint}"</p>
            {w.item ? (
              <p className="mt-2 font-semibold">
                → {w.item}
                {w.link ? (
                  <a href={w.link} target="_blank" rel="noreferrer" className="ml-2 text-sm font-normal text-berry underline">
                    link
                  </a>
                ) : null}
              </p>
            ) : (
              <Button variant="ghost" className="mt-3 !py-2 text-xs" disabled={busy || c.available < 1} onClick={() => onUnlock(w.idx)}>
                {c.available < 1 ? "🔒 Earn an unlock with a mission" : "Use an unlock to reveal"}
              </Button>
            )}
          </li>
        ))}
        {(t.hints || []).length === 0 ? <p className="text-sm italic text-ink-soft">They haven't filed a wishlist.</p> : null}
      </ul>
      <div className="mt-5 rounded-md bg-pine p-4 text-snow">
        <p className="font-type text-xs uppercase tracking-[0.2em] text-gold">Label your gift with</p>
        <p className="mt-1 font-type text-3xl tracking-[0.15em]">{t.gift_tag}</p>
        <p className="mt-1 text-xs text-snow/70">Only this tag. No names on the gift, theirs or yours. Budget: up to {g.settings?.budget || "the limit"}.</p>
      </div>
    </Card>
  );
}

function Missions({ g, busy, onSubmit }) {
  const ms = g.missions || [];
  const [drafts, setDrafts] = useState({});
  if (ms.length === 0) {
    return (
      <Card>
        <Kicker>Intel missions</Kicker>
        <p className="mt-2 text-sm text-ink-soft">No missions are live yet. HQ posts them one at a time.</p>
      </Card>
    );
  }
  const STATUS = {
    pending: ["Waiting for HQ", "bg-gold/30"],
    approved: ["Approved · +1 unlock", "bg-pine text-snow"],
    rejected: ["Not accepted, try again", "bg-berry/15 text-berry-deep"],
  };
  return (
    <Card>
      <Kicker>Intel missions · optional</Kicker>
      <h2 className="mt-1 font-display text-2xl font-bold">Earn your unlocks</h2>
      <p className="mt-2 text-sm text-ink-soft">Each approved mission earns one unlock. If your target catches you in the act, you lose one.</p>
      <div className="mt-5 grid gap-4">
        {ms.map((m) => (
          <div key={m.n} className="rounded-md border border-ink/15 bg-snow/50 p-4">
            <div className="flex items-start justify-between gap-2">
              <p className="font-display text-lg font-bold">
                {m.n}. {m.title}
              </p>
              {m.status ? <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${STATUS[m.status][1]}`}>{STATUS[m.status][0]}</span> : null}
            </div>
            <p className="mt-1 text-sm text-ink-soft">{m.brief}</p>
            {m.status === "approved" ? (
              <p className="mt-2 text-sm italic">"{m.proof}"</p>
            ) : (
              <>
                <div className="mt-3">
                  <AutoTextarea
                    value={drafts[m.n] ?? m.proof ?? ""}
                    placeholder="Report to HQ: what did you do, what did you learn?"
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
                  {m.status ? "Resubmit report" : "Submit report"}
                </Button>
              </>
            )}
          </div>
        ))}
      </div>
    </Card>
  );
}

function ClaimTag({ g }) {
  return (
    <div className="rounded-lg border border-snow/15 bg-snow/5 px-5 py-4 text-snow">
      <p className="font-type text-xs uppercase tracking-[0.2em] text-gold">Your claim tag</p>
      <p className="mt-1 font-type text-2xl tracking-[0.15em]">{g.agent.gift_tag}</p>
      <p className="mt-1 text-xs text-snow/60">On Mystery Night ({g.settings?.mystery_night || "TBC"}), find the gift with this tag. Keep it secret till then.</p>
    </div>
  );
}

function MysteryNight({ g }) {
  return (
    <Card className="text-center">
      <span className="stamp stamp-in text-xl">Mystery Night</span>
      <h2 className="mt-4 font-display text-3xl font-bold">Find the gift tagged</h2>
      <p className="mt-1 font-type text-4xl tracking-[0.15em] text-berry">{g.agent.gift_tag}</p>
      {g.my_santa ? (
        <div className="mt-6 border-t border-dashed border-ink/20 pt-5">
          <p className="font-type text-xs uppercase tracking-[0.2em] text-ink-soft">Your Santa was</p>
          <p className="stamp-in mt-2 font-display text-4xl font-black">{g.my_santa}</p>
        </div>
      ) : (
        <p className="mt-4 text-sm text-ink-soft">Before you open it: who do you think your Santa is? HQ reveals all at the end.</p>
      )}
    </Card>
  );
}
