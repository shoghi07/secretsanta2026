// Sound for Operation North Pole. Off by default: this is a spy game played on phones
// around the studio, and a surprise "ho ho ho" could blow an agent's cover.
//
// Every effect is synthesised with the Web Audio API, so nothing needs licensing.
// Real recordings can replace the stand-ins: drop them into public/audio/ (see the
// README there) and they're picked up automatically.

const KEY = "ss26_sound";
const MUSIC_KEY = "ss26_music";

let ctx = null;
let master, sfxBus, musicBus, noiseBuf;
let enabled = false;
let musicOn = true;
let track = null;
let lastPlay = 0;
let started = false;
const files = {}; // name -> true | false once we know whether the recording exists

const isClient = () => typeof window !== "undefined";
const read = (k) => {
  try {
    return window.localStorage.getItem(k);
  } catch {
    return null;
  }
};
const write = (k, v) => {
  try {
    window.localStorage.setItem(k, v);
  } catch {}
};
const emit = () => isClient() && window.dispatchEvent(new CustomEvent("np-sound", { detail: soundState() }));

export function soundState() {
  return { enabled, music: musicOn };
}

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.9;
  master.connect(ctx.destination);
  sfxBus = ctx.createGain();
  sfxBus.gain.value = 0.6;
  sfxBus.connect(master);
  musicBus = ctx.createGain();
  musicBus.gain.value = 0.22;
  musicBus.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = noiseBuf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      ctx.suspend();
      musicEl?.pause();
    } else if (enabled) {
      ctx.resume();
      if (musicEl && musicOn) musicEl.play().catch(() => {});
    }
  });
  return ctx;
}

// Call once on the client. Browsers only allow sound after a tap, so a saved
// "on" waits for the first tap or key press.
export function initSound() {
  if (!isClient() || started) return;
  started = true;
  if (process.env.NODE_ENV !== "production") {
    // Handy for checking sound in development without listening.
    window.__npSound = {
      status: () => ({ enabled, musicOn, track, ctx: ctx?.state || "none", file: !!musicEl, synth: !!seqTimer, files: { ...files } }),
      play,
      hohoho,
      // Runs every effect once, quietly, and lists any that throw.
      check: () =>
        Object.keys(SFX).filter((k) => {
          try {
            SFX[k](0);
            return false;
          } catch {
            return true;
          }
        }),
    };
  }
  enabled = read(KEY) === "on";
  musicOn = read(MUSIC_KEY) !== "off";
  if (enabled) {
    const wake = () => {
      window.removeEventListener("pointerdown", wake);
      window.removeEventListener("keydown", wake);
      if (!enabled) return;
      ensure();
      ctx?.resume();
      startMusic();
    };
    window.addEventListener("pointerdown", wake);
    window.addEventListener("keydown", wake);
  }
  emit();
}

export function setSound(on) {
  enabled = on;
  write(KEY, on ? "on" : "off");
  if (on) {
    ensure();
    ctx?.resume();
    startMusic();
    play("toggle");
  } else {
    stopMusic();
    window.speechSynthesis?.cancel();
    ctx?.suspend();
  }
  emit();
}

export function setMusic(on) {
  musicOn = on;
  write(MUSIC_KEY, on ? "on" : "off");
  if (on) startMusic();
  else stopMusic();
  emit();
}

// Which loop should play: "main", "night" or null (HQ).
export function setTrack(name) {
  if (track === name) return;
  track = name;
  if (!enabled) return;
  stopMusic();
  startMusic();
}

/* ------------------------------------------------------------------
   Building blocks
   ------------------------------------------------------------------ */

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

function out(node, bus, pan) {
  if (pan) {
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    node.connect(p);
    p.connect(bus);
  } else node.connect(bus);
}

function env(g, at, a, peak, d) {
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), at + a);
  g.gain.exponentialRampToValueAtTime(0.0001, at + a + d);
}

function tone(f, { t = 0, at, type = "sine", a = 0.005, d = 0.3, v = 0.3, bus = sfxBus, pan = 0, glide } = {}) {
  const when = at ?? ctx.currentTime + t;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f, when);
  if (glide) o.frequency.exponentialRampToValueAtTime(glide, when + a + d);
  const g = ctx.createGain();
  env(g, when, a, v, d);
  o.connect(g);
  out(g, bus, pan);
  o.start(when);
  o.stop(when + a + d + 0.05);
}

function noise({ t = 0, at, d = 0.2, v = 0.3, type = "bandpass", f = 1000, q = 1, a = 0.002, bus = sfxBus, pan = 0, sweep } = {}) {
  const when = at ?? ctx.currentTime + t;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(f, when);
  if (sweep) filter.frequency.exponentialRampToValueAtTime(sweep, when + a + d);
  filter.Q.value = q;
  const g = ctx.createGain();
  env(g, when, a, v, d);
  src.connect(filter);
  filter.connect(g);
  out(g, bus, pan);
  src.start(when, Math.random() * 1.5);
  src.stop(when + a + d + 0.05);
}

