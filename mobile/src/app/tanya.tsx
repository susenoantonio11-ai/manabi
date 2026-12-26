import { useLocalSearchParams } from "expo-router";
import { Chat } from "@/ui/chat";

/** Dibuka dari dalam kelas: pertanyaan cepatnya tentang pelajaran yang sedang dibuka. */
export default function AskFromClass() {
  const { about } = useLocalSearchParams<{ about: string }>();
  return <Chat about={about} />;
}
