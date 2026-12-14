"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api, clearSession, readSession } from "@/lib/api";
import { ABOUT_QUESTIONS, INFORMANT_MIN, INFORMANT_QUESTIONS, TEAM_GIFT_KEY, WISH_SLOTS, answeredIntel } from "@/lib/questions";
import { AutoTextarea, Button, Card, ErrorNote, Field, Masthead, Postmark, Shell, Stamp } from "@/components/ui";
import { WaxSeal } from "@/components/art";
import { play } from "@/lib/sound";
import Hub from "@/components/Hub";

const STEPS = ["Briefing", "Your file", "Informant report", "Wishlist", "Review"];
const OPTIONAL_ABOUT = ["running_joke"];

const emptyWishes = () => WISH_SLOTS.map((idx) => ({ idx, item: "", hint: "", link: "" }));

export default function Mission() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [step, setStep] = useState(0);
  const [about, setAbout] = useState({});
  const [reports, setReports] = useState({});
  const [wishes, setWishes] = useState(emptyWishes());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [savedAt, setSavedAt] = useState(null);
  const [mailing, setMailing] = useState(false);

  const hydrate = useCallback((d) => {
    setData(d);
    setAbout(d.about || {});
    const r = {};
    (d.targets || []).forEach((t) => (r[t.slot] = t.answers || {}));
    setReports(r);
    const w = emptyWishes();
    (d.wishes || []).forEach((x) => {
      const i = w.findIndex((y) => y.idx === x.idx);
      if (i >= 0) w[i] = { ...w[i], ...x };
    });
    setWishes(w);
  }, []);

  useEffect(() => {
    const c = readSession("agent");
    if (!c) {
      router.replace("/");
      return;
    }
    setCode(c);
    api
      .agentGet(c)
      .then(hydrate)
      .catch((e) => setLoadError(e.message));
  }, [router, hydrate]);

  const informantOptional = data?.agent?.informant_optional;
  const targets = data?.targets || [];

  const stepErrors = useMemo(() => {
    const missingAbout = ABOUT_QUESTIONS.filter((q) => !OPTIONAL_ABOUT.includes(q.key) && !String(about[q.key] || "").trim());
    const missingInformant = informantOptional
      ? []
      : targets.filter((t) => answeredIntel(reports[t.slot]).length < INFORMANT_MIN).map((t) => t.name);
    const missingWishes = wishes.filter((w) => !w.item.trim() || !w.hint.trim()).map((w) => `Wish ${w.idx}`);
    return {
      1: missingAbout.length ? "Fill in every question on this page. The running joke is optional." : "",
      2: missingInformant.length ? `Answer at least ${INFORMANT_MIN} questions for each teammate. Still short: ${missingInformant.join(", ")}.` : "",
      3: missingWishes.length ? `Each wish needs the item and a vague hint. Still missing: ${missingWishes.join(", ")}.` : "",
    };
  }, [about, reports, wishes, targets, informantOptional]);

  async function save(submit = false) {
    setSaving(true);
    setError("");
    try {
      const d = await api.agentSave(
        code,
        about,
        targets.map((t) => ({ slot: t.slot, answers: reports[t.slot] || {} })),
        wishes,
        submit
      );
      hydrate(d);
      setSavedAt(new Date());
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function next() {
    if (stepErrors[step]) return play("nope"), setError(stepErrors[step]);
    if (step >= 1) {
      const ok = await save(false);
      if (!ok) return;
    }
    if (step === 3 && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setError("");
      setMailing(true);
      return;
    }
    setError("");
    play(step === 0 ? "accept" : step === 1 ? "telegraph" : "page");
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function back() {
    play("page");
    setError("");
    setStep((s) => Math.max(s - 1, 0));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function submit() {
    const firstBad = [1, 2, 3].find((s) => stepErrors[s]);
    if (firstBad) {
      setStep(firstBad);
      play("nope");
      return setError(stepErrors[firstBad]);
    }
    const ok = await save(true);
    if (ok) {
      play("stamp");
      setEditing(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function signOut() {
    clearSession("agent");
    router.replace("/");
  }

  if (loadError) {
    return (
      <Shell>
        <Masthead />
        <Card>
          <ErrorNote>{loadError}</ErrorNote>
          <Button variant="ghost" className="mt-4" onClick={signOut}>
            Try a different code
          </Button>
        </Card>
      </Shell>
    );
  }

  if (!data) {
    return (
      <Shell>
        <Masthead />
        <p className="text-center font-type text-sky-ink">Retrieving your file…</p>
      </Shell>
    );
  }

  const s = data.settings || {};
  const filed = data.submitted_at && !editing;
  const intakeOpen = s.intake_open !== "false";

  if (s.phase && s.phase !== "intake") {
    return (
      <Shell>
        <Masthead kicker={`Agent ${data.agent.name}`} title="Operation North Pole" />
        <Hub code={code} onSignOut={signOut} />
      </Shell>
    );
  }

  return (
    <Shell>
      <Masthead kicker={`Agent ${data.agent.name}`} title="Operation North Pole" />

      {filed ? (
        <Filed data={data} intakeOpen={intakeOpen} onEdit={() => (setEditing(true), setStep(1))} />
      ) : (
        <>
          <Progress step={step} />

          {step === 0 && <Briefing data={data} />}

          {step === 1 && (
            <Card airmail>
              <IdCard agent={data.agent} />
              <StepHead n="01" title="Your file" sub="HQ turns these into clues for whoever's gifting you. Keep it light and true." />
              <div className="mt-6 grid gap-6">
                {ABOUT_QUESTIONS.map((q) => (
                  <Field key={q.key} label={`${q.label}${OPTIONAL_ABOUT.includes(q.key) ? " (optional)" : ""}`} help={q.help}>
                    <AutoTextarea
                      value={about[q.key] || ""}
                      placeholder={q.placeholder}
                      maxLength={240}
                      onChange={(v) => setAbout((a) => ({ ...a, [q.key]: v }))}
                    />
                  </Field>
                ))}
              </div>
            </Card>
          )}

          {step === 2 && (
            <div className="grid gap-5">
              <Card>
                <StepHead
                  n="02"
                  title="Informant report"
                  sub={
                    informantOptional
                      ? "You've been assigned two teammates to report on. This part is optional for you, but HQ would love your intel."
                      : `You've been assigned two teammates to report on. Pick at least ${INFORMANT_MIN} questions you can answer for each. They'll never know it was you.`
                  }
                />
                <p className="mt-4 rounded-md bg-pine/5 px-3 py-2 text-xs text-ink-soft">
                  Ground rules: things anyone could notice around the studio. Nothing about hometowns, health, diet or anything you
                  wouldn't say to their face.
                </p>
              </Card>
              {targets.length === 0 ? (
                <Card>
                  <p className="text-sm text-ink-soft">HQ hasn't assigned your targets yet. Skip ahead and check back later.</p>
                </Card>
              ) : (
                targets.map((t) => (
                  <Card key={t.slot} tone="telegram">
                    <div className="-mx-5 -mt-6 mb-4 flex items-center justify-between gap-3 border-b-2 border-ink/70 px-5 py-2 font-type text-[11px] uppercase tracking-[0.3em] text-ink sm:-mx-7 sm:px-7">
                      <span>North Pole Telegraph</span>
                      <span>No. {String(t.slot).padStart(3, "0")}</span>
                    </div>
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="font-type text-xs uppercase tracking-[0.25em] text-ink-soft">To: HQ · Re: target {t.slot} of 2</p>
                      <span className="stamp text-[10px]">Classified</span>
                    </div>
                    <h3 className="mt-1 font-display text-3xl font-bold text-ink">{t.name}</h3>
                    <IntelPicker
                      name={t.name}
                      answers={reports[t.slot] || {}}
                      update={(fn) => setReports((r) => ({ ...r, [t.slot]: fn(r[t.slot] || {}) }))}
                    />
                    <p className="mt-5 text-right font-type text-xs tracking-[0.3em] text-ink-soft">STOP. ENDS. STOP.</p>
                  </Card>
                ))
              )}
              {s.team_gift_for ? (
                <Card airmail>
                  <p className="font-type text-xs uppercase tracking-[0.25em] text-ink-soft">One more · optional</p>
                  <h3 className="mt-1 font-display text-3xl font-bold text-ink">A gift from all of us, for {s.team_gift_for}</h3>
                  <p className="mt-2 text-sm text-ink-soft">
                    {s.team_gift_for} isn't playing as an agent, but the studio is getting one gift for him on behalf of everyone as a Santa
                    for him. Suggest an idea within{" "}
                    {s.budget || "the budget"}, and HQ will pick one.
                  </p>
                  <div className="mt-5">
                    <Field label="Your gift idea">
                      <AutoTextarea
                        value={about[TEAM_GIFT_KEY] || ""}
                        placeholder="What it is, and a link if you have one"
                        maxLength={240}
                        onChange={(v) => setAbout((a) => ({ ...a, [TEAM_GIFT_KEY]: v }))}
                      />
                    </Field>
                  </div>
                </Card>
              ) : null}
            </div>
          )}

          {step === 3 && (
            <div className="grid gap-6">
              <Card>
                <StepHead
                  n="03"
                  title="Your wishlist"
                  sub={`Three postcards to Santa, one wish on each, each within ${s.budget || "the budget"}. Your Santa only sees the vague hints at first and has to earn the rest.`}
                />
              </Card>
              {wishes.map((w, i) => (
                <WishPostcard
                  key={w.idx}
                  wish={w}
                  i={i}
                  agent={data.agent}
                  onChange={(k, v) => setWishes((ws) => ws.map((x, j) => (j === i ? { ...x, [k]: v } : x)))}
                />
              ))}
            </div>
          )}

          {mailing ? (
            <SendToSanta
              wishes={wishes}
              onDone={() => {
                setMailing(false);
                setStep(4);
                window.scrollTo({ top: 0 });
              }}
            />
          ) : null}

          {step === 4 && (
            <Review about={about} reports={reports} targets={targets} wishes={wishes} teamGiftFor={s.team_gift_for} onJump={(n) => setStep(n)} />
          )}

          <ErrorNote>{error}</ErrorNote>

          <div className="sticky bottom-3 z-20 mt-6 flex items-center gap-3 rounded-lg bg-night/85 p-2 shadow-lg backdrop-blur">
            {step > 0 ? (
              <Button variant="light" onClick={back} disabled={saving}>
                Back
              </Button>
            ) : null}
            {step < 4 ? (
              <Button className="flex-1" onClick={next} disabled={saving || !intakeOpen}>
                {saving ? "Saving…" : step === 0 ? "Accept the mission" : step === 3 ? "Seal and send to Santa" : "Save and continue"}
              </Button>
            ) : (
              <Button className="flex-1" onClick={submit} disabled={saving || !intakeOpen}>
                {saving ? "Posting…" : "Post my report to HQ"}
              </Button>
            )}
          </div>
          {savedAt && step > 0 ? (
            <p className="mt-2 text-center text-xs text-sky-ink">
              Draft saved {savedAt.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
            </p>
          ) : null}
          {!intakeOpen ? <p className="mt-2 text-center text-sm font-semibold text-sky-ink">Intake is closed. HQ can reopen it if needed.</p> : null}
        </>
      )}

      <div className="mt-10 text-center">
        <button onClick={signOut} className="text-xs text-sky-ink underline underline-offset-4 hover:opacity-80">
          Not {data.agent.name}? Sign out
        </button>
      </div>
    </Shell>
  );
}

function Progress({ step }) {
  return (
    <div className="mb-5">
      <div className="flex gap-1.5">
        {STEPS.map((label, i) => (
          <div key={label} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-sky-accent" : "bg-sky-ink/20"}`} />
        ))}
      </div>
      <p className="mt-2 text-center font-type text-xs uppercase tracking-[0.25em] text-sky-ink">
        Step {step + 1} of {STEPS.length} · {STEPS[step]}
      </p>
    </div>
  );
}

function StepHead({ n, title, sub }) {
  return (
    <div>
      <p className="font-type text-xs uppercase tracking-[0.25em] text-berry">Section {n}</p>
      <h2 className="mt-1 font-display text-3xl font-bold text-ink">{title}</h2>
      {sub ? <p className="mt-2 text-sm text-ink-soft">{sub}</p> : null}
    </div>
  );
}

function Briefing({ data }) {
  const s = data.settings || {};
  return (
    <Card airmail>
      <div className="absolute right-4 top-5">
        <span className="stamp text-xs">Eyes only</span>
      </div>
      <p className="font-type text-xs uppercase tracking-[0.25em] text-ink-soft">Briefing</p>
      <h2 className="mt-2 font-display text-3xl font-bold leading-tight text-ink">
        Welcome, Agent {data.agent.name}.
      </h2>
      <div className="mt-4 space-y-3 text-[15px] leading-relaxed text-ink">
        <p>This year, everyone is a Santa and everyone is an informant.</p>
        <p>
          The clues your Santa gets come from what the team quietly notices about you, so this intake has three short parts:
        </p>
        <ol className="list-decimal space-y-1 pl-5">
          <li>
            <strong>Your file:</strong> a few things about you around the office.
          </li>
          <li>
            <strong>Informant report:</strong> what you've noticed about two teammates HQ assigns you.
          </li>
          <li>
            <strong>Wishlist:</strong> three things you'd love, each with a vague hint.
          </li>
        </ol>
        <p className="text-ink-soft">It takes about 10 minutes. Your answers save as you go, and you can edit them until intake closes.</p>
      </div>
      <dl className="mt-6 grid grid-cols-1 gap-3 border-t border-dashed border-ink/20 pt-4 text-sm sm:grid-cols-3">
        <Fact k="Intake closes" v={s.intake_deadline} />
        <Fact k="Gift budget" v={s.budget ? `Up to ${s.budget}` : "TBC"} />
        <Fact k="Mystery Night" v={s.mystery_night} />
      </dl>
    </Card>
  );
}

function Fact({ k, v }) {
  return (
    <div>
      <dt className="font-type text-[11px] uppercase tracking-[0.2em] text-ink-soft">{k}</dt>
      <dd className="mt-0.5 font-medium text-ink">{v || "TBC"}</dd>
    </div>
  );
}

function Review({ about, reports, targets, wishes, teamGiftFor, onJump }) {
  const Row = ({ q, a }) => (
    <div className="border-b border-dashed border-ink/15 py-2.5 last:border-0">
      <p className="font-type text-[12px] text-ink-soft">{q}</p>
      <p className={`mt-0.5 text-[15px] ${a ? "text-ink" : "italic text-ink-soft/70"}`}>{a || "Left blank"}</p>
    </div>
  );
  const Edit = ({ n }) => (
    <button onClick={() => onJump(n)} className="text-xs font-semibold text-berry underline underline-offset-4">
      Edit
    </button>
  );
  return (
    <div className="grid gap-5">
      <Card>
        <StepHead n="04" title="Review your report" sub="One last look before it goes to HQ. You can still edit it until intake closes." />
      </Card>
      <Card>
        <div className="flex items-baseline justify-between">
          <h3 className="font-display text-xl font-bold">Your file</h3>
          <Edit n={1} />
        </div>
        {ABOUT_QUESTIONS.map((q) => (
          <Row key={q.key} q={q.label} a={about[q.key]} />
        ))}
      </Card>
      {targets.map((t) => (
        <Card key={t.slot}>
          <div className="flex items-baseline justify-between">
            <h3 className="font-display text-xl font-bold">Intel on {t.name}</h3>
            <Edit n={2} />
          </div>
          {answeredIntel(reports[t.slot]).length === 0 ? <Row q="No answers yet" a="" /> : null}
          {answeredIntel(reports[t.slot]).map((q) => (
            <Row key={q.key} q={q.label} a={reports[t.slot]?.[q.key]} />
          ))}
        </Card>
      ))}
      {teamGiftFor ? (
        <Card>
          <div className="flex items-baseline justify-between">
            <h3 className="font-display text-xl font-bold">Gift idea for {teamGiftFor}</h3>
            <Edit n={2} />
          </div>
          <Row q="Your suggestion (optional)" a={about[TEAM_GIFT_KEY]} />
        </Card>
      ) : null}
      <Card airmail>
        <div className="flex items-baseline justify-between">
          <h3 className="font-display text-xl font-bold">Postcards to Santa</h3>
          <Edit n={3} />
        </div>
        {wishes.map((w) => (
          <Row key={w.idx} q={`Wish ${w.idx} · hint: ${w.hint || "—"}`} a={w.item} />
        ))}
      </Card>
    </div>
  );
}

function Filed({ data, intakeOpen, onEdit }) {
  const s = data.settings || {};
  const when = new Date(data.submitted_at);
  return (
    <Card airmail className="text-center">
      <div className="relative flex items-center justify-center py-4">
        <Postmark date={when} size={84} className="absolute left-1/2 top-1/2 -translate-x-[70%] -translate-y-1/2 opacity-60" label="DELIVERED TO HQ · NORTH POLE ·" />
        <span className="stamp stamp-in relative text-3xl">Posted</span>
      </div>
      <h2 className="mt-4 font-display text-3xl font-bold text-ink">Report received, Agent {data.agent.name}.</h2>
      <p className="mx-auto mt-3 max-w-sm text-[15px] text-ink-soft">
        HQ has your file, your intel and your postcard to Santa. Act natural. Say nothing. Your dossier arrives by return post at the draw.
      </p>
      <p className="mt-4 font-type text-xs uppercase tracking-[0.2em] text-ink-soft">
        Filed {when.toLocaleDateString([], { day: "numeric", month: "short" })} at{" "}
        {when.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
      </p>
      <div className="mt-6 grid gap-2 border-t border-dashed border-ink/20 pt-5 text-sm">
        <p>
          <span className="text-ink-soft">Next up:</span> <strong>the dossier draw</strong>
        </p>
        <p>
          <span className="text-ink-soft">Mystery Night:</span> <strong>{s.mystery_night || "TBC"}</strong>
        </p>
      </div>
      {intakeOpen ? (
        <Button variant="ghost" className="mt-6" onClick={onEdit}>
          Edit my answers
        </Button>
      ) : null}
    </Card>
  );
}

function IdCard({ agent }) {
  return (
    <div className="-mx-5 -mt-6 mb-6 flex items-center gap-4 border-b-2 border-dashed border-ink/20 bg-pine px-5 py-4 text-snow sm:-mx-7 sm:px-7">
      <div className="relative flex h-16 w-14 shrink-0 items-end justify-center overflow-hidden rounded-sm bg-paper">
        <svg viewBox="0 0 56 64" className="h-full w-full" aria-hidden>
          <path d="M8 22 L28 2 L40 18 Z" fill="#b4232f" />
          <circle cx="40" cy="18" r="4" fill="#fffdf8" />
          <rect x="10" y="20" width="36" height="6" rx="3" fill="#fffdf8" />
          <circle cx="28" cy="36" r="11" fill="#5c5045" opacity="0.35" />
          <path d="M6 64 Q28 40 50 64 Z" fill="#5c5045" opacity="0.35" />
        </svg>
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-type text-[10px] uppercase tracking-[0.3em] text-gold">Staff ID · North Pole Post Office</p>
        <p className="mt-1 break-words font-display text-2xl font-bold leading-tight">Agent {agent.name}</p>
        <p className="font-type text-[11px] uppercase tracking-[0.2em] text-snow/85">
          {agent.team || "Studio"} · Cover: postal elf
        </p>
      </div>
      <Stamp edge="#f7f0e1" bg="#b4232f" rotate={6} className="hidden h-14 w-11 shrink-0 text-snow md:inline-block">
        <span className="flex h-full items-center justify-center text-lg" aria-hidden>
          ✉
        </span>
      </Stamp>
    </div>
  );
}

const POSTCARD_STAMPS = [
  { bg: "#2c5338", edge: "#f7f0e1", icon: "M20 4 L32 26 L26 26 L34 40 L6 40 L14 26 L8 26 Z M18 40 h4 v5 h-4 Z", label: "Pine" },
  { bg: "#b4232f", edge: "#f7f0e1", icon: "M13 5 h14 v18 q9 3 9 12 q0 10 -12 10 h-6 q-5 0 -5 -6 Z", label: "Stocking" },
  { bg: "#4f7ea3", edge: "#f7f0e1", icon: "M20 9 a15 15 0 1 0 0.1 0 Z M17 5 h6 v5 h-6 Z", label: "Bauble" },
];

// One wish, one postcard: address and stamp on top, the message below.
function WishPostcard({ wish: w, i, agent, onChange }) {
  const st = POSTCARD_STAMPS[i % POSTCARD_STAMPS.length];
  return (
    <section className={`airmail ${i === 1 ? "blue" : ""}`} aria-label={`Postcard ${w.idx} of 3`}>
      <div className="paper rounded-sm">
        <div className="flex items-start justify-between gap-4 border-b-2 border-dashed border-ink/20 px-5 py-4 sm:px-7">
          <div>
            <p className="font-type text-[10px] uppercase tracking-[0.3em] text-ink-soft">Postcard {w.idx} of 3</p>
            <p className="mt-1 font-hand text-3xl font-bold leading-none text-berry">Dear Santa,</p>
            <p className="mt-2 font-hand text-lg leading-6 text-ink">
              To: Santa Claus, The Workshop,
              <br />
              North Pole <span className="font-type text-xs tracking-[0.2em]">HOH OHO</span>
            </p>
          </div>
          <div className="relative shrink-0">
            <Postmark size={50} className="pointer-events-none absolute -left-9 -top-3 z-10" />
            <Stamp edge={st.edge} bg={st.bg} rotate={i % 2 ? -3 : 3} value={`No.${w.idx}`} className="h-[72px] w-[58px] text-snow">
              <svg viewBox="0 0 40 50" className="h-full w-full p-2.5" aria-hidden>
                <path d={st.icon} fill="#f7f0e1" />
              </svg>
            </Stamp>
          </div>
        </div>
        <div className="grid gap-5 px-5 py-5 sm:px-7">
          <Field label="All I want is (the exact item)">
            <AutoTextarea value={w.item} placeholder="e.g. A ceramic mug warmer, matte white" maxLength={200} onChange={(v) => onChange("item", v)} />
          </Field>
          <Field label="A vague hint for my Santa" help="Something that points at it without giving it away.">
            <AutoTextarea value={w.hint} placeholder="e.g. Something for slow Sunday mornings" maxLength={160} onChange={(v) => onChange("hint", v)} />
          </Field>
          <Field label="Link (optional)">
            <input className="field" type="url" inputMode="url" value={w.link} placeholder="https://" onChange={(e) => onChange("link", e.target.value)} />
          </Field>
          <p className="text-right font-hand text-2xl font-bold text-ink">Love, Agent {agent.name}</p>
        </div>
      </div>
    </section>
  );
}

// The three postcards drop into an envelope, it seals, and off it goes to Santa.
function SendToSanta({ wishes, onDone }) {
  const [stage, setStage] = useState(0);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const steps = [
      [1, 250], // cards drop in
      [2, 1350], // flap closes
      [3, 1900], // wax seal
      [4, 2400], // postmark
      [5, 3100], // fly away
    ];
    const SOUNDS = { 1: "shuffle", 2: "flap", 3: "wax", 4: "postmark", 5: "whoosh" };
    const timers = steps.map(([n, t]) =>
      setTimeout(() => {
        setStage(n);
        play(SOUNDS[n]);
      }, t)
    );
    timers.push(setTimeout(() => done.current(), 3900));
    return () => timers.forEach(clearTimeout);
  }, []);

  return (
    <div className="fixed inset-0 z-[65] flex items-center justify-center bg-night/55 px-6 backdrop-blur-[2px]" role="status" aria-live="polite">
      <p className="sr-only">Sealing your three postcards in an envelope and sending them to Santa.</p>
      <div
        className="relative h-[300px] w-full max-w-[320px]"
        style={{
          perspective: "900px",
          transition: "transform 800ms cubic-bezier(.5,0,.8,.4), opacity 800ms",
          transform: stage >= 5 ? "translate(45vw, -70vh) rotate(-18deg) scale(0.35)" : "none",
          opacity: stage >= 5 ? 0 : 1,
        }}
      >
        {/* envelope back */}
        <div className="absolute inset-x-0 bottom-0 h-44 rounded-sm bg-[#c9a466] shadow-[0_20px_40px_-16px_rgba(0,0,0,0.6)]" />
        {/* open flap (behind cards while open, on top once closed) */}
        <div
          className="absolute inset-x-0 h-28"
          style={{
            bottom: "11rem",
            transformOrigin: "bottom center",
            clipPath: "polygon(0 100%, 100% 100%, 50% 0)",
            background: "#c79d58",
            transform: stage >= 2 ? "rotateX(180deg)" : "none",
            transition: "transform 450ms cubic-bezier(.5,0,.3,1), z-index 0s 220ms",
            zIndex: stage >= 2 ? 30 : 1,
          }}
        />
        {/* three postcards */}
        {wishes.slice(0, 3).map((w, k) => (
          <div
            key={w.idx}
            className="paper absolute left-1/2 h-32 w-56 rounded-sm px-3 py-2"
            style={{
              zIndex: 10 + k,
              top: 0,
              transition: `transform 520ms ${k * 160}ms cubic-bezier(.3,.7,.4,1)`,
              transform:
                stage >= 1
                  ? `translate(-50%, ${150 + k * 4}px) rotate(0deg)`
                  : `translate(calc(-50% + ${(k - 1) * 36}px), ${k * 10}px) rotate(${(k - 1) * 8}deg)`,
            }}
          >
            <div className="flex justify-between">
              <span className="font-hand text-lg font-bold text-berry">Dear Santa,</span>
              <span className="postage inline-block h-8 w-6" style={{ "--edge": "#f7f0e1" }}>
                <span className="block h-full w-full" style={{ background: POSTCARD_STAMPS[k].bg }} />
              </span>
            </div>
            <p className="mt-1 line-clamp-2 font-hand text-base leading-5 text-ink">{w.item || `Wish no. ${w.idx}`}</p>
          </div>
        ))}
        {/* front pocket */}
        <div
          className="absolute inset-x-0 bottom-0 z-20 h-44"
          style={{ clipPath: "polygon(0 0, 50% 55%, 100% 0, 100% 100%, 0 100%)", background: "#d9b77a" }}
        />
        <div
          className="absolute inset-x-0 bottom-0 z-20 h-2"
          style={{ background: "repeating-linear-gradient(-45deg,#b4232f 0 10px,#f7f0e1 10px 16px,#2c5338 16px 26px,#f7f0e1 26px 32px)" }}
        />
        <p className="absolute inset-x-0 bottom-6 z-20 text-center font-hand text-xl font-bold text-ink/80">To Santa, North Pole</p>
        {/* wax seal */}
        {stage >= 3 ? (
          <div className="stamp-in absolute left-1/2 z-40 -ml-7" style={{ bottom: "3.4rem" }}>
            <WaxSeal size={56} />
          </div>
        ) : null}
        {stage >= 4 ? (
          <div className="stamp-in absolute right-0 z-40" style={{ bottom: "1.5rem" }}>
            <Postmark size={56} label="AIR MAIL · TO SANTA ·" />
          </div>
        ) : null}
      </div>
      <p className="absolute inset-x-0 bottom-[18%] text-center font-type text-sm uppercase tracking-[0.3em] text-snow">
        {stage < 2 ? "Packing your postcards" : stage < 5 ? "Sealed for the North Pole" : "Sent to Santa"}
      </p>
    </div>
  );
}

// The informant pool: tap the questions you can answer, then answer them.
// A picked question is a key in the answers, even while its answer is empty.
function IntelPicker({ name, answers, update }) {
  const picked = INFORMANT_QUESTIONS.filter((q) => q.key in answers);
  const done = answeredIntel(answers).length;
  const toggle = (key) => {
    play("page");
    update((prev) => {
      const next = { ...prev };
      if (key in next) delete next[key];
      else next[key] = "";
      return next;
    });
  };
  return (
    <div className="mt-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-type text-xs uppercase tracking-[0.2em] text-ink-soft" id={`pool-${name}`}>
          Pick what you know about {name}
        </p>
        <p className={`font-type text-xs ${done >= INFORMANT_MIN ? "text-pine" : "text-berry-deep"}`} aria-live="polite">
          {done} of {INFORMANT_MIN} answered{done >= INFORMANT_MIN ? " · add more if you like" : ""}
        </p>
      </div>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-labelledby={`pool-${name}`}>
        {INFORMANT_QUESTIONS.map((q) => {
          const on = q.key in answers;
          return (
            <button
              key={q.key}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(q.key)}
              className={`rounded-full border px-3 py-1.5 text-left text-[13px] leading-snug transition ${
                on ? "border-ink bg-ink text-snow" : "border-ink/25 bg-white/60 text-ink hover:border-ink/60"
              }`}
            >
              <span aria-hidden className="mr-1 font-type">{on ? "✓" : "+"}</span>
              {q.label}
            </button>
          );
        })}
      </div>
      {picked.length ? (
        <div className="mt-6 grid gap-6">
          {picked.map((q) => (
            <Field key={q.key} label={q.label}>
              <AutoTextarea
                value={answers[q.key] || ""}
                placeholder={q.placeholder}
                maxLength={240}
                onChange={(v) => update((prev) => ({ ...prev, [q.key]: v }))}
              />
            </Field>
          ))}
        </div>
      ) : (
        <p className="mt-5 text-sm italic text-ink-soft">Tap a question above to answer it.</p>
      )}
    </div>
  );
}
