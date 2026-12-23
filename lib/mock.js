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
    intake_deadline: "Tuesday 15 Dec, 12 PM",
    mystery_night: "Thu 24 Dec, 6 PM (venue TBC)",
    team_gift_for: "Sam",
    intake_open: "true",
    phase: process.env.NEXT_PUBLIC_MOCK_PHASE || "intake",
    level3_released: "false",
    guess_open: "true",
    free_stamp: "false",
    badges_open: "false",
    reveal_badges: "false",
    reveal_santas: "false",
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
      id: p.id, name: p.name, team: p.team, code: p.code, gift_tag: p.gift_tag, informant_optional: p.informant_optional,
      about: p.about, submitted_at: p.submitted_at,
      targets: p.targets.map((t) => byId(String(t)).name), wishes: p.wishes,
    })),
    reports: db.people.flatMap((p) =>
      Object.entries(p.reports).map(([slot, answers]) => ({ informant: p.name, target: byId(String(p.targets[slot - 1])).name, answers }))
    ),
  };
}

// --- game mock ---
const game = {
  sealed: true,
  draws: Object.fromEntries(db.people.map((p, i) => [p.id, String((i + 5) % 11)])),
  opened: {}, wrong: {}, solved: {}, unlocked: {}, subs: {}, caught: {},
  dossiers: {},
  missions: [
    { n: 1, title: "The food scout", brief: "Get your target to recommend a food spot near the office. Send HQ what they said.", active: true },
    { n: 2, title: "Desk recon", brief: "Photograph something on your target's desk without getting caught. Send the photo to an organiser and describe it here.", active: true },
    { n: 3, title: "Undercover chai", brief: "Join your target's chai, coffee or lunch run without blowing your cover.", active: false },
  ],
};
db.people.forEach((p) => {
  game.dossiers[p.name] = {
    level1: "Your target swapped one of the strongest drinks in the office for one of the gentlest.",
    level2: "Message them on a Saturday and you'll learn what silence sounds like.",
    level3: "Weekend side hustle: master blender of masalas.",
    herring: "Knows their way around a kitchen better than most here.",
  };
  p.gift_tag = `TAG-${p.code.slice(0, 2)}${p.id.padStart(2, "0")}`;
  p.wishes = [
    { idx: 1, item: "Ceramic mug warmer", hint: "Something for slow Sunday mornings", link: "" },
    { idx: 2, item: "A Harry Potter bookmark set", hint: "For someone who reads before bed", link: "" },
    { idx: 3, item: "Noise-cancelling earbuds", hint: "Helps with focus in a busy studio", link: "" },
  ];
});
const credits = (id) => {
  const earned = Object.values(game.subs[id] || {}).filter((s) => s.status === "approved").length;
  const caught = game.caught[id] || 0;
  const missed = (game.wrong[id] || 0) >= 2;
  const bonus = game.solved[id] && !game.wrong[id] ? 1 : 0;
  const free = db.settings.free_stamp === "true" ? 1 : 0;
  const used = (game.unlocked[id] || []).length;
  return { earned, bonus, free, caught, missed, used, available: Math.max(0, Math.min(3, Math.max(0, earned + bonus - caught - (missed ? 1 : 0)) + free) - used) };
};
function gameView(p) {
  const r = byId(game.draws[p.id]);
  const wrong = game.wrong[p.id] || 0;
  const revealed = game.solved[p.id] || wrong >= 2;
  const d = game.dossiers[r.name];
  return {
    agent: { name: p.name, gift_tag: p.gift_tag },
    settings: db.settings,
    sealed: game.sealed,
    opened: !!game.opened[p.id],
    names: db.people.filter((x) => x.id !== p.id).map((x) => x.name).sort(),
    dossier: game.opened[p.id] ? { clues: [d.level1, d.herring, d.level2], level3: db.settings.level3_released === "true" || wrong >= 1 ? d.level3 : null } : null,
    guess: { wrong, solved: !!game.solved[p.id], revealed, left: Math.max(0, 2 - wrong) },
    target: revealed
      ? {
          name: r.name,
          gift_tag: r.gift_tag,
          hints: r.wishes.map((w) => ({ idx: w.idx, hint: w.hint, item: (game.unlocked[p.id] || []).includes(w.idx) ? w.item : null })),
        }
      : null,
    credits: credits(p.id),
    missions: game.missions.filter((m) => m.active).map((m) => ({ ...m, status: game.subs[p.id]?.[m.n]?.status || null, proof: game.subs[p.id]?.[m.n]?.proof || null })),
    my_santa: db.settings.reveal_santas === "true" ? byId(Object.keys(game.draws).find((k) => game.draws[k] === p.id)).name : null,
  };
}
function hqGameView() {
  return {
    sealed: game.sealed,
    dossiers: db.people.map((p) => ({ name: p.name, gift_tag: p.gift_tag, ...(game.dossiers[p.name] || {}) })),
    santas: db.people.map((p) => ({ name: p.name, opened: !!game.opened[p.id], solved: !!game.solved[p.id], wrong: game.wrong[p.id] || 0, credits: credits(p.id) })),
    missions: game.missions,
    submissions: db.people.flatMap((p) =>
      Object.entries(game.subs[p.id] || {}).map(([n, s]) => ({ id: `${p.id}-${n}`, santa: p.name, mission_n: Number(n), proof: s.proof, status: s.status }))
    ),
  };
}

