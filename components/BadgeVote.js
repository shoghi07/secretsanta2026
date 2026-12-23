"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { BADGES } from "@/lib/badges";
import { play } from "@/lib/sound";
import { Card, ErrorNote } from "@/components/ui";
import { BadgeArt } from "@/components/badges";

// One gift tag per badge. Every choice saves by itself, so there is nothing to submit.
export function BadgeVote({ code, ownTag }) {
  const [tags, setTags] = useState(null);
  const [votes, setVotes] = useState({});
  const [row, setRow] = useState({}); // badge -> "saving" | "saved" | an error message
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    api
      .badges(code)
      .then((d) => {
        if (!live) return;
        setTags(d.tags || []);
        setVotes(d.votes || {});
      })
      .catch((e) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [code]);

  async function vote(badge, tag) {
    const before = votes[badge] || "";
    const note = (v) => setRow((r) => ({ ...r, [badge]: v }));
    if (tag && tag === ownTag) {
      play("nope");
      note("You can't vote for the gift you're giving. Pick another one.");
      return;
    }
    setVotes((v) => ({ ...v, [badge]: tag }));
    note("saving");
    try {
      await api.voteBadge(code, badge, tag);
      note("saved");
    } catch (e) {
      play("nope");
      setVotes((v) => ({ ...v, [badge]: before }));
      note(e.message);
    }
  }

  const done = BADGES.filter((b) => votes[b.key]).length;

  return (
    <Card airmail>
      <p className="font-type text-xs uppercase tracking-[0.25em] text-berry">Mystery Night badges</p>
      <h2 className="mt-1 font-display text-3xl font-bold">Vote on the gifts</h2>
      <p className="mt-2 text-sm text-ink-soft">
        Walk round the table and pick a gift tag for each question. Skip any you&apos;re not sure about. Your votes save as you go, and nobody sees
        who voted for what.
      </p>
      <ErrorNote>{error}</ErrorNote>
      {!tags && !error ? <p className="mt-5 text-sm italic text-ink-soft">Counting the parcels…</p> : null}
      {tags ? (
        <>
          <ul className="mt-5 grid gap-3">
            {BADGES.map((b) => {
              const state = row[b.key];
              const problem = state && state !== "saving" && state !== "saved" ? state : "";
              return (
                <li key={b.key} className="rounded-sm border border-ink/25 bg-snow/50 p-3">
                  <div className="flex items-center gap-3">
                    <BadgeArt badge={b.key} className="h-14 w-14 shrink-0" />
                    <label htmlFor={`vote-${b.key}`} className="min-w-0 flex-1">
                      <span className="block font-semibold leading-snug">{b.ask}</span>
                      <span className="mt-0.5 block font-type text-xs text-ink-soft">{b.name}</span>
                    </label>
                  </div>
                  <div className="mt-2 flex items-center gap-3">
                    <select
                      id={`vote-${b.key}`}
                      value={votes[b.key] || ""}
                      onChange={(e) => vote(b.key, e.target.value)}
                      className="h-11 min-w-0 flex-1 rounded-md border border-ink/50 bg-snow px-3 font-type text-base text-ink"
                    >
                      <option value="">Pick a gift tag</option>
                      {tags.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                    <span role="status" className="w-14 shrink-0 text-xs font-semibold text-pine">
                      {state === "saving" ? "Saving…" : votes[b.key] ? "Saved" : ""}
                    </span>
                  </div>
                  <ErrorNote>{problem}</ErrorNote>
                </li>
              );
            })}
          </ul>
          <p className="mt-4 text-center text-sm font-semibold">
            {done === BADGES.length ? "All 11 votes are in. You can change them until HQ closes voting." : `${done} of ${BADGES.length} picked`}
          </p>
        </>
      ) : null}
    </Card>
  );
}

// Every badge and the gift that won it, once HQ reveals them. Santas' names appear only after
// Reveal Santas. `g` is the hub's game state: a new one means the page was refreshed.
export function BadgeResults({ code, g }) {
  const [d, setD] = useState(null);
  useEffect(() => {
    let live = true;
    api
      .badges(code)
      .then((x) => live && setD(x))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [code, g]);
  if (!d?.results?.length) return null;
  const won = BADGES.find((b) => b.key === d.my_badge);
  const by = Object.fromEntries(d.results.map((r) => [r.badge, r]));
  return (
    <Card>
      {won ? (
        <div className="mb-6 border-b border-dashed border-ink/20 pb-6 text-center">
          <p className="font-type text-xs uppercase tracking-[0.2em] text-ink-soft">The gift you gave won</p>
          <BadgeArt badge={won.key} className="gift-pop mx-auto mt-4 h-40 w-40" />
          <h2 className="mt-3 font-display text-3xl font-black">{won.name}</h2>
          <p className="mt-1 text-sm text-ink-soft">Collect your card from HQ.</p>
        </div>
      ) : null}
      <p className="font-type text-xs uppercase tracking-[0.25em] text-berry">The votes are in</p>
      <h2 className="mt-1 font-display text-2xl font-bold">Badge winners</h2>
      <ul className="mt-3">
        {BADGES.filter((b) => by[b.key]).map((b) => {
          const { tag, santa } = by[b.key];
          return (
            <li key={b.key} className="flex items-center gap-3 border-b border-dashed border-ink/15 py-2.5 last:border-0">
              <BadgeArt badge={b.key} className="h-12 w-12 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold leading-snug">{b.name}</p>
                {santa ? <p className="text-sm text-ink-soft">Given by {santa}</p> : null}
              </div>
              <div className="shrink-0 text-right">
                <p className="font-type text-sm">{tag}</p>
                {tag === g.agent.gift_tag ? <p className="text-xs font-semibold text-berry">Your gift</p> : null}
              </div>
            </li>
          );
        })}
      </ul>
      {d.results.some((r) => r.santa) ? null : <p className="mt-3 text-sm text-ink-soft">Each badge goes to the Santa who gave the gift. Who that is stays secret for now.</p>}
    </Card>
  );
}
