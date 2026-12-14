"""Por toma: movimiento (diferencia entre cuadros) y sonido (RMS) cada 0,25 s -> cache/energia.json"""
import os, subprocess, json, numpy as np
from concurrent.futures import ThreadPoolExecutor
P = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); M = os.path.join(P, "material")
def una(f):
    src = os.path.join(M, f)
    v = subprocess.run(["ffmpeg", "-v", "error", "-i", src, "-vf", "fps=8,scale=72:128,format=gray", "-f", "rawvideo", "-"], capture_output=True).stdout
    fr = np.frombuffer(v, np.uint8).reshape(-1, 128, 72).astype(np.float32)
    mov = np.abs(np.diff(fr, axis=0)).mean(axis=(1, 2)) if len(fr) > 1 else np.zeros(1)
    luz = fr.mean(axis=(1, 2))
    a = subprocess.run(["ffmpeg", "-v", "error", "-i", src, "-ac", "1", "-ar", "8000", "-f", "s16le", "-"], capture_output=True).stdout
    s = np.frombuffer(a, np.int16).astype(np.float32) / 32768
    n = len(s) // 2000
    rms = 20 * np.log10(np.sqrt((s[: n * 2000].reshape(n, 2000) ** 2).mean(1)) + 1e-6)
    mov4 = [float(mov[i:i + 2].mean()) for i in range(0, len(mov), 2)]
    return f[10:14], {"mov": [round(x, 1) for x in mov4], "db": [round(float(x), 1) for x in rms], "luz": round(float(luz.mean()), 0)}
fs = sorted(x for x in os.listdir(M) if x.endswith(".MP4"))
with ThreadPoolExecutor(6) as ex:
    r = dict(ex.map(una, fs))
json.dump(r, open(os.path.join(P, "cache", "energia.json"), "w"))
for k, d in r.items():
    m = np.array(d["mov"]); a = np.array(d["db"])
    print(k, f"dur {len(a)/4:.1f} luz {d['luz']:.0f} mov med {np.median(m):.1f} max {m.max():.1f}@{m.argmax()/4:.2f} | db med {np.median(a):.1f} max {a.max():.1f}@{a.argmax()/4:.2f}")
