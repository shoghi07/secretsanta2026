"use client";

import { useEffect, useMemo, useState } from "react";
import { ABOUT_QUESTIONS, answeredIntel } from "@/lib/questions";
import { AutoTextarea, Button, Card } from "@/components/ui";

const LEVELS = [
  ["level1", "Level 1 · broad", "Fits 3–4 people. Habits anyone can see."],
  ["level2", "Level 2 · narrower", "Fits about 2 people. Objects, catchphrases, who they work with."],
  ["herring", "Red herring", "Also fits another teammate. Shown mixed in with Levels 1 and 2."],
  ["level3", "Level 3 · final clue", "Fits only them. Released later, or after a missed guess."],
];

const filledCount = (d) => ["level1", "level2", "level3", "herring"].filter((k) => (d[k] || "").trim()).length;

export function Dossiers({ overview, game, busy, onSave }) {
  const list = game?.dossiers || [];
  const [sel, setSel] = useState(list[0]?.name || "");
  const current = list.find((d) => d.name === sel) || {};
  const [draft, setDraft] = useState(current);
  useEffect(() => setDraft(current), [sel, game]); // eslint-disable-line react-hooks/exhaustive-deps

  const person = (overview?.participants || []).find((p) => p.name === sel) || {};
  const intel = useMemo(
    () => (overview?.reports || []).filter((r) => r.target === sel && Object.values(r.answers || {}).some((v) => String(v).trim())),
    [overview, sel]
  );
  const dirty = LEVELS.some(([k]) => (draft[k] || "") !== (current[k] || ""));
  const done = list.filter((d) => filledCount(d) === 4).length;

  return (
    <div className="grid gap-4 md:grid-cols-[220px_1fr]">
      <Card className="!p-3">
        <p className="px-2 pb-2 font-type text-[11px] uppercase tracking-[0.2em] text-ink-soft">
          {done}/{list.length} complete
        </p>
        <ul className="grid gap-1">
          {list.map((d) => {
            const n = filledCount(d);
            return (
              <li key={d.name}>
                <button
                  onClick={() => setSel(d.name)}
                  className={`flex w-full items-center justify-between rounded px-2 py-2 text-left text-sm ${
                    sel === d.name ? "bg-pine text-snow" : "hover:bg-ink/5"
                  }`}
                >
                  <span className="font-semibold">{d.name}</span>
                  <span className="flex gap-0.5">
                    {[0, 1, 2, 3].map((i) => (
                      <span key={i} className={`h-1.5 w-1.5 rounded-full ${i < n ? "bg-gold" : sel === d.name ? "bg-snow/30" : "bg-ink/15"}`} />
                    ))}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <p className="font-type text-xs uppercase tracking-[0.2em] text-berry">Dossier about</p>
          <h2 className="font-display text-3xl font-bold">{sel}</h2>
          <p className="mt-1 text-xs text-ink-soft">Gift tag {current.gift_tag}. Keep it kind: no smoking, diet, weight or hometown jokes.</p>
          <div className="mt-5 grid gap-5">
            {LEVELS.map(([k, label, help]) => (
              <label key={k} className="block">
                <span className="font-type text-[13px]">{label}</span>
                <AutoTextarea value={draft[k] || ""} maxLength={500} placeholder="Write it as a riddle…" onChange={(v) => setDraft({ ...draft, [k]: v })} />
                <span className="mt-1 block text-xs text-ink-soft">{help}</span>
              </label>
            ))}
          </div>
          <Button className="mt-5 w-full" disabled={busy || !dirty} onClick={() => onSave(sel, draft)}>
            {busy ? "Saving…" : dirty ? "Save dossier" : "Saved"}
          </Button>
        </Card>

        <Card>
          <p className="font-type text-xs uppercase tracking-[0.2em] text-ink-soft">Source material</p>
          <h3 className="mt-2 font-display text-lg font-bold">Their own file</h3>
          {ABOUT_QUESTIONS.map((q) => (
            <p key={q.key} className="mt-1.5 text-sm">
              <span className="text-ink-soft">{q.label}: </span>
              {person.about?.[q.key] || <span className="italic text-ink-soft/60">—</span>}
            </p>
          ))}
          <h3 className="mt-5 font-display text-lg font-bold">Informant intel ({intel.length}/2)</h3>
          {intel.length === 0 ? <p className="text-sm italic text-ink-soft">None yet.</p> : null}
          {intel.map((r, i) => (
            <div key={i} className="mt-2 rounded bg-ink/[0.04] p-3">
              {answeredIntel(r.answers).map((q) => (
                <p key={q.key} className="mt-1 text-sm">
                  <span className="text-ink-soft">{q.label}: </span>
                  {r.answers?.[q.key]}
                </p>
              ))}
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}

const PHASES = [
  ["intake", "Intake", "Agents fill in their file, intel and wishlist."],
  ["dossiers", "Dossiers & missions", "Agents open dossiers, guess, run missions and unlock wishes."],
  ["mystery_night", "Mystery Night", "Agents see their claim tag front and centre."],
];

export function Game({ settings, game, busy, act }) {
  const santas = game?.santas || [];
  const subs = game?.submissions || [];
  const opened = santas.filter((s) => s.opened).length;
  const solved = santas.filter((s) => s.solved).length;
  const incomplete = (game?.dossiers || []).filter((d) => filledCount(d) < 4).map((d) => d.name);
  const flag = (k) => settings[k] === "true";

  return (
    <div className="grid gap-4">
      <Card>
        <h2 className="font-display text-2xl font-bold">Phase</h2>
        <div className="mt-4 grid gap-2 sm:grid-cols-3">
          {PHASES.map(([k, label, help]) => (
            <button
              key={k}
              disabled={busy}
              onClick={() => settings.phase !== k && confirm(`Switch everyone to "${label}"?`) && act.setting("phase", k)}
              className={`rounded-md border p-3 text-left transition ${settings.phase === k ? "border-pine bg-pine text-snow" : "border-ink/15 hover:border-ink/40"}`}
            >
              <p className="font-semibold">{label}</p>
              <p className={`text-xs ${settings.phase === k ? "text-snow/70" : "text-ink-soft"}`}>{help}</p>
            </button>
          ))}
        </div>
      </Card>

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold">The draw</h2>
            <p className="max-w-lg text-sm text-ink-soft">
              Sealing makes one random loop through all {santas.length} agents, so nobody gets themselves or anyone they reported on as an informant. Nobody, including HQ, sees who has whom.
              You can reseal until the first dossier is opened.
            </p>
            {incomplete.length ? <p className="mt-2 text-sm text-berry-deep">Dossiers still incomplete: {incomplete.join(", ")}</p> : null}
          </div>
          <Button
            variant="dark"
            disabled={busy || opened > 0}
            onClick={() => confirm(game?.sealed ? "Reseal the draw with a new random loop?" : "Seal the draw?") && act.seal()}
          >
            {opened > 0 ? "Locked: dossiers opened" : game?.sealed ? "Reseal draw" : "Seal the draw"}
          </Button>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-3 text-center">
          {[
            ["Sealed", game?.sealed ? "Yes" : "No"],
            ["Opened", `${opened}/${santas.length}`],
            ["Identified", `${solved}/${santas.length}`],
          ].map(([k, v]) => (
            <div key={k} className="rounded-md bg-ink/[0.04] py-3">
              <p className="font-display text-2xl font-bold">{v}</p>
              <p className="font-type text-[11px] uppercase tracking-[0.2em] text-ink-soft">{k}</p>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <h2 className="font-display text-2xl font-bold">Signals</h2>
        <div className="mt-4 grid gap-3">
          {[
            ["level3_released", "Release final clues", "Everyone sees their Level 3 clue."],
            ["guess_open", "Open guessing", "Agents can name their target (two tries)."],
            ["free_stamp", "Free stamp for everyone", "Every agent gets one stamp, with a notice on their page. Once it's on, leave it on."],
            ["reveal_badges", "Reveal badges", "Everyone sees which gift won each badge, by gift tag. Save the results in Badges first."],
            ["reveal_santas", "Reveal Santas", "Everyone sees who their Santa was. Save this for the end of Mystery Night."],
          ].map(([k, label, help]) => (
            <div key={k} className="flex items-center justify-between gap-3 rounded-md border border-ink/10 p-3">
              <div>
                <p className="font-semibold">{label}</p>
                <p className="text-xs text-ink-soft">{help}</p>
              </div>
              <button
                disabled={busy}
                onClick={() => act.setting(k, flag(k) ? "false" : "true")}
                className={`relative h-7 w-12 shrink-0 rounded-full transition ${flag(k) ? "bg-berry" : "bg-ink/20"}`}
                aria-pressed={flag(k)}
                aria-label={label}
              >
                <span className={`absolute top-1 h-5 w-5 rounded-full bg-snow shadow transition ${flag(k) ? "left-6" : "left-1"}`} />
              </button>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <h2 className="font-display text-2xl font-bold">Mission reports</h2>
        <p className="text-sm text-ink-soft">Approving earns that Santa one unlock. Reports can mention their target, so review them with the screen to yourself.</p>
        <div className="mt-4 grid gap-3">
          {subs.length === 0 ? <p className="text-sm italic text-ink-soft">No reports yet.</p> : null}
          {subs.map((s) => (
            <div key={s.id} className="rounded-md border border-ink/10 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm">
                  <strong>{s.santa}</strong> · Mission {s.mission_n}
                </p>
                <span className="text-xs font-semibold uppercase text-ink-soft">{s.status}</span>
              </div>
              <p className="mt-1 text-sm">{s.proof}</p>
              <div className="mt-2 flex gap-2">
                <Button variant="dark" className="!px-3 !py-1.5 text-xs" disabled={busy || s.status === "approved"} onClick={() => act.review(s.id, "approved")}>
                  Approve
                </Button>
                <Button variant="ghost" className="!px-3 !py-1.5 text-xs" disabled={busy || s.status === "rejected"} onClick={() => act.review(s.id, "rejected")}>
                  Reject
                </Button>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <MissionEditor missions={game?.missions || []} busy={busy} onSave={act.mission} />

      <Card className="overflow-x-auto">
        <h2 className="font-display text-2xl font-bold">Santas</h2>
        <p className="text-sm text-ink-soft">Mark someone as caught when their target catches them on a mission. Each catch costs one unlock.</p>
        <table className="mt-4 w-full min-w-[520px] text-left text-sm">
          <thead className="font-type text-[11px] uppercase tracking-[0.15em] text-ink-soft">
            <tr className="border-b border-ink/15">
              <th className="py-2">Santa</th>
              <th className="py-2">Dossier</th>
              <th className="py-2">Target</th>
              <th className="py-2">Unlocks</th>
              <th className="py-2">Caught</th>
            </tr>
          </thead>
          <tbody>
            {santas.map((s) => (
              <tr key={s.name} className="border-b border-dashed border-ink/10 last:border-0">
                <td className="py-2 font-semibold">{s.name}</td>
                <td className="py-2">{s.opened ? "Opened" : "—"}</td>
                <td className="py-2">{s.solved ? "Identified" : s.wrong >= 2 ? "Revealed" : s.wrong ? "1 miss" : "—"}</td>
                <td className="py-2">
                  {s.credits?.used || 0}/{(s.credits?.earned || 0) + (s.credits?.bonus || 0) + (s.credits?.free || 0)} used
                </td>
                <td className="py-2">
                  <span className="mr-2">{s.credits?.caught || 0}</span>
                  <button className="rounded border border-ink/20 px-2" disabled={busy} onClick={() => act.caught(s.name, 1)}>
                    +
                  </button>
                  <button className="ml-1 rounded border border-ink/20 px-2" disabled={busy || !s.credits?.caught} onClick={() => act.caught(s.name, -1)}>
                    −
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

function MissionEditor({ missions, busy, onSave }) {
  const [drafts, setDrafts] = useState(missions);
  useEffect(() => setDrafts(missions), [missions]);
  return (
    <Card>
      <h2 className="font-display text-2xl font-bold">Missions</h2>
      <p className="text-sm text-ink-soft">Switch one on each day. Agents only see live missions.</p>
      <div className="mt-4 grid gap-4">
        {drafts.map((m, i) => {
          const orig = missions[i] || {};
          const dirty = m.title !== orig.title || m.brief !== orig.brief;
          return (
            <div key={m.n} className="rounded-md border border-ink/10 p-3">
              <div className="flex items-center justify-between gap-3">
                <p className="font-type text-xs uppercase tracking-[0.2em] text-ink-soft">Mission {m.n}</p>
                <Button
                  variant={m.active ? "primary" : "ghost"}
                  className="!px-3 !py-1.5 text-xs"
                  disabled={busy}
                  onClick={() => onSave({ ...m, active: !m.active })}
                >
                  {m.active ? "Live · turn off" : "Go live"}
                </Button>
              </div>
              <input
                className="field font-semibold"
                value={m.title}
                onChange={(e) => setDrafts(drafts.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))}
              />
              <AutoTextarea value={m.brief} onChange={(v) => setDrafts(drafts.map((x, j) => (j === i ? { ...x, brief: v } : x)))} />
              {dirty ? (
                <Button variant="dark" className="mt-2 !px-3 !py-1.5 text-xs" disabled={busy} onClick={() => onSave(m)}>
                  Save wording
                </Button>
              ) : null}
            </div>
          );
        })}
      </div>
    </Card>
  );
}
