"use client";

import { useEffect, useState } from "react";

import Scene from "@/components/Scene";
import { collectLetter, foundLetters, LETTER_SPOTS, skyFor } from "@/lib/eggs";
import { initSound, play, setMusic, setSound, setTrack, soundState } from "@/lib/sound";

function Toasts() {
  const [items, setItems] = useState([]);
  useEffect(() => {
    const on = (e) => {
      const id = Math.random();
      setItems((x) => [...x.slice(-2), { id, text: e.detail }]);
      play("toast");
      setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), 4200);
    };
    window.addEventListener("np-toast", on);
    return () => window.removeEventListener("np-toast", on);
  }, []);
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-5 z-[70] flex flex-col items-center gap-2 px-4">
      {items.map((t) => (
        <p
          key={t.id}
          className="toast-in relative left-1/2 max-w-sm -translate-x-1/2 rounded-md border-2 border-dashed border-berry/50 bg-paper px-4 py-2.5 text-center font-type text-sm text-ink shadow-lg"
        >
          {t.text}
        </p>
      ))}
    </div>
  );
}

function ShakeToggle() {
  const [show, setShow] = useState(false);
  const [on, setOn] = useState(false);
  useEffect(() => {
    setShow(typeof window !== "undefined" && "DeviceMotionEvent" in window && window.matchMedia("(pointer: coarse)").matches);
  }, []);
  if (!show || on) return null;
  return (
    <button
      onClick={async () => {
        try {
          const D = window.DeviceMotionEvent;
          if (typeof D.requestPermission === "function" && (await D.requestPermission()) !== "granted") return;
          window.dispatchEvent(new CustomEvent("np-shake"));
          setOn(true);
        } catch {}
      }}
      className="text-xs text-sky-ink underline underline-offset-4"
    >
      Snow globe mode
    </button>
  );
}

export function Shell({ children, wide = false, layout = "inner", calm = false, sky: forced }) {
  const [sky, setSky] = useState(forced || "day");
  useEffect(() => {
    initSound();
    setTrack(calm ? null : window.__npTrack || "main");
  }, [calm]);
  useEffect(() => {
    const pick = () => {
      const q = new URLSearchParams(window.location.search).get("sky");
      setSky(forced || (q === "night" || q === "day" ? q : skyFor()));
    };
    pick();
    const t = setInterval(pick, 60000);
    return () => clearInterval(t);
  }, [forced]);
  useEffect(() => {
    document.documentElement.dataset.sky = sky;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", sky === "night" ? "#131c2c" : "#8fb1c3");
  }, [sky]);

  const width = layout === "home" ? "max-w-xl lg:ml-[7vw] lg:mr-0" : wide ? "max-w-5xl" : "max-w-xl";
  return (
    <>
      <Scene layout={layout} calm={calm} sky={sky} />
      <main
        className={`pointer-events-none relative z-10 mx-auto w-full px-4 pb-[38vh] pt-5 [&>*]:pointer-events-auto ${width}`}
      >
        <TopBar />
        {children}
        <div className="no-print mt-8 flex justify-center">
          <ShakeToggle />
        </div>
      </main>
      <Toasts />
    </>
  );
}

function TopBar() {
  return (
    <div className="no-print mb-6 flex items-center gap-2 pr-16 font-type text-[11px] uppercase tracking-[0.25em] text-sky-ink">
      <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-current text-[9px] tracking-normal">NP</span>
      <span className="truncate">North Pole Post Office</span>
      <SoundToggles />
    </div>
  );
}