// Struck metal: a few inharmonic partials.
function bell(f, { t = 0, at, v = 0.2, d = 1, pan = 0, bus = sfxBus } = {}) {
  [1, 2.76, 5.4].forEach((m, i) => tone(f * m, { t, at, d: d / (i + 1), v: v / (i * 1.6 + 1), pan, bus }));
}

// One shake of sleigh bells.
function jingle({ t = 0, at, v = 0.15, pan = 0, count = 6, bus = sfxBus } = {}) {
  const base = at ?? ctx.currentTime + t;
  for (let i = 0; i < count; i++) {
    const when = base + Math.random() * 0.1;
    noise({ at: when, d: 0.07, v: v * (0.5 + Math.random() * 0.5), f: 5000 + Math.random() * 4000, q: 9, pan, bus });
    tone(2600 + Math.random() * 1600, { at: when, type: "triangle", d: 0.1, v: v * 0.25, pan, bus });
  }
}

// Sleigh bells over time, panning and swelling.
function bells(dur, { from = 0, to = 0, v0 = 0.04, v1 = 0.15, v2 = null, every = 0.22 } = {}) {
  const n = Math.max(1, Math.floor(dur / every));
  for (let i = 0; i < n; i++) {
    const k = i / n;
    const v = v2 == null ? v0 + (v1 - v0) * k : k < 0.5 ? v0 + (v1 - v0) * k * 2 : v1 + (v2 - v1) * (k - 0.5) * 2;
    jingle({ t: i * every, v, pan: from + (to - from) * k, count: 4 });
  }
}

const thunk = (t = 0, v = 0.5) => {
  tone(85, { t, d: 0.16, v, glide: 50 });
  noise({ t, d: 0.07, v: v * 0.5, type: "lowpass", f: 900 });
};
const click = (t = 0, v = 0.25) => noise({ t, d: 0.025, v, type: "highpass", f: 2500 });
const paper = (t = 0, v = 0.15) => noise({ t, d: 0.22, v, f: 900, q: 0.8, sweep: 3200 });
const PENTA = [72, 74, 76, 79, 81, 84, 86, 88, 91, 93, 96];

/* ------------------------------------------------------------------
   The catalogue
   ------------------------------------------------------------------ */

