"use client";

import { useEffect, useMemo, useState } from "react";
import { api, clearSession, readSession, saveSession } from "@/lib/api";
import { ABOUT_QUESTIONS, INFORMANT_QUESTIONS } from "@/lib/questions";
import { Button, Card, ErrorNote, Masthead, Shell } from "@/components/ui";
import { Dossiers, Game } from "@/components/HqGame";

const TABS = ["Agents", "Responses", "Informants", "Dossiers", "Game", "Settings"];

function statusOf(p) {
  if (p.submitted_at) return "filed";
  const started = Object.values(p.about || {}).some((v) => String(v).trim()) || (p.wishes || []).some((w) => w.item);
  return started ? "draft" : "not started";
}

const STATUS_STYLE = {
  filed: "bg-pine text-snow",
  draft: "bg-gold/30 text-ink",
  "not started": "bg-ink/10 text-ink-soft",
};

export default function HQ() {
  const [pin, setPin] = useState("");
  const [data, setData] = useState(null);
  const [game, setGame] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState("Agents");

  async function load(p) {
    setBusy(true);
    setError("");
    try {
      const [d, g] = await Promise.all([api.hqOverview(p), api.hqGame(p)]);
      setData(d);
      setGame(g);
      setPin(p);
      saveSession("hq", p);
    } catch (e) {
      setError(e.message);
      clearSession("hq");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    const p = readSession("hq");
    if (p) load(p);
  }, []);

  async function run(fn, target = "data") {
    setBusy(true);
    setError("");
    try {
      const r = await fn();
      if (target === "game") setGame(r);
      else setData(r);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  const gameAct = {
    setting: (k, v) => run(() => api.hqSetSetting(pin, k, v)),
    seal: () => run(() => api.hqSealDraw(pin), "game"),
    review: (id, st) => run(() => api.hqReview(pin, id, st), "game"),
    mission: (m) => run(() => api.hqSaveMission(pin, m), "game"),
    caught: (name, d) => run(() => api.hqCaught(pin, name, d), "game"),
  };

  if (!data) {
    return (
      <Shell sky="night" calm>
        <Masthead kicker="Organisers only" title="North Pole HQ" />
        <Card>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              load(pin);
            }}
          >
            <p className="font-type text-xs uppercase tracking-[0.25em] text-ink-soft">HQ access</p>
            <input
              type="password"
              inputMode="numeric"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="HQ PIN"
              aria-label="HQ PIN"
              className="mt-3 w-full rounded-md border-2 border-dashed border-ink/30 bg-snow/60 px-4 py-4 text-center font-type text-2xl tracking-[0.4em] outline-none focus:border-berry"
            />
            <ErrorNote>{error}</ErrorNote>
            <Button type="submit" disabled={busy || !pin} className="mt-5 w-full">
              {busy ? "Checking…" : "Enter HQ"}
            </Button>
          </form>
        </Card>
      </Shell>
    );
  }

  const people = data.participants || [];
  const counts = people.reduce((acc, p) => ((acc[statusOf(p)] = (acc[statusOf(p)] || 0) + 1), acc), {});

  return (
    <Shell wide sky="night" calm>
      <div className="no-print">
        <Masthead kicker="Organisers only" title="North Pole HQ" />

        <div className="mb-5 grid grid-cols-3 gap-3 text-center">
          {[
            ["Filed", counts.filed || 0],
            ["Drafts", counts.draft || 0],
            ["Not started", counts["not started"] || 0],
          ].map(([k, v]) => (
            <div key={k} className="rounded-lg border border-snow/10 bg-snow/5 px-3 py-3 text-snow">
              <p className="font-display text-3xl font-bold">
                {v}
                <span className="text-base font-medium text-snow/50">/{people.length}</span>
              </p>
              <p className="font-type text-[11px] uppercase tracking-[0.2em] text-snow/60">{k}</p>
            </div>
          ))}
        </div>

        <div className="mb-5 flex flex-wrap items-center gap-2">
          {TABS.map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                tab === t ? "bg-gold text-ink" : "bg-snow/10 text-snow hover:bg-snow/20"
              }`}
            >
              {t}
            </button>
          ))}
          <div className="ml-auto flex gap-2">
            <Button variant="light" onClick={() => load(pin)} disabled={busy}>
              Refresh
            </Button>
            <Button variant="light" onClick={() => downloadCsv(data)}>
              Export CSV
            </Button>
          </div>
        </div>

        <ErrorNote>{error}</ErrorNote>

        {tab === "Agents" && <Agents people={people} />}
        {tab === "Responses" && <Responses data={data} />}
        {tab === "Informants" && (
          <Informants people={people} reports={data.reports || []} busy={busy} onShuffle={() => run(() => api.hqAssignTargets(pin))} />
        )}
        {tab === "Dossiers" && (
          <Dossiers overview={data} game={game} busy={busy} onSave={(name, d) => run(() => api.hqSaveDossier(pin, name, d), "game")} />
        )}
        {tab === "Game" && <Game settings={data.settings || {}} game={game} busy={busy} act={gameAct} />}
        {tab === "Settings" && <Settings settings={data.settings || {}} busy={busy} onSave={(k, v) => run(() => api.hqSetSetting(pin, k, v))} />}

        <div className="mt-10 text-center">
          <button
            onClick={() => {
              clearSession("hq");
              setData(null);
              setPin("");
            }}
            className="text-xs text-snow/50 underline underline-offset-4 hover:text-snow"
          >
            Lock HQ
          </button>
        </div>
      </div>

      <PrintCards people={people} />
    </Shell>
  );
}

function Agents({ people }) {
  const [copied, setCopied] = useState("");
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return (
    <Card className="overflow-x-auto">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold">Agents and codes</h2>
          <p className="text-sm text-ink-soft">Hand each person their code in an envelope with the link {origin || "to this app"}.</p>
        </div>
        <Button variant="dark" onClick={() => window.print()}>
          Print code cards
        </Button>
      </div>
      <table className="w-full min-w-[560px] text-left text-sm">
        <thead className="font-type text-[11px] uppercase tracking-[0.15em] text-ink-soft">
          <tr className="border-b border-ink/15">
            <th className="py-2 pr-3">Agent</th>
            <th className="py-2 pr-3">Code</th>
            <th className="py-2 pr-3">Status</th>
            <th className="py-2">Informs on</th>
          </tr>
        </thead>
        <tbody>
          {people.map((p) => {
            const st = statusOf(p);
            return (
              <tr key={p.id} className="border-b border-dashed border-ink/10 last:border-0">
                <td className="py-2.5 pr-3">
                  <span className="font-semibold">{p.name}</span>
                  <span className="ml-2 text-xs text-ink-soft">{p.team}</span>
                </td>
                <td className="py-2.5 pr-3">
                  <button
                    className="rounded bg-ink/5 px-2 py-1 font-type tracking-wider hover:bg-ink/10"
                    onClick={() => {
                      navigator.clipboard?.writeText(p.code);
                      setCopied(p.code);
                      setTimeout(() => setCopied(""), 1200);
                    }}
                    title="Copy code"
                  >
                    {copied === p.code ? "Copied" : p.code}
                  </button>
                </td>
                <td className="py-2.5 pr-3">
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLE[st]}`}>{st}</span>
                </td>
                <td className="py-2.5 text-ink-soft">
                  {(p.targets || []).join(", ") || "Not assigned"}
                  {p.informant_optional ? <span className="ml-1 text-xs">(optional)</span> : null}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Card>
  );
}

