"""Montaje del recap de la marcha contra la violencia hacia la mujer (Salud Mental, Alcaldia de Pasto, dic-2026).

    .venv/Scripts/python -I marcha-violencia-mujer-salud-mental/montaje.py        (desde la raiz)

Escribe manifest.json y cache/cortes.json (que lee audio/mezcla.py). Si cambias una toma o un
tiempo, cambialo AQUI y vuelve a correr los dos scripts; no edites el manifest a mano.

El material es del iPhone en HDR (HLG): se paso a SDR bt709 en material/sdr/ (manual, 6) y el
original queda intacto en material/.

Estructura (borrador exploratorio, sin guion de JD): gancho con la voz de la funcionaria
("si denunciamos ... podemos salvar una vida") -> golpe y montaje de la llegada bajo la lluvia ->
las organizadoras (hablar por las que no pueden, justicia por Blanca Pardo) -> la Patrulla Purpura
("no estan solas") -> Salud Mental (la violencia no es solo golpes) -> montaje del calentamiento y
la marcha -> "si no nos unimos y tejemos la red..." -> "ni una mas, ni una menos, vivas nos
queremos" sobre la foto grupal en camara lenta (120 fps).
Pulso 72 BPM: los montajes sin voz cortan al pulso; la musica (audio/mezcla.py) va en la misma grilla.

COLOR. Cada tramo usado se mide (media de R, G, B y luma en 6 cuadros) y se corrige por toma:
  1. balance de blancos parcial hacia el gris (las luces de la policia, las de sodio y las
     blancas de la tienda dejan dominantes muy distintas),
  2. gamma hacia una luma media comun,
y encima va el MISMO look para todas: contraste suave, saturacion contenida, sombras frias con un
toque violeta (el color de la causa) y altas calidas para la piel. Medidas en cache/color.json.
"""
import io
import json
import os
import subprocess

import numpy as np
from PIL import Image

AQUI = os.path.dirname(os.path.abspath(__file__))
M = "material/sdr/IMG_{}.mp4"
BPM = 72
PULSO = 60 / BPM
P = round(PULSO, 4)

# Bloques en orden. Un bloque de VOZ: ("voz", archivo, in_s, out_s, [tomas]); las tomas son
#   ("sync", dur)            -> la misma toma de quien habla, en sincronia con su voz (None = lo que falta)
#   (archivo, in_s, dur)     -> toma de apoyo encima de la voz (la voz sigue)
# Un bloque SIN VOZ: ("abierto", [(archivo, in_s, pulsos)], golpe) -> montaje al pulso con la musica arriba.
BLOQUES = [
    # --- gancho: "Si nosotros denunciamos, podemos prevenir un feminicidio, podemos salvar una vida"
    ("voz", "7132", 16.12, 22.05, [("sync", 3.1), ("7155", 0.6, None)]),
    # --- golpe + llegada bajo la lluvia (2 compases): calle, la carpa de la policia, el arco, la sombrilla
    ("abierto", [("7125", 3.6, 2), ("7120", 1.0, 2), ("7164", 0.8, 2), ("7165", 8.6, 2)], True),
    # --- "Vamos a hablar por ellas y por todas las mujeres hoy que no pueden hablar"
    ("voz", "7126", 35.30, 38.75, [("sync", None)]),
    # --- "Ya vamos a completar tres meses y todavia no han dado con los responsables del abuso y del
    #     feminicidio de Blanca Pardo"
    ("voz", "7127", 52.00, 62.05, [("sync", 3.2), ("7159", 0.2, 2.6), ("7158", 40.5, 2.0), ("sync", None)]),
    # --- "Entonces se que todos los que estamos aqui exigimos justicia"
    ("voz", "7127", 64.16, 67.90, [("sync", None)]),
    # --- Patrulla Purpura: "Recordarles que no estan solas, que siempre salimos ahi para acompanarlas"
    ("voz", "7128", 32.08, 36.05, [("sync", None)]),
    # --- Salud Mental: "La violencia ... no solo se genera en golpes sino tambien en humillaciones,
    #     insultos, amenazas"
    ("voz", "7158", 11.00, 20.45, [("sync", 4.2), ("7154", 3.6, 2.4), ("7157", 16.0, None)]),
    # --- calentamiento bajo la lluvia y la marcha (2 compases; la marcha bajo los arcos, 4 pulsos, rompe el ritmo: R2)
    ("abierto", [("7146", 27.5, 2), ("7161", 6.8, 2), ("7167", 5.6, 4)], True),
    # --- "Porque si no nos unimos y tejemos la red, pues no lo vamos a hacer"
    ("voz", "7132", 74.98, 78.85, [("7154", 44.0, 1.9), ("7165", 17.0, None)]),
    # --- cierre: "Ni una mas, ni una menos. Vivas nos queremos." -> la foto grupal en camara lenta
    ("voz", "7132", 84.62, 89.45, [("sync", 1.9), ("7143", 12.4, None, 0.5)]),
    # --- la foto grupal sigue en camara lenta (R4) y entra la colilla de la Secretaria
    ("final", "7143", None, 3.0, 0.5),
]
HUECO = 0.15   # respiro entre dos voces seguidas
D = "desenfoque"

