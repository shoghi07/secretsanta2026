"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { BADGES, matchBadges } from "@/lib/badges";
import { Button, Card, ErrorNote } from "@/components/ui";
import { BadgeArt } from "@/components/badges";

// Open voting, close it, check the suggested results, save, reveal.
// `open` and `shown` are the badges_open and reveal_badges settings.
export function Badges({ pin, open, shown, busy, onOpen, onReveal }) {
  const [b, setB] = useState(null);
  const [draft, setDraft] = useState({});
  const [error, setError] = useState("");
  const [working, setWorking] = useState(false);

  const act = useCallback(async (fn) => {
    setWorking(true);
    setError("");
    try {
      const d = await fn();
      setB(d);
      const saved = Object.fromEntries(d.awards.map((a) => [a.badge, a.tag]));
      setDraft(d.awards.length ? saved : matchBadges(d.tags, d.tally));
    } catch (e) {
      setError(e.message);
    } finally {
      setWorking(false);
    }
  }, []);

  useEffect(() => {
    act(() => api.hqBadges(pin));
  }, [act, pin, open]);

  if (!b) {
    return (
      <Card>
        <h2 className="font-display text-2xl font-bold">Badges</h2>
        {error ? (
          <>
            <ErrorNote>{error}</ErrorNote>
            <p className="mt-3 text-sm text-ink-soft">If this says a function is missing, run patch-2026-12-23-badges.sql in Supabase first.</p>
          </>
        ) : (
          <p className="mt-2 text-sm italic text-ink-soft">Loading…</p>
        )}
      </Card>
    );
  }

  const off = busy || working;
  const total = b.voted + b.waiting.length;
  const saved = Object.fromEntries(b.awards.map((a) => [a.badge, a.tag]));
  const santa = Object.fromEntries(b.awards.map((a) => [a.badge, a.santa]));
  const isSaved = b.awards.length > 0;
  const dirty = BADGES.some(({ key }) => (draft[key] || "") !== (saved[key] || ""));
  const votesFor = (badge, tag) => Number(b.tally.find((t) => t.badge === badge && t.tag === tag)?.votes || 0);
  const topVotes = (badge) => Math.max(0, ...b.tally.filter((t) => t.badge === badge).map((t) => Number(t.votes)));

  // Giving a badge to another gift swaps the two, so every gift keeps exactly one.
  function swap(badge, tag) {
    setDraft((d) => {
      const other = Object.keys(d).find((k) => d[k] === tag);
      return { ...d, ...(other ? { [other]: d[badge] } : {}), [badge]: tag };
    });
  }

  return (
    <div className="grid gap-4">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold">Badge voting is {b.open ? "open" : "closed"}</h2>
            <p className="max-w-lg text-sm text-ink-soft">
              {b.open
                ? "Everyone sees the voting card at the top of their page once they refresh. Totals stay hidden until you close voting, because you vote too."
                : "Open it when the gifts are laid out with their tags showing. Agents then vote from their own pages."}
            </p>
          </div>
          <Button
            variant={b.open ? "primary" : "dark"}
            disabled={off}
            onClick={() => {
              if (!b.open && isSaved && !confirm("Results are already saved. Reopen voting anyway?")) return;
              onOpen(!b.open);
            }}
          >
            {b.open ? "Close voting" : "Open voting"}
          </Button>
        </div>
        <ErrorNote>{error}</ErrorNote>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-md bg-ink/[0.04] p-4">
          <p className="text-sm">
            <strong>
              {b.voted} of {total} have voted.
            </strong>{" "}
            {b.waiting.length ? `Still to vote: ${b.waiting.join(", ")}` : "That's everyone."}
          </p>
          {b.open ? (
            <Button variant="ghost" className="!px-3 !py-1.5 text-xs" disabled={off} onClick={() => act(() => api.hqBadges(pin))}>
              Refresh count
            </Button>
          ) : null}
        </div>
      </Card>

      {!b.open && (b.tally.length || isSaved) ? (
        <Card className="overflow-x-auto">
          <h2 className="font-display text-2xl font-bold">Results</h2>
          <p className="max-w-2xl text-sm text-ink-soft">
            Every gift gets one badge, matched to give the votes the best overall fit. So a gift with the most votes for two badges only wins one of
            them. Choose a different tag to swap two badges.
          </p>
          <table className="mt-4 w-full min-w-[600px] text-left text-sm">
            <thead className="font-type text-[11px] uppercase tracking-[0.15em] text-ink-soft">
              <tr className="border-b border-ink/15">
                <th className="py-2 pr-3">Badge</th>
                <th className="py-2 pr-3">Gift tag</th>
                <th className="py-2 pr-3">Votes</th>
                <th className="py-2">Santa</th>
              </tr>
            </thead>
            <tbody>
              {BADGES.map(({ key, name }) => {
                const v = votesFor(key, draft[key]);
                const top = topVotes(key);
                return (
                  <tr key={key} className="border-b border-dashed border-ink/10 last:border-0">
                    <td className="py-2 pr-3">
                      <span className="flex items-center gap-2 font-semibold">
                        <BadgeArt badge={key} className="h-9 w-9 shrink-0" />
                        {name}
                      </span>
                    </td>
                    <td className="py-2 pr-3">
                      <select
                        aria-label={`Gift tag for ${name}`}
                        value={draft[key] || ""}
                        disabled={off}
                        onChange={(e) => swap(key, e.target.value)}
                        className="h-10 rounded-md border border-ink/50 bg-snow px-2 font-type text-ink"
                      >
                        {draft[key] ? null : <option value="">None</option>}
                        {b.tags.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2 pr-3">
                      {v}
                      {v < top ? <span className="ml-1 text-xs text-ink-soft">(top gift had {top})</span> : null}
                    </td>
                    <td className="py-2">{santa[key] && !dirty ? santa[key] : <span className="text-ink-soft">Hidden</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Button variant="dark" disabled={off || (isSaved && !dirty)} onClick={() => act(() => api.hqSaveBadges(pin, draft))}>
              {isSaved && !dirty ? "Results saved" : "Save results"}
            </Button>
            <Button variant="ghost" disabled={off} onClick={() => setDraft(matchBadges(b.tags, b.tally))}>
              Match from votes again
            </Button>
            <Button
              className="ml-auto"
              disabled={off || (!shown && (!isSaved || dirty))}
              onClick={() => (shown || confirm("Show the badge results to everyone?")) && onReveal(!shown)}
            >
              {shown ? "Hide results" : "Reveal badges"}
            </Button>
          </div>
          <p className="mt-3 text-sm text-ink-soft">
            {shown
              ? "Everyone can see these results when they refresh. "
              : isSaved
                ? "Saved, but only you can see them. Reveal badges shows everyone the winners by gift tag. "
                : "Save the results before you reveal them. "}
            Santas&apos; names appear only once Reveal Santas is on too.
          </p>
        </Card>
      ) : null}

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold">Clear test votes</h2>
            <p className="text-sm text-ink-soft">Deletes every vote and result. Use it after a test, before the real vote.</p>
          </div>
          <Button
            variant="ghost"
            disabled={off || (!b.voted && !isSaved)}
            onClick={() => {
              if (confirm("Delete every badge vote and result? This can't be undone.")) act(() => api.hqClearBadges(pin));
            }}
          >
            Clear all votes
          </Button>
        </div>
      </Card>
    </div>
  );
}
