import type { Metadata } from "next";
import BookPortal from "@/components/book-portal";

export const metadata: Metadata = {
  title: "Mantra & Study Books — Free Hanuman Chalisa Audio, NCERT & Granth PDFs",
  description:
    "Read Shri Hanuman Chalisa free with large font and Hindi Auto Audio (TTS). Unlock Mantra Sangrah, Hindu Granth, and NCERT study books starting at ₹51.",
  keywords: [
    "mantra sangrah pdf",
    "hanuman chalisa audio",
    "mantra siddhi book pdf",
    "ncert books pdf download",
    "hindu granth pdf hindi",
  ],
};

export default function HomePage() {
  return <BookPortal />;
}
