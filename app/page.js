"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, readSession, saveSession } from "@/lib/api";
import { play } from "@/lib/sound";
import { Button, ErrorNote, Masthead, Postmark, Shell, Stamp } from "@/components/ui";

export default function Home() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (readSession("agent")) router.replace("/mission");
  }, [router]);

  async function enter(e) {
    e.preventDefault();
    if (!code.trim()) return play("nope"), setError("Type the code from your envelope.");
    setBusy(true);
    setError("");
    try {
      await api.agentGet(code);
      play("ok");
      saveSession("agent", code.trim().toUpperCase());
      router.push("/mission");
    } catch (err) {
      play("nope");
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <Shell layout="home">
      <Masthead
        align="left"
        title="Operation North Pole"
        sub="Eleven agents. Eleven secret targets. One very festive cover-up, run out of Santa's sorting office."
      />

      {/* Check-in, as a parcel tag */}
      <section className="relative mt-8">
        <div
          className="paper relative rounded-md px-5 pb-6 pt-7 sm:px-7"
          style={{ clipPath: "polygon(0 22px, 22px 0, 100% 0, 100% 100%, 22px 100%, 0 calc(100% - 22px))" }}
        >
          <span aria-hidden className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 rounded-full border-[3px] border-gold bg-sky/60" />
          <div className="pl-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-type text-xs uppercase tracking-[0.25em] text-ink-soft">Agent check-in</p>
                <h2 className="mt-2 font-display text-2xl font-bold text-ink">Present your papers</h2>
              </div>
              <Stamp edge="#f7f0e1" bg="#2c5338" rotate={4} value="11 NP" className="h-[70px] w-14 shrink-0 text-snow">
                <span className="flex h-full items-center justify-center pb-2 text-2xl" aria-hidden>
                  ❄
                </span>
              </Stamp>
            </div>
            <p className="mt-2 max-w-sm text-sm text-ink-soft">
              Your secret code is printed on the card in your envelope. Don't share it, don't hint at it, don't lose it.
            </p>

            <form onSubmit={enter} className="mt-6">
              <label htmlFor="code" className="font-type text-[13px] text-ink">
                Secret code
              </label>
              <input
                id="code"
                value={code}
                onChange={(e) => {
                  if (e.target.value.length > code.length) play("key");
                  setCode(e.target.value.toUpperCase());
                }}
                placeholder="e.g. HOLLY-7K2Q"
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                className="mt-1 w-full rounded-md border-2 border-dashed border-ink/35 bg-snow/70 px-4 py-4 text-center font-type text-2xl tracking-[0.2em] text-ink outline-none focus:border-berry"
              />
              <ErrorNote>{error}</ErrorNote>
              <Button type="submit" disabled={busy} className="mt-5 w-full py-4 text-base">
                {busy ? "Checking clearance…" : "Open my file"}
              </Button>
            </form>
          </div>
        </div>
        <Postmark size={70} className="pointer-events-none absolute -bottom-6 -right-3 rotate-[-10deg]" label="SORTING OFFICE · NORTH POLE ·" />
      </section>

      <ol className="mt-12 grid gap-2.5 text-sm">
        {[
          ["01", "Intake", "Tell HQ a little about yourself, inform on two teammates, and post your wishlist to Santa."],
          ["02", "The draw", "A sealed dossier arrives about the teammate you're gifting."],
          ["03", "Decode", "Snoop around the studio until the clues point to one person."],
          ["04", "Missions", "Collect stamps to unlock their exact wishes, without getting caught."],
          ["05", "Mystery Night", "Claim your gift with your ticket. Find out who snitched."],
        ].map(([n, t, d]) => (
          <li key={n} className="flex overflow-hidden rounded-md bg-paper/90 shadow-sm">
            <span className="flex w-12 shrink-0 items-center justify-center border-r-2 border-dashed border-ink/20 font-type text-base text-berry">
              {n}
            </span>
            <span className="px-4 py-3 text-ink">
              <span className="font-semibold">{t}.</span> {d}
            </span>
          </li>
        ))}
      </ol>
    </Shell>
  );
}
