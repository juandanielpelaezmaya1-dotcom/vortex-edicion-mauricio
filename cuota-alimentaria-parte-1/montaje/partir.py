"""Puntos de corte internos (jump cut con cambio de zoom en la misma toma) para que ningun plano pase de ~6 s.
Elige el hueco entre palabras (DTW) mas grande cerca de cada division ideal. Escribe "partes" en cortes.json."""
import json, unicodedata
C = json.load(open("cortes.json", encoding="utf-8"))
W = {t: json.load(open(f"../cache/audio/dtw{t}.json", encoding="utf-8")) for t in ("79", "80", "81")}
MAX = 7.0  # segundos de fuente (≈6,4 s en pantalla a 1,1x)
for p in C:
    for s in C[p]:
        d = s["out_s"] - s["in_s"]
        n = int(d // MAX) + (1 if d % MAX > 0.01 else 0)
        s.pop("partes", None)
        if n < 2: continue
        ws = [w for w in W[s["toma"]] if s["in_s"] < w["startMs"] / 1000 < s["out_s"]]
        gaps = [((a["endMs"] + b["startMs"]) / 2000, (b["startMs"] - a["endMs"]) / 1000, a["text"].strip(), b["text"].strip())
                for a, b in zip(ws, ws[1:])]
        cortes = []
        for k in range(1, n):
            ideal = s["in_s"] + d * k / n
            cand = [g for g in gaps if abs(g[0] - ideal) < 1.8 and g[0] - s["in_s"] > 2.2 and s["out_s"] - g[0] > 2.2]
            if not cand: continue
            g = max(cand, key=lambda g: g[1] + (0.12 if g[2].endswith((",", ".", "?")) else 0) - abs(g[0] - ideal) * 0.05)
            cortes.append(round(g[0], 2))
            print(f"{p}-{s['id']:5} {g[0]:7.2f} hueco {g[1]:.2f}  ...{g[2]} | {g[3]}...")
        s["partes"] = cortes
# Revisados a mano: donde el automatico partia a mitad de frase o sin hueco
MANUAL = {"p1": {"g": [69.3], "d": [73.85, 80.75, 86.6]},
          "p2": {"c": [231.8, 237.1], "a2": [19.65, 24.5], "g": [164.13, 166.45, 171.85], "mito": [43.1, 47.75, 52.9]}}
for p, M in MANUAL.items():
    for s in C[p]:
        if s["id"] in M: s["partes"] = M[s["id"]]
json.dump(C, open("cortes.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
