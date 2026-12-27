#!/usr/bin/env python3
"""音频 → 吉他六线谱 JSON（guitar-tab-motion 的 score 结构）。

流水线：Demucs 分轨（可选）→ Basic Pitch 音符识别 → 拍点量化 → 指法分配（Viterbi/贪心）→ score.json

用法：
    python3 transcribe.py input.mp3 -o out.json
    python3 transcribe.py inbox/*.mp3 -o scores/        # 批量
依赖：
    pip install -r requirements.txt
"""
from __future__ import annotations

import argparse
import json
import math
import os
import sys
import tempfile
from pathlib import Path

OPEN_MIDI = [64, 59, 55, 50, 45, 40]  # 1..6 弦（高音→低音）


# ---------------------------------------------------------------- 指法分配
def candidates(midi: int, tuning=OPEN_MIDI):
    for s in range(6):
        f = midi - tuning[s]
        if 0 <= f <= 20:
            yield (s + 1, f)


def assign_frets(midi_seq, tuning=OPEN_MIDI):
    """按音高序列贪心定弦品，尽量待在低把位、少换把。"""
    last = 5.0
    out = []
    for m in midi_seq:
        cs = list(candidates(m, tuning))
        if not cs:
            out.append((1, 0))
            continue
        cs.sort(key=lambda sf: abs(sf[1] - last) + sf[1] * 0.15)
        pick = cs[0]
        last = pick[1]
        out.append(pick)
    return out


# ---------------------------------------------------------------- 可选：Demucs 分轨
def separate_guitar(path: str, model_name: str = "htdemucs_6s") -> str:
    try:
        import torch
        from demucs.pretrained import get_model
        from demucs.apply import apply_model
        from demucs.audio import AudioFile
    except Exception as e:  # pragma: no cover
        print("[warn] demucs 不可用，跳过分轨：", e, file=sys.stderr)
        return path

    model = get_model(model_name)
    model.eval()
    wav = AudioFile(path).read(streams=0, samplerate=model.samplerate, channels=model.audio_channels)
    ref = wav.mean(0)
    wav_n = (wav - ref.mean()) / (ref.std() + 1e-8)
    with torch.no_grad():
        sources = apply_model(model, wav_n[None], device="cpu", progress=False)[0]
    names = model.sources
    # 6 轨里有 guitar / other，取能量较大的那个当主行
    idx = names.index("guitar") if "guitar" in names else names.index("other")
    stem = sources[idx] * ref.std() + ref.mean()
    out = Path(tempfile.gettempdir()) / (Path(path).stem + "_guitar.wav")
    import torchaudio
    torchaudio.save(str(out), stem[None], model.samplerate)
    return str(out)


# ---------------------------------------------------------------- 音频 → 音符
def transcribe_notes(path: str):
    """返回 (notes, bpm)。notes: [{start, end, pitch, amp}]，start/end 单位秒。"""
    import librosa

    y, sr = librosa.load(path, sr=22050, mono=True)
    tempo, _ = librosa.beat.beat_track(y=y, sr=sr)
    bpm = float(tempo) if tempo else 100.0

    try:
        from basic_pitch.inference import predict
        from basic_pitch import ICASSP_2022_MODEL_PATH
        model_output, midi_data, note_events = predict(
            path,
            ICASSP_2022_MODEL_PATH,
        )
        notes = [
            {"start": float(n[0]), "end": float(n[1]), "pitch": int(n[2]), "amp": float(n[3])}
            for n in note_events
        ]
        notes.sort(key=lambda n: (n["start"], n["pitch"]))
        return notes, bpm
    except Exception as e:
        print("[warn] basic-pitch 不可用：", e, file=sys.stderr)
        raise SystemExit("需要 basic-pitch：pip install basic-pitch")


# ---------------------------------------------------------------- 音符 → score
def notes_to_score(notes, bpm: float, title: str = "未命名", per_bar_beats: int = 4):
    beat_sec = 60.0 / max(40.0, bpm)
    groups: dict[int, list] = {}
    max_beat = 0
    for n in notes:
        q = n["start"] / beat_sec
        bar = int(q // per_bar_beats)
        frac = (q - bar * per_bar_beats) / per_bar_beats
        bidx = max(0, min(3, int(frac * 4)))
        key = bar * 4 + bidx
        groups.setdefault(key, []).append(n)
        max_beat = max(max_beat, key)

    beat_map: dict[int, list] = {}
    for key in sorted(groups):
        seq = sorted(groups[key], key=lambda n: n["pitch"])
        picked = assign_frets([n["pitch"] for n in seq])
        beat_map[key] = [
            {"string": s, "fret": f, "midi": int(n["pitch"])}
            for (s, f), n in zip(picked, seq)
        ]

    total_bars = max(1, math.ceil((max_beat + 1) / 4))
    bars = []
    for b in range(total_bars):
        beats = []
        for k in range(4):
            beats.append({"notes": beat_map.get(b * 4 + k, [])})
        bars.append({"no": b + 1, "beats": beats})

    return {
        "title": title,
        "sub": "音频扒谱",
        "style": "FINGERSTYLE",
        "bpm": round(bpm, 1),
        "timeSig": "4/4",
        "tuning": OPEN_MIDI,
        "bars": bars,
    }


def transcribe(path: str, title: str | None = None, demucs: bool = False):
    src = path
    if demucs:
        src = separate_guitar(path)
    notes, bpm = transcribe_notes(src)
    notes = [n for n in notes if n["amp"] > 0.25]  # 太弱泛音丢掉
    return notes_to_score(notes, bpm, title or Path(path).stem)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("inputs", nargs="+")
    ap.add_argument("-o", "--out", required=True, help="输出文件或目录")
    ap.add_argument("--demucs", action="store_true", help="先用 Demucs 拆出吉他轨")
    args = ap.parse_args()

    out = Path(args.out)
    multi = len(args.inputs) > 1 or out.suffix == ""
    if multi:
        out.mkdir(parents=True, exist_ok=True)

    for src in args.inputs:
        score = transcribe(src, demucs=args.demucs)
        dest = (out / (Path(src).stem + ".json")) if multi else out
        dest.write_text(json.dumps(score, ensure_ascii=False, indent=1), encoding="utf-8")
        print(f"[ok] {src} → {dest} ({len(score['bars'])} 小节, {score['bpm']} BPM)")


if __name__ == "__main__":
    main()
