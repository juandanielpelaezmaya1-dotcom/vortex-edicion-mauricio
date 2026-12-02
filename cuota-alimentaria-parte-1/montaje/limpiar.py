"""Bordes limpios (pedido del 2026-12-02: "los cortes no corten palabras"). Corre despues de quitar.py.
Lleva cada borde de lo que queda (in_s, out_s y los bordes de cada "quitar") al silencio mas cercano,
con margen: normalizar redondea el in_s al cuadro (hasta 17 ms) y Remotion la duracion al cuadro
(hasta 33 ms), asi que un borde pegado a la palabra se come su punta o deja un clic.
Un borde de entrada busca hacia atras hasta 0,25 s (y 0,10 hacia adelante); uno de salida al reves:
mas no, porque se meteria la palabra vecina. Si no hay silencio (palabras pegadas) lo deja y avisa.
Correr desde cuota-alimentaria-parte-1/montaje."""
import json, wave
import numpy as np

A = {}
for t in ("79", "80", "81"):
    w = wave.open(f"../cache/audio/{t}.wav")
    sr = w.getframerate()
    x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
    if w.getnchannels() > 1:
        x = x.reshape(-1, w.getnchannels()).mean(1)
    A[t] = (x, sr)

HOP, WIN, UMBRAL, MIN_RUN, MARGEN = 0.005, 0.02, -33, 0.06, 0.04


def perfil(t, a, z):
    x, sr = A[t]
    ts = np.arange(a, z - WIN, HOP)
    e = np.array([10 * np.log10(np.mean(x[int(k * sr):int((k + WIN) * sr)] ** 2) + 1e-12) for k in ts])
    return ts + WIN / 2, e


def silencios(t, a, z):
    ts, e = perfil(t, a, z)
    runs, ini = [], None
    for k, v in zip(ts, e):
        if v < UMBRAL and ini is None:
            ini = k
        elif v >= UMBRAL and ini is not None:
            runs.append((ini, k)); ini = None
    if ini is not None:
        runs.append((ini, ts[-1]))
    return [r for r in runs if r[1] - r[0] >= MIN_RUN]


def borde(t, x, lado, atras, adelante):
    """lado 'in': lo que sigue a x se oye; 'out': lo que precede a x se oye. Busca silencio en
    [x - atras, x + adelante]; si x ya esta en silencio con margen hacia la palabra, no se mueve
    (asi correrlo dos veces da lo mismo)."""
    runs = silencios(t, x - atras, x + adelante)
    if not runs:
        return x, False
    for r0, r1 in runs:
        if r0 <= x <= r1 and ((lado == "in" and r1 - x >= MARGEN) or (lado == "out" and x - r0 >= MARGEN)):
            return x, True
    r0, r1 = min(runs, key=lambda r: abs((r[0] + r[1]) / 2 - x))
    if lado == "in":
        return round(max(r0 + 0.02, r1 - MARGEN - 0.02), 2), True
    return round(min(r1 - 0.02, r0 + MARGEN + 0.02), 2), True


C = json.load(open("cortes.json", encoding="utf-8"))
malos = 0
for p in C:
    for s in C[p]:
        t = s["toma"]
        fijo = s.get("fijo", [])
        n, ok = (s["in_s"], True) if "in_s" in fijo else borde(t, s["in_s"], "in", 0.15, 0.06)
        if n != s["in_s"]: print(f"{p}-{s['id']:5} in  {s['in_s']:7.2f} -> {n:7.2f}")
        if not ok: print(f"{p}-{s['id']:5} in  {s['in_s']:7.2f} SIN SILENCIO"); malos += 1
        s["in_s"] = n
        n, ok = (s["out_s"], True) if "out_s" in fijo else borde(t, s["out_s"], "out", 0.06, 0.15)
        if n != s["out_s"]: print(f"{p}-{s['id']:5} out {s['out_s']:7.2f} -> {n:7.2f}")
        if not ok: print(f"{p}-{s['id']:5} out {s['out_s']:7.2f} SIN SILENCIO"); malos += 1
        s["out_s"] = n
        Q = []
        for q0, q1 in s.get("quitar", []):
            a, oka = borde(t, q0, "out", 0.12, 0.02)
            b, okb = borde(t, q1, "in", 0.02, 0.12)
            if (a, b) != (q0, q1): print(f"{p}-{s['id']:5} quitar {q0:.2f}-{q1:.2f} -> {a:.2f}-{b:.2f}")
            if not (oka and okb): print(f"{p}-{s['id']:5} quitar {q0:.2f}-{q1:.2f} SIN SILENCIO {'' if oka else 'a'}{'' if okb else 'b'}"); malos += 1
            Q.append([a, b])
        if Q:
            s["quitar"] = Q
        # Cortes internos (cambio de zoom): el audio sigue de corrido, pero el redondeo al cuadro
        # repite o se come ~17 ms. En plena palabra eso suena a palabra cortada: van a la pausa mas
        # honda (100 ms) a menos de 1 s; si no hay pausa bajo -27 dB, el corte interno sale.
        x_, sr_ = A[t]
        def e(c): return 10 * np.log10(np.mean(x_[int((c - .05) * sr_):int((c + .05) * sr_)] ** 2) + 1e-12)
        nuevas = []
        for x in s.get("partes", []):
            lo, hi = max(s["in_s"] + 1.5, x - 1.0), min(s["out_s"] - 1.5, x + 1.0)
            for q0, q1 in s.get("quitar", []):  # no cruzar un salto
                if q1 <= x: lo = max(lo, q1 + 1.0)
                if q0 >= x: hi = min(hi, q0 - 1.0)
            cands = [(e(c), round(c, 2)) for c in np.arange(lo, hi, .01)]
            if not cands or min(cands)[0] > -27:
                print(f"{p}-{s['id']:5} parte {x:7.2f} SALE (sin pausa)"); continue
            v, c = min(cands)
            if c != x: print(f"{p}-{s['id']:5} parte {x:7.2f} -> {c:7.2f} ({v:.0f} dB)")
            nuevas.append(c)
        s["partes"] = nuevas
json.dump(C, open("cortes.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(malos, "bordes sin silencio")
