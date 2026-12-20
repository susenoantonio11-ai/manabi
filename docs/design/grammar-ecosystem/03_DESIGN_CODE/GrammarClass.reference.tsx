/**
 * MANABI Grammar — UI composition reference (React/Next.js style).
 * Adapt to the actual component library and routing in the repository.
 * This is a design reference, not a replacement for existing app components.
 */
type ExamProgram = "JLPT" | "JFT";
type JLPTLevel = "N5" | "N4" | "N3" | "N2" | "N1";
type ClassTab = "Class" | "Slide" | "Materi" | "Latihan" | "Pembahasan";

type GrammarClassShellProps = {
  title: string;
  subtitle: string;
  roadmap: React.ReactNode;
  activeTab: ClassTab;
  onTabChange: (tab: ClassTab) => void;
  rightPanel: React.ReactNode;
  children: React.ReactNode;
  progress?: { completed: number; total: number };
  teacherActions?: React.ReactNode;
};

export function GrammarClassShell(props: GrammarClassShellProps) {
  const [roadmapOpen, setRoadmapOpen] = React.useState(true);
  const [rightPanelOpen, setRightPanelOpen] = React.useState(true);

  return (
    <main className="manabi-class">
      <header className="class-heading">
        <div>
          <p className="eyebrow">LEARNING CENTER / GRAMMAR</p>
          <h1>{props.title}</h1>
          <p>{props.subtitle}</p>
        </div>
        {props.progress && (
          <Progress
            completed={props.progress.completed}
            total={props.progress.total}
          />
        )}
      </header>

      <nav className="class-tabs" aria-label="Navigasi kelas">
        {(["Class", "Slide", "Materi", "Latihan", "Pembahasan"] as ClassTab[])
          .map((tab) => (
            <button
              key={tab}
              type="button"
              aria-current={props.activeTab === tab ? "page" : undefined}
              className={props.activeTab === tab ? "is-active" : ""}
              onClick={() => props.onTabChange(tab)}
            >
              {tab}
            </button>
          ))}
      </nav>

      <section className={`class-workspace ${roadmapOpen ? "" : "roadmap-hidden"} ${rightPanelOpen ? "" : "panel-hidden"}`}>
        <aside className="roadmap">
          <button
            type="button"
            className="collapse-control"
            aria-expanded={roadmapOpen}
            onClick={() => setRoadmapOpen((value) => !value)}
          >
            {roadmapOpen ? "Sembunyikan roadmap" : "Tampilkan roadmap"}
          </button>
          {roadmapOpen && props.roadmap}
        </aside>

        <section className="lesson-canvas">{props.children}</section>

        <aside className="learning-tools">
          <button
            type="button"
            className="collapse-control"
            aria-expanded={rightPanelOpen}
            onClick={() => setRightPanelOpen((value) => !value)}
          >
            {rightPanelOpen ? "Sembunyikan panel" : "Tampilkan panel"}
          </button>
          {rightPanelOpen && props.rightPanel}
        </aside>
      </section>
      {props.teacherActions && <div className="teacher-actions">{props.teacherActions}</div>}
    </main>
  );
}

export function GrammarProgramSelector({
  program, onProgramChange, level, onLevelChange,
}: {
  program: ExamProgram;
  onProgramChange: (value: ExamProgram) => void;
  level?: JLPTLevel;
  onLevelChange: (value?: JLPTLevel) => void;
}) {
  const levels: JLPTLevel[] = ["N5", "N4", "N3", "N2", "N1"];
  return (
    <section className="program-selector" aria-label="Program dan level">
      <div role="group" aria-label="Kategori ujian">
        {(["JLPT", "JFT"] as ExamProgram[]).map((item) => (
          <button
            type="button"
            key={item}
            aria-pressed={program === item}
            className={program === item ? "is-active" : ""}
            onClick={() => {
              onProgramChange(item);
              if (item === "JFT") onLevelChange(undefined);
            }}
          >
            {item}
          </button>
        ))}
      </div>
      {program === "JLPT" && (
        <div role="group" aria-label="Level JLPT">
          {levels.map((item) => (
            <button
              type="button"
              key={item}
              aria-pressed={level === item}
              onClick={() => onLevelChange(item)}
            >
              {item}
            </button>
          ))}
        </div>
      )}
      {program === "JFT" && <p>Pilih jalur dan metadata JFT yang tersedia di sistem.</p>}
    </section>
  );
}

export function GrammarReadingToolbar({
  showHiragana, onToggleHiragana, selectedLanguage, onLanguageChange,
}: {
  showHiragana: boolean;
  onToggleHiragana: () => void;
  selectedLanguage: string;
  onLanguageChange: (language: string) => void;
}) {
  return (
    <div className="reading-toolbar">
      <button type="button" aria-pressed={showHiragana} onClick={onToggleHiragana}>
        Hiragana {showHiragana ? "ON" : "OFF"}
      </button>
      <label>
        Terjemahan
        <select value={selectedLanguage} onChange={(e) => onLanguageChange(e.target.value)}>
          <option value="id">Indonesia</option>
          <option value="en">English</option>
        </select>
      </label>
      <button type="button" data-feature="existing-audio-reader">
        Audio Reader (TTS)
      </button>
    </div>
  );
}

// These are intentionally abstract: wire to the existing Question Bank,
// PDF/OCR, S3, Media Library, AI tutor and RBAC services after repository audit.
export const grammarIntegrationContracts = {
  teacherOnly: ["create", "edit", "delete", "publish"],
  contentInput: ["manual", "existing-pdf-import-and-extraction"],
  assets: ["existing-s3-storage-service"],
  publishTargets: ["resources-studio-media-library", "existing-question-bank"],
  tutor: "existing-manabi-sensei-service",
  translation: "existing-language-switcher",
  tts: "existing-audio-reader",
} as const;