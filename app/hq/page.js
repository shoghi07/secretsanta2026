"use client";

import { useEffect, useMemo, useState } from "react";
import { api, clearSession, readSession, saveSession } from "@/lib/api";
import { ABOUT_QUESTIONS, INFORMANT_QUESTIONS, TEAM_GIFT_KEY, answeredIntel } from "@/lib/questions";
import { Button, Card, ErrorNote, Masthead, Postmark, Shell } from "@/components/ui";
import { Dossiers, Game } from "@/components/HqGame";
import { Badges } from "@/components/HqBadges";

const TABS = ["Agents", "Responses", "Informants", "Dossiers", "Game", "Badges", "Settings"];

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
  const [labels, setLabels] = useState(false);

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
  if (labels) return <LabelSheet people={people} settings={data.settings || {}} onBack={() => setLabels(false)} />;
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

        {tab === "Agents" && <Agents people={people} onLabels={() => setLabels(true)} />}
        {tab === "Responses" && <Responses data={data} />}
        {tab === "Informants" && (
          <Informants people={people} reports={data.reports || []} busy={busy} onShuffle={() => run(() => api.hqAssignTargets(pin))} />
        )}
        {tab === "Dossiers" && (
          <Dossiers overview={data} game={game} busy={busy} onSave={(name, d) => run(() => api.hqSaveDossier(pin, name, d), "game")} />
        )}
        {tab === "Game" && <Game settings={data.settings || {}} game={game} busy={busy} act={gameAct} />}
        {tab === "Badges" && (
          <Badges
            pin={pin}
            open={data.settings?.badges_open === "true"}
            shown={data.settings?.reveal_badges === "true"}
            busy={busy}
            onReveal={(on) => run(() => api.hqSetSetting(pin, "reveal_badges", on ? "true" : "false"))}
            onOpen={(on) => run(() => api.hqSetSetting(pin, "badges_open", on ? "true" : "false"))}
          />
        )}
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

