"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import type { User } from "@supabase/supabase-js";
import Link from "next/link";
import { Volume2, Square, Lock, BookOpen, CheckCircle2, Search } from "lucide-react";
import { getSupabase } from "@/lib/supabase";

type Book = {
  id: string;
  title: string;
  slug: string;
  category: string;
  language: string;
  description: string | null;
  content_text: string | null;
  pdf_url: string | null;
  is_free: boolean;
  is_published: boolean;
  seo_keywords: string | null;
};

type Membership = {
  id: string;
  plan_type: "pack_5" | "unlimited";
  amount_paid: number;
  books_limit: number | null;
  payment_status: "pending" | "submitted" | "active" | "rejected";
  utr_number: string | null;
};

const ADMIN_EMAIL = "shuvgiri23@gmail.com";

const DEFAULT_HANUMAN_CHALISA: Book = {
  id: "free-hanuman-chalisa",
  title: "श्री हनुमान चालीसा (Free Trial)",
  slug: "shri-hanuman-chalisa",
  category: "Mantra Sangrah",
  language: "Hindi",
  description:
    "Read Shri Hanuman Chalisa in large, clear font with soft female Hindi Auto Audio (TTS) — always free for everyone.",
  content_text: [
    "श्री हनुमान चालीसा (Free Trial Reader)",
    "दोहा:",
    "श्रीगुरु चरन सरोज रज, निज मनु मुकुरु सुधारि।",
    "बरनउँ रघुबर बिमल जसु, जो दायकु फल चारि॥",
    "बुद्धिहीन तनु जानिके, सुमिरौं पवन-कुमार।",
    "बल बुधि बिद्या देहु मोहिं, हरहु कलेस बिकार॥",
  ].join("\n\n"),
  pdf_url: null,
  is_free: true,
  is_published: true,
  seo_keywords: "hanuman chalisa pdf, mantra sangrah pdf, free hanuman chalisa audio",
};

function pickFemaleHindiVoice(): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  const preferredNames = [
    "swara",
    "kalpana",
    "neerja",
    "heera",
    "google हिन्दी",
    "lekha",
    "female",
    "woman",
  ];
  const hiVoices = voices.filter((v) => v.lang.toLowerCase().startsWith("hi"));
  for (const name of preferredNames) {
    const match = hiVoices.find((v) => v.name.toLowerCase().includes(name));
    if (match) return match;
  }
  return hiVoices[0] ?? null;
}

