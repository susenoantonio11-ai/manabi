"""Mesin speech-to-text: faster-whisper (CTranslate2) di CPU, plus deteksi bahasa terbatas id/ja.

Catatan bahasa:
- Whisper sering memberi label Melayu (ms) untuk audio bahasa Indonesia karena keduanya sangat mirip,
  sehingga probabilitas ms dijumlahkan ke id sebelum memilih bahasa.
- Tugas selalu "transcribe" (bukan "translate"): teks tetap dalam bahasa aslinya.
"""
import logging
import math
import threading
from collections.abc import Callable, Iterator
from dataclasses import dataclass, field

import numpy as np

log = logging.getLogger("manabi.worker.asr")

# Ukuran model yang boleh dipilih user. Nama repo resmi dipakai faster-whisper saat mengunduh.
ALLOWED_MODELS = {"small": "small", "medium": "medium"}
# Perkiraan RAM puncak per model int8 di CPU (MB), dipakai untuk membatasi job bersamaan.
MODEL_RAM_MB = {"small": 1200, "medium": 2800}


@dataclass
class LanguageGuess:
    language: str          # id | ja | kode lain dari Whisper
    probability: float
    probs: dict[str, float]


@dataclass
class RawSegment:
    start: float
    end: float
    text: str
    confidence: float | None
    avg_logprob: float
    no_speech_prob: float
    words: list[tuple[str, float, float, float]] = field(default_factory=list)  # (kata, mulai, selesai, keyakinan)


def pick_language(all_probs: list[tuple[str, float]] | dict[str, float]) -> LanguageGuess:
    probs = dict(all_probs)
    p_id = probs.get("id", 0.0) + probs.get("ms", 0.0) + probs.get("jw", 0.0) + probs.get("su", 0.0)
    p_ja = probs.get("ja", 0.0)
    share = {"id": p_id, "ja": p_ja, "en": probs.get("en", 0.0)}
    top, p_top = max(probs.items(), key=lambda kv: kv[1]) if probs else ("id", 0.0)
    if top not in ("id", "ms", "jw", "su", "ja") and p_top > 0.6 and p_id + p_ja < 0.2:
        return LanguageGuess(top, p_top, share)  # bahasa lain, jangan dipaksa
    lang, p = ("ja", p_ja) if p_ja >= p_id else ("id", p_id)
    return LanguageGuess(lang, p, share)


SHORTEST = 800   # potongan pendek diberi ruang paling sedikit 8 detik (1 bingkai = 10 md)


def _model(*args, **kw):
    """WhisperModel yang tidak menghitung ruang kosong. Whisper selalu menggenapi audio menjadi 30 detik, padahal ucapan
    di video pelajaran sering hanya 1 sampai 4 detik. Dengan `short` menyala, ruang kosong itu dipotong. Dipakai untuk menebak bahasa,
    sekitar lima sampai sepuluh kali lebih cepat dengan tebakan yang sama (docs/77)."""
    from faster_whisper import WhisperModel

    class ShortWhisper(WhisperModel):
        short = False

        def encode(self, features: np.ndarray):
            if self.short:
                used = np.flatnonzero(np.abs(features).max(axis=tuple(range(features.ndim - 1))) > 0)
                size = max(SHORTEST, int(used[-1]) + 1 + 200 if len(used) else 0)
                features = np.ascontiguousarray(features[..., :min(size, features.shape[-1])])
            return super().encode(features)

    return ShortWhisper(*args, **kw)


class FasterWhisperEngine:
    """Satu model per proses (dimuat sekali, dipakai ulang antar job)."""

    def __init__(self, model_size: str, device: str = "cpu", compute_type: str = "int8",
                 cpu_threads: int = 0, download_root: str | None = None, beam_size: int = 5):
        if model_size not in ALLOWED_MODELS:
            raise ValueError(f"Model tidak dikenal: {model_size}")
        self.model_size = model_size
        self.beam_size = beam_size
        self._lock = threading.Lock()
        self.model = _model(ALLOWED_MODELS[model_size], device=device, compute_type=compute_type,
                            cpu_threads=cpu_threads, download_root=download_root)

    def detect_language(self, audio: np.ndarray, short: bool = False) -> LanguageGuess:
        with self._lock:
            self.model.short = short
            _lang, _p, all_probs = self.model.detect_language(audio=audio)
        return pick_language(all_probs)

    def speech(self, audio: np.ndarray) -> list[tuple[int, int]]:
        """Bagian yang berisi ucapan (indeks sampel 16 kHz), dipisah di setiap jeda pendek."""
        from faster_whisper.vad import VadOptions, get_speech_timestamps
        opt = VadOptions(min_silence_duration_ms=300, speech_pad_ms=120, max_speech_duration_s=20)
        return [(c["start"], c["end"]) for c in get_speech_timestamps(audio, opt)]

    def transcribe(self, audio: np.ndarray, language: str, should_stop: Callable[[], bool] | None = None,
                   prompt: str | None = None) -> Iterator[RawSegment]:
        """Generator segmen (detik relatif terhadap awal audio). prompt = contoh ejaan (mis. kanji) dari materi."""
        with self._lock:
            self.model.short = False  # menulis ucapan tetap dengan jendela penuh, jendela pendek menurunkan ketepatan kata
            segments, _info = self.model.transcribe(
                audio, language=language, task="transcribe", beam_size=self.beam_size,
                vad_filter=True, vad_parameters={"min_silence_duration_ms": 500, "speech_pad_ms": 200},
                word_timestamps=True, condition_on_previous_text=False,
                hallucination_silence_threshold=2.0, initial_prompt=prompt or None,
            )
            for s in segments:
                if should_stop and should_stop():
                    return
                words = [w.probability for w in (s.words or []) if w.probability is not None]
                conf = float(np.mean(words)) if words else math.exp(max(-10.0, s.avg_logprob))
                yield RawSegment(start=float(s.start), end=float(s.end), text=(s.text or "").strip(),
                                 confidence=min(1.0, max(0.0, conf)), avg_logprob=float(s.avg_logprob),
                                 no_speech_prob=float(s.no_speech_prob),
                                 words=[(w.word, float(w.start), float(w.end), float(w.probability)) for w in (s.words or [])])


class SentenceEmbedder:
    def __init__(self, model_name: str, cache_folder: str | None = None, device: str = "cpu"):
        from sentence_transformers import SentenceTransformer
        self.model_name = model_name
        self.model = SentenceTransformer(model_name, cache_folder=cache_folder, device=device)

    def encode(self, texts: list[str]) -> np.ndarray:
        return np.asarray(self.model.encode(texts, batch_size=32, normalize_embeddings=True,
                                            show_progress_bar=False))
