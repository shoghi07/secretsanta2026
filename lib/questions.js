// Every question in the intake, in one place so the form, HQ and CSV export stay in sync.

export const ABOUT_QUESTIONS = [
  {
    key: "food_spot",
    label: "Your go-to food spot near the office",
    placeholder: "e.g. Leela Sandwich, Urban Chowk, the chai tapri downstairs",
  },
  {
    key: "signature_line",
    label: "A line you say so often it's basically yours",
    placeholder: "e.g. \"Let's take this offline\"",
  },
  {
    key: "running_joke",
    label: "A running joke about you that you're okay with us using",
    placeholder: "Only something you'd laugh at too",
    help: "This may turn into a clue. Skip anything you'd rather keep out.",
  },
  {
    key: "desk_item",
    label: "Something always on your desk, or your bottle or mug",
    placeholder: "e.g. a green steel bottle, a tiny cactus",
  },
  {
    key: "slack_emoji",
    label: "The Slack emoji you overuse",
    placeholder: "e.g. 🔥 or :meow_party:",
  },
  {
    key: "works_with",
    label: "Who you work with or talk to most in the studio",
    placeholder: "Names are fine",
  },
];

// The informant pool. Informants pick the questions they can answer for each teammate,
// at least INFORMANT_MIN of them. Answers are stored by key, so keep keys stable.
export const INFORMANT_QUESTIONS = [
  { key: "always_does", label: "Something they always do at work", placeholder: "A habit you've noticed" },
  { key: "heard_say", label: "A line or phrase you've heard them say", placeholder: "Their catchphrase, in their words" },
  { key: "desk_thing", label: "Something on or around their desk", placeholder: "A bottle, a sticker, a plant, the chaos level" },
  { key: "light_joke", label: "A light running joke about them", placeholder: "Only the kind they'd laugh at too" },
  { key: "usual_order", label: "Their usual chai, coffee or lunch order", placeholder: "e.g. cutting chai, no sugar, at 4 PM sharp" },
  { key: "arrival", label: "How they usually arrive or leave", placeholder: "First in, last out, always sprinting in at 10:58" },
  { key: "wears", label: "Something they often wear or carry", placeholder: "A hoodie, a cap, a tote bag, big headphones" },
  { key: "talks_about", label: "A show, game, team or podcast they keep talking about", placeholder: "What they bring up at lunch" },
  { key: "outside_work", label: "What they get up to outside work", placeholder: "Weekends, hobbies, side quests" },
  { key: "slack_style", label: "How they write on Slack", placeholder: "Voice notes, essays, one-word replies, emoji only" },
  { key: "meeting_habit", label: "What they do in meetings", placeholder: "Always taking notes, camera off, doodling" },
  { key: "hidden_talent", label: "A skill or talent people might not know about", placeholder: "Something that would surprise the studio" },
  { key: "go_to_person", label: "Who they go to for help or banter", placeholder: "Names are fine" },
  { key: "tiny_peeve", label: "A small thing that annoys them, in a funny way", placeholder: "Keep it light" },
];

export const INFORMANT_MIN = 3;

// Questions an informant actually answered, in pool order.
export const answeredIntel = (answers = {}) => INFORMANT_QUESTIONS.filter((q) => String(answers?.[q.key] || "").trim());

// One gift idea per agent for a teammate who isn't playing (HQ setting "team_gift_for").
// Stored in the agent's own file, so it needs no database change.
export const TEAM_GIFT_KEY = "team_gift";

export const WISH_SLOTS = [1, 2, 3];
