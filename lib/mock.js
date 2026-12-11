// In-memory stand-in for the database, used only when NEXT_PUBLIC_MOCK=1 (local previews).
const names = [
  ["Jatin", "Founders", true], ["Rakesh", "Founders", true], ["Shoghi", "Design", false],
  ["Rushali", "Design", false], ["Atharva", "Design", false], ["Devagya", "Design", false],
  ["Chirag", "Design", false], ["Bhumika", "Design", false], ["Mihir", "Engineering", false],
  ["Yash", "Marketing", false], ["Anshu", "Sales", false],
];
const words = ["SNOW", "HOLLY", "FROST", "JINGLE", "COCOA", "TINSEL", "PINE", "BELL", "STAR", "CANDY", "SLEIGH"];

const db = {
  settings: {
    budget: "Rs 2,000",
    intake_deadline: "Sunday 13 Dec, 11:59 PM",
    mystery_night: "23 or 24 Dec, 6 PM (venue TBC)",
    intake_open: "true",
    phase: "intake",
  },
  people: names.map(([name, team, opt], i) => ({
    id: String(i), name, team, informant_optional: opt, code: `${words[i]}-TEST`,
    about: {}, submitted_at: null, reports: {}, wishes: [],
  })),
};
db.people.forEach((p, i) => {
  p.targets = [String((i + 1) % 11), String((i + 3) % 11)];
});

const byCode = (c) => db.people.find((p) => p.code === String(c || "").trim().toUpperCase());
const byId = (id) => db.people.find((p) => p.id === id);

function agentView(p) {
  return {
    agent: { name: p.name, team: p.team, informant_optional: p.informant_optional },
    settings: db.settings,
    about: p.about,
    submitted_at: p.submitted_at,
    targets: p.targets.map((t, i) => ({ slot: i + 1, name: byId(String(t)).name, answers: p.reports[i + 1] || {} })),
    wishes: p.wishes,
  };
}

function overview() {
  return {
    settings: db.settings,
    participants: db.people.map((p) => ({
      id: p.id, name: p.name, team: p.team, code: p.code, informant_optional: p.informant_optional,
      about: p.about, submitted_at: p.submitted_at,
      targets: p.targets.map((t) => byId(String(t)).name), wishes: p.wishes,
    })),
    reports: db.people.flatMap((p) =>
      Object.entries(p.reports).map(([slot, answers]) => ({ informant: p.name, target: byId(String(p.targets[slot - 1])).name, answers }))
    ),
  };
}

export async function mockRpc(name, a) {
  await new Promise((r) => setTimeout(r, 250));
  if (name.startsWith("agent")) {
    const p = byCode(a.p_code);
    if (!p) throw new Error("That code doesn't match any agent. Check your envelope.");
    if (name === "agent_save") {
      p.about = a.p_about || {};
      (a.p_reports || []).forEach((r) => (p.reports[r.slot] = r.answers));
      p.wishes = a.p_wishes || [];
      if (a.p_submit) p.submitted_at = new Date().toISOString();
    }
    return agentView(p);
  }
  if (a.p_pin !== "000000") throw new Error("Wrong HQ PIN.");
  if (name === "hq_set_setting") db.settings[a.p_key] = a.p_value;
  return overview();
}
