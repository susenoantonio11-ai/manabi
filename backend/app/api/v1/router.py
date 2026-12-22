from fastapi import APIRouter

from app.api.deps import StudentGate

from app.api.v1.endpoints import ai, ai_keys, explainers, study, analytics, auth, choukai, collect, content_studio, mail_settings, site_settings, student_portal, dashboard, grammar, health, imports, jlpt, kanji_library, learning_materials, library, media, planner, practice, programs, question_bank, questions, study_cards, transcriptions, transcriptions_internal, documents_internal, uploads, users, vocab

api_router = APIRouter()
# Fitur belajar (Manabi Studio, Academic, Tsunagu) butuh login Student Portal. Admin selalu lolos.
STUDENT = StudentGate
api_router.include_router(health.router)
api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(site_settings.router)
api_router.include_router(dashboard.router)
api_router.include_router(questions.router, dependencies=[STUDENT])
api_router.include_router(questions.notes_router, dependencies=[STUDENT])
api_router.include_router(imports.router)
api_router.include_router(ai.router, dependencies=[STUDENT])
api_router.include_router(study.router, dependencies=[STUDENT])
api_router.include_router(explainers.router, dependencies=[STUDENT])
api_router.include_router(explainers.admin_router)
api_router.include_router(ai_keys.router)
api_router.include_router(grammar.router, dependencies=[STUDENT])
api_router.include_router(practice.router, dependencies=[STUDENT])
api_router.include_router(analytics.router, dependencies=[STUDENT])
api_router.include_router(planner.router)
api_router.include_router(study_cards.router, dependencies=[STUDENT])
api_router.include_router(transcriptions.router)
api_router.include_router(transcriptions_internal.router)
api_router.include_router(documents_internal.router)
api_router.include_router(media.router, dependencies=[STUDENT])
api_router.include_router(library.router, dependencies=[STUDENT])
api_router.include_router(collect.router)
api_router.include_router(vocab.router, dependencies=[STUDENT])
api_router.include_router(kanji_library.router, dependencies=[STUDENT])
api_router.include_router(uploads.router)
api_router.include_router(choukai.router, dependencies=[STUDENT])
api_router.include_router(learning_materials.router, dependencies=[STUDENT])
api_router.include_router(jlpt.router, dependencies=[STUDENT])
api_router.include_router(content_studio.router)
api_router.include_router(question_bank.router)
api_router.include_router(student_portal.router)
api_router.include_router(programs.router)
api_router.include_router(mail_settings.router)