const SFX = {
  toggle: () => bell(mtof(88), { v: 0.12, d: 0.6 }),
  toast: () => bell(mtof(93), { v: 0.06, d: 0.35 }),

  // Scene
  land: () => bells(5, { from: -0.9, to: 0.3, v0: 0.02, v1: 0.16 }),
  takeoff: () => {
    noise({ d: 1.2, v: 0.25, type: "bandpass", f: 300, q: 0.7, sweep: 3500, a: 0.2 });
    bells(2.4, { from: 0.2, to: 1, v0: 0.14, v1: 0.02 });
  },
  gift: (i = 0) => {
    const f = mtof(PENTA[i % PENTA.length]);
    tone(f, { d: 0.14, v: 0.18, glide: f * 1.5 });
    click(0, 0.08);
  },
  flyby: () => bells(8, { from: -1, to: 1, v0: 0.01, v1: 0.08, v2: 0.01, every: 0.25 }),

  // Check-in
  key: () => {
    noise({ d: 0.03, v: 0.22, f: 2400, q: 2 });
    tone(170, { type: "square", d: 0.02, v: 0.03 });
  },
  ok: () => {
    click(0, 0.3);
    click(0.08, 0.3);
    bell(mtof(88), { t: 0.12, v: 0.18, d: 1.2 });
  },
  nope: () => {
    tone(120, { d: 0.25, v: 0.35, glide: 70 });
    noise({ d: 0.1, v: 0.15, type: "lowpass", f: 300 });
  },

  // Intake
  accept: () => {
    click(0, 0.35);
    noise({ t: 0.05, d: 0.4, v: 0.04, type: "highpass", f: 4000 });
    click(0.45, 0.3);
  },
  page: () => paper(0, 0.16),
  telegraph: () => [0, 0.08, 0.16, 0.34, 0.42, 0.6, 0.68, 0.76].forEach((t) => {
    click(t, 0.25);
    tone(1150, { t, type: "square", d: 0.03, v: 0.025 });
  }),
  shuffle: () => [0, 0.16, 0.32].forEach((t) => paper(t, 0.14)),
  flap: () => noise({ d: 0.16, v: 0.28, type: "lowpass", f: 700 }),
  wax: () => {
    noise({ d: 0.32, v: 0.3, type: "lowpass", f: 420, a: 0.02 });
    tone(90, { d: 0.22, v: 0.25 });
  },
  postmark: () => thunk(0, 0.55),
  whoosh: () => {
    noise({ d: 0.75, v: 0.25, f: 400, q: 0.8, sweep: 4500, a: 0.1 });
    jingle({ t: 0.2, v: 0.1 });
  },
  stamp: () => {
    thunk(0, 0.55);
    bell(mtof(84), { t: 0.12, v: 0.15, d: 1 });
  },

  // Hub
  letterbox: () => {
    [0, 0.06, 0.13, 0.2].forEach((t) => noise({ t, d: 0.05, v: 0.2, f: 3000, q: 5 }));
    thunk(0.32, 0.4);
  },
  seal: () => {
    noise({ d: 0.04, v: 0.35, type: "highpass", f: 3000 });
    noise({ t: 0.07, d: 0.05, v: 0.3, type: "highpass", f: 2600 });
    paper(0.2, 0.18);
  },
  carriage: () => {
    for (let i = 0; i < 7; i++) click(i * 0.045, 0.14);
    bell(mtof(96), { t: 0.34, v: 0.14, d: 0.8 });
  },
  right: () => {
    [72, 76, 79, 84].forEach((m, i) => bell(mtof(m), { t: i * 0.1, v: 0.16, d: 1.1 }));
    jingle({ t: 0.35, v: 0.14 });
  },
  wrong: () => {
    tone(196, { type: "sawtooth", d: 0.32, v: 0.08, glide: 180 });
    tone(165, { t: 0.38, type: "sawtooth", d: 0.6, v: 0.08, glide: 120 });
  },
  peel: () => {
    noise({ d: 0.25, v: 0.16, type: "highpass", f: 6000, sweep: 1800 });
    thunk(0.3, 0.3);
    bell(mtof(93), { t: 0.42, v: 0.15, d: 1 });
  },
  morse: () => {
    let t = 0;
    [1, 1, 3, 1, 3, 3, 1].forEach((len) => {
      tone(700, { t, d: len * 0.06, v: 0.12, a: 0.004 });
      t += len * 0.06 + 0.07;
    });
  },
  approved: () => {
    thunk(0, 0.5);
    bell(mtof(88), { t: 0.12, v: 0.16, d: 1.1 });
  },
  drumroll: () => {
    for (let i = 0; i < 32; i++) noise({ t: i * 0.05, d: 0.04, v: 0.04 + i * 0.006, f: 1800, q: 1.2 });
    noise({ t: 1.65, d: 1.6, v: 0.22, type: "highpass", f: 5000, a: 0.005 });
    thunk(1.65, 0.5);
  },

  // Easter eggs
  tink: () => bell(mtof(100), { v: 0.12, d: 0.6 }),
  honk: () => {
    tone(330, { type: "square", d: 0.18, v: 0.07, glide: 290 });
    tone(330, { t: 0.22, type: "square", d: 0.26, v: 0.07, glide: 260 });
  },
  puff: () => noise({ d: 0.35, v: 0.22, type: "lowpass", f: 500, a: 0.04 }),
  shimmer: () => {
    for (let i = 0; i < 12; i++) bell(mtof(84 + Math.floor(Math.random() * 16)), { t: i * 0.07, v: 0.06, d: 0.9, pan: Math.random() * 2 - 1 });
    jingle({ v: 0.12 });
  },
  found: () => {
    thunk(0, 0.4);
    bell(mtof(91), { t: 0.1, v: 0.15, d: 0.9 });
  },
  fanfare: () => {
    [72, 76, 79, 84, 88].forEach((m, i) => bell(mtof(m), { t: i * 0.09, v: 0.16, d: 1.3 }));
    jingle({ t: 0.45, v: 0.16, count: 10 });
  },
  lost: () => {
    thunk(0, 0.45);
    paper(0.25, 0.14);
  },
};

export function play(name, arg) {
  if (!enabled || !isClient()) return;
  if (!ensure() || ctx.state !== "running") return;
  const now = performance.now();
  if (name === "toast" && now - lastPlay < 400) return; // don't stack on top of a real effect
  lastPlay = now;
  try {
    SFX[name]?.(arg);
  } catch {}
}

function duck(seconds = 2.2) {
  if (!musicBus) return;
  const t = ctx.currentTime;
  musicBus.gain.cancelScheduledValues(t);
  musicBus.gain.setTargetAtTime(0.06, t, 0.08);
  musicBus.gain.setTargetAtTime(0.22, t + seconds, 0.4);
  if (musicEl) {
    musicEl.volume = 0.08;
    setTimeout(() => musicEl && (musicEl.volume = 0.3), seconds * 1000);
  }
}

