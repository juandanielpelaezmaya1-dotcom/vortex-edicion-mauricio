"""Montaje de la PARTE 2 del recap del 4.o encuentro empresarial Nexus Narino (Julissa Katerin, 18-nov-2026).

    .venv/Scripts/python -I julissa-k-nexus-parte-2/montaje.py        (desde la raiz)

Escribe manifest.json y cache/cortes.json (que lee audio/mezcla.py). Si cambias una toma o un
tiempo, cambialo AQUI y vuelve a correr los dos scripts; no edites el manifest a mano.

Secuencia de la parte 1 (julissa-k-evento-redes): misma musica, mismo pulso (100 BPM), mismo cierre
con el logo. Esta parte es de los asistentes: se escucha lo que dicen. Pedido de Mauricio (12-dic):
no repetir lo de la parte 1, el testimonio de Paola (5636) tiene que salir, efectos del paquete
nuevo (material/efectos = paquete 'Premium Sound Effects' del 11-dic) y aclarar las tomas oscuras.

Ningun tramo de voz de la parte 1 se repite. Bordes de cada voz verificados con whisper sobre el
corte (empieza y termina en palabra completa).
"""
import json
import os

AQUI = os.path.dirname(os.path.abspath(__file__))
M = "material/C20261118_{}.MP4"
PULSO = 0.6

# Bloques en orden. VOZ: ("voz", archivo, in_s, out_s, [tomas]); tomas:
#   ("sync", dur)          -> la toma de quien habla, en sincronia (dur None = lo que falta)
#   (archivo, in_s, dur)   -> toma de apoyo encima de la voz
# SIN VOZ: ("abierto", [(archivo, in_s, dur)], golpe) -> montaje al pulso con la musica arriba.
BLOQUES = [
    # --- gancho: Monica. "Si no ejecutamos, nos quedamos como al 50 %"
    ("voz", "5637", 36.72, 40.75, [("sync", None)]),
    # --- golpe + montaje de la charla (2 compases): Julissa en tarima de frente, pantalla, notas, sala
    ("abierto", [("5631", 6.0, 1.2), ("5616", 1.0, 0.6), ("5624", 3.4, 0.6), ("5617", 3.8, 1.2),
                 ("5630", 13.0, 0.6), ("5626", 0.4, 0.6)], True),
    # --- Julissa abre las presentaciones (su voz; la imagen es la sala que se presenta):
    #     "Como este es un espacio para hacer networking, me interesaria que todos conozcamos quienes estamos aqui"
    ("voz", "5601", 69.15, 77.75, [("sync", 1.8), ("5619", 2.0, 1.6), ("5610", 0.5, 1.6), ("5605", 22.0, 1.6),
                                   ("5609", 20.0, None)]),
    # --- presentacion: "De profesion soy ingeniera agroindustrial y con alma muy creativa"
    ("voz", "5604", 0.05, 5.80, [("sync", None)]),
    # --- PAOLA (pedido): "Me llevo una expectativa grandisima por el importante aprendizaje tan valioso
    #     que nos compartiste, Julissa, en el tema de marketing digital" (Julissa en tarima cuando la nombra)
    ("voz", "5636", 60.95, 73.65, [("sync", 4.6), ("5632", 14.0, 1.6), ("sync", 2.4), ("5615", 40.0, 2.0),
                                   ("sync", None)]),
    # --- montaje de la sala (2 compases; una toma de dos pulsos al medio y otra al final: R2)
    ("abierto", [("5629", 14.0, 0.6), ("5611", 2.0, 0.6), ("5594", 3.0, 1.2), ("5608", 20.0, 0.6),
                 ("5618", 12.0, 0.6), ("5612", 20.0, 1.2)], True),
    # --- Laurita: "Me gusto mucho aprender sobre marketing digital, aprendi muchos tips, muchos trucos"
    ("voz", "5596", 7.75, 13.70, [("sync", None)]),
    # --- Esteban: "Me gusta este espacio de compartir con gente de la ciudad, que se pueda compartir
    #     conocimiento, aprender cosas nuevas. Es muy interesante"
    ("voz", "5613", 34.75, 43.40, [("sync", 3.6), ("5606", 2.0, 1.6), ("sync", None)]),
    # --- PAOLA: "Un espacio muy importante, muy valioso, porque hacemos este networking con todos los
    #     empresarios para generar las alianzas estrategicas"
    ("voz", "5636", 96.05, 107.35, [("sync", 4.0), ("5620", 9.0, 1.6), ("sync", 2.6), ("5628", 9.0, 1.4),
                                    ("sync", None)]),
    # --- cierre, Karen: "Hemos tenido charlas muy valiosas, me he beneficiado mucho y quiero que eso siga
    #     ... y yo se que con esta comunidad lo vamos a hacer"
    ("voz", "5600", 53.50, 64.20, [("sync", 3.6), ("5599", 36.0, 1.8), ("sync", 2.6), ("5602", 12.0, 1.6),
                                   ("sync", None)]),
    # --- Laurita se rie en camara lenta mientras la musica cierra (R4): termina en la comunidad (en 5600 la camara se va a Julissa)
    ("final", "5596", 19.9, 3.0, 0.6),
]
# Tomas oscuras: gamma por toma medida sobre el TRAMO usado (luz.py -> cache/luz.json). Brillo medio
# objetivo ~105/255 sin quemar las luces. Pedido de Mauricio 12-dic: "si detectas clips oscuros aclaralos".
LUZ = json.load(open(os.path.join(AQUI, "luz.json"))) if os.path.exists(os.path.join(AQUI, "luz.json")) else {}
HUECO = 0.15
D = "desenfoque"

