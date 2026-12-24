"""Borrador 3 (2 min): escribe montaje.json al pulso de la cancion de Mauricio (92 BPM, 184 pulsos = 120 s).

Cada toma: (id, in_s, out_s, pulsos, extras). Las secciones siguen la cancion ya alargada
(cancion.py): intro 16, drop A 48 (los ultimos 16 son el bloque repetido), puente 32, drop B 64,
salida 24. Correr: ../.venv/Scripts/python armar.py
"""
import json, os

P = os.path.dirname(os.path.abspath(__file__))
G = dict(golpe=True)
I = "IMG0773"  # la pelea estelar completa, grabada con iPhone (Nicolas Galviz gana el cinturon)
I2 = "IMG0772"  # pelea femenina de Muay Thai con el cinturon (iPhone, 720x1280)
I5 = "IMG0775"  # otro peleador de MMA: preparacion y pelea (iPhone)
L = lambda k, **e: dict(lenta=k, rampa="frena", **e)

SECCIONES = [
    ("intro", 16, [
        (I, 303.3, 305.15, 7, L(0.4, golpe=True), "gancho: Nicolas tumba a su rival y lo deja sentado, camara lenta"),
        (I, 215.6, 216.6, 3, dict(lenta=0.5, golpe=True), "mano de Nicolas a la cara, camara lenta"),
        (I, 396.1, 396.75, 2, dict(lenta=0.5, golpe=True), "rodillazo de Nicolas, camara lenta"),
        ("6525", 4.6, 7.2, 4, dict(logo=True), "Nicolas mira arriba bajo las luces; entra el logo"),
    ]),
    ("drop-a-preparacion", 16, [
        ("6521", 0.0, 1.2, 2, G, "drop: peleador grita"),
        ("6496", 1.5, 2.8, 2, {}, "vendaje de las manos"),
        ("6509", 0.5, 1.2, 1, {}, "vaselina a la peleadora"),
        ("6399", 10.0, 10.7, 1, {}, "vaselina en la cara"),
        ("6451", 6.1, 7.4, 2, {}, "peleadora de trenzas, perfil concentrada"),
        ("6413", 0.0, 0.7, 1, {}, "protector bucal, grita"),
        ("6520", 0.2, 0.9, 1, {}, "grita, encendido"),
        ("6508", 7.0, 8.3, 2, {}, "peleadora estira la pierna"),
        (I, 100.0, 101.3, 2, {}, "preparan a Nicolas antes de la estelar"),
        (I5, 2.0, 3.3, 2, {}, "peleador con el protector, mira a camara (iPhone 0775)"),
    ]),
    ("drop-a-entradas", 16, [
        ("6506", 2.5, 3.8, 2, G, "entradas: peleadora con poncho"),
        ("6507", 0.8, 2.1, 2, {}, "peleadora sale con su equipo"),
        ("6471", 6.5, 7.8, 2, {}, "bandera de Gracie Barra"),
        (I5, 27.4, 28.7, 2, {}, "se quita la camiseta con los brazos arriba (iPhone 0775)"),
        (I, 119.5, 120.8, 2, {}, "Nicolas entra a la jaula"),
        ("6479", 8.5, 10.5, 4, L(0.5, golpe=True), "espalda tatuada entra a la jaula, camara lenta"),
        ("6388", 1.8, 3.1, 2, {}, "la mesa de jueces y la campana"),
    ]),
    ("drop-a-repetido", 16, [
        ("6410", 2.0, 3.3, 2, {}, "cara a cara con el arbitro"),
        ("6528", 12.0, 13.3, 2, {}, "cara a cara"),
        ("6511", 5.0, 5.7, 1, G, "arranca la pelea de las peleadoras"),
        ("6514", 1.8, 2.5, 1, G, "clinch de las peleadoras"),
        ("6538", 3.7, 4.4, 1, G, "patada"),
        ("6425", 2.3, 3.6, 2, {}, "publico: levanta el puno"),
        ("6459", 7.5, 8.2, 1, G, "intercambio de las peleadoras"),
        ("6533", 2.6, 3.3, 1, G, "golpe"),
        ("6422", 3.0, 4.3, 2, {}, "publico pegado a la reja"),
        ("6476", 8.6, 9.9, 2, G, "derribo"),
        ("6499", 10.0, 10.7, 1, G, "golpes en el suelo"),
    ]),
    ("puente", 16, [
        ("6534", 3.5, 4.9, 2, {}, "puente: en la esquina entre rounds, mira arriba"),
        ("6536", 1.0, 2.3, 2, {}, "recupera el aire en la esquina"),
        (I, 256.0, 257.3, 2, {}, "Nicolas en su esquina con el coach"),
        ("6443", 1.0, 2.3, 2, {}, "publico: la mano en la cara"),
        ("6437", 0.2, 1.5, 2, {}, "publico: graba con el celular"),
        ("6440", 5.4, 6.7, 2, {}, "publico: la fila mira la pelea"),
        ("6527", 0.0, 1.3, 2, {}, "tatuaje en el pecho, perfil"),
        ("6535", 0.0, 1.3, 2, {}, "Nicolas sentado en la esquina"),
    ]),
    ("puente-bn", 16, [
        (I5, 79.4, 81.0, 6, L(0.4, bn=True, golpe=True), "quiebre: entra al clinch en camara lenta (iPhone 0775)"),
        ("6480", 1.0, 2.0, 4, dict(lenta=0.5, bn=True), "en guardia, camara lenta"),
        ("6458", 1.0, 2.2, 6, dict(lenta=0.5, bn=True), "publico tenso, camara lenta"),
    ]),
    ("drop-b-1", 16, [
        ("6533", 5.2, 5.9, 1, G, "drop 2: derribo"),
        ("6500", 0.0, 0.7, 1, G, "en el suelo"),
        ("6501", 2.5, 3.2, 1, G, "el arbitro entra"),
        ("6442", 2.8, 4.1, 2, {}, "publico: grita"),
        ("6512", 3.0, 3.7, 1, G, "peleadoras"),
        ("6513", 3.2, 3.9, 1, G, "peleadoras"),
        ("6439", 1.6, 2.3, 1, G, "pelea a traves de la reja, con el publico adelante"),
        ("6463", 0.0, 1.3, 2, {}, "publico: saltan de la silla"),
        ("6428", 4.0, 4.7, 1, G, "golpe, detras de la reja"),
        ("6537", 1.0, 1.7, 1, G, "intercambio de golpes"),
        ("6529", 3.4, 4.1, 1, G, "golpe"),
        ("6445", 10.0, 11.3, 2, {}, "publico: grita con los brazos arriba"),
        ("6532", 5.3, 6.0, 1, G, "patada"),
    ]),
    ("drop-b-2", 16, [
        ("6400", 9.5, 11.0, 2, {}, "plano general: la jaula y el publico"),
        ("6476", 4.8, 5.5, 1, G, "intercambio de pie"),
        ("6529", 6.6, 7.3, 1, G, "patada"),
        ("6514", 4.6, 5.3, 1, G, "golpe de la peleadora"),
        ("6441", 2.0, 3.3, 2, {}, "publico de pie, graban con el celular"),
        ("6537", 3.0, 3.7, 1, G, "golpe"),
        ("6538", 8.7, 9.4, 1, G, "intercambio"),
        ("6512", 5.5, 6.2, 1, G, "intercambio de las peleadoras"),
        ("6464", 1.0, 2.3, 2, {}, "publico celebra"),
        ("6476", 12.5, 13.2, 1, G, "golpes en el suelo"),
        (I2, 134.85, 135.5, 1, G, "patada alta de la peleadora (iPhone 0772)"),
        (I2, 204.6, 205.25, 1, G, "rodilla de la peleadora (iPhone 0772)"),
        ("6501", 3.0, 3.7, 1, G, "el arbitro detiene"),
    ]),
    ("drop-b-3", 16, [
        (I, 139.9, 140.6, 1, G, "estelar: patada alta de Nicolas"),
        (I, 144.4, 145.1, 1, G, "patada de Nicolas"),
        ("6529", 5.0, 5.7, 1, G, "intercambio en la estelar"),
        (I, 218.4, 219.1, 1, G, "Nicolas en el clinch"),
        ("6538", 6.0, 6.7, 1, G, "Nicolas golpea, de espaldas"),
        ("6431", 1.0, 2.3, 2, {}, "publico"),
        (I, 301.2, 301.9, 1, G, "patada de Nicolas"),
        (I, 293.5, 294.9, 2, G, "la proyeccion, a velocidad real"),
        ("6528", 2.0, 3.3, 2, {}, "Nicolas en guardia, contrapicado"),
        (I, 304.0, 305.3, 2, {}, "el rival en el piso, Nicolas de pie"),
        ("6419", 2.0, 3.3, 2, {}, "publico a traves de la reja"),
    ]),
    ("drop-b-ganadores", 16, [
        ("6489", 0.5, 2.0, 2, G, "el arbitro levanta la mano del ganador"),
        (I2, 496.4, 497.7, 2, G, "la ganadora con el cinturon (iPhone 0772)"),
        ("6418", 4.0, 5.3, 2, {}, "brazos arriba"),
        ("6503", 14.6, 16.4, 6, L(0.5, golpe=True), "ya arriba de la reja, camara lenta"),
        (I, 430.4, 433.0, 4, dict(golpe=True, rotulo=dict(ante="Campeón", nombre="Nicolás", apellido="Galviz")),
         "Nicolas con el cinturon y los brazos arriba; rotulo"),
    ]),
    ("salida", 24, [
        ("6541", 0.3, 1.6, 2, {}, "salida: el cinturon"),
        (I, 433.6, 435.6, 3, {}, "el cinturon de Nicolas de cerca"),
        ("6540", 1.0, 2.3, 2, {}, "el coach abraza al ganador"),
        ("6544", 4.0, 5.3, 2, {}, "campeon con el cinturon"),
        ("6543", 1.0, 2.3, 2, {}, "abrazo entre el publico"),
        ("6545", 12.5, 15.6, 13, dict(lenta=0.35, cierre=True), "campeon con el cinturon en camara lenta; tarjeta con logo, fecha y patrocinadores"),
    ]),
]

