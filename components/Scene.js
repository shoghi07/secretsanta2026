"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Cottage, Gift, Pine, Sleigh, Tree } from "@/components/art";
import { collectLetter, seasonMode, toast } from "@/lib/eggs";
import { hohoho, play } from "@/lib/sound";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
const clamp = (min, v, max) => Math.max(min, Math.min(max, v));

const FAR_PINES = [
  [2, 7], [6, 9], [10, 6], [15, 8], [58, 6], [63, 9], [70, 7], [79, 8], [86, 6], [93, 9], [97, 7],
];

function measure(w, h, layout) {
  const mobile = w < 640;
  const treeH = mobile ? clamp(170, h * 0.28, 260) : clamp(220, h * 0.4, 440);
  const treeW = (treeH * 2) / 3;
  const treeX = w - treeW - (mobile ? -w * 0.05 : w * 0.07);
  const groundY = h - h * 0.05;
  const sw = mobile ? 190 : clamp(260, w * 0.27, 460);
  const sh = (sw * 150) / 560;
  const homeWide = layout === "home" && w >= 1024;
  // On the wide homepage the cottage sits further back on the hill, so the sleigh parks in front of it.
  const cottageW = mobile ? 104 : homeWide ? clamp(96, w * 0.075, 140) : clamp(130, w * 0.12, 200);
  const cottageX = homeWide ? w * 0.52 : mobile ? w * 0.02 : w * 0.05;
  const cottageBase = homeWide ? h * 0.15 : h * 0.05;
  const moon = mobile ? 46 : clamp(70, w * 0.06, 110);
  return {
    mobile,
    treeH,
    treeW,
    treeX,
    groundY,
    sw,
    sh,
    parked: { x: treeX - sw * 0.92, y: groundY - sh * 0.92 },
    cottage: { x: cottageX, w: cottageW, y: groundY - cottageBase - (cottageW * 150) / 170 },
    moon: { size: moon, x: w - moon - (mobile ? 16 : w * 0.09), y: mobile ? 14 : Math.max(18, h * 0.07) },
  };
}

function useSnow(count, seed) {
  const [flakes, setFlakes] = useState([]);
  useEffect(() => {
    setFlakes(
      Array.from({ length: count }, (_, i) => ({
        id: `${seed}-${i}`,
        left: Math.random() * 100,
        delay: -Math.random() * 24,
        drift: (Math.random() - 0.5) * 90,
        r: Math.random(),
      }))
    );
  }, [count, seed]);
  return flakes;
}

function SnowLayer({ count, size, speed, opacity, blur = 0, seed }) {
  const flakes = useSnow(count, seed);
  return flakes.map((f) => (
    <span
      key={f.id}
      className="flake"
      style={{
        left: `${f.left}%`,
        width: size[0] + f.r * (size[1] - size[0]),
        height: size[0] + f.r * (size[1] - size[0]),
        opacity: opacity[0] + f.r * (opacity[1] - opacity[0]),
        filter: blur ? `blur(${blur}px)` : undefined,
        animationDuration: `${speed[0] + (1 - f.r) * (speed[1] - speed[0])}s`,
        animationDelay: `${f.delay}s`,
        "--drift": `${f.drift}px`,
      }}
    />
  ));
}

