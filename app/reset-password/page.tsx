"use client";

import { FormEvent, useMemo, useState } from "react";
import Link from "next/link";
import { getSupabase } from "@/lib/supabase";

export default function ResetPasswordPage() {
  const supabase = useMemo(() => getSupabase(), []);
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleReset(e: FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setMsg("");
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    setMsg(
      error
        ? error.message
        : "Password successfully update ho gaya! Ab aap Login kar sakte hain."
    );
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#120e0b] p-4 text-amber-50">
      <form
        onSubmit={handleReset}
        className="w-full max-w-sm rounded-2xl border border-amber-500/25 bg-[#1b1410] p-6"
      >
        <h1 className="text-lg font-bold text-amber-100">Set New Password</h1>
        <input
          type="password"
          required
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="New password (min 6 chars)"
          className="mt-4 w-full rounded-lg border border-amber-500/20 bg-black/30 px-3 py-2.5 text-sm outline-none focus:border-amber-400"
        />
        <button
          disabled={busy}
          className="mt-4 w-full rounded-lg bg-amber-500 py-2.5 text-xs font-black text-stone-950 disabled:opacity-50"
        >
          {busy ? "Updating..." : "Update Password"}
        </button>
        {msg && <p className="mt-3 text-xs text-amber-300">{msg}</p>}
        <Link
          href="/"
          className="mt-4 block text-center text-xs text-amber-200/70 hover:underline"
        >
          Back to Home
        </Link>
      </form>
    </main>
  );
}