// --- badge voting mock ---
const badges = { votes: {}, awards: {} };
const byTag = (t) => db.people.find((p) => p.gift_tag === t);
const santaOf = (tag) => byId(Object.keys(game.draws).find((k) => game.draws[k] === byTag(tag).id));
const allTags = () => db.people.map((p) => p.gift_tag).sort();
function badgeView(p) {
  const open = db.settings.badges_open === "true";
  const mine = Object.keys(badges.awards).find((b) => santaOf(badges.awards[b]).id === p.id);
  const shown = db.settings.reveal_badges === "true";
  const names = db.settings.reveal_santas === "true";
  return {
    open,
    tags: open ? allTags() : null,
    votes: { ...badges.votes[p.id] },
    results: shown ? Object.entries(badges.awards).map(([badge, tag]) => ({ badge, tag, santa: names ? santaOf(tag).name : null })) : null,
    my_badge: shown && names ? mine || null : null,
  };
}
function hqBadgeView() {
  const open = db.settings.badges_open === "true";
  const cast = db.people.filter((p) => Object.keys(badges.votes[p.id] || {}).length);
  const tally = {};
  cast.forEach((p) => Object.entries(badges.votes[p.id]).forEach(([b, t]) => (tally[`${b}|${t}`] = (tally[`${b}|${t}`] || 0) + 1)));
  return {
    open,
    tags: allTags(),
    voted: cast.length,
    waiting: db.people.filter((p) => !cast.includes(p)).map((p) => p.name).sort(),
    tally: open ? [] : Object.entries(tally).map(([k, votes]) => ({ badge: k.split("|")[0], tag: k.split("|")[1], votes })),
    awards: Object.entries(badges.awards).map(([badge, tag]) => ({ badge, tag, santa: db.settings.reveal_santas === "true" ? santaOf(tag).name : null })),
  };
}
function badgeRpc(name, a) {
  if (name.startsWith("agent")) {
    const p = byCode(a.p_code);
    if (!p) throw new Error("That code doesn't match any agent.");
    if (name === "agent_vote_badge") {
      if (db.settings.badges_open !== "true") throw new Error("Voting is closed.");
      const mine = (badges.votes[p.id] ||= {});
      if (!a.p_tag) delete mine[a.p_badge];
      else if (santaOf(a.p_tag).id === p.id) throw new Error("You can't vote for the gift you're giving. Pick another one.");
      else mine[a.p_badge] = a.p_tag;
    }
    return badgeView(p);
  }
  if (a.p_pin !== "000000") throw new Error("Wrong HQ PIN.");
  if (name === "hq_save_badges") {
    if (db.settings.badges_open === "true") throw new Error("Close voting before saving the results.");
    badges.awards = { ...a.p_awards };
  }
  if (name === "hq_clear_badges") {
    badges.votes = {};
    badges.awards = {};
  }
  return hqBadgeView();
}

export async function mockRpc(name, a) {
  await new Promise((r) => setTimeout(r, 250));
  if (name.includes("badge")) return badgeRpc(name, a);
  const gameFns = ["agent_game", "agent_open_dossier", "agent_guess", "agent_submit_mission", "agent_unlock"];
  if (gameFns.includes(name)) {
    const p = byCode(a.p_code);
    if (!p) throw new Error("That code doesn't match any agent.");
    if (name === "agent_open_dossier") game.opened[p.id] = true;
    if (name === "agent_guess") {
      if (db.settings.guess_open !== "true") throw new Error("Guessing isn't open yet. Watch for HQ's signal.");
      const right = byId(game.draws[p.id]).name.toLowerCase() === a.p_name.toLowerCase();
      if (right) game.solved[p.id] = true;
      else game.wrong[p.id] = (game.wrong[p.id] || 0) + 1;
    }
    if (name === "agent_submit_mission") (game.subs[p.id] ||= {})[a.p_n] = { proof: a.p_proof, status: "pending" };
    if (name === "agent_unlock") {
      if (credits(p.id).available < 1) throw new Error("No unlocks left. Complete a mission to earn one.");
      (game.unlocked[p.id] ||= []).push(a.p_idx);
    }
    return gameView(p);
  }
  if (name.startsWith("hq_") && !["hq_overview", "hq_assign_targets", "hq_set_setting"].includes(name)) {
    if (a.p_pin !== "000000") throw new Error("Wrong HQ PIN.");
    if (name === "hq_save_dossier") game.dossiers[a.p_name] = { level1: a.p_l1, level2: a.p_l2, level3: a.p_l3, herring: a.p_herring };
    if (name === "hq_seal_draw") game.sealed = true;
    if (name === "hq_save_mission") game.missions = game.missions.map((m) => (m.n === a.p_n ? { n: a.p_n, title: a.p_title, brief: a.p_brief, active: a.p_active } : m));
    if (name === "hq_review") {
      const [pid, n] = String(a.p_id).split("-");
      game.subs[pid][n].status = a.p_status;
    }
    if (name === "hq_caught") {
      const p = db.people.find((x) => x.name === a.p_name);
      game.caught[p.id] = Math.max(0, (game.caught[p.id] || 0) + a.p_delta);
    }
    return hqGameView();
  }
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