export default function Scene({ layout = "inner", calm = false, sky = "day" }) {
  const [dims, setDims] = useState(null);
  const [scene, setSceneState] = useState({ gifts: 11, mode: null });
  const [gifts, setGifts] = useState([]); // [{ i, state }]
  const [sleigh, setSleigh] = useState({ x: -600, y: 80, s: 1, dx: 0, dy: 0, eY: "ease-in-out", on: false });
  const [moonClicks, setMoonClicks] = useState(0);
  const [rings, setRings] = useState([]);
  const [burst, setBurst] = useState(false);
  const reduced = useRef(false);
  const busy = useRef(false);
  const alive = useRef(true);
  const chimneyClicks = useRef(0);
  const ringId = useRef(0);
  const m = dims ? measure(dims.w, dims.h, layout) : null;
  const mRef = useRef(m);
  mRef.current = m;

  // Size and scene settings
  useEffect(() => {
    alive.current = true;
    reduced.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const onResize = () => setDims({ w: window.innerWidth, h: window.innerHeight });
    onResize();
    window.addEventListener("resize", onResize);
    const onScene = (e) => setSceneState((s) => ({ ...s, ...e.detail }));
    window.addEventListener("np-scene", onScene);
    if (window.__npScene) setSceneState((s) => ({ ...s, ...window.__npScene }));
    return () => {
      alive.current = false;
      window.removeEventListener("resize", onResize);
      window.removeEventListener("np-scene", onScene);
    };
  }, []);

  const [preview, setPreview] = useState(null);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("scene");
    if (q === "arrive" || q === "depart") setPreview(q);
  }, []);
  const mode = preview || scene.mode || seasonMode();
  const giftCount = clamp(0, scene.gifts ?? 11, 11);

  // Keep the gift pile in step with the count we've been told. When Santa switches
  // to delivering, empty the pile first so he has something to deliver.
  const lastMode = useRef(null);
  useEffect(() => {
    const fresh = lastMode.current !== mode;
    lastMode.current = mode;
    const empty = mode === "arrive" && !calm && !reduced.current;
    setGifts((g) => Array.from({ length: giftCount }, (_, i) => (!fresh && g[i]) || { i, state: empty ? "gone" : "shown" }));
  }, [giftCount, mode, calm]);

  // Sleigh moves: outer div carries X (linear), inner carries Y (eased) so the path curves.
  const place = useCallback(async (p) => {
    setSleigh((s) => ({ ...s, ...p, dx: 0, dy: 0, on: true }));
    await frame();
  }, []);
  const move = useCallback(async (p, ms, eY = "ease-in-out", eX = "linear") => {
    setSleigh((s) => ({ ...s, ...p, dx: ms, dy: ms, eY, eX }));
    await wait(ms);
  }, []);

  const flyby = useCallback(async () => {
    const mm = mRef.current;
    if (!mm || busy.current || reduced.current) return;
    busy.current = true;
    const w = window.innerWidth;
    await place({ x: -mm.sw, y: mm.moon.y + mm.moon.size * 1.6, s: 0.55 });
    play("flyby");
    await move({ x: w + 40, y: mm.moon.y - 10 }, 9000, "cubic-bezier(.3,.1,.6,1)");
    setSleigh((s) => ({ ...s, on: false }));
    busy.current = false;
  }, [place, move]);

  // The landing cycle: collect gifts (depart) or deliver them (arrive).
  const landing = useCallback(async () => {
    const mm = mRef.current;
    if (!mm || busy.current || reduced.current) return;
    busy.current = true;
    const { parked, sw } = mm;
    await place({ x: -sw - 40, y: mm.moon.y + 20, s: 1 });
    play("land");
    await move({ x: parked.x, y: parked.y }, 5200, "cubic-bezier(.2,.6,.4,1)", "cubic-bezier(.25,.6,.4,1)");
    if (!alive.current) return;
    hohoho();
    await wait(1400);
    const sleighCentre = parked.x + sw * 0.18;
    const count = window.__npScene?.gifts ?? 11;
    for (let i = 0; i < Math.min(count, 11); i++) {
      if (!alive.current) return;
      setGifts((g) => g.map((x) => (x.i === i ? { ...x, state: mode === "arrive" ? "pop" : "hop", hopTo: sleighCentre } : x)));
      play("gift", i);
      await wait(mode === "arrive" ? 260 : 220);
    }
    await wait(900);
    play("takeoff");
    await move({ x: window.innerWidth + 60, y: -mm.sh - 40 }, 4200, "cubic-bezier(.5,0,.8,.6)", "cubic-bezier(.4,0,.9,.7)");
    setSleigh((s) => ({ ...s, on: false }));
    if (mode === "depart") {
      // New wishes keep arriving: refill the pile.
      await wait(2500);
      for (let i = 0; i < Math.min(count, 11); i++) {
        if (!alive.current) return;
        setGifts((g) => g.map((x) => (x.i === i ? { ...x, state: "pop" } : x)));
        play("gift", i);
        await wait(320);
      }
    }
    busy.current = false;
  }, [place, move, mode]);

  // Timeline: one landing soon after load, then the odd flyby.
  useEffect(() => {
    if (!m || calm || reduced.current) return;
    const t1 = setTimeout(landing, mode === "arrive" ? 1200 : 3500);
    const t2 = setInterval(flyby, 42000);
    return () => {
      clearTimeout(t1);
      clearInterval(t2);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!m, calm, mode]);

  // Easter eggs: HOHOHO, outside flyby requests, shake mode, console note.
  useEffect(() => {
    let typed = "";
    const onKey = (e) => {
      const t = e.target;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.key.length !== 1) return;
      typed = (typed + e.key.toUpperCase()).slice(-6);
      if (typed === "HOHOHO") {
        typed = "";
        toast("Ho ho ho, Agent. Santa's doing a fly-past.");
        hohoho();
        flyby();
      }
    };
    const onFly = () => flyby();
    let last = 0;
    let shaken = false;
    const onMotion = (e) => {
      const a = e.accelerationIncludingGravity;
      if (!a) return;
      const mag = Math.abs(a.x || 0) + Math.abs(a.y || 0) + Math.abs(a.z || 0);
      if (last && Math.abs(mag - last) > 28) {
        if (!document.hidden && Date.now() - (window.__npShimmer || 0) > 3000) {
          window.__npShimmer = Date.now();
          play("shimmer");
        }
        setBurst(true);
        setTimeout(() => setBurst(false), 5000);
        if (!shaken) toast("You shook the snow globe.");
        shaken = true;
      }
      last = mag;
    };
    const onShake = () => window.addEventListener("devicemotion", onMotion);
    window.addEventListener("keydown", onKey);
    window.addEventListener("np-flyby", onFly);
    window.addEventListener("np-shake", onShake);
    if (!window.__npConsole) {
      window.__npConsole = true;
      console.log(
        "%cAgent, you're snooping in the wrong place.%c\nThe clues are out there in the studio, not in here.",
        "font: 700 16px Georgia; color: #b4232f",
        "font: 13px monospace; color: #5c5045"
      );
    }
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("np-flyby", onFly);
      window.removeEventListener("np-shake", onShake);
      window.removeEventListener("devicemotion", onMotion);
    };
  }, [flyby]);

  const moonCount = useRef(0);
  function clickMoon() {
    const n = (moonCount.current += 1);
    setMoonClicks(n);
    play(n === 5 ? "honk" : "tink");
    if (n === 5) {
      toast("Rudolph's on the case.");
      collectLetter("moon");
    }
  }

  function clickChimney() {
    const id = (ringId.current += 1);
    setRings((r) => [...r, id]);
    setTimeout(() => setRings((r) => r.filter((x) => x !== id)), 2500);
    play("puff");
    chimneyClicks.current += 1;
    if (chimneyClicks.current === 3) collectLetter("chimney");
  }

  if (!m) return <div className="scene" aria-hidden />;

  const night = sky === "night";
  // Two rows: six at the front, five tucked behind.
  const gw = m.treeH * 0.135;
  const slot = (k) => {
    const back = k >= 6;
    const col = back ? k - 6 : k;
    const rowN = back ? 5 : 6;
    const x = m.treeX + m.treeW / 2 - (rowN * gw * 0.92) / 2 + col * gw * 0.92 + (back ? gw * 0.1 : 0);
    return { x, lift: back ? gw * 0.42 : 0, back };
  };

  return (
    <div className="scene" aria-hidden={false}>
      {/* stars */}
      {night
        ? Array.from({ length: 36 }, (_, i) => (
            <span
              key={i}
              className="absolute rounded-full bg-snow"
              style={{
                left: `${(i * 37) % 100}%`,
                top: `${(i * 53) % 55}%`,
                width: i % 5 === 0 ? 3 : 2,
                height: i % 5 === 0 ? 3 : 2,
                opacity: 0.4 + ((i * 7) % 5) / 10,
              }}
            />
          ))
        : null}

      {/* moon (five clicks for a red nose) */}
      <button
        type="button"
        aria-label="The moon"
        onClick={clickMoon}
        className={`moon hit absolute ${moonClicks >= 5 ? "rudolph" : ""}`}
        style={{ left: m.moon.x, top: m.moon.y, width: m.moon.size, height: m.moon.size, zIndex: 30 }}
      />

      {/* far snow */}
      <SnowLayer seed="far" count={burst ? 90 : 38} size={[1.5, 3]} speed={[18, 30]} opacity={[0.45, 0.8]} />

      {/* far hill and pines */}
      <svg viewBox="0 0 1600 300" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-[36vh] min-h-[220px] w-full">
        <path d="M0 110 Q260 40 560 100 T1100 84 T1600 66 L1600 300 L0 300 Z" fill="var(--hill-far)" />
      </svg>
      {FAR_PINES.map(([left, hgt], i) => (
        <Pine
          key={i}
          fill={night ? "#25364a" : "#7d9aa6"}
          className="absolute"
          style={{ left: `${left}%`, bottom: `calc(max(36vh, 220px) * 0.66)`, height: `${hgt}vh`, width: `${hgt * 0.57}vh` }}
        />
      ))}
      <svg viewBox="0 0 1600 300" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-[36vh] min-h-[220px] w-full">
        <path d="M0 180 Q300 116 700 172 T1600 140 L1600 300 L0 300 Z" fill="var(--hill-mid)" />
        <path d="M0 248 Q400 198 900 236 T1600 214 L1600 300 L0 300 Z" fill="var(--hill-near)" />
      </svg>

      {/* cottage with chimney smoke (three clicks on the chimney) */}
      <div className="absolute" style={{ left: m.cottage.x, top: m.cottage.y, width: m.cottage.w }}>
        {[0, 1.5, 3].map((d) => (
          <span key={d} className="smoke" style={{ left: m.cottage.w * 0.68, top: -8, width: 16, height: 16, animationDelay: `${d}s` }} />
        ))}
        {rings.map((id) => (
          <span key={id} className="smoke-ring" style={{ left: m.cottage.w * 0.6, top: -20, width: 30, height: 30 }} />
        ))}
        <Cottage lit={night} onChimney={clickChimney} className="w-full" />
      </div>

      {/* tree and gifts */}
      <Tree className="absolute" style={{ left: m.treeX, top: m.groundY - m.treeH, width: m.treeW, height: m.treeH }} />
      {[...gifts].reverse().map((g) => {
        const k = g.i;
        const { x, lift, back } = slot(k);
        const size = gw * (0.78 + ((k * 7) % 4) * 0.1) * (back ? 0.9 : 1);
        if (g.state === "gone") return null;
        return (
          <Gift
            key={g.i}
            i={k}
            w={size}
            h={size * 0.93}
            className={`absolute ${g.state === "pop" ? "gift-pop" : g.state === "hop" ? "gift-hop" : ""}`}
            style={{
              left: x,
              top: m.groundY - size * 0.93 - lift + ((k * 5) % 3) * 3,
              "--hop-x": `${(g.hopTo ?? x) - x}px`,
              animationDelay: "0ms",
            }}
          />
        );
      })}

      {/* sleigh */}
      {sleigh.on ? (
        <div
          className="absolute left-0 top-0"
          style={{
            transform: `translateX(${sleigh.x}px)`,
            transition: `transform ${sleigh.dx}ms ${sleigh.eX || "linear"}`,
            zIndex: 4,
          }}
        >
          <div style={{ transform: `translateY(${sleigh.y}px)`, transition: `transform ${sleigh.dy}ms ${sleigh.eY}` }}>
            <div className="sleigh-bob" style={{ width: m.sw * sleigh.s }}>
              <Sleigh className="w-full" />
            </div>
          </div>
        </div>
      ) : null}

      {/* near snow, over the scene */}
      <SnowLayer seed="mid" count={burst ? 60 : 24} size={[3, 5]} speed={[11, 18]} opacity={[0.6, 0.95]} />
      <SnowLayer seed="near" count={burst ? 24 : 8} size={[6, 9]} speed={[7, 11]} opacity={[0.5, 0.85]} blur={1.2} />
    </div>
  );
}
