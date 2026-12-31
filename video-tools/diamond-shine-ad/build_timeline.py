import json, subprocess, numpy as np
SP = "/tmp/claude-0/s/104509056260/scratchpad"; AD = f"{SP}/ad"
import os
SCREEN = os.environ.get("SCREEN") == "1"
VOICE = "am_michael"; GAP = 0.6; VO0 = 2.75 if SCREEN else 0.40; HOLD = 5.8 if SCREEN else 4.6
SUF = "_screen" if SCREEN else ""
s = json.load(open(f"{AD}/script.json"))
tim = json.load(open(f"{AD}/vo/vo_{VOICE}.json")); segs = tim["segments"] if isinstance(tim, dict) else tim
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", f"{AD}/vo/vo_{VOICE}.wav", "-ac", "1", "-ar", "48000", "-f", "f32le", "-"], capture_output=True).stdout
vo = np.frombuffer(raw, np.float32)
B = f"{AD}/broll/clips"
def br(id_, start, crop, res=720): return {"file": f"{B}/mixkit_{id_}_{res}.mp4", "start": start, "crop_x": crop}
# visual plan per script segment: list of (fraction, scene dict)
P = {
 0: [(0.38, {"visual": "BROLL", "broll": br(18127, 1.0, 0.5)}), (0.62, {"visual": "BROLL", "broll": br(20039, 3.0, 0.58)})],
 1: "PROBLEMS",
 2: [(1.0, {"visual": "AI_BILLBOARD", "text_y": 1500})],
 3: [(1.0, {"visual": "TITLE_CARD", "nobrand": True, "sfx": "chime"})],
 4: [(1.0, {"visual": "PHONE_CARD", "nobrand": True, "card_title": "CALL NOW", "sfx": "whoosh"})],
 5: [(1.0, {"visual": "BROLL", "broll": br(50163, 2.0, 0.42, 1080)})],
 6: [(0.55, {"visual": "CROP_TIRE", "sfx": "whoosh"}), (0.45, {"visual": "BROLL", "broll": br(47835, 1.0, 0.42)})],
 7: [(1.0, {"visual": "CROP_BRAKES", "sfx": "whoosh"})],
 8: [(1.0, {"visual": "AI_PRODUCT", "sfx": "whoosh"})],
 9: [(1.0, {"visual": "CROP_OIL", "sfx": "whoosh"})],
 10: [(1.0, {"visual": "CROP_FILTER", "sfx": "whoosh"})],
 11: [(1.0, {"visual": "BROLL", "broll": br(65, 0.5, 0.55, 1080), "sfx": "whoosh"})],
 12: [(1.0, {"visual": "CROP_ALTERNATOR", "sfx": "whoosh"})],
 13: [(1.0, {"visual": "CROP_BATTERY", "sfx": "whoosh"})],
 14: [(0.55, {"visual": "CROP_HEADLIGHT", "sfx": "whoosh"}), (0.45, {"visual": "BROLL", "broll": br(24822, 0.0, 0.65)})],
 15: [(1.0, {"visual": "BROLL", "broll": br(52427, 0.0, 0.24, 1080)})],
 16: [(1.0, {"visual": "CROP_ROW"})],
 17: [(1.0, {"visual": "PHONE_CARD", "nobrand": True, "card_title": "CALL NOW", "sfx": "whoosh"})],
 18: [(0.5, {"visual": "BROLL", "broll": br(35540, 4.0, 0.4)}), (0.5, {"visual": "BROLL", "broll": br(20039, 12.0, 0.58)})],
 19: [(1.0, {"visual": "PHONE_CARD", "nobrand": True, "card_title": "WRITE IT DOWN", "sfx": "chime"})],
 20: [(1.0, {"visual": "END_CARD", "nobrand": True, "sfx": "whoosh"})],
}
import os
# place each VO segment, measure where it lands
SR = 48000; t = VO0; place = []
for i, g in enumerate(segs):
    a, b = int(g["start"] * SR), int(g["end"] * SR)
    x = vo[a:b].copy(); f = int(0.008 * SR); x[:f] *= np.linspace(0, 1, f); x[-f:] *= np.linspace(1, 0, f)   # 8 ms soft edges
    place.append((t, x)); t += (b - a) / SR + GAP
