"""Audio mix for the advert: voiceover + music bed at ONE steady level (no ducking) + light synthesized SFX.
python3 mix.py timeline.json vo.wav music.mp3 OUT.wav
timeline.json needs: total, vo_start, and scenes[] (a whoosh at each scene start that has "sfx": "whoosh"/"chime")."""
import sys, json, subprocess, numpy as np
SR = 48000

def load(path, sr=SR):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "2", "-ar", str(sr), "-f", "f32le", "-"], capture_output=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).copy()

def lufs(x):
    p = subprocess.run(["ffmpeg", "-v", "info", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-af", "ebur128", "-f", "null", "-"],
                       input=x.astype(np.float32).tobytes(), capture_output=True)
    for ln in p.stderr.decode().splitlines()[::-1]:
        if ln.strip().startswith("I:"): return float(ln.split()[1])
    return -70.0

def gain_to(x, target):
    return x * (10 ** ((target - lufs(x)) / 20))

def whoosh(dur=0.55, sr=SR):
    n = int(dur * sr); t = np.arange(n) / sr
    rng = np.random.default_rng(3); noise = rng.normal(0, 1, n)
    # sweep a band-pass by mixing two one-pole filters with a moving cutoff
    out = np.zeros(n); lp = 0.0; hp_prev = 0.0; y_prev = 0.0
    for i in range(n):
        fc = 300 + 5000 * (i / n) ** 1.5
        a = np.exp(-2 * np.pi * fc / sr); lp = (1 - a) * noise[i] + a * lp
        out[i] = lp
    env = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 2
    s = out * env; s /= np.abs(s).max() + 1e-9
    return np.stack([s * 0.9, s], 1).astype(np.float32)

def chime(dur=0.9, sr=SR):
    t = np.arange(int(dur * sr)) / sr
    s = sum(np.sin(2 * np.pi * f * t) * np.exp(-t * k) * a for f, k, a in [(2093, 5, 0.6), (3136, 7, 0.35), (4186, 9, 0.25)])
    s /= np.abs(s).max(); return np.stack([s, s], 1).astype(np.float32)

if __name__ == "__main__":
    tl = json.load(open(sys.argv[1])); vo = load(sys.argv[2]); mus = load(sys.argv[3]); out_path = sys.argv[4]
    mus = mus[int(tl.get("music_offset", 1.45) * SR):]                     # skip the track's leading silence
    # extend the body by repeating one 6 s phrase so the track's soft ending falls after the video ends
    j0, j1 = int((80.67 - 1.45) * SR), int((74.65 - 1.45) * SR); xf2 = int(0.04 * SR); a2 = np.linspace(0, 1, xf2)[:, None]
    mus = np.concatenate([mus[:j0], mus[j0:j0 + xf2] * (1 - a2) + mus[j1:j1 + xf2] * a2, mus[j1 + xf2:]])
    # tame voice peaks before mixing (smooth compressor, no waveshaping)
    p = subprocess.run(["ffmpeg", "-v", "error", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-af",
                        "acompressor=threshold=0.125:ratio=3:attack=4:release=90:knee=4", "-f", "f32le", "-"], input=vo.tobytes(), capture_output=True)
    vo = np.frombuffer(p.stdout, np.float32).reshape(-1, 2).copy()
    total = tl["total"]; N = int(total * SR)
    mix = np.zeros((N, 2), np.float32)
    # voice: -16 LUFS
    vo = gain_to(vo, -16.0); s0 = int(tl.get("vo_start", 0.4) * SR)
    mix[s0:s0 + len(vo)] += vo[:max(0, N - s0)]
    # music: loop with a 1.5 s crossfade if shorter than the video, then ONE fixed gain for the whole bed
    xf = int(1.5 * SR); bed = mus.copy()
    while len(bed) < N:
        a = np.linspace(0, 1, xf)[:, None]
        bed = np.concatenate([bed[:-xf], bed[-xf:] * (1 - a) + mus[:xf] * a, mus[xf:]])
    bed = bed[:N]
    bed = gain_to(bed, tl.get("music_lufs", -29.0))           # constant level: no ducking, no swells
    fi, fo = int(0.6 * SR), int(2.5 * SR)
    bed[:fi] *= np.linspace(0, 1, fi)[:, None]; bed[-fo:] *= np.linspace(1, 0, fo)[:, None]
    mix += bed
    # light SFX at scene changes
    W_, C_ = whoosh(), chime()
    for sc in tl["scenes"]:
        kind = sc.get("sfx")
        if not kind: continue
        fx = (W_ * 0.10) if kind == "whoosh" else (C_ * 0.07)
        p = int((sc["start"] - (0.28 if kind == "whoosh" else 0.0)) * SR); p = max(0, p)
        e = min(N, p + len(fx)); mix[p:e] += fx[:e - p]
    # final: static gain to -14 LUFS, then a real lookahead peak limiter (ceiling about -2 dBFS) so peaks stay under -1 dBTP after encoding
    mix = gain_to(mix, -13.55)
    p = subprocess.run(["ffmpeg", "-v", "error", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-af",
                        "alimiter=limit=0.70:attack=5:release=60:level=false:latency=1", "-f", "f32le", "-"], input=mix.astype(np.float32).tobytes(), capture_output=True)
    mix = np.frombuffer(p.stdout, np.float32).reshape(-1, 2).copy()[:N]
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-c:a", "pcm_s16le", out_path],
                   input=mix.astype(np.float32).tobytes(), check=True)
    print("mix", out_path, "LUFS", round(lufs(mix), 1), "peak dB", round(20 * np.log10(np.abs(mix).max() + 1e-9), 1))
