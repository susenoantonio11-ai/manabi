import type { Metadata } from "next";
import { ConversationLanding } from "@/components/landing/conversation/conversation-landing";
import { DAILY_CONVERSATION_CLASS } from "@/lib/brand-assets";

const PAGE = "/practice/choukai";

// Halaman program Daily Conversation Class, terbuka untuk semua orang (docs/252)
export const metadata: Metadata = {
  title: { absolute: `${DAILY_CONVERSATION_CLASS} | MANABI 学び` },
  description: "Percakapan bahasa Jepang sehari-hari dari N5 sampai N1: dengarkan, tangkap maksudnya, lalu jawab dengan suaramu sendiri bersama Sensei.",
  alternates: { canonical: PAGE },
};

export default function Page() {
  return <ConversationLanding />;
}