export default function BookPortal() {
  const supabase = useMemo(() => getSupabase(), []);
  const [user, setUser] = useState<User | null>(null);
  const [books, setBooks] = useState<Book[]>([DEFAULT_HANUMAN_CHALISA]);
  const [membership, setMembership] = useState<Membership | null>(null);
  const [unlockedIds, setUnlockedIds] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [activeBook, setActiveBook] = useState<Book | null>(DEFAULT_HANUMAN_CHALISA);
  const [fontSize, setFontSize] = useState(22);
  const [speaking, setSpeaking] = useState(false);

  // Auth modal
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "signup" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMsg, setAuthMsg] = useState("");

  // Payment modal
  const [selectedPlan, setSelectedPlan] = useState<"pack_5" | "unlimited" | null>(null);
  const [utr, setUtr] = useState("");
  const [payMsg, setPayMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const speechRef = useRef<SpeechSynthesisUtterance | null>(null);

  const isAdmin = user?.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();
  const upiId = process.env.NEXT_PUBLIC_UPI_ID ?? "";
  const merchant = process.env.NEXT_PUBLIC_MERCHANT_NAME ?? "Mantra & Study Books";

  async function syncProfile(u: User) {
    if (!supabase || !u.email) return;
    await supabase
      .from("profiles")
      .upsert({ id: u.id, email: u.email }, { onConflict: "id" });
  }

  useEffect(() => {
    if (!supabase) return;
    let mounted = true;

    void supabase
      .from("books")
      .select("*")
      .eq("is_published", true)
      .order("is_free", { ascending: false })
      .order("created_at", { ascending: true })
      .then(({ data }) => {
        if (!mounted) return;
        const dbBooks = (data as Book[]) ?? [];
        const hasDefault = dbBooks.some(
          (b) => b.slug === DEFAULT_HANUMAN_CHALISA.slug
        );
        const merged = hasDefault ? dbBooks : [DEFAULT_HANUMAN_CHALISA, ...dbBooks];
        setBooks(merged);
        setActiveBook((prev) => prev ?? merged[0]);
      });

    void supabase.auth.getUser().then(({ data }) => {
      if (mounted) {
        setUser(data.user);
        if (data.user) void syncProfile(data.user);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_e, session) => {
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      if (nextUser) {
        void syncProfile(nextUser);
        setAuthOpen(false);
      }
    });

    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.getVoices();
      window.speechSynthesis.onvoiceschanged = () => {
        window.speechSynthesis.getVoices();
      };
    }

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [supabase]);

  useEffect(() => {
    if (!supabase || !user) {
      setMembership(null);
      setUnlockedIds([]);
      return;
    }

    let mounted = true;
    void supabase
      .from("memberships")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (mounted) setMembership((data as Membership) ?? null);
      });

    void supabase
      .from("user_books")
      .select("book_id")
      .eq("user_id", user.id)
      .then(({ data }) => {
        if (mounted && data) {
          setUnlockedIds(data.map((row: { book_id: string }) => row.book_id));
        }
      });

    return () => {
      mounted = false;
    };
  }, [supabase, user]);

  function canRead(book: Book) {
    if (book.is_free || book.slug === DEFAULT_HANUMAN_CHALISA.slug) return true;
    if (isAdmin) return true;
    if (membership?.payment_status !== "active") return false;
    if (membership.plan_type === "unlimited") return true;
    return unlockedIds.includes(book.id);
  }

  async function unlockBook(book: Book) {
    if (!supabase || !user) {
      setAuthMode("login");
      setAuthOpen(true);
      return;
    }
    if (membership?.payment_status !== "active") {
      setSelectedPlan("pack_5");
      return;
    }
    if (membership.plan_type === "pack_5" && unlockedIds.length >= 5) {
      alert("Aapne ₹51 pack ki 5 books use kar li hain. Unlimited access ke liye ₹251 plan lein.");
      setSelectedPlan("unlimited");
      return;
    }
    const { error } = await supabase.from("user_books").insert({
      user_id: user.id,
      book_id: book.id,
    });
    if (!error) {
      setUnlockedIds((prev) => [...prev, book.id]);
      setActiveBook(book);
    }
  }

  function toggleAudio(text: string | null) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      alert("Is browser mein Auto Audio (TTS) supported nahi hai.");
      return;
    }
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    if (!text?.trim()) return;
    window.speechSynthesis.cancel();

    const rhythmicText = text.replace(/\n+/g, "। ").replace(/॥/g, "॥ ");
    const utter = new SpeechSynthesisUtterance(rhythmicText);
    const voice = pickFemaleHindiVoice();
    if (voice) utter.voice = voice;
    utter.lang = voice?.lang || "hi-IN";
    utter.rate = 0.86;
    utter.pitch = 1.12;
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    speechRef.current = utter;
    setSpeaking(true);
    window.speechSynthesis.speak(utter);
  }

  async function handleAuth(e: FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setAuthMsg("");

    if (authMode === "login") {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) {
        setAuthMsg(error.message);
      } else if (data.user) {
        await syncProfile(data.user);
        setAuthOpen(false);
      }
    } else if (authMode === "signup") {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: window.location.origin },
      });
      if (error) {
        setAuthMsg(error.message);
      } else {
        if (data.user) await syncProfile(data.user);
        setAuthMsg(
          "Account ban gaya! Apna email inbox check karein aur confirmation link par click karein. Uske baad Email + Password se login karein."
        );
      }
    } else {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      setAuthMsg(
        error
          ? error.message
          : "Password reset link aapke email par bhej diya gaya hai."
      );
    }

    setBusy(false);
  }

  async function submitMembershipPayment(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !user || !selectedPlan) return;
    if (!utr.trim()) {
      setPayMsg("Please 12-digit UTR / Ref number daalein.");
      return;
    }
    setBusy(true);
    setPayMsg("");
    const amount = selectedPlan === "pack_5" ? 51 : 251;
    const { data, error } = await supabase
      .from("memberships")
      .insert({
        user_id: user.id,
        user_email: user.email ?? null,
        plan_type: selectedPlan,
        amount_paid: amount,
        books_limit: selectedPlan === "pack_5" ? 5 : null,
        payment_status: "submitted",
        utr_number: utr.trim(),
      })
      .select("*")
      .single();
    setBusy(false);
    if (error) {
      setPayMsg(error.message);
      return;
    }
    setMembership(data as Membership);
    setUtr("");
    setPayMsg("Payment submit ho gaya! Admin approve karte hi aapka plan active ho jayega.");
  }

  const categories = ["All", ...Array.from(new Set(books.map((b) => b.category)))];
  const filteredBooks = books.filter((b) => {
    const matchCat = category === "All" || b.category === category;
    const q = search.trim().toLowerCase();
    const matchQuery =
      !q ||
      b.title.toLowerCase().includes(q) ||
      (b.seo_keywords ?? "").toLowerCase().includes(q) ||
      b.category.toLowerCase().includes(q);
    return matchCat && matchQuery;
  });

  const planAmount = selectedPlan === "pack_5" ? 51 : 251;
  const upiLink =
    selectedPlan && upiId
      ? `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(merchant)}&am=${planAmount}&cu=INR&tn=${encodeURIComponent(`Books ${selectedPlan}`)}`
      : "";

  return (
    <main className="min-h-screen bg-[#120e0b] text-amber-50">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-amber-500/15 bg-[#120e0b]/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-amber-500 font-black text-stone-950">
              ॐ
            </span>
            <div>
              <h1 className="text-base font-bold leading-none">Mantra &amp; Study Books</h1>
              <p className="mt-1 text-[11px] text-amber-200/60">
                Free Trial · Audio Reader · Study PDFs
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {isAdmin && (
              <Link
                href="/admin"
                className="rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-xs font-bold text-amber-300 hover:bg-amber-500 hover:text-stone-950"
              >
                Admin Panel
              </Link>
            )}
            {user ? (
              <button
                onClick={() => void supabase?.auth.signOut()}
                className="rounded-lg border border-amber-500/25 px-3 py-2 text-xs font-semibold text-amber-100 hover:border-amber-400"
              >
                {user.email?.split("@")[0]} · Sign out
              </button>
            ) : (
              <button
                onClick={() => {
                  setAuthMode("login");
                  setAuthMsg("");
                  setAuthOpen(true);
                }}
                className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-black text-stone-950 hover:bg-amber-400"
              >
                Login / Sign Up
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl space-y-12 px-5 py-10">
        {/* Hero / Free Trial Reader */}
        {activeBook && (
          <section className="rounded-2xl border border-amber-500/25 bg-[#1b1410] p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-amber-500/15 pb-5">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-[11px] font-bold text-amber-300">
                  <BookOpen className="h-3.5 w-3.5" />
                  {activeBook.is_free ? "FREE TRIAL" : activeBook.category}
                </span>
                <h2 className="mt-3 text-2xl font-bold text-amber-100 sm:text-3xl">
                  {activeBook.title}
                </h2>
                {activeBook.description && (
                  <p className="mt-1.5 max-w-2xl text-sm text-amber-100/65">
                    {activeBook.description}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setFontSize((s) => Math.max(16, s - 2))}
                  className="rounded-lg border border-amber-500/25 px-3 py-2 text-xs font-bold hover:border-amber-400"
                >
                  A-
                </button>
                <button
                  onClick={() => setFontSize((s) => Math.min(36, s + 2))}
                  className="rounded-lg border border-amber-500/25 px-3 py-2 text-xs font-bold hover:border-amber-400"
                >
                  A+
                </button>
                <button
                  onClick={() => toggleAudio(activeBook.content_text)}
                  className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-black text-stone-950 hover:bg-amber-400"
                >
                  {speaking ? (
                    <Square className="h-3.5 w-3.5" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" />
                  )}
                  {speaking ? "Stop Audio" : "Listen Audio"}
                </button>
              </div>
            </div>

            <div
              className="mt-6 whitespace-pre-line leading-relaxed text-amber-50/90"
              style={{ fontSize: `${fontSize}px` }}
            >
              {activeBook.content_text ||
                "Is book ka text admin panel se update hone par yahan dikhega."}
            </div>

            {activeBook.pdf_url && canRead(activeBook) && (
              <div className="mt-6 flex flex-wrap gap-3">
                <a
                  href={activeBook.pdf_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg border border-amber-400/40 bg-amber-500/10 px-4 py-2.5 text-xs font-bold text-amber-300 hover:bg-amber-500 hover:text-stone-950"
                >
                  Open PDF ↗
                </a>
                <a
                  href={activeBook.pdf_url}
                  download
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-xs font-black text-stone-950 hover:bg-amber-400"
                >
                  Download PDF ↓
                </a>
              </div>
            )}
          </section>
        )}

        {/* Membership Plans */}
        <section id="plans" className="space-y-4">
          <div>
            <h2 className="text-2xl font-bold text-amber-100">Membership Plans</h2>
            <p className="text-sm text-amber-100/60">
              Ek baar join karein — koi hidden charges nahi. Payment seedha UPI se.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <div className="rounded-2xl border border-amber-500/20 bg-[#1b1410] p-6">
              <p className="text-xs font-bold uppercase tracking-wider text-amber-400">
                Starter Pack
              </p>
              <p className="mt-2 text-4xl font-black text-amber-50">
                ₹51 <span className="text-sm font-normal text-amber-200/60">/ 5 books</span>
              </p>
              <ul className="mt-4 space-y-2 text-sm text-amber-100/75">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-amber-400" /> Koi bhi 5 books unlock karein
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-amber-400" /> Large font + Auto Audio (TTS)
                </li>
              </ul>
              <button
                onClick={() => {
                  if (!user) {
                    setAuthMode("login");
                    return setAuthOpen(true);
                  }
                  setSelectedPlan("pack_5");
                  setPayMsg("");
                }}
                className="mt-6 w-full rounded-lg border border-amber-400/50 py-2.5 text-sm font-bold text-amber-300 hover:bg-amber-500 hover:text-stone-950"
              >
                Choose ₹51 Plan
              </button>
            </div>

            <div className="rounded-2xl border-2 border-amber-500 bg-[#221812] p-6">
              <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
                Best Value · All Access
              </p>
              <p className="mt-2 text-4xl font-black text-amber-50">
                ₹251 <span className="text-sm font-normal text-amber-200/60">/ unlimited</span>
              </p>
              <ul className="mt-4 space-y-2 text-sm text-amber-100/80">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-amber-400" /> Saari Mantra &amp; Study Books unlock
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-amber-400" /> Future mein add hone wali books bhi included
                </li>
              </ul>
              <button
                onClick={() => {
                  if (!user) {
                    setAuthMode("login");
                    return setAuthOpen(true);
                  }
                  setSelectedPlan("unlimited");
                  setPayMsg("");
                }}
                className="mt-6 w-full rounded-lg bg-amber-500 py-2.5 text-sm font-black text-stone-950 hover:bg-amber-400"
              >
                Choose ₹251 Unlimited
              </button>
            </div>
          </div>
        </section>

        {/* Books Library */}
        <section className="space-y-5">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <h2 className="text-2xl font-bold text-amber-100">Library</h2>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-amber-200/50" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search mantra, NCERT..."
                  className="rounded-lg border border-amber-500/20 bg-[#1b1410] py-2 pl-9 pr-3 text-xs outline-none focus:border-amber-400"
                />
              </div>
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setCategory(cat)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                    category === cat
                      ? "bg-amber-500 text-stone-950"
                      : "border border-amber-500/20 text-amber-100/70"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredBooks.map((book) => {
              const unlocked = canRead(book);
              return (
                <article
                  key={book.id}
                  className="flex flex-col justify-between rounded-xl border border-amber-500/15 bg-[#1b1410] p-5"
                >
                  <div>
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="text-amber-400">{book.category}</span>
                      <span className="text-amber-100/50">{book.language}</span>
                    </div>
                    <h3 className="mt-2 text-lg font-bold text-amber-50">{book.title}</h3>
                    {book.description && (
                      <p className="mt-1.5 line-clamp-2 text-xs text-amber-100/60">
                        {book.description}
                      </p>
                    )}
                  </div>

                  <button
                    onClick={() => {
                      if (unlocked) {
                        setActiveBook(book);
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      } else {
                        void unlockBook(book);
                      }
                    }}
                    className={`mt-5 flex w-full items-center justify-center gap-2 rounded-lg py-2.5 text-xs font-bold ${
                      unlocked
                        ? "bg-amber-500 text-stone-950 hover:bg-amber-400"
                        : "border border-amber-500/30 text-amber-300 hover:bg-amber-500/10"
                    }`}
                  >
                    {unlocked ? (
                      <>
                        <BookOpen className="h-3.5 w-3.5" /> Read Now
                      </>
                    ) : (
                      <>
                        <Lock className="h-3.5 w-3.5" /> Unlock Book
                      </>
                    )}
                  </button>
                </article>
              );
            })}
          </div>
        </section>
      </div>

      {/* Login / Sign Up / Forgot Password Modal */}
      {authOpen && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4"
          onClick={() => setAuthOpen(false)}
        >
          <form
            onSubmit={handleAuth}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-amber-500/25 bg-[#1b1410] p-6"
          >
            <div className="mb-4 flex gap-2 border-b border-amber-500/15 pb-3 text-xs font-bold">
              <button
                type="button"
                onClick={() => {
                  setAuthMode("login");
                  setAuthMsg("");
                }}
                className={`rounded-md px-3 py-1.5 ${
                  authMode === "login"
                    ? "bg-amber-500 text-stone-950"
                    : "text-amber-200/70"
                }`}
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode("signup");
                  setAuthMsg("");
                }}
                className={`rounded-md px-3 py-1.5 ${
                  authMode === "signup"
                    ? "bg-amber-500 text-stone-950"
                    : "text-amber-200/70"
                }`}
              >
                Create Account
              </button>
            </div>

            <h3 className="text-lg font-bold text-amber-100">
              {authMode === "login"
                ? "Welcome Back"
                : authMode === "signup"
                  ? "Create Account"
                  : "Reset Password"}
            </h3>

            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-4 w-full rounded-lg border border-amber-500/20 bg-black/30 px-3 py-2.5 text-sm outline-none focus:border-amber-400"
            />

            {authMode !== "forgot" && (
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (min 6 chars)"
                className="mt-3 w-full rounded-lg border border-amber-500/20 bg-black/30 px-3 py-2.5 text-sm outline-none focus:border-amber-400"
              />
            )}

            <button
              disabled={busy}
              className="mt-4 w-full rounded-lg bg-amber-500 py-2.5 text-xs font-black text-stone-950 disabled:opacity-50"
            >
              {busy
                ? "Please wait..."
                : authMode === "login"
                  ? "Login"
                  : authMode === "signup"
                    ? "Sign Up"
                    : "Send Reset Link"}
            </button>

            {authMode === "login" && (
              <button
                type="button"
                onClick={() => {
                  setAuthMode("forgot");
                  setAuthMsg("");
                }}
                className="mt-3 block w-full text-center text-xs text-amber-300/80 hover:underline"
              >
                Forgot Password?
              </button>
            )}
            {authMode === "forgot" && (
              <button
                type="button"
                onClick={() => {
                  setAuthMode("login");
                  setAuthMsg("");
                }}
                className="mt-3 block w-full text-center text-xs text-amber-300/80 hover:underline"
              >
                Back to Login
              </button>
            )}

            {authMsg && <p className="mt-3 text-xs text-amber-300">{authMsg}</p>}
          </form>
        </div>
      )}

      {/* UPI Payment Modal */}
      {selectedPlan && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4"
          onClick={() => setSelectedPlan(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-amber-500/25 bg-[#1b1410] p-6"
          >
            <h3 className="text-lg font-bold text-amber-100">
              Activate {selectedPlan === "pack_5" ? "₹51 (5 Books)" : "₹251 (Unlimited)"}
            </h3>

            {upiLink ? (
              <div className="my-4 flex flex-col items-center gap-3 rounded-xl bg-white p-4">
                <QRCodeSVG size={150} value={upiLink} />
                <a
                  href={upiLink}
                  className="w-full rounded-lg bg-amber-500 py-2 text-center text-xs font-black text-stone-950"
                >
                  Open UPI App · ₹{planAmount}
                </a>
              </div>
            ) : (
              <p className="my-4 rounded-lg border border-amber-400/25 bg-amber-500/10 p-3 text-xs text-amber-200">
                Set <code>NEXT_PUBLIC_UPI_ID</code> in <code>.env.local</code> to show your QR &amp; UPI link.
              </p>
            )}

            <form onSubmit={submitMembershipPayment} className="space-y-3">
              <input
                value={utr}
                onChange={(e) => setUtr(e.target.value)}
                required
                placeholder="Enter 12-digit UTR / Ref ID"
                className="w-full rounded-lg border border-amber-500/20 bg-black/30 px-3 py-2.5 text-sm outline-none focus:border-amber-400"
              />
              <button
                disabled={busy}
                className="w-full rounded-lg bg-amber-500 py-2.5 text-xs font-black text-stone-950 disabled:opacity-50"
              >
                {busy ? "Submitting..." : "I Have Paid — Submit UTR"}
              </button>
              {payMsg && <p className="text-xs text-amber-300">{payMsg}</p>}
            </form>
          </div>
        </div>
      )}
    </main>
  );
}