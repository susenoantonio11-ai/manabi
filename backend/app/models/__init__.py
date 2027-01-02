from app.models.content import (  # noqa: F401
    Document, ExtractedGrammar, JlptLevel, VocabExample, VocabSet, ExtractedQuestion, ExtractionJob, GrammarPattern, GrammarRelation, GrammarUserState, Kanji, Question,
    QuestionExplanation, QuestionOption, ReadingPassage, Tag, Vocabulary, question_grammar, question_kanji,
    question_tags, question_vocabulary,
)
from app.models.learning import (  # noqa: F401
    AIConversation, AIMessage, Bookmark, CardReview, CollectionContext, ExamSession, ExamSessionQuestion, KanjiNote, LearningProgress,
    QuestionRevision, MaterialPack, StudyCard, StudyNote, StudyPlan, StudyPlanItem, UserAnswer,
)
from app.models.kanji_library import (  # noqa: F401
    KanjiExample, KanjiLevelSource, KanjiMeaning, KanjiReading, KanjiSource, KanjiStrokeOrder,
)
from app.models.media import MediaAsset, MediaFolder  # noqa: F401
from app.models.user import AuditLog, RefreshToken, User, UserSettings  # noqa: F401
from app.models.transcription import Transcript, TranscriptionJob, TranscriptSegment, TranscriptTopic, TopicSegment  # noqa: F401
from app.models.choukai import (  # noqa: F401
    ChoukaiAttempt, ChoukaiExam, ChoukaiPdfExtraction, ChoukaiQuestion, ChoukaiResponse, ChoukaiSection, ChoukaiTemplate,
)
from app.models.learning_material import LearningMaterial, LearningMaterialAsset, LearningMaterialUserState  # noqa: F401
from app.models.question_bank import (  # noqa: F401
    QuestionBankFolder, QuestionBankRecord, QuestionBankRecordQuestion, QuestionBankRevision, QuestionBankTransfer, QuestionBankTransferEvent,
)
from app.models.app_secret import AppSecret  # noqa: F401
from app.models.site_setting import SiteSetting  # noqa: F401
from app.models.page_video import PageVideo  # noqa: F401
from app.models.curriculum_book import CurriculumBook, CurriculumFile  # noqa: F401
from app.models.student import StudentAccount  # noqa: F401
from app.models.enrollment import Enrollment, ProgramPackage  # noqa: F401
from app.models.lesson_explainer import LessonExplainer  # noqa: F401
from app.models.explainer_video import ExplainerVideo  # noqa: F401
from app.models.lesson_board import LessonBoard  # noqa: F401
from app.models.subtitle import ExplainerSubtitle  # noqa: F401
from app.models.lesson_topic import LessonTopic  # noqa: F401
from app.models.quiz_draft import QuizDraft  # noqa: F401
from app.models.explanation_draft import ExplanationDraft  # noqa: F401
from app.models.pattern_tip import PatternTip  # noqa: F401
from app.models.prep_pack import ExamPackPart, PrepPack, PrepPackQuestion  # noqa: F401
from app.models.question_report import QuestionReport  # noqa: F401
from app.models.class_tools import ClassNote, DictionaryGloss  # noqa: F401
from app.models.ai_text import AITextResult  # noqa: F401
from app.models.learning_record import Certificate, ClassStart, ReportShare, StudyPresence  # noqa: F401
from app.models.login_guard import PasswordReset, UserTotp  # noqa: F401