# ------------------------------------------------------------------------------------- color ---
COLOR_JSON = os.path.join(AQUI, "cache", "color.json")
os.makedirs(os.path.join(AQUI, "cache"), exist_ok=True)
medidas = json.load(open(COLOR_JSON)) if os.path.exists(COLOR_JSON) else {}
Y_META = 92.0       # luma media comun (0-255) en la que quedan todas las tomas
BALANCE = 0.80      # cuanto se corrige la dominante (1 = gris perfecto, queda plano y sin noche)
LOOK = ("eq=contrast=1.07:saturation=0.90,"
        "colorbalance=rs=0.01:gs=-0.015:bs=0.02:rm=0.01:bm=0.0:rh=0.04:gh=0.01:bh=-0.03,"
        "vignette=angle=0.45")


def medir(arch, a, b):
    clave = f"{arch}|{a:.2f}|{b:.2f}"
    if clave in medidas:
        return medidas[clave]
    acc = []
    for k in range(6):
        t = a + (b - a) * (k + 0.5) / 6
        r = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{t:.2f}", "-i", os.path.join(AQUI, M.format(arch)),
                            "-frames:v", "1", "-vf", "scale=135:240", "-f", "image2pipe", "-c:v", "png", "-"],
                           capture_output=True)
        x = np.asarray(Image.open(io.BytesIO(r.stdout)).convert("RGB")).reshape(-1, 3).astype(float)
        y = x @ [0.2126, 0.7152, 0.0722]
        medio = (y > 18) & (y < 235) & (x.max(1) < 250)   # sin negros ni luces quemadas
        acc.append(np.r_[x[medio].mean(0), y.mean()])
    m = np.mean(acc, 0).round(2).tolist()
    medidas[clave] = m
    return m


ESTROBO = {"7159", "7161", "7165", "7154"}   # tomas bajo luces de patrulla (7164 queda mejor con la fija)


def filtro_color(arch, a, b):
    r, g, bl, y = medir(arch, a, b)
    gris = (r + g + bl) / 3
    ganancias = [float(np.clip((gris / c) ** BALANCE, 0.72, 1.35)) for c in (r, g, bl)]
    # gamma de ffmpeg (eq): >1 aclara. Se busca la luma comun en los tonos medios.
    gamma = float(np.clip(np.log(y / 255) / np.log(Y_META / 255), 0.80, 1.65))
    rr, gg, bb = (round(v, 3) for v in ganancias)
    if arch in ESTROBO:
        # la baliza cambia de rojo a azul cuadro a cuadro: balance por cuadro (gray world) y algo
        # menos de saturacion para calmar el parpadeo, en vez de una ganancia fija por toma
        return (f"format=gbrpf32le,grayworld,format=yuv420p,eq=gamma={gamma:.3f}:saturation=0.82,{LOOK}",
                {"medida": [r, g, bl, y], "ganancias": "grayworld", "gamma": round(gamma, 3)})
    return (f"colorchannelmixer=rr={rr}:gg={gg}:bb={bb},eq=gamma={gamma:.3f},{LOOK}",
            {"medida": [r, g, bl, y], "ganancias": [rr, gg, bb], "gamma": round(gamma, 3)})


# ----------------------------------------------------------------------------------- montaje ---
clips, voces, abiertos, impactos, drops, tomas, informe = [], [], [], [], [], [], []
t = 0.0
zooms = ["in", None, "out"]
zi = 0
pos_7143 = None


