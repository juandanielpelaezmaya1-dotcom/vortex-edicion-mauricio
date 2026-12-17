"""Salud Can video 02, version intercalada: arma manifest.json desde la tabla TRAMOS.

Cada tramo es un pedazo de la voz del Video 02 (por indices de palabra de
subtitulos/captions-fuente.json), con lo que se ve encima y sus frases. Los cortes caen en el
punto mas silencioso entre palabras (energia de cache/voz-16k.wav). Deja:
  - manifest.json (clips, pistas, efectos, overlays, subtitulos)
  - subtitulos/captions.json remapeado a la linea de tiempo nueva
  - montaje/motion.json: props de cada pieza de SaludCan02Motion (tiempos de sus palabras)

    ../_assets/audio-venv/Scripts/python montaje/armar.py
"""
import json
import wave
from pathlib import Path

import numpy as np

P = Path(__file__).resolve().parent.parent
FUENTE = "material/video-salud-can-02.mp4"
LUT = "lut3d=color/apoyo.cube"
GANANCIA = -4.9  # la misma para todos los tramos: -14 LUFS medido sobre la voz entera
HUECO = 0.22  # aire entre tramos
FPS = 59.94

W = json.loads((P / "subtitulos/captions-fuente.json").read_text(encoding="utf8"))
ini = [w["startMs"] / 1000 for w in W]
fin = [w["endMs"] / 1000 for w in W]

# ---------- energia de la voz ----------
with wave.open(str(P / "cache/voz-16k.wav")) as f:
    x = np.frombuffer(f.readframes(f.getnframes()), np.int16).astype(np.float32) / 32768
