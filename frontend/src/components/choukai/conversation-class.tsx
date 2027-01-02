"use client";

/** Daily Conversation Class: ?book=w5-1 membuka pertemuan buku 会話 (docs/248), selain itu percakapan dan paket mendengar MANABI. */
import { useSearchParams } from "next/navigation";
import { ChoukaiLearnClass } from "./choukai-learn-class";
import { bookLessonOf } from "./conversation-book";
import { ConversationBookClass } from "./conversation-book-class";

export function ConversationClass() {
  const asked = bookLessonOf(useSearchParams().get("book"));
  return asked ? <ConversationBookClass key={`${asked.book.slug}-${asked.n}`} {...asked} /> : <ChoukaiLearnClass />;
}