// Santa's line. Uses public/audio/hohoho.mp3 if it exists; otherwise the
// browser's own voice, pitched right down, stands in.
export function hohoho() {
  if (!enabled || !isClient() || !ensure() || ctx.state !== "running") return;
  lastPlay = performance.now();
  duck(2.4);
  jingle({ v: 0.12 });
  const speak = () => {
    const synth = window.speechSynthesis;
    if (!synth) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance("Ho! Ho! Ho!");
    u.pitch = 0.1;
    u.rate = 0.7;
    u.volume = 1;
    const voice = synth.getVoices().find((v) => /en[-_]GB/i.test(v.lang) && /male|daniel|arthur/i.test(v.name)) || synth.getVoices().find((v) => /^en/i.test(v.lang));
    if (voice) u.voice = voice;
    synth.speak(u);
  };
  if (files.hohoho === false) return speak();
  const a = new Audio("/audio/hohoho.mp3");
  a.volume = 0.9;
  a.play()
    .then(() => (files.hohoho = true))
    .catch(() => {
      files.hohoho = false;
      speak();
    });
}

/* ------------------------------------------------------------------
   Music: a recording if one exists, otherwise a synthesised loop.
   Both loops are original stand-ins written for this game.
   ------------------------------------------------------------------ */

let musicEl = null;
let seqTimer = null;

function startMusic() {
  if (!enabled || !musicOn || !track || !isClient()) return;
  if (!ensure()) return;
  if (musicEl || seqTimer) return;
  const name = track;
  if (files[`music-${name}`] === false) return startSequencer(name);
  const el = new Audio(`/audio/music-${name}.mp3`);
  el.loop = true;
  el.volume = 0.3;
  musicEl = el;
  el.play()
    .then(() => (files[`music-${name}`] = true))
    .catch(() => {
      files[`music-${name}`] = false;
      if (musicEl === el) musicEl = null;
      if (track === name && enabled && musicOn) startSequencer(name);
    });
}

function stopMusic() {
  if (musicEl) {
    musicEl.pause();
    musicEl = null;
  }
  if (seqTimer) {
    clearInterval(seqTimer);
    seqTimer = null;
  }
}

// Each song: tempo, swing, and per-bar chords as MIDI notes.
const SONGS = {
  // Spy jazz in E minor: walking bass, brushes, sleigh bells on 2 and 4, a sly celesta.
  main: {
    bpm: 112,
    swing: 0.33,
    bass: [
      [40, 43, 47, 46],
      [36, 40, 43, 44],
      [45, 48, 47, 44],
      [47, 45, 43, 42],
    ],
    celesta: { 0: [83, 79, 76], 2: [84, 81, 76], 3: [87, 83, 78] },
    bells: [1, 3],
  },
  // Mystery Night: bright and bouncy in C major.
  night: {
    bpm: 132,
    swing: 0,
    bass: [
      [36, 43, 36, 43],
      [45, 52, 45, 52],
      [41, 48, 41, 48],
      [43, 50, 43, 47],
    ],
    arp: [
      [76, 79, 84, 79, 76, 79, 84, 88],
      [76, 81, 84, 81, 76, 81, 84, 88],
      [77, 81, 84, 81, 77, 81, 84, 89],
      [79, 83, 86, 83, 79, 83, 86, 91],
    ],
    bells: [0, 1, 2, 3],
  },
};

function startSequencer(name) {
  const song = SONGS[name];
  if (!song) return;
  const eighth = 60 / song.bpm / 2;
  let step = 0;
  let next = ctx.currentTime + 0.1;
  const tick = () => {
    while (next < ctx.currentTime + 0.2) {
      const bar = Math.floor(step / 8) % 4;
      const inBar = step % 8;
      const beat = Math.floor(inBar / 2);
      const off = inBar % 2 === 1;
      const at = next + (off ? song.swing * eighth : 0);
      if (!off) {
        tone(mtof(song.bass[bar][beat]), { at, type: "triangle", d: eighth * 1.7, v: 0.35, bus: musicBus, a: 0.01 });
        if (song.bells.includes(beat)) jingle({ at, v: 0.05, count: 3, bus: musicBus });
      }
      // brushes / hats
      noise({ at, d: off ? 0.04 : 0.07, v: off ? 0.025 : 0.04, type: "highpass", f: 6500, bus: musicBus });
      if (song.celesta && inBar === 0 && song.celesta[bar] && Math.floor(step / 32) % 2 === 0) {
        song.celesta[bar].forEach((m, i) => bell(mtof(m), { at: at + i * eighth * 0.66, v: 0.07, d: 1.2, bus: musicBus }));
      }
      if (song.arp) bell(mtof(song.arp[bar][inBar]), { at, v: 0.045, d: 0.5, bus: musicBus });
      next += eighth;
      step += 1;
    }
  };
  tick();
  seqTimer = setInterval(tick, 50);
}