clips, voces, abiertos, impactos, drops, tomas, transiciones = [], [], [], [], [], [], []
t = 0.0
zooms = ["in", None, "out"]
zi = 0


def poner(arch, ins, dur, trans=D, vel=1.0):
    global t, zi
    z = zooms[zi % 3]
    zi += 1
    c = {"archivo": M.format(arch), "in_s": round(ins, 3), "out_s": round(ins + dur * vel, 3), "volumen": 0}
    if vel != 1.0:
        c["velocidad"] = vel
    clave = f"{arch}@{round(ins, 2)}"
    if clave in LUZ:
        c["filtro"] = LUZ[clave]
    if z:
        c["zoom"] = {"tipo": z, "intensidad": 1.08}
    if trans and t > 0:
        c["transicion"] = {"tipo": "escala", "duracion_s": 0.25} if trans == "escala" else {"tipo": "desenfoque", "duracion_s": 0.13}
        transiciones.append((trans, round(t, 3)))
    clips.append(c)
    tomas.append([M.format(arch), round(ins, 3), round(t, 3), round(dur, 3), clave])
    t = round(t + dur, 3)


previo = None
for b in BLOQUES:
    if b[0] == "voz":
        _, arch, a, z, plano = b
        if previo == "voz":
            clips[-1]["out_s"] = round(clips[-1]["out_s"] + HUECO, 3)
            tomas[-1][3] = round(tomas[-1][3] + HUECO, 3)
            t = round(t + HUECO, 3)
        en = t
        largo = round(z - a, 3)
        voces.append([M.format(arch), a, z, en])
        usado = sum(p[-1] if p[0] == "sync" else p[2] for p in plano if (p[-1] if p[0] == "sync" else p[2]) is not None)
        for k, p in enumerate(plano):
            dur = p[1] if p[0] == "sync" else p[2]
            if dur is None:
                dur = round(largo - usado, 3)
            trans = "escala" if (k == 0 and previo == "abierto") else D
            if p[0] == "sync":
                poner(arch, a + (t - en), dur, trans)
            else:
                poner(p[0], p[1], dur, trans)
        previo = "voz"
    elif b[0] == "abierto":
        _, plano, golpe = b
        a0 = t
        if golpe:
            impactos.append(t)
            drops.append(t)
        for k, (arch, ins, dur) in enumerate(plano):
            poner(arch, ins, dur, "escala" if k == 0 else D)
        abiertos.append([a0, t])
        previo = "abierto"
    else:  # final
        _, arch, ins, dur, vel = b
        a0 = t
        poner(arch, ins, dur, "disolver", vel)
        clips[-1]["transicion"] = {"tipo": "disolver", "duracion_s": 0.4}
        impactos.append(round(a0, 3))
        abiertos.append([a0, t + 1])