def poner(arch, ins, dur, trans=D, vel=1.0):
    global t, zi
    z = zooms[zi % 3]
    zi += 1
    out = round(ins + dur * vel, 3)
    filtro, info = filtro_color(arch, ins, out)
    c = {"archivo": M.format(arch), "in_s": round(ins, 3), "out_s": out, "volumen": 0, "filtro": filtro}
    if vel != 1.0:
        c["velocidad"] = vel
    if z and arch != "7143":   # la foto grupal sigue de una toma a la otra: sin zoom, o salta
        c["zoom"] = {"tipo": z, "intensidad": 1.07}
    if trans and t > 0:
        c["transicion"] = {"tipo": "escala", "duracion_s": 0.25} if trans == "escala" else \
            {"tipo": "disolver", "duracion_s": 0.4} if trans == "disolver" else {"tipo": "desenfoque", "duracion_s": 0.13}
    clips.append(c)
    tomas.append([M.format(arch), round(ins, 3), round(t, 3), round(dur, 3)])
    informe.append((arch, ins, info))
    t = round(t + dur, 3)
    return out


previo = None
for b in BLOQUES:
    if b[0] == "voz":
        _, arch, a, z, plano = b
        if previo == "voz":
            clips[-1]["out_s"] = round(clips[-1]["out_s"] + HUECO * clips[-1].get("velocidad", 1), 3)
            tomas[-1][3] = round(tomas[-1][3] + HUECO, 3)
            t = round(t + HUECO, 3)
        en = t
        largo = round(z - a, 3)
        voces.append([M.format(arch), a, z, en])
        durs = [p[1] if p[0] == "sync" else p[2] for p in plano]
        usado = sum(d for d in durs if d is not None)
        for k, p in enumerate(plano):
            dur = durs[k] if durs[k] is not None else round(largo - usado, 3)
            trans = "escala" if (k == 0 and previo == "abierto") else D
            if p[0] == "sync":
                poner(arch, a + (t - en), dur, trans)
            else:
                vel = p[3] if len(p) > 3 else 1.0
                fin = poner(p[0], p[1], dur, trans, vel)
                if p[0] == "7143":
                    pos_7143 = fin
        previo = "voz"
    elif b[0] == "abierto":
        _, plano, golpe = b
        a0 = t
        if golpe:
            impactos.append(t)
            drops.append(t)
        for k, (arch, ins, pulsos) in enumerate(plano):
            poner(arch, ins, round(pulsos * PULSO, 3), "escala" if k == 0 else D)
        abiertos.append([a0, t])
        previo = "abierto"
    else:  # final: la toma de la foto grupal sigue donde quedo, sin corte (zoom quieto)
        _, arch, ins, dur, vel = b
        a0 = t
        zi = 1   # sin zoom: es la misma toma que sigue
        poner(arch, pos_7143 if ins is None else ins, dur, None, vel)
        abiertos.append([a0, t + 1])

# Colilla de la Secretaria de Salud (7 s, muda, ya trae su animacion): corte seco despues de la
# foto grupal, sin color ni zoom. La musica sigue debajo y se apaga con ella.
CONTENIDO = t
COLILLA = ("material/alcaldia/colilla-vertical.mp4", 7.0)
clips.append({"archivo": COLILLA[0], "in_s": 0, "out_s": COLILLA[1], "volumen": 0})
tomas.append([COLILLA[0], 0, round(t, 3), COLILLA[1]])
t = round(t + COLILLA[1], 3)
abiertos[-1][1] = t + 1
TOTAL = t

# Subtitulos con el estilo de la Secretaria de Salud (referencia: Reel 35, discapacidad): Montserrat
# Medium chica, la palabra clave en Playfair italica rosada. Los tiempos salen de whisper sobre
# material/mezcla-sin-musica.wav (la voz ya en la linea final): subtitulos/captions.json.
# `*grande*` solo en el gancho, la justicia y el cierre (T5). Altura por toma (T3): bajo la cara
# de quien habla; en el cierre a y=54, la franja oscura sobre la gente (a y=30 la fachada blanca no deja leer el rosado).
Y = 60
FRASES = [
    "Si nosotros / _denunciamos_",
    "podemos prevenir / un _feminicidio_",
    "podemos / *salvar una vida*",
    "vamos a hablar / por _ellas_",
    "y por todas / las _mujeres_",
    "hoy que no / pueden _hablar_",
    "vamos a completar / _tres meses_",
    "y todavía no han dado / con los responsables",
    "del abuso / y del feminicidio",
    "de _Blanca Pardo_",
    "entonces sé que todos / los que estamos aquí",
    {"texto": "*exigimos justicia*", "y": 68},   # a y=60 caia sobre los corazones rosados del pendon
    "recordarles que / no están _solas_",
    "que siempre salimos ahí / para _acompañarlas_",
    {"texto": "la _violencia_ / aparte de que", "palabras": 6},
    {"texto": "no solo se genera / en _golpes_", "palabras": 5},
    "sino también / se generan _humillaciones_",
    {"texto": "_insultos_ / _amenazas_", "palabras": 3, "hasta_s": 43.75},
    "porque si no nos unimos / y tejemos la _red_",
    "pues no lo vamos / a hacer",
    {"texto": "*ni una más*", "y": 54},
    {"texto": "*ni una menos*", "y": 54},
    {"texto": "_vivas_ nos queremos", "y": 54},
]
FRASES = [f if isinstance(f, dict) else {"texto": f} for f in FRASES]
for f in FRASES:
    f.setdefault("y", Y)
