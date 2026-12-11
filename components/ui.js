"use client";

import { useEffect, useState } from "react";

export function Snow({ count = 40 }) {
  const [flakes, setFlakes] = useState([]);
  useEffect(() => {
    setFlakes(
      Array.from({ length: count }, (_, i) => ({
        id: i,
        left: Math.random() * 100,
        size: 2 + Math.random() * 4,
        duration: 9 + Math.random() * 14,
        delay: -Math.random() * 20,
        drift: (Math.random() - 0.5) * 80,
        opacity: 0.3 + Math.random() * 0.6,
      }))
    );
  }, [count]);
  return (
    <div className="snow" aria-hidden>
      {flakes.map((f) => (
        <span
          key={f.id}
          className="flake"
          style={{
            left: `${f.left}%`,
            width: f.size,
            height: f.size,
            opacity: f.opacity,
            animationDuration: `${f.duration}s`,
            animationDelay: `${f.delay}s`,
            "--drift": `${f.drift}px`,
          }}
        />
      ))}
    </div>
  );
}

const LIGHT_COLORS = ["#e8463f", "#f2c14e", "#5fb37c", "#5aa9e6", "#e86fb0"];

export function Lights({ n = 18 }) {
  return (
    <div className="relative no-print" aria-hidden>
      <svg className="absolute inset-x-0 top-0 h-6 w-full" preserveAspectRatio="none" viewBox="0 0 100 10">
        <path d="M0 2 Q 25 9 50 2 T 100 2" fill="none" stroke="#0a2a1f" strokeWidth="0.6" />
      </svg>
      <div className="lights pt-2">
        {Array.from({ length: n }, (_, i) => (
          <span
            key={i}
            style={{
              background: LIGHT_COLORS[i % LIGHT_COLORS.length],
              boxShadow: `0 0 10px ${LIGHT_COLORS[i % LIGHT_COLORS.length]}`,
              animationDelay: `${(i % 5) * 0.4}s`,
              marginTop: `${Math.sin((i / (n - 1)) * Math.PI * 2) * 4 + 4}px`,
            }}
          />
        ))}
      </div>
    </div>
  );
}

export function Shell({ children, wide = false }) {
  return (
    <>
      <Snow />
      <Lights />
      <main className={`relative z-10 mx-auto w-full px-4 pb-16 pt-6 ${wide ? "max-w-5xl" : "max-w-xl"}`}>{children}</main>
    </>
  );
}

export function Masthead({ kicker = "Tcules · Secret Santa 2026", title = "Operation North Pole", sub }) {
  return (
    <header className="mb-6 text-center text-snow">
      <p className="font-type text-xs uppercase tracking-[0.3em] text-gold/90">{kicker}</p>
      <h1 className="mt-2 font-display text-4xl font-black leading-none tracking-tight sm:text-5xl">{title}</h1>
      {sub ? <p className="mx-auto mt-3 max-w-sm text-sm text-snow/75">{sub}</p> : null}
    </header>
  );
}

export function Card({ children, className = "" }) {
  return <section className={`paper relative rounded-sm px-5 py-6 sm:px-7 ${className}`}>{children}</section>;
}

export function Button({ children, variant = "primary", className = "", ...props }) {
  const styles = {
    primary: "bg-berry text-snow hover:bg-berry-deep shadow-[0_6px_0_-1px_#6b111a] active:translate-y-0.5 active:shadow-[0_3px_0_-1px_#6b111a]",
    ghost: "bg-transparent text-ink hover:bg-ink/5 border border-ink/20",
    dark: "bg-pine text-snow hover:bg-pine-soft",
    light: "bg-snow/10 text-snow hover:bg-snow/20 border border-snow/20",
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