# Cierre de marca igual que la parte 1: la animacion del logo (7,55 s, fondo blanco), corte seco con destello.
LOGO = ("material/logo-julissa-k-9x16.mp4", 7.55)
t_logo = t
clips.append({"archivo": LOGO[0], "in_s": 0, "out_s": LOGO[1], "volumen": 0})
destello_logo = {"en_s": round(t - 0.1, 3), "duracion_s": 0.6, "color": "#FFFFFF", "intensidad": 0.6}
tomas.append([LOGO[0], 0, round(t, 3), LOGO[1], "logo"])
t = round(t + LOGO[1], 3)
abiertos[-1][1] = t + 1

TOTAL = t
assert TOTAL <= 95, TOTAL
vistos = [c["archivo"] for c in clips]
apoyo = [x for x in vistos if vistos.count(x) > 1 and x not in [v[0] for v in voces]]
assert not apoyo, f"toma de apoyo repetida (R3): {apoyo}"

# Efectos del paquete nuevo (11-dic), a ~0,3 (S2): van en el manifest, fuera de la mezcla nivelada.
# El pico de cada archivo cae en el corte: woosh 0,50 s, woosh-2 0,64 s, slow-woosh 0,77 s, cinematic 0,32 s.
FX = "material/efectos/{}.wav"
PICO = {"woosh": 0.50, "woosh-2": 0.64, "slow-woosh": 0.77, "cinematic": 0.32, "transition": 0.99}
efectos = []


def fx(nombre, en, vol):
    efectos.append({"archivo": FX.format(nombre), "en_s": round(max(0, en - PICO[nombre]), 3), "volumen": vol})


fx("cinematic", impactos[0], 0.3)                       # primer golpe, despues del gancho
fx("woosh", abiertos[0][1], 0.28)                        # vuelve a la voz (Julissa)
fx("woosh-2", impactos[1], 0.3)                          # segundo montaje
fx("woosh", abiertos[1][1], 0.28)                        # vuelve a la voz (Laurita)
fx("slow-woosh", impactos[2], 0.3)                       # entra la camara lenta final
fx("cinematic", t_logo, 0.3)                             # entra el logo

manifest = {
    "slug": "julissa-k-nexus-parte-2",
    "fps": 29.97,
    "formatos": ["9x16"],
    "_nota": "Generado por montaje.py (no editar a mano). Audio: audio/mezcla.py -> material/mezcla.wav (voces de las tomas + musica original de la parte 1). Sin musica: material/mezcla-sin-musica.wav",
    "clips": clips,
    "pistas": [{"archivo": "material/mezcla.wav", "in_s": 0, "out_s": TOTAL, "en_s": 0, "volumen": 1,
                "limpiar": False, "ganancia_db": 0, "fundido_s": [0.01, 0.01]}],
    "efectos": efectos,
    "destellos": [{"en_s": i, "duracion_s": 0.3, "color": "#FFF1E6", "intensidad": 0.55} for i in impactos[:2]] + [destello_logo],
    "progreso": False,
}
with open(os.path.join(AQUI, "manifest.json"), "w", encoding="utf-8") as f:
    json.dump(manifest, f, ensure_ascii=False, indent=2)
os.makedirs(os.path.join(AQUI, "cache"), exist_ok=True)
with open(os.path.join(AQUI, "cache", "cortes.json"), "w") as f:
    json.dump({"total": TOTAL, "voces": voces, "abiertos": abiertos, "drops": drops, "impactos": impactos,
               "tomas": tomas}, f)
print(f"{len(clips)} tomas, {TOTAL} s")
for v in voces:
    print(f"  voz {v[0][-8:-4]} {v[1]:6.2f}-{v[2]:6.2f} en {v[3]:6.2f}")
print(f"  abiertos {abiertos}\n  impactos {impactos}")