function Responses({ data }) {
  const people = data.participants || [];
  const [open, setOpen] = useState(people[0]?.name || "");
  const intelOn = useMemo(() => {
    const m = {};
    (data.reports || []).forEach((r) => {
      if (Object.values(r.answers || {}).some((v) => String(v).trim())) (m[r.target] ||= []).push(r);
    });
    return m;
  }, [data.reports]);

  return (
    <div className="grid gap-3">
      {people.map((p) => {
        const isOpen = open === p.name;
        const st = statusOf(p);
        return (
          <Card key={p.id} className="!py-0">
            <button className="flex w-full items-center justify-between gap-3 py-4 text-left" onClick={() => setOpen(isOpen ? "" : p.name)}>
              <span className="font-display text-xl font-bold">{p.name}</span>
              <span className="flex items-center gap-2 text-xs text-ink-soft">
                {(intelOn[p.name] || []).length}/2 intel reports
                <span className={`rounded-full px-2.5 py-1 font-semibold ${STATUS_STYLE[st]}`}>{st}</span>
              </span>
            </button>
            {isOpen ? (
              <div className="grid gap-6 border-t border-dashed border-ink/15 pb-6 pt-4 md:grid-cols-3">
                <Section title="Their own file">
                  {ABOUT_QUESTIONS.map((q) => (
                    <QA key={q.key} q={q.label} a={p.about?.[q.key]} />
                  ))}
                </Section>
                <Section title="Intel from informants">
                  {(intelOn[p.name] || []).length === 0 ? <p className="text-sm italic text-ink-soft">None yet.</p> : null}
                  {(intelOn[p.name] || []).map((r) => (
                    <div key={r.informant} className="mb-4 rounded-md bg-ink/[0.03] p-3">
                      <p className="font-type text-[11px] uppercase tracking-[0.15em] text-ink-soft">From {r.informant}</p>
                      {INFORMANT_QUESTIONS.map((q) => (
                        <QA key={q.key} q={q.label} a={r.answers?.[q.key]} />
                      ))}
                    </div>
                  ))}
                </Section>
                <Section title="Wishlist">
                  {(p.wishes || []).filter((w) => w.item).length === 0 ? <p className="text-sm italic text-ink-soft">None yet.</p> : null}
                  {(p.wishes || [])
                    .filter((w) => w.item)
                    .map((w) => (
                      <div key={w.idx} className="mb-3">
                        <p className="font-semibold">
                          {w.idx}. {w.item}
                        </p>
                        <p className="text-sm text-ink-soft">Hint: {w.hint || "—"}</p>
                        {w.link ? (
                          <a href={w.link} target="_blank" rel="noreferrer" className="text-sm text-berry underline">
                            Link
                          </a>
                        ) : null}
                      </div>
                    ))}
                </Section>
              </div>
            ) : null}
          </Card>
        );
      })}
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div>
      <h3 className="mb-2 font-type text-xs uppercase tracking-[0.2em] text-berry">{title}</h3>
      {children}
    </div>
  );
}

