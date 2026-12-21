# Claude Prompt 01 — Audit First, No Code Changes

Read this package and audit the MANABI repository. Do not edit code, run migrations, or deploy.

Identify:
1. Choukai routes/pages/components and design tokens.
2. Actual Course/Module/Lesson records and IDs for Introduce to Japanese.
3. Existing audio/video upload, media storage, streaming, transcript, segmentation, AI Worker endpoints.
4. Existing document-import frontend and backend dependencies.
5. Question Bank, Media Library, publish, progress, role and permission mechanisms.
6. Existing valid category/level values and API contracts.
7. Tests and deployment topology.

NON-NEGOTIABLE: Do not delete, rewrite, disable, replace, or refactor backend services, AI Worker, extraction, transcription, segmentation, queue, callback, storage, or API. Do not remove backend document-import capability. The intended change is frontend presentation and workflow logic, reusing existing capabilities. Student download protections must remain.

Deliver architecture/file-path map, current flow, gap analysis, proposed files to change/add, risks and compatibility plan. Stop and wait for owner approval.
