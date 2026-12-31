#!/usr/bin/env python3
"""Free local text-to-speech with Kokoro (kokoro-onnx).

Usage:
  python3 tts.py TEXTFILE OUT.wav VOICE SPEED
      TEXTFILE: plain text  -> renders it, split into sentences joined by 0.18 s silence.
      TEXTFILE: *.json list of segments [{"vo": "..."}, ...]
                -> writes OUT.wav plus OUT.json with each segment's start/end seconds.
                   Optional per-segment keys: "gap" (silence after the segment, s,
                   default 0.18), "voice", "speed".

Output: 24 kHz mono 16-bit WAV. Phone-number style digit groups such as
876-867-3951 or (876) 867 3951 are expanded to separate spoken digits.
"""
import json
import os
import re
import sys

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

HERE = os.path.dirname(os.path.abspath(__file__))
MODEL_DIR = os.environ.get(
    "KOKORO_DIR", os.path.join(os.path.dirname(HERE), "models", "kokoro"))
MODEL = os.path.join(MODEL_DIR, "kokoro-v1.0.onnx")
VOICES = os.path.join(MODEL_DIR, "voices-v1.0.bin")
SR = 24000
SENT_GAP = 0.18
LANG = "en-us"

DIGITS = ["zero", "one", "two", "three", "four",
          "five", "six", "seven", "eight", "nine"]


def _spell(group):
    return " ".join(DIGITS[int(c)] for c in group)


def normalize(text):
    """Expand phone numbers / long digit runs into separate spoken digits."""
    def phone(m):
        groups = re.findall(r"\d+", m.group(0))
        return ", ".join(_spell(g) for g in groups)
    text = re.sub(r"\(?\b\d{3}\)?[\s.\-]?\d{3}[\s.\-]\d{4}\b", phone, text)
    text = re.sub(r"\b\d{5,}\b", lambda m: _spell(m.group(0)), text)
    return re.sub(r"\s+", " ", text).strip()


def split_sentences(text):
    parts = re.split(r"(?<=[.!?])\s+", text.strip())
    return [p.strip() for p in parts if p.strip()]


def trim(audio, thresh_db=-45.0, pad=0.02):
    """Trim leading/trailing near-silence, keep a small pad."""
    if audio.size == 0:
        return audio
    thr = 10 ** (thresh_db / 20.0)
    idx = np.where(np.abs(audio) > thr)[0]
    if idx.size == 0:
        return audio[:0]
    p = int(pad * SR)
    return audio[max(0, idx[0] - p): min(len(audio), idx[-1] + p + 1)]


_K = None


def kokoro():
    global _K
    if _K is None:
        _K = Kokoro(MODEL, VOICES)
    return _K


def render_text(text, voice, speed):
    """Render text sentence by sentence, joined by SENT_GAP silence."""
    gap = np.zeros(int(SENT_GAP * SR), dtype=np.float32)
    chunks = []
    for i, s in enumerate(split_sentences(normalize(text))):
        audio, sr = kokoro().create(s, voice=voice, speed=float(speed), lang=LANG)
        if sr != SR:
            raise RuntimeError(f"unexpected sample rate {sr}")
        audio = trim(np.asarray(audio, dtype=np.float32))
        if i:
            chunks.append(gap)
        chunks.append(audio)
    return np.concatenate(chunks) if chunks else np.zeros(0, dtype=np.float32)


def write_wav(path, audio):
    peak = float(np.max(np.abs(audio))) if audio.size else 0.0
    if peak > 0.99:  # avoid clipping
        audio = audio * (0.99 / peak)
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    sf.write(path, audio, SR, subtype="PCM_16")


def main(argv):
    if len(argv) != 5:
        print(__doc__)
        return 2
    src, out, voice, speed = argv[1], argv[2], argv[3], float(argv[4])
    with open(src, encoding="utf-8") as f:
        raw = f.read()

    segments = None
    if src.lower().endswith(".json") or raw.lstrip().startswith("["):
        try:
            segments = json.loads(raw)
        except json.JSONDecodeError:
            segments = None

    if segments is None:
        audio = render_text(raw, voice, speed)
        write_wav(out, audio)
        print(f"{out}: {len(audio) / SR:.2f} s")
        return 0

    pieces, meta, t = [], [], 0.0
    for i, seg in enumerate(segments):
        text = seg.get("vo", "") if isinstance(seg, dict) else str(seg)
        v = seg.get("voice", voice) if isinstance(seg, dict) else voice
        sp = float(seg.get("speed", speed)) if isinstance(seg, dict) else speed
        gap_s = float(seg.get("gap", SENT_GAP)) if isinstance(seg, dict) else SENT_GAP
        a = render_text(text, v, sp) if text.strip() else np.zeros(0, np.float32)
        start = t
        end = start + len(a) / SR
        meta.append({"index": i, "vo": text, "start": round(start, 3),
                     "end": round(end, 3), "duration": round(end - start, 3)})
        pieces.append(a)
        t = end
        if i < len(segments) - 1:
            pieces.append(np.zeros(int(round(gap_s * SR)), np.float32))
            t += int(round(gap_s * SR)) / SR
    audio = np.concatenate(pieces) if pieces else np.zeros(0, np.float32)
    write_wav(out, audio)
    jpath = os.path.splitext(out)[0] + ".json"
    if os.path.abspath(jpath) == os.path.abspath(src):  # never clobber the input
        jpath = os.path.splitext(out)[0] + ".timing.json"
    with open(jpath, "w", encoding="utf-8") as f:
        json.dump({"wav": os.path.abspath(out), "sample_rate": SR,
                   "voice": voice, "speed": speed,
                   "total": round(len(audio) / SR, 3), "segments": meta}, f, indent=2)
    print(f"{out}: {len(audio) / SR:.2f} s, {len(meta)} segments -> {jpath}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