dur = json.load(open(os.path.join(P, "cache", "hojas", "duraciones.json")))
dur.setdefault("6388", 3.5035)
dur.setdefault(I, 516.52)
dur.setdefault(I2, 511.30)
dur.setdefault(I5, 141.87)
m = json.load(open(os.path.join(P, "montaje.json"), encoding="utf-8"))
tomas, zoom, total = [], "in", 0
for nombre, pul, lista in SECCIONES:
    s = sum(t[3] for t in lista)
    assert s == pul, f"{nombre}: {s} pulsos, deberian ser {pul}"
    total += s
    for id_, a, b, p, ex, nota in lista:
        assert b <= dur[id_] + 1e-6, f"{id_}: out {b} pasa la duracion {dur[id_]}"
        t = dict(id=id_, in_s=a, out_s=b, pulsos=p, rampa="ninguna", fin=1, zoom=zoom)
        t.update(ex); t["nota"] = nota
        tomas.append(t); zoom = "out" if zoom == "in" else "in"
assert total == 184, total
claves = [(t["id"], t["in_s"]) for t in tomas]
assert len(set(claves)) == len(claves), "toma repetida"
m.update(
    version="Borrador 5 (2 min): sin la proyeccion del gancho ni los golpes en el suelo de 1:22, quiebre y tomas nuevas de los iPhone 0772 y 0775. Recap del Team Leon Fight Night (12 dic 2026, Boulevard Plaza) al pulso de la cancion que mando Mauricio (Achievements in Sports, 92 BPM, alargada a 120 s). Tomas 6388-6547 + IMG_0772, IMG_0773 e IMG_0775.",
    bpm=92, musica="cache/musica.wav",
    secciones=[{"id": n, "pulsos": p} for n, p, _ in SECCIONES],
    tomas=tomas,
)
json.dump(m, open(os.path.join(P, "montaje.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)
open(os.path.join(P, "montaje.json"), "a").write("\n")
print(len(tomas), "tomas,", len({t['id'] for t in tomas}), "clips distintos,", total, "pulsos =", round(total * 60 / 92, 2), "s")
