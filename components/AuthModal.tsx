"use client";

import { FormEvent, useState } from "react";
import { getSupabase } from "@/lib/supabase";

type Mode = "login" | "signup" | "forgot";

// Helper: agar user ne @ nahi likha to automatically @gmail.com laga dega
const toGmail = (input: string) => {
  const clean = input.trim().toLowerCase();
  if (clean.includes("@")) return clean;
  return `${clean.replace(/[^a-z0-9._-]/g, "")}@gmail.com`;
};

export default function AuthModal({ onSuccess }: { onSuccess?: () => void }) {
  const supabase = getSupabase();
  const [mode, setMode] = useState<Mode>("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setMsg("");
    setErr("");

    const cleanUser = username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "");
    if (cleanUser.length < 3) {
      setErr("Username kam se kam 3 letters ka hona chahiye.");
      setBusy(false);
      return;
    }

    const email = toGmail(cleanUser);

    if (mode === "signup") {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { username: cleanUser } },
      });

      if (error) {
        setErr(
          error.message.includes("already registered")
            ? "Ye username pehle se liya ja chuka hai! Login karein."
            : error.message
        );
        setBusy(false);
        return;
      }

      if (data.user) {
        await supabase.from("profiles").upsert({
          id: data.user.id,
          email,
        });
      }

      setMsg("Account ban gaya! Ab aap login ho chuke hain.");
      setBusy(false);
      if (onSuccess) onSuccess();
      else window.location.reload();
      return;
    }

    if (mode === "login") {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        setErr("Galat username ya password!");
        setBusy(false);
        return;
      }

      setBusy(false);
      if (onSuccess) onSuccess();
      else window.location.reload();
      return;
    }

    if (mode === "forgot") {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });

      if (error) {
        setErr(error.message);
        setBusy(false);
        return;
      }

      setMsg(`Password reset link ${email} par bhej diya gaya hai!`);
      setBusy(false);
    }
  }

  return (
    <div className="w-full max-w-sm rounded-2xl border border-amber-500/20 bg-[#1b1410] p-6 text-amber-50 shadow-xl">
      <h2 className="text-center text-xl font-black text-amber-300">
        {mode === "login"
          ? "Login Karein"
          : mode === "signup"
            ? "Naya Account Banayein"
            : "Password Reset"}
      </h2>

      {msg && (
        <p className="mt-3 rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
          {msg}
        </p>
      )}
      {err && (
        <p className="mt-3 rounded-lg border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
          {err}
        </p>
      )}

      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
        <div>
          <label className="mb-1 block text-xs text-amber-200/80">
            Username / ID
          </label>
          <input
            type="text"
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="e.g. shuvgiri23"
            className="w-full rounded-lg border border-amber-500/20 bg-black/30 px-3 py-2.5 text-sm outline-none focus:border-amber-400"
          />
        </div>

        {mode !== "forgot" && (
          <div>
            <label className="mb-1 block text-xs text-amber-200/80">
              Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full rounded-lg border border-amber-500/20 bg-black/30 px-3 py-2.5 text-sm outline-none focus:border-amber-400"
            />
          </div>
        )}

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-lg bg-amber-500 py-2.5 text-xs font-black text-stone-950 disabled:opacity-50"
        >
          {busy
            ? "Please wait..."
            : mode === "login"
              ? "Login"
              : mode === "signup"
                ? "Create Account"
                : "Send Reset Link"}
        </button>
      </form>

      <div className="mt-4 flex flex-col items-center gap-2 text-xs text-amber-200/70">
        {mode === "login" && (
          <>
            <button
              type="button"
              onClick={() => {
                setMode("forgot");
                setErr("");
                setMsg("");
              }}
              className="hover:text-amber-300"
            >
              Forgot Password?
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setErr("");
                setMsg("");
              }}
              className="font-bold text-amber-400 hover:underline"
            >
              Naya account banayein →
            </button>
          </>
        )}

        {mode !== "login" && (
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setErr("");
              setMsg("");
            }}
            className="font-bold text-amber-400 hover:underline"
          >
            ← Wapas Login par jayein
          </button>
        )}
      </div>
    </div>
  );
}