total = t - GAP + HOLD
out = np.zeros(int(total * SR) + SR, np.float32)
starts = []
for (t0, x) in place:
    p = int(t0 * SR); out[p:p + len(x)] += x; starts.append(t0)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", "-c:a", "pcm_s16le", f"{AD}/vo/vo_placed{SUF}.wav"], input=out.tobytes(), check=True)
def sentence_fracs(i):
    g = segs[i]; a, b_ = int(g["start"] * SR), int(g["end"] * SR); x = vo[a:b_]
    n = len(x) // 480; r = np.sqrt((x[:n * 480].reshape(n, 480) ** 2).mean(1)) + 1e-9; q = 20 * np.log10(r) < -45
    gaps, run = [], 0
    for k, v in enumerate(q):
        if v: run += 1
        else:
            if run >= 10: gaps.append((k - run / 2) / n)
            run = 0
    return gaps
fr1 = sentence_fracs(1)
print("segment 1 sentence breaks (fraction):", [round(f, 2) for f in fr1])
c1, c2 = (fr1 + [0.34, 0.67])[:2] if len(fr1) >= 2 else (0.34, 0.67)
P[1] = [(c1, {"visual": "CROP_BRAKES"}), (c2 - c1, {"visual": "CROP_BATTERY"}), (1 - c2, {"visual": "CROP_HEADLIGHT"})]
scenes = []
for i, g in enumerate(s["segments"]):
    s0 = ((VO0 - 0.35) if SCREEN else 0.0) if i == 0 else starts[i] - 0.18
    s1 = (starts[i + 1] - 0.18) if i + 1 < len(segs) else total
    txt = g["on_screen_text"]
    if txt.startswith("CALL 876") or txt.startswith("WRITE IT DOWN") or i == 3: txt = ""
    t0 = s0; acc = 0.0
    for j, (frac, sc) in enumerate(P[i]):
        acc += frac
        e = s1 if j == len(P[i]) - 1 else s0 + (s1 - s0) * acc
        d = dict(sc); d["start"] = round(t0, 3); d["end"] = round(e, 3); d["text"] = txt; d["text_t0"] = s0 if t0 > s0 else d["start"]
        if t0 > s0: d.pop("sfx", None)
        if d["visual"] == "BROLL": d["broll"]["dur"] = round(e - t0 + 0.6, 2)
        scenes.append(d); t0 = e
if SCREEN:
    # the advert plays on the billboard: printed sign first, screen switches on, printed sign + CALL TODAY at the end
    for sc in scenes:
        if sc["visual"] == "AI_BILLBOARD": sc.update({"visual": "ART", "sparkle": True, "nobrand": True, "text": ""})
        elif sc["visual"] == "END_CARD": sc.update({"visual": "ART", "cta": True, "nobrand": True, "text": ""})
    t_on = VO0 - 0.35
    scenes[0]["power_on"] = True; scenes[0]["cut"] = True
    scenes.insert(0, {"visual": "ART", "start": 0.0, "end": t_on, "nobrand": True, "text": ""})
tl = {"total": round(total, 3), "vo_start": 0.0, "xfade": 0.22, "scenes": scenes, "music_lufs": -28.0, "audio": f"{AD}/out/mix{SUF}.wav"}
json.dump(tl, open(f"{AD}/tl{SUF}.json", "w"), indent=1)
print("total", round(total, 2), "scenes", len(scenes))
for sc in scenes: print(f'{sc["start"]:6.2f}-{sc["end"]:6.2f} {sc["visual"]:16s} {sc.get("text","")}')
missing = [sc["broll"]["file"] for sc in scenes if sc["visual"] == "BROLL" and not os.path.exists(sc["broll"]["file"])]
print("missing broll:", missing)
