// The eleven Mystery Night badges, in voting order. Agents answer the question; the name is what
// gets won. The keys are also listed in _badge_keys() in the database.
export const BADGES = [
  { key: "golden_fold", name: "The Golden Fold", ask: "Which has the neatest folds, corners and tape?" },
  { key: "too_good_to_open", name: "Too Good to Open", ask: "Which is the most beautiful overall?" },
  { key: "bow_down", name: "Bow Down", ask: "Which has the best ribbon, bow or finishing touch?" },
  { key: "handle_with_care", name: "Handle With Care", ask: "Which would you be most nervous to carry?" },
  { key: "handmade_hero", name: "Handmade Hero", ask: "Which has the best handmade touch?" },
  { key: "santas_workshop", name: "Santa's Workshop", ask: "Which looks the most Christmassy?" },
  { key: "fort_knox", name: "Fort Knox", ask: "Which will be the hardest to get into?" },
  { key: "master_of_disguise", name: "Master of Disguise", ask: "Which is the hardest to guess from its shape?" },
  { key: "wildcard", name: "Wildcard", ask: "Which is wrapped in the most unexpected way?" },
  { key: "main_character", name: "Main Character", ask: "Which did you notice first?" },
  { key: "the_grin", name: "The Grin", ask: "Which made you smile?" },
];

// Gives every gift one badge, and every badge one gift. Of all the ways to pair them, this finds the
// one with the most support. Votes are squared, so a clear favourite beats several lukewarm ones.
// tally: [{ badge, tag, votes }]. Returns { badge: tag }.
export function matchBadges(tags, tally) {
  const keys = BADGES.map((b) => b.key);
  const size = Math.max(keys.length, tags.length);
  const votes = {};
  (tally || []).forEach((t) => (votes[`${t.badge}|${t.tag}`] = Number(t.votes)));
  const score = (i, j) => (i < keys.length && j < tags.length ? (votes[`${keys[i]}|${tags[j]}`] || 0) ** 2 : 0);

  // best[mask]: top score once the gifts in mask are handed to the first badges, one each.
  const best = new Array(1 << size).fill(-1);
  const pick = new Array(1 << size).fill(-1);
  best[0] = 0;
  for (let mask = 0; mask < best.length; mask++) {
    if (best[mask] < 0) continue;
    let i = 0;
    for (let m = mask; m; m &= m - 1) i++;
    if (i >= size) continue;
    for (let j = 0; j < size; j++) {
      const next = mask | (1 << j);
      if (next === mask) continue;
      const s = best[mask] + score(i, j);
      if (s > best[next]) {
        best[next] = s;
        pick[next] = j;
      }
    }
  }
  const out = {};
  let mask = best.length - 1;
  for (let i = size - 1; i >= 0; i--) {
    const j = pick[mask];
    if (i < keys.length && j < tags.length) out[keys[i]] = tags[j];
    mask ^= 1 << j;
  }
  return out;
}