# La ultima frase no puede entrar en la colilla
FRASES[-1]["hasta_s"] = round(CONTENIDO - 0.1, 2)
# R3: ningun tramo se repite. Un archivo largo de apoyo sale dos veces solo si son momentos
# distintos (>= 5 s de distancia): 7154 (abrazo / la calle) y 7165 (la espera / la marcha).
voz_arch = {v[0] for v in voces}
usados = {}
for c in clips:
    usados.setdefault(c["archivo"], []).append((c["in_s"], c["out_s"]))
for arch, tramos in usados.items():
    tramos.sort()
    for (a0, b0), (a1, b1) in zip(tramos, tramos[1:]):
        assert a1 >= b0 - 0.01, f"tramo repetido (R3): {arch} {a0}-{b0} / {a1}-{b1}"
        assert arch in voz_arch or arch.endswith("7143.mp4") or a1 - b0 >= 5, f"misma toma muy cerca (R3): {arch}"

# El filtro de color va solo en el material de la marcha, no en la colilla de la marca
assert "filtro" not in clips[-1]

json.dump(medidas, open(COLOR_JSON, "w"), indent=1)
manifest = {
    "slug": "marcha-violencia-mujer-salud-mental",
    "fps": 30,
    "formatos": ["9x16"],
    "_nota": "Generado por montaje.py (no editar a mano). Material en SDR: material/sdr/. Audio: audio/mezcla.py -> material/mezcla.wav (voces de las tomas + musica original). Sin musica: material/mezcla-sin-musica.wav",
    "clips": clips,
    "pistas": [{"archivo": "material/mezcla.wav", "in_s": 0, "out_s": TOTAL, "en_s": 0, "volumen": 1,
                "limpiar": False, "ganancia_db": 0, "fundido_s": [0.01, 0.01]}],
    "destellos": [{"en_s": i, "duracion_s": 0.3, "color": "#FFF1E6", "intensidad": 0.55} for i in impactos[:2]],
    # Marco de la Secretaria de Salud (logo arriba a la derecha) encima de todo el contenido,
    # hasta que entra la colilla. Sin `pos`: cubre el cuadro (el PNG ya es 9:16).
    "overlays": [{"archivo": "material/alcaldia/marco-vertical.png", "en_s": 0, "duracion_s": CONTENIDO,
                  "encima": True}],
    "subtitulos": {"activo": True, "estilo": "editorial", "marca": "secretaria-salud", "cursiva_oro": True,
                   "sombra": True, "pos": {"y": Y}, "frases": FRASES},
    "progreso": False,
}
with open(os.path.join(AQUI, "manifest.json"), "w", encoding="utf-8") as f:
    json.dump(manifest, f, ensure_ascii=False, indent=2)
with open(os.path.join(AQUI, "cache", "cortes.json"), "w") as f:
    json.dump({"total": TOTAL, "voces": voces, "abiertos": abiertos, "drops": drops, "impactos": impactos,
               "tomas": tomas, "pulso": PULSO}, f)
print(f"{len(clips)} tomas, {TOTAL} s")
for v in voces:
    print(f"  voz {v[0][-8:-4]} {v[1]:6.2f}-{v[2]:6.2f} en {v[3]:6.2f}")
print(f"  abiertos {abiertos}\n  impactos {impactos}")
for arch, ins, info in informe:
    print(f"  color {arch} {ins:6.2f}  RGBY {info['medida']}  ganancias {info['ganancias']}  gamma {info['gamma']}")
