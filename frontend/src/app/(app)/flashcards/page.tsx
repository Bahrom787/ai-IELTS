import type { Metadata } from "next";

import { FlashcardsView } from "@/components/flashcards/flashcards-view";

export const metadata: Metadata = { title: "Карточки" };

export default function FlashcardsPage() {
  return <FlashcardsView />;
}
