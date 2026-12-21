"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import Link from "next/link";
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
  user_id: string;
  user_email: string | null;
  plan_type: "pack_5" | "unlimited";
  amount_paid: number;
  payment_status: "pending" | "submitted" | "active" | "rejected";
  utr_number: string | null;
  created_at: string;
};

type Profile = {
  id: string;
  email: string;
  created_at: string;
};

const ADMIN_EMAIL = "shuvgiri23@gmail.com";

export default function AdminBooksPage() {
  const supabase = useMemo(() => getSupabase(), []);
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [books, setBooks] = useState<Book[]>([]);
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [editingBook, setEditingBook] = useState<Book | null>(null);
  const [notice, setNotice] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const isAdmin = user?.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();

  const loadData = useCallback(async () => {
    if (!supabase) return;
    const [bRes, mRes, pRes] = await Promise.all([
      supabase.from("books").select("*").order("created_at", { ascending: false }),
      supabase.from("memberships").select("*").order("created_at", { ascending: false }),
      supabase.from("profiles").select("*").order("created_at", { ascending: false }),
    ]);
    if (bRes.data) setBooks(bRes.data as Book[]);
    if (mRes.data) setMemberships(mRes.data as Membership[]);
    if (pRes.data) setProfiles(pRes.data as Profile[]);
  }, [supabase]);

  useEffect(() => {
    if (!supabase) {
      setChecking(false);
      return;
    }
    void supabase.auth.getUser().then(({ data }) => {
      setUser(data.user);
      setChecking(false);
    });
  }, [supabase]);

  useEffect(() => {
    if (isAdmin) void loadData();
  }, [isAdmin, loadData]);

  async function saveBook(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setNotice("");
    setErrorMsg("");

    const form = new FormData(e.currentTarget);
    const title = String(form.get("title") ?? "").trim();
    const slug =
      String(form.get("slug") ?? "").trim() ||
      title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") +
        "-" +
        Date.now();

    let pdfUrl = String(form.get("pdf_url") ?? "").trim() || null;
    const pdfFile = form.get("pdf_file") as File | null;

    if (pdfFile && pdfFile.size > 0) {
      const fileName = `${Date.now()}-${pdfFile.name.replace(/[^a-zA-Z0-9.-]/g, "_")}`;
      const { error: uploadErr } = await supabase.storage
        .from("books-pdf")
        .upload(fileName, pdfFile, {
          contentType: "application/pdf",
          upsert: false,
        });

      if (uploadErr) {
        setBusy(false);
        setErrorMsg(`PDF upload failed: ${uploadErr.message}`);
        return;
      }

      const { data: pub } = supabase.storage
        .from("books-pdf")
        .getPublicUrl(fileName);
      pdfUrl = pub.publicUrl;
    }

    const payload = {
      title,
      slug,
      category: String(form.get("category") ?? "Mantra Sangrah").trim(),
      language: String(form.get("language") ?? "Hindi").trim(),
      description: String(form.get("description") ?? "").trim() || null,
      content_text: String(form.get("content_text") ?? "").trim() || null,
      pdf_url: pdfUrl,
      seo_keywords: String(form.get("seo_keywords") ?? "").trim() || null,
      is_free: form.get("is_free") === "on",
      is_published: true,
    };

    const { error } = editingBook
      ? await supabase.from("books").update(payload).eq("id", editingBook.id)
      : await supabase.from("books").insert(payload);

    setBusy(false);
    if (error) {
      setErrorMsg(error.message);
      return;
    }

    e.currentTarget.reset();
    setNotice(
      editingBook
        ? "Book updated successfully!"
        : pdfFile && pdfFile.size > 0
          ? "Book published with PDF!"
          : "Book published successfully!"
    );
    setEditingBook(null);
    await loadData();
  }

  async function deleteBook(id: string, title: string) {
    if (!supabase) return;
    if (!confirm(`Delete "${title}"?`)) return;
    const { error } = await supabase.from("books").delete().eq("id", id);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setNotice("Book deleted.");
    await loadData();
  }

  async function updateMembership(id: string, status: "active" | "rejected") {
    if (!supabase) return;
    const { error } = await supabase
      .from("memberships")
      .update({ payment_status: status })
      .eq("id", id);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setNotice(`Membership marked as ${status}.`);
    await loadData();
  }

  if (checking) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#120e0b] text-amber-200/70">
        Loading admin panel...
      </main>
    );
  }

  if (!user || !isAdmin) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#120e0b] p-6 text-center text-amber-50">
        <div className="max-w-md rounded-2xl border border-amber-500/20 bg-[#1b1410] p-8">
          <h1 className="text-xl font-black text-amber-400">ADMIN ONLY</h1>
          <p className="mt-2 text-sm text-amber-100/65">
            Home page par <b>{ADMIN_EMAIL}</b> se login karein.
          </p>
          <Link
            href="/"
            className="mt-5 inline-block rounded-lg bg-amber-500 px-5 py-2 text-xs font-black text-stone-950"
          >
            Back to Home
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#120e0b] px-5 py-8 text-amber-50">
      <div className="mx-auto max-w-6xl space-y-10">
        <header className="flex items-center justify-between border-b border-amber-500/15 pb-4">
          <h1 className="text-2xl font-black text-amber-300">Books Admin Dashboard</h1>
          <Link
            href="/"
            className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-black text-stone-950"
          >
            View Site
          </Link>
        </header>

        {notice && (
          <p className="rounded-lg border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
            {notice}
          </p>
        )}
        {errorMsg && (
          <p className="rounded-lg border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
            {errorMsg}
          </p>
        )}

        {/* Membership Payments */}
        <section className="space-y-3">
          <h2 className="text-lg font-bold">Membership Payments ({memberships.length})</h2>
          <div className="overflow-x-auto rounded-xl border border-amber-500/15 bg-[#1b1410]">
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead className="border-b border-amber-500/15 text-amber-200/60">
                <tr>
                  <th className="px-4 py-3">User Email</th>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">UTR</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-amber-500/10">
                {memberships.map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-3 text-amber-100">{m.user_email || "—"}</td>
                    <td className="px-4 py-3 font-semibold">{m.plan_type}</td>
                    <td className="px-4 py-3">₹{m.amount_paid}</td>
                    <td className="px-4 py-3 font-mono text-amber-300">
                      {m.utr_number || "—"}
                    </td>
                    <td className="px-4 py-3 uppercase">{m.payment_status}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button
                          onClick={() => void updateMembership(m.id, "active")}
                          className="rounded bg-amber-500 px-2.5 py-1 font-bold text-stone-950"
                        >
                          Approve
                        </button>
                        <button
                          onClick={() => void updateMembership(m.id, "rejected")}
                          className="rounded border border-rose-400/30 px-2.5 py-1 text-rose-300"
                        >
                          Reject
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Registered Users */}
        <section className="space-y-3">
          <h2 className="text-lg font-bold">Registered Users ({profiles.length})</h2>
          <div className="overflow-x-auto rounded-xl border border-amber-500/15 bg-[#1b1410]">
            <table className="w-full min-w-[480px] text-left text-xs">
              <thead className="border-b border-amber-500/15 text-amber-200/60">
                <tr>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-amber-500/10">
                {profiles.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3 font-medium text-amber-100">{p.email}</td>
                    <td className="px-4 py-3 text-amber-200/60">
                      {new Date(p.created_at).toLocaleString("en-IN")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Publish / Edit Book */}
        <section id="book-form" className="rounded-2xl border border-amber-500/20 bg-[#1b1410] p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">
              {editingBook ? `Edit Book: ${editingBook.title}` : "Publish New Book"}
            </h2>
            {editingBook && (
              <button
                type="button"
                onClick={() => setEditingBook(null)}
                className="rounded border border-amber-500/30 px-3 py-1 text-xs text-amber-200"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <form
            key={editingBook?.id ?? "new"}
            onSubmit={saveBook}
            className="mt-4 grid gap-4 sm:grid-cols-2"
          >
            <input
              name="title"
              required
              defaultValue={editingBook?.title ?? ""}
              placeholder="Book Title"
              className="rounded-lg border border-amber-500/20 bg-black/30 px-3 py-2.5 text-sm outline-none focus:border-amber-400"
            />
            <input
              name="slug"
              defaultValue={editingBook?.slug ?? ""}
              placeholder="URL Slug (optional)"
              className="rounded-lg border border-amber-500/20 bg-black/30 px-3 py-2.5 text-sm outline-none focus:border-amber-400"
            />
            <input
              name="category"
              defaultValue={editingBook?.category ?? "Mantra Sangrah"}
              placeholder="Category"
              className="rounded-lg border border-amber-500/20 bg-black/30 px-3 py-2.5 text-sm outline-none focus:border-amber-400"
            />
            <input
              name="language"
              defaultValue={editingBook?.language ?? "Hindi"}
              placeholder="Language"
              className="rounded-lg border border-amber-500/20 bg-black/30 px-3 py-2.5 text-sm outline-none focus:border-amber-400"
            />
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs text-amber-200/80">
                Upload PDF File (optional)
              </label>
              <input
                type="file"
                name="pdf_file"
                accept="application/pdf"
                className="w-full rounded-lg border border-amber-500/20 bg-black/30 px-3 py-2 text-xs text-amber-100 file:mr-3 file:rounded-md file:border-0 file:bg-amber-500 file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-stone-950"
              />
            </div>
            <input
              name="pdf_url"
              defaultValue={editingBook?.pdf_url ?? ""}
              placeholder="Or paste PDF URL (optional)"
              className="rounded-lg border border-amber-500/20 bg-black/30 px-3 py-2.5 text-sm outline-none focus:border-amber-400 sm:col-span-2"
            />
            <input
              name="seo_keywords"
              defaultValue={editingBook?.seo_keywords ?? ""}
              placeholder="SEO Keywords (comma separated)"
              className="rounded-lg border border-amber-500/20 bg-black/30 px-3 py-2.5 text-sm outline-none focus:border-amber-400 sm:col-span-2"
            />
            <textarea
              name="description"
              rows={2}
              defaultValue={editingBook?.description ?? ""}
              placeholder="Short description"
              className="rounded-lg border border-amber-500/20 bg-black/30 px-3 py-2.5 text-sm outline-none focus:border-amber-400 sm:col-span-2"
            />
            <textarea
              name="content_text"
              rows={6}
              defaultValue={editingBook?.content_text ?? ""}
              placeholder="Readable text for large font & Auto Audio (TTS)"
              className="rounded-lg border border-amber-500/20 bg-black/30 px-3 py-2.5 text-sm outline-none focus:border-amber-400 sm:col-span-2"
            />
            <label className="flex items-center gap-2 text-xs text-amber-200/80">
              <input
                type="checkbox"
                name="is_free"
                defaultChecked={editingBook?.is_free ?? false}
              />{" "}
              Mark as Free Trial Book
            </label>
            <button
              disabled={busy}
              className="rounded-lg bg-amber-500 py-2.5 text-xs font-black text-stone-950 disabled:opacity-50"
            >
              {busy
                ? "Saving..."
                : editingBook
                  ? "Save Changes"
                  : "Publish Book"}
            </button>
          </form>
        </section>

        {/* Published Books List */}
        <section className="space-y-3">
          <h2 className="text-lg font-bold">Published Books ({books.length})</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {books.map((b) => (
              <div
                key={b.id}
                className="flex flex-col justify-between rounded-xl border border-amber-500/15 bg-[#1b1410] p-4 text-xs"
              >
                <div>
                  <p className="font-bold text-amber-100">{b.title}</p>
                  <p className="mt-1 text-amber-200/60">
                    {b.category} · {b.language} · {b.is_free ? "FREE" : "PAID"}
                  </p>
                  {b.pdf_url && (
                    <a
                      href={b.pdf_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1.5 inline-block text-amber-400 underline"
                    >
                      View attached PDF ↗
                    </a>
                  )}
                </div>
                <div className="mt-4 flex gap-2">
                  <button
                    onClick={() => {
                      setEditingBook(b);
                      document.getElementById("book-form")?.scrollIntoView({ behavior: "smooth" });
                    }}
                    className="rounded border border-amber-400/40 px-3 py-1 font-bold text-amber-300 hover:bg-amber-500 hover:text-stone-950"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => void deleteBook(b.id, b.title)}
                    className="rounded border border-rose-400/30 px-3 py-1 text-rose-300 hover:bg-rose-500/15"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}