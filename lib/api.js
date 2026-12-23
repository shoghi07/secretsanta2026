import { createClient } from "@supabase/supabase-js";
import { mockRpc } from "./mock";

// The publishable key is meant to be public: the tables are locked and every
// database function checks an agent code or the HQ PIN itself.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://rdshxjixcgzpxyyjcrie.supabase.co";
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_0aXJa6fExdeMZ5JkYEA-wA_Wb9HwCzu";
const useMock = process.env.NEXT_PUBLIC_MOCK === "1";

const supabase = !useMock && url && key ? createClient(url, key) : null;

// Every call goes through a database function that checks the code or PIN itself.
async function rpc(name, args) {
  if (useMock) return mockRpc(name, args);
  if (!supabase) throw new Error("The app isn't connected to its database yet. Check the Vercel environment variables.");
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new Error(error.message || "Something went wrong. Try again.");
  if (data && data.error) throw new Error(data.error);
  return data;
}

export const api = {
  agentGet: (code) => rpc("agent_get", { p_code: code }),
  agentSave: (code, about, reports, wishes, submit) =>
    rpc("agent_save", { p_code: code, p_about: about, p_reports: reports, p_wishes: wishes, p_submit: submit }),
  hqOverview: (pin) => rpc("hq_overview", { p_pin: pin }),
  hqAssignTargets: (pin) => rpc("hq_assign_targets", { p_pin: pin }),
  hqSetSetting: (pin, k, v) => rpc("hq_set_setting", { p_pin: pin, p_key: k, p_value: v }),

  // Game hub
  game: (code) => rpc("agent_game", { p_code: code }),
  openDossier: (code) => rpc("agent_open_dossier", { p_code: code }),
  guess: (code, name) => rpc("agent_guess", { p_code: code, p_name: name }),
  submitMission: (code, n, proof) => rpc("agent_submit_mission", { p_code: code, p_n: n, p_proof: proof }),
  unlock: (code, idx) => rpc("agent_unlock", { p_code: code, p_idx: idx }),

  // Badge voting
  badges: (code) => rpc("agent_badges", { p_code: code }),
  voteBadge: (code, badge, tag) => rpc("agent_vote_badge", { p_code: code, p_badge: badge, p_tag: tag }),
  hqBadges: (pin) => rpc("hq_badges", { p_pin: pin }),
  hqSaveBadges: (pin, awards) => rpc("hq_save_badges", { p_pin: pin, p_awards: awards }),
  hqClearBadges: (pin) => rpc("hq_clear_badges", { p_pin: pin }),

  hqGame: (pin) => rpc("hq_game", { p_pin: pin }),
  hqSaveDossier: (pin, name, d) =>
    rpc("hq_save_dossier", { p_pin: pin, p_name: name, p_l1: d.level1, p_l2: d.level2, p_l3: d.level3, p_herring: d.herring }),
  hqSealDraw: (pin) => rpc("hq_seal_draw", { p_pin: pin }),
  hqSaveMission: (pin, m) => rpc("hq_save_mission", { p_pin: pin, p_n: m.n, p_title: m.title, p_brief: m.brief, p_active: m.active }),
  hqReview: (pin, id, status) => rpc("hq_review", { p_pin: pin, p_id: id, p_status: status }),
  hqCaught: (pin, name, delta) => rpc("hq_caught", { p_pin: pin, p_name: name, p_delta: delta }),
};

// Small helpers for remembering who is signed in on this device.
const store = (kind) => (typeof window === "undefined" ? null : kind === "agent" ? window.localStorage : window.sessionStorage);

export function saveSession(kind, value) {
  try {
    store(kind)?.setItem(`ss26_${kind}`, value);
  } catch {}
}
export function readSession(kind) {
  try {
    return store(kind)?.getItem(`ss26_${kind}`) || "";
  } catch {
    return "";
  }
}
export function clearSession(kind) {
  try {
    store(kind)?.removeItem(`ss26_${kind}`);
  } catch {}
}
