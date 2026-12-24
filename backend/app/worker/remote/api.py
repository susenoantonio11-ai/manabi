"""API worker VPS: menerima job dari MANABI. Dijalankan di belakang Caddy (HTTPS) dan hanya bind ke
jaringan internal Docker.

POST /v1/jobs       Authorization: Bearer <WORKER_API_TOKEN>, body JobDispatch -> 202 (transkripsi)
POST /v1/documents  Authorization: Bearer <WORKER_API_TOKEN>, body {job_id, run} -> 202 (OCR dokumen scan)
POST /v1/explainer-videos  sama, body {job_id, run} -> 202 (video avatar papan Pembahasan, docs/65)
POST /v1/gestures   sama, body {job_id, run} -> 202 (kode gestur dan ekspresi video avatar, docs/83)
POST /v1/plain-videos  sama, body {job_id, name, url, upload} -> 202 (berkas unduhan video avatar, docs/99)
POST /v1/board-videos  sama, ditambah {pictures, stacked} -> 202 (video lengkap dengan papan, docs/101)
GET  /health   tanpa detail sensitif
"""
import hmac
import logging
from typing import Annotated, Literal

from fastapi import FastAPI, Header, HTTPException, status
from pydantic import BaseModel, Field

from app.schemas.transcription_worker import JobDispatch
from app.worker.remote.settings import get_remote_settings

log = logging.getLogger("manabi.worker.api")
cfg = get_remote_settings()
cfg.assert_ready()

app = FastAPI(title="MANABI AI Worker", version="1.0.0", docs_url=None, redoc_url=None, openapi_url=None)


def _check(authorization: str | None) -> None:
    given = (authorization or "").removeprefix("Bearer ").strip().encode()
    if not given or not hmac.compare_digest(given, cfg.worker_api_token.get_secret_value().encode()):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail="Unauthorized")


@app.get("/health")
def health():
    from app.worker.remote.tasks import rds
    try:
        rds().ping()
        queue = "ok"
    except Exception:  # noqa: BLE001
        queue = "unavailable"
    return {"status": "ok" if queue == "ok" else "degraded", "queue": queue}


@app.post("/v1/jobs", status_code=status.HTTP_202_ACCEPTED)
def create_job(body: JobDispatch, authorization: Annotated[str | None, Header()] = None):
    _check(authorization)
    from app.worker.remote.tasks import enqueue
    job = body.model_dump(mode="json")
    created = enqueue(job)
    log.info("Job %s percobaan %d %s", job["job_id"], job["attempt"], "masuk antrean" if created else "sudah ada")
    return {"job_id": job["job_id"], "status": "queued" if created else "duplicate"}


class VideoDispatch(BaseModel):
    job_id: str = Field(pattern=r"^[0-9a-fA-F-]{36}$")
    run: int = Field(ge=1)
    low: bool = False  # perapian ulang video lama: menunggu sampai unggahan baru selesai (docs/77)


class DocumentDispatch(BaseModel):
    job_id: str = Field(pattern=r"^[0-9a-fA-F-]{36}$")
    run: int = Field(ge=1)
    kind: Literal["document", "board"] = "document"  # board = materi papan video HeyGen (docs/75)


@app.post("/v1/documents", status_code=status.HTTP_202_ACCEPTED)
def create_document_job(body: DocumentDispatch, authorization: Annotated[str | None, Header()] = None):
    """Job OCR dokumen scan (lokal, Tesseract). Masuk antrean Celery yang sama dengan transkripsi."""
    _check(authorization)
    from app.worker.remote.tasks import enqueue_document
    created = enqueue_document(body.job_id, body.run, body.kind)
    log.info("Job OCR %s run %d %s", body.job_id, body.run, "masuk antrean" if created else "sudah ada")
    return {"job_id": body.job_id, "status": "queued" if created else "duplicate"}


@app.post("/v1/explainer-videos", status_code=status.HTTP_202_ACCEPTED)
def create_video_job(body: VideoDispatch, authorization: Annotated[str | None, Header()] = None):
    _check(authorization)
    from app.worker.remote.tasks import enqueue_video
    created = enqueue_video(body.job_id, body.run, body.low)
    log.info("Video papan %s run %d %s", body.job_id, body.run, "masuk antrean" if created else "sudah ada")
    return {"job_id": body.job_id, "status": "queued" if created else "duplicate"}


class GestureDispatch(BaseModel):
    job_id: str = Field(pattern=r"^[0-9a-fA-F-]{36}$")
    run: int = Field(ge=1)


@app.post("/v1/gestures", status_code=status.HTTP_202_ACCEPTED)
def create_gesture_job(body: GestureDispatch, authorization: Annotated[str | None, Header()] = None):
    _check(authorization)
    from app.worker.remote.tasks import enqueue_gestures
    enqueue_gestures(body.job_id, body.run)
    log.info("Gestur video %s percobaan %d masuk antrean", body.job_id, body.run)
    return {"job_id": body.job_id, "status": "queued"}


class PlainDispatch(BaseModel):
    job_id: str = Field(pattern=r"^[0-9a-fA-F-]{36}$")
    name: str = Field(pattern=r"^[0-9A-Za-z._-]{1,80}$")
    url: str
    upload: dict


class BoardVideoDispatch(PlainDispatch):
    pictures: str
    stacked: bool


@app.post("/v1/plain-videos", status_code=status.HTTP_202_ACCEPTED)
def create_plain_job(body: PlainDispatch, authorization: Annotated[str | None, Header()] = None):
    _check(authorization)
    return _plain(body)


@app.post("/v1/board-videos", status_code=status.HTTP_202_ACCEPTED)
def create_board_video_job(body: BoardVideoDispatch, authorization: Annotated[str | None, Header()] = None):
    _check(authorization)
    return _plain(body)


def _plain(body: PlainDispatch):
    from app.worker.remote.tasks import enqueue_plain
    state = enqueue_plain(body.model_dump())
    if state == "failed":
        raise HTTPException(status.HTTP_409_CONFLICT, detail="failed")
    if state == "queued":
        log.info("Berkas unduhan video %s masuk antrean", body.job_id)
    return {"job_id": body.job_id, "status": state}
