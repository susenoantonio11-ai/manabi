import {
  Bot,
  BookA,
  BookOpen,
  BookOpenText,
  CalendarCheck,
  ChartColumn,
  ClipboardCheck,
  Database,
  FileUp,
  GraduationCap,
  Headphones,
  House,
  Info,
  Languages,
  Layers,
  LibraryBig,
  ListChecks,
  MessagesSquare,
  Network,
  School,
  ScrollText,
  Settings,
  SquareLibrary,
  Timer,
  UsersRound,
  type LucideIcon,
} from "lucide-react";

/**
 * Struktur sidebar MANABI (Student Portal, Des 2026), mengikuti paket desain
 * MANABI_Student_Portal_Design_Package (master prompt bagian 3). Label dari locale `nav.item.<id>`,
 * jadi ikut language switcher. Href selalu route yang benar-benar ada.
 *
 * - Dashboard, About MANABI, dan Program sementara dikosongkan: route-nya mengarah ke Student Portal.
 * - Sensei dan Students (Tsunagu) belum punya halaman, jadi tampil sebagai "segera hadir" tanpa tautan.
 * - Content Studio dan Question Bank hanya untuk admin (UX saja, backend tetap menolak learner dengan 403).
 * - Manabi Studio berisi Course, Vocabulary, Kanji, Grammar, Choukai, dan Membaca (読解).
 * - `match` berisi prefix route lain yang ikut membuat menu aktif. Menu yang aktif adalah yang prefix-nya
 *   paling panjang, jadi /practice/choukai menyorot Choukai, bukan Course.
 */
export type NavNode = {
  id: string;
  icon: LucideIcon;
  /** Tidak ada href berarti grup (bisa dilipat) atau item "segera hadir" bila `soon`. */
  href?: string;
  match?: string[];
  adminOnly?: boolean;
  /** Badge kecil di kanan label, mis. "AI" untuk マナビ 先生. */
  badge?: string;
  /** Fitur belum tersedia: tampil redup dan tidak bisa diklik. */
  soon?: boolean;
  children?: NavNode[];
};

export const NAV: NavNode[] = [
  { id: "dashboard", href: "/dashboard", icon: House },
  { id: "about", href: "/about-manabi", icon: Info },
  { id: "program", href: "/program", icon: Layers },
  {
    id: "learning",
    icon: BookOpen,
    children: [
      { id: "studentPortal", href: "/student-portal", icon: School },
      {
        id: "manabiStudio",
        icon: Layers,
        children: [
          // Course = dashboard program (/course). Learning Center (/practice), materi, sesi, dan
          // Kosakata & Kanji (/cards) yang dibuka dari kartu program tetap menyorot Course.
          { id: "course", href: "/course", icon: BookOpenText, match: ["/practice", "/cards"] },
          { id: "vocabulary", href: "/library/vocabulary", icon: BookA },
          { id: "kanji", href: "/kanji", icon: SquareLibrary, match: ["/library/kanji"] },
          { id: "grammar", href: "/grammar", icon: Languages },
          { id: "choukai", href: "/practice/choukai", icon: Headphones },
          // Membaca 読解 (MANABI_Sidebar_Refresh: paling bawah): materi published berkategori reading dari katalog Learning Materials.
          { id: "reading", href: "/practice/reading", icon: ScrollText },
        ],
      },
    ],
  },
  {
    id: "academic",
    icon: GraduationCap,
    children: [
      {
        id: "assessment",
        icon: ClipboardCheck,
        children: [
          { id: "examClass", href: "/exam", icon: ListChecks },
          { id: "mockExam", href: "/mock-exam", icon: Timer },
        ],
      },
      { id: "myJourney", href: "/analytics", icon: ChartColumn },
      { id: "information", href: "/planner", icon: CalendarCheck },
      // Content Studio (admin) -> Save -> Question Bank (admin). Route lama /import, /grammar/import,
      // /media/chokai tetap ada (admin) dan menyorot Content Studio.
      {
        id: "contentStudio",
        href: "/resources/content-studio",
        icon: FileUp,
        adminOnly: true,
        match: ["/import", "/grammar/import", "/media/chokai"],
      },
      { id: "questionBank", href: "/resources/question-bank", icon: Database, adminOnly: true },
      { id: "libraryStudio", href: "/media", icon: LibraryBig, match: ["/resources/media-library"] },
    ],
  },
  {
    id: "tsunagu",
    icon: Network,
    children: [
      { id: "tsunaguSensei", icon: MessagesSquare, soon: true },
      { id: "tsunaguStudents", icon: UsersRound, soon: true },
      { id: "manabiSensei", href: "/tutor", icon: Bot, badge: "AI" },
    ],
  },
];

export const NAV_SETTINGS: NavNode = { id: "settings", href: "/settings", icon: Settings };

/** Halaman utama aplikasi setelah login dan tujuan menu yang dikosongkan sementara. */
export const HOME_PATH = "/student-portal";

const under = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`);

/** Semua item bertautan (daun) dalam urutan sidebar, termasuk Setting. */
export function navLinks(nodes: NavNode[] = [...NAV, NAV_SETTINGS]): NavNode[] {
  return nodes.flatMap((n) => (n.children ? navLinks(n.children) : n.href ? [n] : []));
}

/** Panjang prefix terpanjang yang cocok dengan path, atau -1 bila tidak cocok. */
function matchLength(path: string, link: NavNode): number {
  return Math.max(-1, ...[link.href, ...(link.match ?? [])].filter((p): p is string => !!p && under(path, p)).map((p) => p.length));
}

/** Id menu aktif untuk path ini: item dengan prefix terpanjang yang cocok. */
export function activeNavId(path: string): string | undefined {
  let best: { id: string; len: number } | undefined;
  for (const l of navLinks()) {
    const len = matchLength(path, l);
    if (len >= 0 && (!best || len > best.len)) best = { id: l.id, len };
  }
  return best?.id;
}

/** Apakah node (atau salah satu turunannya) adalah menu aktif. */
export function containsActive(node: NavNode, activeId: string | undefined): boolean {
  if (!activeId) return false;
  return node.id === activeId || !!node.children?.some((c) => containsActive(c, activeId));
}

/** Menu sesuai role sesi. Grup yang kosong setelah difilter disembunyikan. */
export function navFor(role: string | undefined, nodes: NavNode[] = NAV): NavNode[] {
  const isAdmin = role === "admin";
  return nodes.flatMap((n): NavNode[] => {
    if (n.adminOnly && !isAdmin) return [];
    if (!n.children) return [n];
    const children = navFor(role, n.children);
    return children.length ? [{ ...n, children }] : [];
  });
}

/** Id semua grup (untuk status buka/tutup default). */
export function navGroupIds(nodes: NavNode[] = NAV): string[] {
  return nodes.flatMap((n) => (n.children ? [n.id, ...navGroupIds(n.children)] : []));
}