function QA({ q, a }) {
  return (
    <div className="py-1.5">
      <p className="text-xs text-ink-soft">{q}</p>
      <p className={`text-[15px] ${a ? "" : "italic text-ink-soft/60"}`}>{a || "—"}</p>
    </div>
  );
}

function Informants({ people, reports, busy, onShuffle }) {
  const started = reports.some((r) => Object.values(r.answers || {}).some((v) => String(v).trim()));
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold">Informant targets</h2>
          <p className="max-w-lg text-sm text-ink-soft">
            Everyone reports on two teammates, and everyone is covered by exactly two informants. You can reshuffle until the first report
            comes in.
          </p>
        </div>
        <Button
          variant="dark"
          disabled={busy || started}
          onClick={() => {
            if (confirm("Reshuffle every informant target?")) onShuffle();
          }}
        >
          {started ? "Locked: reports started" : "Reshuffle targets"}
        </Button>
      </div>
      <ul className="mt-5 grid gap-2 sm:grid-cols-2">
        {people.map((p) => (
          <li key={p.id} className="flex items-center justify-between rounded-md border border-dashed border-ink/15 px-3 py-2 text-sm">
            <span className="font-semibold">{p.name}</span>
            <span className="text-ink-soft">→ {(p.targets || []).join(" · ") || "—"}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Settings({ settings, busy, onSave }) {
  const fields = [
    ["budget", "Gift budget", "e.g. Rs 2,000"],
    ["intake_deadline", "Intake closes", "e.g. Sunday 13 Dec, 11:59 PM"],
    ["mystery_night", "Mystery Night", "e.g. Wed 23 Dec, 6 PM, Collab space"],
  ];
  const [draft, setDraft] = useState(settings);
  useEffect(() => setDraft(settings), [settings]);
  const open = settings.intake_open !== "false";
  return (
    <Card>
      <h2 className="font-display text-2xl font-bold">Settings</h2>
      <p className="text-sm text-ink-soft">These show up on everyone's screens.</p>
      <div className="mt-5 grid gap-5">
        {fields.map(([k, label, ph]) => (
          <div key={k} className="flex flex-wrap items-end gap-3">
            <label className="min-w-[220px] flex-1">
              <span className="font-type text-[13px]">{label}</span>
              <input className="field" value={draft[k] || ""} placeholder={ph} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })} />
            </label>
            <Button variant="ghost" disabled={busy || (draft[k] || "") === (settings[k] || "")} onClick={() => onSave(k, draft[k] || "")}>
              Save
            </Button>
          </div>
        ))}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-ink/[0.04] p-4">
          <div>
            <p className="font-semibold">Intake is {open ? "open" : "closed"}</p>
            <p className="text-sm text-ink-soft">{open ? "Agents can still edit their answers." : "Answers are locked."}</p>
          </div>
          <Button variant={open ? "primary" : "dark"} disabled={busy} onClick={() => onSave("intake_open", open ? "false" : "true")}>
            {open ? "Close intake" : "Reopen intake"}
          </Button>
        </div>
      </div>
    </Card>
  );
}

function PrintCards({ people }) {
  const origin = typeof window !== "undefined" ? window.location.host : "";
  return (
    <div className="hidden print:block">
      <div className="grid grid-cols-2 gap-4 p-4">
        {people.map((p) => (
          <div key={p.id} className="break-inside-avoid rounded border-2 border-dashed border-black p-5 text-center text-black">
            <p style={{ fontFamily: "Special Elite, monospace" }} className="text-[10px] uppercase tracking-[0.3em]">
              Operation North Pole · Eyes only
            </p>
            <p className="mt-2 text-sm">Agent {p.name}</p>
            <p style={{ fontFamily: "Special Elite, monospace" }} className="my-3 text-3xl tracking-[0.15em]">
              {p.code}
            </p>
            <p className="text-xs">Enter it at {origin}</p>
            <p className="mt-1 text-[10px]">Keep it secret. It's also how you'll claim your gift.</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function downloadCsv(data) {
  const people = data.participants || [];
  const reports = data.reports || [];
  const head = [
    "Name",
    "Team",
    "Code",
    "Status",
    ...ABOUT_QUESTIONS.map((q) => q.label),
    ...[1, 2, 3].flatMap((i) => [`Wish ${i} item`, `Wish ${i} hint`, `Wish ${i} link`]),
    ...[1, 2].flatMap((i) => [`Intel ${i} from`, ...INFORMANT_QUESTIONS.map((q) => `Intel ${i}: ${q.label}`)]),
  ];
  const rows = people.map((p) => {
    const intel = reports.filter((r) => r.target === p.name && Object.values(r.answers || {}).some((v) => String(v).trim()));
    const wish = (i) => (p.wishes || []).find((w) => w.idx === i) || {};
    return [
      p.name,
      p.team,
      p.code,
      statusOf(p),
      ...ABOUT_QUESTIONS.map((q) => p.about?.[q.key] || ""),
      ...[1, 2, 3].flatMap((i) => [wish(i).item || "", wish(i).hint || "", wish(i).link || ""]),
      ...[0, 1].flatMap((i) => [intel[i]?.informant || "", ...INFORMANT_QUESTIONS.map((q) => intel[i]?.answers?.[q.key] || "")]),
    ];
  });
  const esc = (v) => `"${String(v).replace(/"/g, '""')}"`;
  const csv = [head, ...rows].map((r) => r.map(esc).join(",")).join("\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "secret-santa-2026-intake.csv";
  a.click();
  URL.revokeObjectURL(a.href);
}