function SoundToggles() {
  const [st, setSt] = useState({ enabled: false, music: true });
  useEffect(() => {
    const sync = () => setSt(soundState());
    sync();
    window.addEventListener("np-sound", sync);
    return () => window.removeEventListener("np-sound", sync);
  }, []);
  const pill = "inline-flex h-8 items-center gap-1.5 rounded-full border-2 border-current px-2.5 text-[10px] tracking-[0.15em] transition hover:opacity-80";
  return (
    <div className="ml-auto flex shrink-0 items-center gap-1.5">
      <button type="button" aria-pressed={st.enabled} onClick={() => setSound(!st.enabled)} className={pill} title={st.enabled ? "Turn sound off" : "Turn sound on"}>
        <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" aria-hidden>
          <path d="M3 7h3l4-4v14l-4-4H3z" fill="currentColor" />
          {st.enabled ? (
            <path d="M13 6.5a5 5 0 0 1 0 7M15.5 4a8.5 8.5 0 0 1 0 12" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" />
          ) : (
            <path d="M13 7l5 6M18 7l-5 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          )}
        </svg>
        <span>{st.enabled ? "Sound on" : "Sound off"}</span>
      </button>
      {st.enabled ? (
        <button
          type="button"
          aria-pressed={st.music}
          aria-label={st.music ? "Music on. Turn music off" : "Music off. Turn music on"}
          onClick={() => setMusic(!st.music)}
          className={`${pill} px-2 ${st.music ? "" : "opacity-60"}`}
        >
          <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" aria-hidden>
            <path d="M8 15.5a2.5 2.5 0 1 1-1-2V4l9-2v11.5a2.5 2.5 0 1 1-1-2V5.2L8 6.6z" fill="currentColor" />
            {st.music ? null : <path d="M3 3l14 14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />}
          </svg>
        </button>
      ) : null}
    </div>
  );
}

export function Masthead({ kicker = "Tcules · Secret Santa 2026", title = "Operation North Pole", sub, align = "center" }) {
  const left = align === "left";
  return (
    <header className={`mb-6 ${left ? "text-left" : "text-center"}`}>
      <p className="font-type text-xs uppercase tracking-[0.3em] text-sky-ink">{kicker}</p>
      <h1
        className={`mt-2 text-balance font-display font-black uppercase leading-[0.92] tracking-tight text-sky-accent ${
          left ? "text-5xl sm:text-6xl" : "text-[2.5rem] sm:text-5xl"
        }`}
      >
        {title}
      </h1>
      {sub ? <p className={`mt-3 max-w-sm text-[15px] text-sky-ink ${left ? "" : "mx-auto"}`}>{sub}</p> : null}
    </header>
  );
}

// A postage stamp. Pass the edge colour and the inner colour.
export function Stamp({ children, edge = "#f7f0e1", bg = "#b4232f", className = "", value, rotate = 0, style }) {
  return (
    <div className={`postage inline-block ${className}`} style={{ "--edge": edge, transform: `rotate(${rotate}deg)`, ...style }}>
      <div className="relative h-full w-full" style={{ background: bg }}>
        {children}
        {value ? <span className="absolute bottom-1 right-1.5 font-type text-[10px] leading-none opacity-90">{value}</span> : null}
      </div>
    </div>
  );
}

// A round postmark with wavy cancel lines.
export function Postmark({ date, label = "NORTH POLE · POST OFFICE ·", size = 92, color = "#b4232f", className = "", waves = true }) {
  const d = date || new Date();
  const day = d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" }).toUpperCase();
  const id = `pm-${size}-${label.length}`;
  return (
    <svg viewBox="0 0 160 100" width={size * 1.6} height={size} className={className} aria-hidden style={{ mixBlendMode: "multiply" }}>
      <defs>
        <path id={id} d="M50 50 m-34 0 a34 34 0 1 1 68 0 a34 34 0 1 1 -68 0" />
      </defs>
      <g fill="none" stroke={color} opacity="0.85">
        <circle cx="50" cy="50" r="44" strokeWidth="2.5" />
        <circle cx="50" cy="50" r="26" strokeWidth="1.5" />
        {waves
          ? [36, 46, 56, 66].map((y) => <path key={y} d={`M96 ${y} q8 -6 16 0 t16 0 t16 0 t14 0`} strokeWidth="2.5" />)
          : null}
      </g>
      <text fill={color} opacity="0.85" fontFamily="Special Elite, monospace" fontSize="9.5" letterSpacing="1.5">
        <textPath href={`#${id}`}>{label}</textPath>
      </text>
      <text x="50" y="47" textAnchor="middle" fill={color} opacity="0.85" fontFamily="Special Elite, monospace" fontSize="11">
        {day}
      </text>
      <text x="50" y="60" textAnchor="middle" fill={color} opacity="0.85" fontFamily="Special Elite, monospace" fontSize="10">
        {d.getFullYear()}
      </text>
    </svg>
  );
}

// One of the six hidden letters. Small and quiet on purpose.
export function HiddenStamp({ spot, className = "" }) {
  const [found, setFound] = useState(false);
  useEffect(() => setFound(foundLetters().includes(spot)), [spot]);
  const letter = LETTER_SPOTS[spot];
  return (
    <button
      type="button"
      aria-label="A small hidden stamp"
      onClick={() => (collectLetter(spot), setFound(true))}
      className={`group inline-block opacity-70 transition hover:opacity-100 ${className}`}
    >
      <Stamp edge="#ecdfc4" bg={found ? "#2c5338" : "#d9cdb2"} className="h-9 w-7">
        <span className={`flex h-full items-center justify-center font-display text-sm font-black ${found ? "text-snow" : "text-ink/25"}`}>
          {letter}
        </span>
      </Stamp>
    </button>
  );
}

export function Card({ children, className = "", airmail = false, blue = false, tone = "paper" }) {
  const inner = `${tone === "telegram" ? "paper telegram" : "paper"} relative rounded-sm px-5 py-6 sm:px-7`;
  if (airmail) {
    return (
      <section className={`airmail relative ${blue ? "blue" : ""}`}>
        <div className={`${inner} ${className}`}>{children}</div>
      </section>
    );
  }
  return <section className={`${inner} ${className}`}>{children}</section>;
}

export function Button({ children, variant = "primary", className = "", ...props }) {
  const styles = {
    primary: "bg-berry text-snow hover:bg-berry-deep shadow-[0_6px_0_-1px_#6b111a] active:translate-y-0.5 active:shadow-[0_3px_0_-1px_#6b111a]",
    ghost: "bg-transparent text-ink hover:bg-ink/5 border border-ink/20",
    dark: "bg-pine text-snow hover:bg-pine-soft",
    light: "bg-paper/90 text-ink hover:bg-paper border border-ink/15",
  };
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-md px-5 py-3 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${styles[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Field({ label, help, children }) {
  return (
    <label className="block">
      <span className="font-type text-[13px] leading-snug text-ink">{label}</span>
      {children}
      {help ? <span className="mt-1 block text-xs text-ink-soft">{help}</span> : null}
    </label>
  );
}

export function AutoTextarea({ value, onChange, ...props }) {
  return (
    <textarea
      rows={1}
      value={value}
      onChange={(e) => {
        e.target.style.height = "auto";
        e.target.style.height = `${e.target.scrollHeight}px`;
        onChange(e.target.value);
      }}
      ref={(el) => {
        if (el) {
          el.style.height = "auto";
          el.style.height = `${el.scrollHeight}px`;
        }
      }}
      className="field"
      {...props}
    />
  );
}

export function ErrorNote({ children }) {
  if (!children) return null;
  return (
    <p role="alert" className="mt-3 rounded-md border border-berry/30 bg-berry/10 px-3 py-2 text-sm text-berry-deep">
      {children}
    </p>
  );
}

// Plays one effect when a page appears (if sound is on and allowed).
export function PlayOnMount({ name }) {
  useEffect(() => {
    const t = setTimeout(() => play(name), 300);
    return () => clearTimeout(t);
  }, [name]);
  return null;
}
