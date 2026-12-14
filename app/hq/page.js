"use client";

import { useEffect, useMemo, useState } from "react";
import { api, clearSession, readSession, saveSession } from "@/lib/api";
import { ABOUT_QUESTIONS, INFORMANT_QUESTIONS, TEAM_GIFT_KEY, answeredIntel } from "@/lib/questions";
import { Button, Card, ErrorNote, Masthead, Postmark, Shell } from "@/components/ui";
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

      <PrintCards people={people} settings={data.settings || {}} />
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
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="font-type text-[11px] uppercase tracking-[0.15em] text-ink-soft">
          <tr className="border-b border-ink/15">
            <th className="py-2 pr-3">Agent</th>
            <th className="py-2 pr-3">Code</th>
            <th className="py-2 pr-3">Gift tag</th>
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
                <td className="py-2.5 pr-3 font-type tracking-wider text-ink-soft">{p.gift_tag || "—"}</td>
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

  const forName = data.settings?.team_gift_for;
  const ideas = people.filter((p) => String(p.about?.[TEAM_GIFT_KEY] || "").trim());

  return (
    <div className="grid gap-3">
      {forName ? (
        <Card airmail>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-2xl font-bold">Gift ideas for {forName}</h2>
            <span className="text-xs text-ink-soft">
              {ideas.length} of {people.length} agents suggested one
            </span>
          </div>
          {ideas.length === 0 ? <p className="mt-2 text-sm italic text-ink-soft">None yet.</p> : null}
          <ul className="mt-3 grid gap-2">
            {ideas.map((p) => (
              <li key={p.id} className="rounded-md bg-ink/[0.03] px-3 py-2 text-sm">
                <span className="whitespace-pre-wrap">{p.about[TEAM_GIFT_KEY]}</span>
                <span className="ml-2 font-type text-[11px] uppercase tracking-[0.15em] text-ink-soft">from {p.name}</span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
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
                      {answeredIntel(r.answers).map((q) => (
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
    ["intake_deadline", "Intake closes", "e.g. Tuesday 15 Dec, 12 PM"],
    ["mystery_night", "Mystery Night", "e.g. Thu 24 Dec, 6 PM, Collab space"],
    ["team_gift_for", "Team gift for", "Name of someone not playing. Leave blank to hide"],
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

// Printable code cards: A6 postcards, four to an A4 landscape sheet, black ink only.
function PrintCards({ people, settings }) {
  const host = typeof window !== "undefined" ? window.location.host : "";
  const pages = [];
  for (let i = 0; i < people.length; i += 4) pages.push(people.slice(i, i + 4));
  return (
    <div className="hidden text-black print:block">
      <style>{"@page { size: A4 landscape; margin: 6mm; }"}</style>
      {pages.map((page, i) => (
        <div
          key={i}
          className="grid grid-cols-[140mm_140mm] grid-rows-[96mm_96mm] gap-[4mm]"
          style={{ breakAfter: i < pages.length - 1 ? "page" : "auto" }}
        >
          {page.map((p) => (
            <CodeCard key={p.id} agent={p} host={host} deadline={settings.intake_deadline} />
          ))}
        </div>
      ))}
    </div>
  );
}

function CodeCard({ agent, host, deadline }) {
  return (
    <div
      className="relative overflow-hidden border border-black bg-white"
      style={{
        background: "repeating-linear-gradient(135deg, #000 0 2mm, #fff 2mm 5mm)",
        printColorAdjust: "exact",
        WebkitPrintColorAdjust: "exact",
      }}
    >
      <div className="absolute inset-[2.5mm] grid grid-cols-2 bg-white p-[5mm]">
        {/* Message side */}
        <div className="flex flex-col pr-[5mm]">
          <p className="font-type text-[7pt] uppercase tracking-[0.3em]">Eyes only · Classified</p>
          <h2 className="mt-[2mm] font-display text-[21pt] font-black uppercase leading-[0.9]">
            Operation
            <br />
            North Pole
          </h2>
          <p className="mt-[3mm] font-hand text-[13pt] leading-[1.15]">
            You've been recruited by the North Pole Post Office. Your cover: postal elf. Your mission starts now.
          </p>
          <div className="mt-auto">
            <p className="font-type text-[7pt] uppercase tracking-[0.25em]">Your secret code</p>
            <p className="mt-[1mm] whitespace-nowrap border-2 border-dashed border-black px-[2mm] py-[2mm] text-center font-type text-[19pt] tracking-[0.12em]">
              {agent.code}
            </p>
          </div>
        </div>

        {/* Address side */}
        <div className="relative flex flex-col border-l border-black pl-[5mm]">
          <div className="flex items-start justify-between">
            <p className="border border-black px-[1.5mm] py-[0.8mm] font-type text-[6.5pt] uppercase leading-[1.3] tracking-[0.2em]">
              Priority
              <br />
              Par avion
            </p>
            <CardStamp />
          </div>
          <Postmark color="#000" size={60} waves className="absolute right-[10mm] top-[5mm]" />

          <div className="mt-auto">
            <p className="font-type text-[7pt] uppercase tracking-[0.25em]">To</p>
            <p className="border-b border-black pb-[1mm] font-hand text-[17pt] leading-none">Agent {agent.name}</p>
            <p className="mt-[2.5mm] border-b border-black pb-[1mm] font-hand text-[13pt] leading-none">c/o The Sorting Office</p>
            <p className="mt-[2.5mm] border-b border-black pb-[1mm] font-type text-[10pt] leading-none tracking-[0.3em]">HOH OHO</p>
          </div>

          <div className="mt-[4mm] font-type text-[7.5pt] leading-[1.45]">
            <p>
              Check in at <span className="font-bold">{host}</span>
            </p>
            {deadline ? <p>Report to HQ by {deadline}</p> : null}
            <p>Keep this card secret. Your code also claims your gift.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

// A line-drawn stamp with a perforated edge, for black-ink printing.
function CardStamp() {
  return (
    <svg viewBox="0 0 60 72" style={{ width: "18mm", height: "21.6mm" }} aria-hidden>
      <rect x="3" y="3" width="54" height="66" fill="#fff" stroke="#000" strokeWidth="2.6" strokeDasharray="0 4.4" strokeLinecap="round" />
      <rect x="7.5" y="7.5" width="45" height="57" fill="none" stroke="#000" strokeWidth="1" />
      <path d="M30 15 L40 29 H35.5 L44 42 H37 L46 55 H14 L23 42 H16 L24.5 29 H20 Z" fill="none" stroke="#000" strokeWidth="1.2" strokeLinejoin="round" />
      <rect x="27" y="55" width="6" height="5" fill="#000" />
      <path d="M30 10.5 l1.2 2.4 2.6 .4 -1.9 1.8 .5 2.6 -2.4 -1.3 -2.4 1.3 .5 -2.6 -1.9 -1.8 2.6 -.4z" fill="#000" />
      <text x="11" y="15" fontFamily="Special Elite, monospace" fontSize="6">NP</text>
      <text x="49" y="62" textAnchor="end" fontFamily="Special Elite, monospace" fontSize="7">11</text>
    </svg>
  );
}

function downloadCsv(data) {
  const people = data.participants || [];
  const reports = data.reports || [];
  const head = [
    "Name",
    "Team",
    "Code",
    "Gift tag",
    "Status",
    ...ABOUT_QUESTIONS.map((q) => q.label),
    ...[1, 2, 3].flatMap((i) => [`Wish ${i} item`, `Wish ${i} hint`, `Wish ${i} link`]),
    ...[1, 2].flatMap((i) => [`Intel ${i} from`, ...INFORMANT_QUESTIONS.map((q) => `Intel ${i}: ${q.label}`)]),
    "Team gift idea",
  ];
  const rows = people.map((p) => {
    const intel = reports.filter((r) => r.target === p.name && Object.values(r.answers || {}).some((v) => String(v).trim()));
    const wish = (i) => (p.wishes || []).find((w) => w.idx === i) || {};
    return [
      p.name,
      p.team,
      p.code,
      p.gift_tag || "",
      statusOf(p),
      ...ABOUT_QUESTIONS.map((q) => p.about?.[q.key] || ""),
      ...[1, 2, 3].flatMap((i) => [wish(i).item || "", wish(i).hint || "", wish(i).link || ""]),
      ...[0, 1].flatMap((i) => [intel[i]?.informant || "", ...INFORMANT_QUESTIONS.map((q) => intel[i]?.answers?.[q.key] || "")]),
      p.about?.[TEAM_GIFT_KEY] || "",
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