function Agents({ people, onLabels }) {
  const [copied, setCopied] = useState("");
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return (
    <Card className="overflow-x-auto">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold">Agents and codes</h2>
          <p className="text-sm text-ink-soft">Hand each person their code in an envelope with the link {origin || "to this app"}.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="light" onClick={() => window.print()}>
            Print code cards
          </Button>
          <Button variant="dark" onClick={onLabels}>
            Gift labels
          </Button>
        </div>
      </div>
      <p className="mb-4 text-sm text-ink-soft">
        Gift labels fit on one A4 sheet. Print {people.length} copies and give everyone the whole sheet. They cut out the tag shown on their page
        and bin the rest, so nobody learns who has whom.
      </p>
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

// Gift labels: every tag on one A4 sheet, black ink only. Sorted by tag, so the order says nothing
// about who is who. Each agent gets the full sheet, which keeps the pairings secret.
// The sheet is a page of its own, shown on screen first: what you see is what prints.
function LabelSheet({ people, settings, onBack }) {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  async function print() {
    await document.fonts?.ready;
    window.print();
  }
  const tags = people.map((p) => p.gift_tag).filter(Boolean).sort();
  // Day and time only: the setting can also hold the venue, which stays off the labels.
  const when = (settings.mystery_night || "").match(/^.*?\d{1,2}([:.]\d{2})?\s*[ap]m/i)?.[0];
  return (
    <div className="min-h-dvh overflow-x-auto bg-[#d9d4c7] px-4 py-6 text-black print:min-h-0 print:overflow-visible print:bg-white print:p-0">
      <div className="no-print mx-auto mb-5 flex max-w-[210mm] flex-wrap items-center gap-3">
        <Button variant="light" onClick={onBack}>
          Back to HQ
        </Button>
        <Button variant="dark" onClick={print}>
          Print this sheet
        </Button>
        <p className="text-sm">
          Print {people.length} copies on A4, at 100% scale. Give everyone the whole sheet.
        </p>
      </div>
      {/* 10mm on every side: 2 x 94 + 2 = 190mm across, 6 x 44.5 + 5 x 2 = 277mm down. The sheet sets
          its own margins, which also leaves the browser no room for its date and web address. */}
      <style>{"@page { size: A4 portrait; margin: 0; }"}</style>
      <div className="mx-auto h-[297mm] w-[210mm] bg-white pl-[10mm] pt-[10mm] shadow-xl print:mx-0 print:h-auto print:shadow-none">
        <div className="grid grid-cols-[94mm_94mm] auto-rows-[44.5mm] gap-[2mm]">
          <div className="flex flex-col justify-center px-[4mm]">
            <p className="font-display text-[15pt] font-black leading-none">Label your gift</p>
            <ol className="mt-[2mm] list-decimal pl-[4.5mm] text-[8.5pt] leading-[1.4]">
              <li>Find the tag shown on your page, under your target's wishlist.</li>
              <li>Cut out that label and stick it on the wrapped gift.</li>
              <li>Add no names, theirs or yours.</li>
              <li>Tear up the rest of this sheet, so nobody sees which one is missing.</li>
            </ol>
          </div>
          {tags.map((tag, i) => (
            <div key={tag} className="relative overflow-hidden border border-dashed border-black">
              <div className="flex h-full flex-col justify-center pl-[5mm]">
                <p className="font-type text-[7pt] uppercase tracking-[0.2em]">North Pole Post Office</p>
                <p className="mt-[2.5mm] whitespace-nowrap font-type text-[25pt] leading-none tracking-[0.06em]">{tag}</p>
                <p className="mt-[2.5mm] font-type text-[7.5pt] leading-[1.35]">
                  Do not open before Mystery Night
                  {when ? (
                    <>
                      <br />
                      {when}
                    </>
                  ) : null}
                </p>
              </div>
              <PastedStamp i={i} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// Eleven stamp drawings, one per label. Each is centred on 30,36 in a 60 by 72 stamp.
const STAMP_ART = {
  tree: (
    <>
      <path d="M30 17 L40 31 H35.5 L44 43 H37 L45 55 H15 L23 43 H16 L24.5 31 H20 Z" />
      <path d="M27 55 v5 h6 v-5 M24 36 q6 4 12 0 M22 49 q8 5 16 0" />
    </>
  ),
  bauble: (
    <>
      <circle cx="30" cy="41" r="14" />
      <path d="M26.5 27.5 v-4 h7 v4 M30 23.5 v-2 a3 3 0 1 1 3 -3 M16.5 37 q13.5 6 27 0 M16.5 45 q13.5 6 27 0 M20 41.5 l3 3 3 -2 4 3 4 -3 3 2 3 -3" />
    </>
  ),
  cane: (
    <>
      <path d="M22 58 V28 a10 10 0 0 1 20 0 v3 h-6 v-3 a4 4 0 0 0 -8 0 v30 Z" />
      <path d="M22 52 l6 -5 M22 44 l6 -5 M22 36 l6 -5 M23 25 l6 2 M31 18 l1 6 M41 24 l-5 3" />
    </>
  ),
  star: (
    <>
      <path d="M30 17 L35 30.5 L49 31 L38 40 L42 54 L30 46 L18 54 L22 40 L11 31 L25 30.5 Z" />
      <path d="M30 17 V46 M49 31 L30 37 L11 31 M42 54 L30 37 L18 54" strokeWidth="0.7" />
    </>
  ),
  bell: (
    <>
      <path d="M15 50 q5 -4 5 -14 q0 -12 10 -13 q10 1 10 13 q0 10 5 14 Z" />
      <path d="M26.5 50 a3.5 4.5 0 0 0 7 0 M30 23 v-3 M30 20 q-9 -6 -10 0 q1 5 10 0 q9 -6 10 0 q-1 5 -10 0 M20 41 h20" />
    </>
  ),
  mitten: (
    <>
      <path d="M20 47 V29 a9 9 0 0 1 18 0 v7 q3 -7 7 -5 q3 2 0 7 l-6 9 Z" />
      <path d="M18.5 47 h22 v9 h-22 Z M23 47 v9 M27.5 47 v9 M32 47 v9 M36.5 47 v9 M29 28 v10 M24 33 h10 M25.5 29.5 l7 7 M32.5 29.5 l-7 7" />
    </>
  ),
  gift: (
    <g transform="translate(0 -3)">
      <path d="M15 36 h30 v21 h-30 Z M13 29 h34 v7 h-34 Z M27 29 v28 M33 29 v28" />
      <path d="M30 29 q-13 -3 -11 -9 q4 -5 11 9 q7 -14 11 -9 q2 6 -11 9" />
    </g>
  ),
  snowman: (
    <>
      <circle cx="30" cy="48" r="10.5" />
      <circle cx="30" cy="31" r="7" />
      <path d="M22 25 h16 M25 25 v-8 h10 v8 M30 31 l7 1.5 l-7 1 M20 45 l-7 -6 M40 45 l7 -6 M24 37 q6 3 12 0" />
      <path d="M27.5 29 h.1 M32.5 29 h.1 M30 44 h.1 M30 49 h.1 M30 54 h.1" strokeWidth="2.2" />
    </>
  ),
  candle: (
    <>
      <path d="M25 31 h10 v21 h-10 Z M30 31 v-3 M30 28 q-6 -5 0 -12 q6 7 0 12 M25 36 q3 4 5 0 q2 5 5 0" />
      <path d="M14 52 h32 q-2 6 -8 6 h-16 q-6 0 -8 -6 Z M20 20 l-3 -2 M40 20 l3 -2 M19 27 h-4 M41 27 h4" />
    </>
  ),
  flake: (
    <path d="M30 17 v38 M13.5 26.5 l33 19 M46.5 26.5 l-33 19 M25 20 l5 5 5 -5 M25 52 l5 -5 5 5 M14 33 l7 -2 -2 -7 M46 39 l-7 2 2 7 M46 33 l-7 -2 2 -7 M14 39 l7 2 -2 7" />
  ),
  stocking: (
    <>
      <path d="M23 27 h15 v17 q0 5 -5 8 l-7 4 q-8 4 -11 -2 q-2 -5 4 -8 l4 -3 Z" />
      <path d="M21 19 h19 v8 h-19 Z M38 40 q-7 1 -7 12 M16 49 q5 1 6 8 M40 19 q5 -1 3 5" />
    </>
  ),
};

// Set by hand so no two look alike: drawing, value, tilt, nudge in mm, and whether it prints reversed.
const PASTED = [
  { art: "tree", value: "11", tilt: 6, x: 0, y: -1.5 },
  { art: "bauble", value: "25", tilt: -4, x: -2, y: 2 },
  { art: "cane", value: "5", tilt: 9, x: 1, y: 1, dark: true },
  { art: "star", value: "24", tilt: -8, x: -1, y: -2 },
  { art: "bell", value: "12", tilt: 2.5, x: 1.5, y: 3 },
  { art: "mitten", value: "8", tilt: -11, x: -2.5, y: 0 },
  { art: "gift", value: "50", tilt: 5, x: 0.5, y: -3, dark: true },
  { art: "snowman", value: "3", tilt: -2, x: 1, y: 2 },
  { art: "candle", value: "20", tilt: 11, x: -1.5, y: 1 },
  { art: "flake", value: "10", tilt: -6, x: 1.5, y: -1, dark: true },
  { art: "stocking", value: "6", tilt: 3.5, x: -1, y: 2.5 },
];

// A stamp stuck on by hand, with the postmark landing where it lands.
function PastedStamp({ i }) {
  const { art, value, tilt, x, y, dark } = PASTED[i % PASTED.length];
  const ink = dark ? "#fff" : "#000";
  return (
    <div className="absolute right-[7mm] top-[10mm]" style={{ transform: `translate(${x}mm, ${y}mm)` }}>
      <svg
        viewBox="0 0 60 72"
        aria-hidden
        style={{
          width: "19mm",
          height: "22.8mm",
          transform: `rotate(${tilt}deg)`,
          printColorAdjust: "exact",
          WebkitPrintColorAdjust: "exact",
        }}
      >
        <rect x="3" y="3" width="54" height="66" fill="#fff" stroke="#000" strokeWidth="2.6" strokeDasharray="0 4.4" strokeLinecap="round" />
        <rect x="7" y="7" width="46" height="58" fill={dark ? "#000" : "#fff"} stroke="#000" strokeWidth="1" />
        <g fill="none" stroke={ink} strokeWidth="1.2" strokeLinejoin="round" strokeLinecap="round">
          {STAMP_ART[art]}
        </g>
        <g fill={ink} fontFamily="Special Elite, monospace">
          <text x="10" y="14.5" fontSize="6">
            NP
          </text>
          <text x="50" y="62.5" textAnchor="end" fontSize="7">
            {value}
          </text>
        </g>
      </svg>
      <div className="absolute left-[-13mm]" style={{ top: `${((i * 5) % 9) - 1}mm`, transform: `rotate(${((i * 7) % 24) - 12}deg)` }}>
        <Postmark color="#000" size={46} />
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
