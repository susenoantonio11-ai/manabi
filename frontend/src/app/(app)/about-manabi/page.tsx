import { redirect } from "next/navigation";

/** Menu About MANABI sementara dikosongkan dan langsung membuka Learning > Student Portal. */
export default function Page() {
  redirect("/student-portal");
}