SR = 16000
HOP = 160  # 10 ms
env = np.sqrt(np.convolve((x[: len(x) // HOP * HOP].reshape(-1, HOP) ** 2).mean(1), np.ones(5) / 5, "same"))
db = 20 * np.log10(env + 1e-6)


UMBRAL = -30  # dB: por debajo es pausa (el piso de la sala esta en ~-47)


def pausas(a, b, min_s=0.04):
    """Tramos continuos por debajo del umbral dentro de [a, b], en segundos."""
    i0, i1 = int(max(0, a) * 100), int(b * 100)
    q = db[i0:i1] < UMBRAL
    out, k = [], 0
    while k < len(q):
        if q[k]:
            j = k
            while j < len(q) and q[j]:
                j += 1
            if (j - k) / 100 >= min_s:
                out.append(((i0 + k) / 100, (i0 + j) / 100))
            k = j
        else:
            k += 1
    return out


AJUSTE = {(163, "in"): 68.42, (138, "in"): 56.60, (176, "in"): 73.38, (191, "out"): 81.44, (215, "out"): 95.62, (216, "in"): 95.98}  # (indice de palabra, "in"/"out") -> segundo a mano, si el automatico falla


def corte_in(i):
    if (i, "in") in AJUSTE:
        return AJUSTE[(i, "in")]
    lo = ini[i] - 0.4 if i == 0 else max(ini[i] - 0.6, fin[i - 1] - 0.1)
    ps = pausas(lo, ini[i] + 0.3)
    if not ps:
        print(f"    ! sin pausa antes de la palabra {i} ({W[i]['text'].strip()})")
        return round(ini[i], 3)
    a, b = max(ps, key=lambda r: r[1] - r[0])  # la pausa mas larga; se corta al final de ella
    return round(b - min(0.06, (b - a) / 2), 3)


def corte_out(i):
    if (i, "out") in AJUSTE:
        return AJUSTE[(i, "out")]
    hi = fin[i] + 0.8 if i + 1 >= len(W) else min(fin[i] + 0.8, ini[i + 1] + 0.3)
    ps = pausas(fin[i] - 0.3, hi)
    largas = [r for r in ps if r[1] - r[0] >= 0.09]
    if not ps:
        print(f"    ! sin pausa despues de la palabra {i} ({W[i]['text'].strip()})")
        return round(fin[i] + 0.1, 3)
    a, b = largas[-1] if largas else max(ps, key=lambda r: r[1] - r[0])  # la ultima pausa de verdad
    return round(a + min(0.1, (b - a) / 2), 3)


# ---------- la propuesta ----------
# vis: [(palabra desde la que entra, fuente)]; fuente "A" = el testimonio en sincronia,
# o (toma, in_s en la toma, opciones). motion: (pieza, props extra, palabras marca).
A = "A"
# Color por toma, despues de la LUT comun (notas de Mauricio, borrador 2)
ACLARAR = "curves=all='0/0 0.12/0.14 0.35/0.53 0.7/0.86 1/1',eq=saturation=1.1"  # Burbuja (6578), oscura
DENSIDAD = "eq=contrast=1.12:gamma=0.88:saturation=1.1"  # 6595 y 6604, muy claras
CAMBIO_TESTIMONIO = 51.22  # en el Video 02: Fernando hasta aqui, Alejandra desde aqui
TRAMOS = [
    dict(nom="gancho tatuaje", p=(163, 175), vis=[(163, ("6592", 3.0, {"zoom": {"tipo": "in", "intensidad": 1.08}}))],
         frases=["mis _tres perritos_", "que ahorita pues / ya me acompañan", "desde otro / *plano astral*"],
         motion=[("astral", {}, [164, 165, 174, 175])]),
    dict(nom="alejandra se presenta", p=(126, 132), vis=[(126, A)],
         frases=[{"ocultar": True, "palabras": 7}],
         motion=[("credencial", {"nombre": "Alejandra Romo", "sub": "y Burbuja", "dibujo": "17"}, [126, 131])]),
    dict(nom="burbuja", p=(138, 146), vis=[(138, ("6578", 5.0, {"extra": ACLARAR}))],
         frases=["con _Burbuja_", "que es la perrita / de la _familia_"]),
    dict(nom="fernando se presenta", p=(0, 9), vis=[(0, A)], cambio=True,
         frases=[{"ocultar": True, "palabras": 10}],
         motion=[("credencial", {"nombre": "Fernando", "sub": "y Kika María", "dibujo": "21"}, [0, 4, 8])]),
    dict(nom="kika 12 años", p=(10, 19), vis=[(10, ("6565", 1.0, {}))],
         frases=["es una pastor / que ya va a cumplir", "*12 años*"]),
    dict(nom="pacientes", p=(20, 31), vis=[(20, A), (28, ("6574", 0.5, {}))],
         frases=[{"texto": "y siempre hemos sido / pacientes de **SaludCan**", "palabras": 8}, "con el doctor / _Alexander_"]),
    dict(nom="alejandra 10 años", p=(147, 159), vis=[(147, A), (156, ("6596", 13.0, {}))], cambio=True,
         frases=[{"ocultar": True, "palabras": 6}, {"texto": "conozco / **SaludCan**", "palabras": 3}, "confío en ellos / _plenamente_"],
         motion=[("diez", {"x": 0.76, "y": 0.5}, [147, 151, 152, 153], 153)]),
    dict(nom="kika 10 años", p=(32, 42), vis=[(32, ("6573", 3.5, {"zoom": {"tipo": "in", "intensidad": 1.06}}))], cambio=True,
         frases=[{"ocultar": True, "palabras": 6}, "ha venido / a sus _controles_"],
         motion=[("diez", {"x": 0.76, "y": 0.5}, [32, 36, 37, 38], 38)]),
    dict(nom="patologias", p=(69, 86), vis=[(69, A), (76, ("6572", 2.0, {"zoom": {"tipo": "in", "intensidad": 1.06}})), (81, ("6566", 5.0, {}))],
         frases=["a pesar de que / por su edad", "pues ya tiene", {"ocultar": True, "palabras": 8}],
         motion=[("fichas", {"titulo": "Patologías", "items": ["Tiroides", "Cadera"]}, [79, 82, 86])]),
    dict(nom="recomendaciones", p=(87, 96), vis=[(87, A)],
         frases=["pero las / _recomendaciones_", "del doctor siempre / han sido _las mejores_"]),
    dict(nom="bruno", p=(176, 191), vis=[(176, ("6595", 0.5, {"extra": DENSIDAD})), (183, A)], cambio=True,
         frases=["atendieron todas / sus _dolencias_", "el mayor era", "*Bruno*", "que a sus 15 años / lo dio _todo_"],
         motion=[("corazon", {}, [189, 191])]),
    dict(nom="cachorro + confianza", p=(192, 215), vis=[(192, ("6604", 3.5, {"extra": DENSIDAD})), (200, ("6601", 0.5, {})), (206, ("6607", 1.0, {"zoom": {"tipo": "in", "intensidad": 1.06}})), (210, A)],
         frases=["y desde que era / muy _cachorro_", "estuvo aquí", "le atendieron una", {"ocultar": True, "palabras": 7},
                 "mi *total* / *confianza*", {"texto": "con **SaludCan**", "palabras": 3}],
         motion=[("fichas", {"items": ["Displasia de cadera", "2 pancreatitis"]}, [203, 206], 210), ("confianza", {}, [211, 212], 214)]),
    dict(nom="contentos", p=(112, 125), vis=[(112, ("6576", 9.0, {})), (117, A)], cambio=True,
         frases=["y ella está / _muy bien_", "y estamos muy / *contentos*", {"texto": "de venir a / **SaludCan**", "palabras": 5}]),
    dict(nom="recomendado", p=(216, 239), vis=[(216, ("6609", 1.0, {})), (225, ("6594", 0.5, {})), (233, A)], cambio=True,
         frases=["Recomendado / siempre que puedo", "y que alguien / me pregunta", "a quién o a dónde / dirigir sus _mascotas_",
                 "sin duda alguna", "digo que / *vengan acá*"]),
]

# ---------- armado ----------
clips, pistas, frases, caps, motion, cortes_cambio = [], [], [], [], {}, []
t = 0.0
zoom_a = [{"tipo": "in", "intensidad": 1.06, "hacia": {"x": 50, "y": 25}}, {"tipo": "fijo", "intensidad": 1.1, "hacia": {"x": 50, "y": 22}},
          {"tipo": "out", "intensidad": 1.06}]
na = 0
for k, T in enumerate(TRAMOS):
    a, b = T["p"]
    s_in, s_out = corte_in(a), corte_out(b)
    # El tramo (con su aire) no puede pasar al otro testimonio: se le quita el aire que cruce.
    tope = CAMBIO_TESTIMONIO - 0.02 if s_in < CAMBIO_TESTIMONIO else 1e9
    s_out = min(s_out, tope)
    dur = s_out - s_in
    largo = min(dur + HUECO, tope - s_in)  # lo que ocupa en la linea de tiempo (el aire queda al final)
    pistas.append({"archivo": FUENTE, "in_s": s_in, "out_s": s_out, "en_s": round(t, 3), "limpiar": False,
                   "ganancia_db": GANANCIA, "fundido_s": [0.03, 0.06]})
    if T.get("cambio"):
        cortes_cambio.append(round(t, 3))
    # palabras -> linea de tiempo
    tl = lambda i: round(t + (ini[i] - s_in), 3)
    for i in range(a, b + 1):
        caps.append({**W[i], "startMs": int(round((t + ini[i] - s_in) * 1000)), "endMs": int(round((t + fin[i] - s_in) * 1000))})
    # Cada frase se cierra sola: en el corte del tramo, o 0,3 s antes de un tramo oculto (ahi
    # entra un motion con texto y no puede haber dos capas de texto a la vez).
    fr, w = [dict(f) if isinstance(f, dict) else {"texto": f} for f in T["frases"]], a
    cuenta = [f["palabras"] if "palabras" in f else len([x for x in f["texto"].split() if x != "/"]) for f in fr]
    for j, f in enumerate(fr):
        w += cuenta[j]
        if f.get("ocultar"):
            continue
        if j + 1 < len(fr) and fr[j + 1].get("ocultar"):
            f["hasta_s"] = round(tl(w) - 0.3, 3)
        elif j + 1 == len(fr):
            f["hasta_s"] = round(t + min(dur + 0.1, largo - 0.04), 3) if k + 1 < len(TRAMOS) else "CORTINA"
    assert w == b + 1, f"tramo {k + 1}: las frases cubren {w - a} palabras y el tramo tiene {b - a + 1}"
    frases += fr
    # lo que se ve
    vis = T["vis"]
    for j, (desde, fuente) in enumerate(vis):
        v0 = 0 if j == 0 else ini[desde] - s_in + 0.15  # el corte de imagen cae en la palabra
        v1 = largo if j + 1 == len(vis) else ini[vis[j + 1][0]] - s_in + 0.15
        v0, v1 = round(v0, 3), round(v1, 3)
        if fuente == A:
            c = {"archivo": FUENTE, "in_s": round(s_in + v0, 3), "out_s": round(s_in + v1, 3), "volumen": 0, "zoom": zoom_a[na % 3]}
            na += 1
        else:
            toma, cin, op = fuente
            op = dict(op)
            extra = op.pop("extra", None)
            c = {"archivo": f"material/apoyo/C20261214_{toma}.MP4", "in_s": cin, "out_s": round(cin + v1 - v0, 3), "volumen": 0, **op}
            if toma != "6600":
                c["filtro"] = LUT + (f",{extra}" if extra else "")
        if j == 0 and k > 0:
            c["transicion"] = {"tipo": "desenfoque", "duracion_s": 0.13}
        clips.append(c)
    for mo in T.get("motion", []):
        pieza, extra, marcas = mo[:3]
        en = max(0.0, tl(marcas[0]) - 0.25)
        # sin `hasta` la pieza vive hasta el corte; con el, se va antes de esa palabra
        hasta = round(tl(mo[3]) - 0.05, 3) if len(mo) > 3 else round(t + largo - 0.04, 3)
        nombre = f"{pieza}-{k + 1:02d}"
        motion[nombre] = {"pieza": pieza, "dur": round(hasta - en, 3), "marcas": [round(tl(m) - en, 3) for m in marcas], **extra, "_en_s": round(en, 3)}
    print(f"  {k + 1:2d} {T['nom']:22s} {s_in:7.2f}-{s_out:7.2f}  en {t:6.2f}  ({dur:4.2f} s)  corte in {db[int(s_in * 100)]:.0f} dB / out {db[int(s_out * 100)]:.0f} dB")
    t += largo

# cola: la ultima toma sigue en camara lenta debajo de la cortina
ult = clips[-1]
src_fin = ult["out_s"]
ult["out_s"] = round(src_fin - 0.0, 3)
CORTINA_EN = round(t - HUECO + 0.6, 3)
CORTINA = 3.0
cola = CORTINA_EN + CORTINA - t
clips.append({"archivo": FUENTE, "in_s": src_fin, "out_s": round(src_fin + cola * 0.25, 3), "volumen": 0, "velocidad": 0.25})
total = t + cola
for f in frases:
    if f.get("hasta_s") == "CORTINA":
        f["hasta_s"] = round(CORTINA_EN + 0.3, 3)

ef = lambda f, en, v=0.42: {"archivo": f"material/efectos/{f}.wav", "en_s": round(en, 3), "volumen": v}
PICO = {"woosh": 0.49, "woosh-2": 0.69, "slow-woosh": 0.77}
efectos = []
for i, c in enumerate(cortes_cambio):
    f = ["woosh", "woosh-2", "slow-woosh"][i % 3]
    efectos.append(ef(f, c - PICO[f], 0.4))
for n, m in motion.items():
    if m["pieza"] == "diez":
        efectos.append(ef("digital-text", m["_en_s"] + m["marcas"][1] - 0.1, 0.5))
efectos += [ef("woosh", CORTINA_EN + 0.36 - 0.49, 0.48), ef("cinematic", CORTINA_EN + 1.4 - 0.31, 0.42)]

overlays = [{"archivo": f"material/motion/{n}.webm", "en_s": m["_en_s"], "mezcla": "normal", "encima": True} for n, m in motion.items()]
overlays.append({"archivo": "material/motion/cierre.webm", "en_s": CORTINA_EN, "duracion_s": CORTINA, "mezcla": "normal", "encima": True})

manifest = {
    "slug": "salud-can-video-02", "fps": FPS, "formatos": ["9x16"], "clips": clips, "pistas": pistas,
    "musica": {"archivo": "material/musica.mp3", "volumen": 0.22}, "efectos": efectos,
    "subtitulos": {"activo": True, "estilo": "editorial", "marca": "salud-can", "sombra": True, "cursiva_oro": True,
                   "pos": {"y": 66}, "frases": frases},
    "overlays": overlays,
}
(P / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf8")
(P / "subtitulos/captions.json").write_text(json.dumps(caps, ensure_ascii=False, indent=2), encoding="utf8")
(P / "montaje/motion.json").write_text(json.dumps(motion, ensure_ascii=False, indent=2), encoding="utf8")
print(f"\n  total {total:.2f} s · {len(clips)} clips · {len(pistas)} tramos de voz · {len(motion)} piezas de motion · cortina en {CORTINA_EN}")
