# Suara Indonesia dan Inggris マナビ先生: Supertonic 3 (ONNX, CPU). Kode MIT, model OpenRAIL-M (boleh komersial, wajib
# memberi tahu bahwa suara dibuat mesin, UI menampilkannya). Model ikut di dalam image, jadi saat berjalan tanpa internet.
FROM python:3.13-slim
ENV PYTHONUNBUFFERED=1 SUPERTONIC_CACHE_DIR=/opt/supertonic3 SUPERTONIC_INTRA_OP_THREADS=2 SUPERTONIC_INTER_OP_THREADS=1
RUN pip install --no-cache-dir "supertonic[serve]==1.3.1"
RUN python -c "from supertonic import TTS; TTS(model='supertonic-3', auto_download=True)" && rm -rf /root/.cache /opt/supertonic3/img
RUN useradd --system --no-create-home tts && chmod -R a+rX /opt/supertonic3
USER tts
ENV HF_HUB_OFFLINE=1
EXPOSE 7788
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD python -c "import urllib.request as u; u.urlopen('http://127.0.0.1:7788/v1/health', timeout=4)"
CMD ["supertonic", "serve", "--host", "0.0.0.0", "--port", "7788", "--model", "supertonic-3"]
