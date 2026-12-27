#!/usr/bin/env python3
"""局域网扒谱服务：POST /transcribe (multipart file) → score.json

跑：
    pip install -r requirements.txt
    uvicorn app:app --host 0.0.0.0 --port 8000
手机端在 App「扒谱服务地址」里填 http://<电脑内网IP>:8000
"""
from __future__ import annotations

import tempfile
from pathlib import Path

from fastapi import FastAPI, File, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware

from transcribe import transcribe

app = FastAPI(title="guitar-tab-motion transcribe")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {"ok": True}


@app.post("/transcribe")
async def do_transcribe(file: UploadFile = File(...)):
    suffix = Path(file.filename or "a.wav").suffix or ".wav"
    with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
        tmp.write(await file.read())
        tmp_path = tmp.name
    try:
        score = await run_in_threadpool(transcribe, tmp_path, Path(file.filename or "未命名").stem)
        return score
    finally:
        Path(tmp_path).unlink(missing_ok=True)
