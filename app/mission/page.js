"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api, clearSession, readSession } from "@/lib/api";
import { ABOUT_QUESTIONS, INFORMANT_QUESTIONS, WISH_SLOTS } from "@/lib/questions";
import { AutoTextarea, Button, Card, ErrorNote, Field, Masthead, Shell } from "@/components/ui";
import Hub from "@/components/Hub";

const STEPS = ["Briefing", "Your file", "Informant report", "Wishlist", "Review"];
const OPTIONAL_ABOUT = ["running_joke"];
const OPTIONAL_INFORMANT = ["light_joke"];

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
      : targets.flatMap((t) =>
          INFORMANT_QUESTIONS.filter((q) => !OPTIONAL_INFORMANT.includes(q.key) && !String(reports[t.slot]?.[q.key] || "").trim()).map(
            (q) => `${t.name}: ${q.label}`
          )
        );
    const missingWishes = wishes.filter((w) => !w.item.trim() || !w.hint.trim()).map((w) => `Wish ${w.idx}`);
    return {
      1: missingAbout.length ? "Fill in every question on this page. The running joke is optional." : "",
      2: missingInformant.length ? "Answer the first three questions for both teammates. The joke is optional." : "",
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
    if (stepErrors[step]) return setError(stepErrors[step]);
    if (step >= 1) {
      const ok = await save(false);
      if (!ok) return;
    }
    setError("");
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function back() {
    setError("");
    setStep((s) => Math.max(s - 1, 0));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function submit() {
    const firstBad = [1, 2, 3].find((s) => stepErrors[s]);
    if (firstBad) {
      setStep(firstBad);
      return setError(stepErrors[firstBad]);
    }
    const ok = await save(true);
    if (ok) {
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
        <p className="text-center font-type text-snow/70">Retrieving your file…</p>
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
            <Card>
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
                      : "You've been assigned two teammates to report on. They'll never know it was you."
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
                  <Card key={t.slot}>
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="font-type text-xs uppercase tracking-[0.25em] text-ink-soft">Target {t.slot} of 2</p>
                      <span className="stamp text-[10px]">Classified</span>
                    </div>
                    <h3 className="mt-1 font-display text-3xl font-bold text-ink">{t.name}</h3>
                    <div className="mt-5 grid gap-6">
                      {INFORMANT_QUESTIONS.map((q) => (
                        <Field key={q.key} label={`${q.label}${OPTIONAL_INFORMANT.includes(q.key) ? " (optional)" : ""}`}>
                          <AutoTextarea
                            value={reports[t.slot]?.[q.key] || ""}
                            placeholder={q.placeholder}
                            maxLength={240}
                            onChange={(v) => setReports((r) => ({ ...r, [t.slot]: { ...(r[t.slot] || {}), [q.key]: v } }))}
                          />
                        </Field>
                      ))}
                    </div>
                  </Card>
                ))
              )}
            </div>
          )}

          {step === 3 && (
            <div className="grid gap-5">
              <Card>
                <StepHead
                  n="03"
                  title="Your wishlist"
                  sub={`Three things you'd love, each within ${s.budget || "the budget"}. Your Santa starts with only the vague hints and has to earn the rest.`}
                />
              </Card>
              {wishes.map((w, i) => (
                <Card key={w.idx}>
                  <p className="font-type text-xs uppercase tracking-[0.25em] text-ink-soft">Wish {w.idx}</p>
                  <div className="mt-4 grid gap-6">
                    <Field label="The exact item">
                      <AutoTextarea
                        value={w.item}
                        placeholder="e.g. A ceramic mug warmer, matte white"
                        maxLength={200}
                        onChange={(v) => setWishes((ws) => ws.map((x, j) => (j === i ? { ...x, item: v } : x)))}
                      />
                    </Field>
                    <Field label="A vague hint for your Santa" help="Something that points at it without giving it away.">
                      <AutoTextarea
                        value={w.hint}
                        placeholder="e.g. Something for slow Sunday mornings"
                        maxLength={160}
                        onChange={(v) => setWishes((ws) => ws.map((x, j) => (j === i ? { ...x, hint: v } : x)))}
                      />
                    </Field>
                    <Field label="Link (optional)">
                      <input
                        className="field"
                        type="url"
                        inputMode="url"
                        value={w.link}
                        placeholder="https://"
                        onChange={(e) => setWishes((ws) => ws.map((x, j) => (j === i ? { ...x, link: e.target.value } : x)))}
                      />
                    </Field>
                  </div>
                </Card>
              ))}
            </div>
          )}

          {step === 4 && (
            <Review about={about} reports={reports} targets={targets} wishes={wishes} onJump={(n) => setStep(n)} />
          )}

          <ErrorNote>{error}</ErrorNote>

          <div className="sticky bottom-3 z-20 mt-6 flex items-center gap-3 rounded-lg bg-pine-deep/80 p-2 backdrop-blur">
            {step > 0 ? (
              <Button variant="light" onClick={back} disabled={saving}>
                Back
              </Button>
            ) : null}
            {step < 4 ? (
              <Button className="flex-1" onClick={next} disabled={saving || !intakeOpen}>
                {saving ? "Saving…" : step === 0 ? "Accept the mission" : "Save and continue"}
              </Button>
            ) : (
              <Button className="flex-1" onClick={submit} disabled={saving || !intakeOpen}>
                {saving ? "Filing…" : "File my report"}
              </Button>
            )}
          </div>
          {savedAt && step > 0 ? (
            <p className="mt-2 text-center text-xs text-snow/50">
              Draft saved {savedAt.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
            </p>
          ) : null}
          {!intakeOpen ? <p className="mt-2 text-center text-sm text-gold">Intake is closed. HQ can reopen it if needed.</p> : null}
        </>
      )}

      <div className="mt-10 text-center">
        <button onClick={signOut} className="text-xs text-snow/50 underline underline-offset-4 hover:text-snow">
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
          <div key={label} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-gold" : "bg-snow/15"}`} />
        ))}
      </div>
      <p className="mt-2 text-center font-type text-xs uppercase tracking-[0.25em] text-snow/70">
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
    <Card>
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

function Review({ about, reports, targets, wishes, onJump }) {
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
          {INFORMANT_QUESTIONS.map((q) => (
            <Row key={q.key} q={q.label} a={reports[t.slot]?.[q.key]} />
          ))}
        </Card>
      ))}
      <Card>
        <div className="flex items-baseline justify-between">
          <h3 className="font-display text-xl font-bold">Wishlist</h3>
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
    <Card className="text-center">
      <div className="py-4">
        <span className="stamp stamp-in text-3xl">Filed</span>
      </div>
      <h2 className="mt-4 font-display text-3xl font-bold text-ink">Report received, Agent {data.agent.name}.</h2>
      <p className="mx-auto mt-3 max-w-sm text-[15px] text-ink-soft">
        HQ has your file, your intel and your wishlist. Act natural. Say nothing. Your dossier arrives at the draw.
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
