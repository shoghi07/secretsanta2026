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
