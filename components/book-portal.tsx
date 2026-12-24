"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import Link from "next/link";
import { getSupabase } from "@/lib/supabase";
import AuthModal from "@/components/AuthModal";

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
};

const ADMIN_EMAIL = "shuvgiri23@gmail.com";

export default function BookPortal() {
  const supabase = useMemo(() => getSupabase(), []);
  const [user, setUser] = useState<User | null>(null);
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [showAuth, setShowAuth] = useState(false);

  // Reader & Auto Audio (TTS) states
  const [readingBook, setReadingBook] = useState<Book | null>(null);
  const [speakingBookId, setSpeakingBookId] = useState<string | null>(null);
  const [fontSize, setFontSize] = useState<number>(18);

  const isAdmin = user?.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();

  const stopAudio = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingBookId(null);
  }, []);

  const toggleAudio = useCallback(
    (book: Book) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        alert("Aapke browser mein Audio/TTS supported nahi hai.");
        return;
      }

      if (speakingBookId === book.id) {
        stopAudio();
        return;
      }

      const textToRead = book.content_text?.trim();
      if (!textToRead) {
        alert("Is book ke liye readable audio text abhi available nahi hai.");
        return;
      }

      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(textToRead);
      const lang = book.language.toLowerCase();
      utterance.lang =
        lang.includes("hindi") || lang.includes("sanskrit")
          ? "hi-IN"
          : lang.includes("marathi")
            ? "mr-IN"
            : "en-IN";
      utterance.rate = 0.92;

      utterance.onend = () => setSpeakingBookId(null);
      utterance.onerror = () => setSpeakingBookId(null);

      setSpeakingBookId(book.id);
      window.speechSynthesis.speak(utterance);
    },
    [speakingBookId, stopAudio]
  );

  const loadBooks = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("books")
      .select("*")
      .eq("is_published", true)
      .order("created_at", { ascending: false });

    if (!error && data) {
      setBooks(data as Book[]);
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    void supabase.auth.getUser().then(({ data }) => {
      setUser(data.user);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    void loadBooks();

    return () => {
      listener.subscription.unsubscribe();
      stopAudio();
    };
  }, [supabase, loadBooks, stopAudio]);

  async function handleLogout() {
    if (!supabase) return;
    stopAudio();
    await supabase.auth.signOut();
    setUser(null);
  }

  const categories = useMemo(() => {
    const unique = new Set(books.map((b) => b.category || "Other"));
    return ["All", ...Array.from(unique)];
  }, [books]);

  const filteredBooks = useMemo(() => {
    return books.filter((b) => {
      const matchCategory =
        selectedCategory === "All" || b.category === selectedCategory;
      const q = search.trim().toLowerCase();
      const matchSearch =
        !q ||
        b.title.toLowerCase().includes(q) ||
        (b.description?.toLowerCase().includes(q) ?? false) ||
        b.category.toLowerCase().includes(q) ||
        b.language.toLowerCase().includes(q);
      return matchCategory && matchSearch;
    });
  }, [books, search, selectedCategory]);

  const displayName =
    (user?.user_metadata?.username as string | undefined) ||
    user?.email?.split("@")[0] ||
    "User";

  return (
    <div className="min-h-screen bg-[#120e0b] text-amber-50">
      {/* Sticky Navbar */}
      <header className="sticky top-0 z-40 border-b border-amber-500/15 bg-[#120e0b]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <Link href="/" className="text-lg font-black tracking-wide text-amber-400">
            Mantra & Books
          </Link>

          <div className="flex items-center gap-2.5 text-xs">
            {user ? (
              <>
                <span className="hidden text-amber-200/80 sm:inline">
                  Hi, <b className="text-amber-300">{displayName}</b>
                </span>
                {isAdmin && (
                  <Link
                    href="/admin"
                    className="rounded-lg bg-amber-500 px-3 py-1.5 font-black text-stone-950 hover:bg-amber-400"
                  >
                    Admin Panel
                  </Link>
                )}
                <button
                  onClick={() => void handleLogout()}
                  className="rounded-lg border border-amber-500/30 px-3 py-1.5 font-semibold text-amber-200 hover:bg-amber-500/10"
                >
                  Logout
                </button>
              </>
            ) : (
              <button
                onClick={() => setShowAuth(true)}
                className="rounded-lg bg-amber-500 px-4 py-2 font-black text-stone-950 hover:bg-amber-400"
              >
                Login / Sign Up
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
        <section className="space-y-4 text-center sm:text-left">
          <h1 className="text-2xl font-black text-amber-200 sm:text-4xl">
            Dainik Paath, Mantras & Study Books
          </h1>
          <p className="max-w-2xl text-sm text-amber-100/65">
            Shuddh Devanagari paath, saral Hindi arth, auto audio (Listen), aur zaroori PDF books ek hi jagah.
          </p>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Book, mantra, ya subject search karein..."
              className="w-full rounded-xl border border-amber-500/20 bg-[#1b1410] px-4 py-3 text-sm text-amber-50 outline-none placeholder:text-amber-200/40 focus:border-amber-400 sm:max-w-md"
            />
          </div>

          {categories.length > 1 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                    selectedCategory === cat
                      ? "bg-amber-500 text-stone-950"
                      : "border border-amber-500/20 bg-[#1b1410] text-amber-200/80 hover:border-amber-400/50"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Books Grid */}
        <section>
          {loading ? (
            <p className="py-12 text-center text-sm text-amber-200/60">
              Books load ho rahi hain...
            </p>
          ) : filteredBooks.length === 0 ? (
            <div className="rounded-2xl border border-amber-500/15 bg-[#1b1410] p-10 text-center text-sm text-amber-200/60">
              Koi book nahi mili.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredBooks.map((book) => {
                const hasAudioText = Boolean(book.content_text?.trim());
                const isSpeaking = speakingBookId === book.id;

                return (
                  <article
                    key={book.id}
                    className="flex flex-col justify-between rounded-2xl border border-amber-500/15 bg-[#1b1410] p-5 transition hover:border-amber-400/40"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                        <span className="rounded-full bg-amber-500/10 px-2.5 py-0.5 text-amber-300">
                          {book.category}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 ${
                            book.is_free
                              ? "bg-emerald-500/15 text-emerald-300"
                              : "bg-amber-500/15 text-amber-300"
                          }`}
                        >
                          {book.is_free ? "FREE" : "PAID"}
                        </span>
                      </div>

                      <h2 className="text-base font-black text-amber-100">
                        {book.title}
                      </h2>
                      <p className="text-xs text-amber-200/50">{book.language}</p>
                      {book.description && (
                        <p className="line-clamp-3 text-xs leading-relaxed text-amber-100/70">
                          {book.description}
                        </p>
                      )}
                    </div>

                    <div className="mt-5 flex flex-col gap-2">
                      {hasAudioText && (
                        <div className="flex gap-2">
                          <button
                            onClick={() => toggleAudio(book)}
                            className={`flex-1 rounded-lg px-3 py-2 text-xs font-black transition ${
                              isSpeaking
                                ? "bg-rose-500 text-white hover:bg-rose-400"
                                : "border border-amber-400/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
                            }`}
                          >
                            {isSpeaking ? "⏹ Stop Audio" : "🎧 Listen"}
                          </button>
                          <button
                            onClick={() => setReadingBook(book)}
                            className="flex-1 rounded-lg border border-amber-500/25 px-3 py-2 text-xs font-bold text-amber-100 hover:bg-amber-500/10"
                          >
                            📖 Read Text
                          </button>
                        </div>
                      )}

                      {book.pdf_url ? (
                        <a
                          href={book.pdf_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full rounded-lg bg-amber-500 py-2.5 text-center text-xs font-black text-stone-950 hover:bg-amber-400"
                        >
                          Open / Download PDF ↗
                        </a>
                      ) : !hasAudioText ? (
                        <span className="w-full rounded-lg border border-amber-500/20 py-2.5 text-center text-xs text-amber-200/50">
                          Content Coming Soon
                        </span>
                      ) : null}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Readable Text + Audio Popup Modal */}
      {readingBook && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl border border-amber-500/25 bg-[#1b1410] p-5 text-amber-50 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-amber-500/15 pb-3">
              <div>
                <h2 className="text-lg font-black text-amber-300">
                  {readingBook.title}
                </h2>
                <p className="text-xs text-amber-200/60">
                  {readingBook.category} · {readingBook.language}
                </p>
              </div>
              <button
                onClick={() => {
                  stopAudio();
                  setReadingBook(null);
                }}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-amber-500/30 text-sm font-bold text-amber-200 hover:bg-amber-500 hover:text-stone-950"
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs">
              <button
                onClick={() => toggleAudio(readingBook)}
                className={`rounded-lg px-4 py-2 font-black transition ${
                  speakingBookId === readingBook.id
                    ? "bg-rose-500 text-white hover:bg-rose-400"
                    : "bg-amber-500 text-stone-950 hover:bg-amber-400"
                }`}
              >
                {speakingBookId === readingBook.id ? "⏹ Stop Audio" : "🎧 Listen Now"}
              </button>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setFontSize((s) => Math.max(14, s - 2))}
                  className="rounded border border-amber-500/30 px-2.5 py-1 font-bold text-amber-200"
                >
                  A-
                </button>
                <span className="text-amber-200/70">{fontSize}px</span>
                <button
                  onClick={() => setFontSize((s) => Math.min(32, s + 2))}
                  className="rounded border border-amber-500/30 px-2.5 py-1 font-bold text-amber-200"
                >
                  A+
                </button>
              </div>
            </div>

            <div
              className="flex-1 overflow-y-auto whitespace-pre-wrap rounded-xl border border-amber-500/15 bg-black/25 p-4 leading-relaxed text-amber-50"
              style={{ fontSize: `${fontSize}px` }}
            >
              {readingBook.content_text}
            </div>
          </div>
        </div>
      )}

      {/* Login / Sign Up Modal Popup */}
      {showAuth && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-sm">
            <button
              onClick={() => setShowAuth(false)}
              className="absolute -top-3 -right-3 flex h-8 w-8 items-center justify-center rounded-full border border-amber-500/30 bg-[#1b1410] text-sm font-bold text-amber-200 hover:bg-amber-500 hover:text-stone-950"
              aria-label="Close"
            >
              ✕
            </button>
            <AuthModal
              onSuccess={() => {
                setShowAuth(false);
                void loadBooks();
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}