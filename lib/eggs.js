// Small client-side helpers for the scene, toasts and the hidden-stamp hunt.
// Nothing here touches the database: found stamps live on the agent's device.

import { play } from "@/lib/sound";

export const SECRET_WORD = "SLEIGH";

// Where each letter hides. Organisers: the full list is in the README.
export const LETTER_SPOTS = {
  moon: "S", // click the moon five times
  chimney: "L", // click the cottage chimney
  dossier: "E", // the back of the opened dossier
  missions: "I", // corner of the missions telegram
  ticket: "G", // the claim ticket stub
  lost: "H", // the "Return to sender" page
};

const KEY = "ss26_stamps";

export function foundLetters() {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(window.localStorage.getItem(KEY) || "[]");
  } catch {
    return [];
  }
}

export function collectLetter(spot) {
  const found = foundLetters();
  if (!LETTER_SPOTS[spot]) return found;
  if (found.includes(spot)) {
    toast(`Already in your album: ${LETTER_SPOTS[spot]}`);
    return found;
  }
  const next = [...found, spot];
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {}
  const total = Object.keys(LETTER_SPOTS).length;
  play(next.length === total ? "fanfare" : "found");
  toast(
    next.length === total
      ? `Hidden stamp found: ${LETTER_SPOTS[spot]}. That's all ${total}. Unscramble them and whisper the word to HQ on Mystery Night.`
      : `Hidden stamp found: ${LETTER_SPOTS[spot]} (${next.length} of ${total})`
  );
  window.dispatchEvent(new CustomEvent("np-stamps"));
  return next;
}

export function toast(message) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("np-toast", { detail: message }));
}

// Pages tell the scene what to show: how many gifts sit under the tree,
// and whether Santa is collecting (depart) or delivering (arrive).
export function setScene(detail) {
  if (typeof window === "undefined") return;
  window.__npScene = { ...(window.__npScene || {}), ...detail };
  window.dispatchEvent(new CustomEvent("np-scene", { detail: window.__npScene }));
}

export function flyby() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("np-flyby"));
}

// Mystery Night is 24 Dec. From the 23rd, gift drop-off day, Santa delivers instead of collecting.
export function seasonMode(now = new Date()) {
  return now.getMonth() === 11 && now.getDate() >= 23 ? "arrive" : "depart";
}

export function skyFor(now = new Date()) {
  const h = now.getHours();
  return h >= 18 || h < 6 ? "night" : "day";
}
