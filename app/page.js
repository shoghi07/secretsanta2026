"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, readSession, saveSession } from "@/lib/api";
import { Button, Card, ErrorNote, Masthead, Shell } from "@/components/ui";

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
    if (!code.trim()) return setError("Type the code from your envelope.");
    setBusy(true);
    setError("");
    try {
      await api.agentGet(code);
      saveSession("agent", code.trim().toUpperCase());
      router.push("/mission");
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <Shell>
      <Masthead sub="Eleven agents. Eleven secret targets. One very festive cover-up." />

      <Card>
        <div className="absolute right-4 top-4">
          <span className="stamp text-xs">Top secret</span>
        </div>
        <p className="font-type text-xs uppercase tracking-[0.25em] text-ink-soft">Agent check-in</p>
        <h2 className="mt-2 font-display text-2xl font-bold text-ink">Enter your secret code</h2>
        <p className="mt-2 text-sm text-ink-soft">
          It's printed on the card in your envelope. Don't share it, don't hint at it, don't lose it.
        </p>

        <form onSubmit={enter} className="mt-6">
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="e.g. HOLLY-7K2Q"
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            aria-label="Secret code"
            className="w-full rounded-md border-2 border-dashed border-ink/30 bg-snow/60 px-4 py-4 text-center font-type text-2xl tracking-[0.2em] text-ink outline-none focus:border-berry"
          />
          <ErrorNote>{error}</ErrorNote>
          <Button type="submit" disabled={busy} className="mt-5 w-full py-4 text-base">
            {busy ? "Checking clearance…" : "Open my file"}
          </Button>
        </form>
      </Card>

      <ol className="mt-8 grid gap-3 text-sm text-snow/80">
        {[
          ["01", "Intake", "Tell HQ a little about yourself, inform on two teammates, and file your wishlist."],
          ["02", "The draw", "Get a sealed dossier about the teammate you're gifting."],
          ["03", "Decode", "Snoop around the studio until the clues point to one person."],
          ["04", "Missions", "Unlock their exact wishes, without getting caught."],
          ["05", "Mystery Night", "Claim your gift with your code. Find out who snitched."],
        ].map(([n, t, d]) => (
          <li key={n} className="flex gap-4 rounded-md border border-snow/10 bg-snow/5 px-4 py-3">
            <span className="font-type text-gold">{n}</span>
            <span>
              <span className="font-semibold text-snow">{t}.</span> {d}
            </span>
          </li>
        ))}
      </ol>
    </Shell>
  );
}
