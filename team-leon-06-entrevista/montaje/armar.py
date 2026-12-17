"""Team Leon 06 - resumen de la entrevista a Angela (4:06 -> ~1:40).

Escribe manifest.json a partir de los tramos de abajo (tiempos de palabra de whisper sobre
el material completo) y arma la cama de musica (material/musica/cama.wav).

Cada corte cae en el valle de energia de la voz limpia (material/voz-limpia.wav, Demucs)
entre la ultima palabra que queda y la siguiente: la entrevista casi no tiene silencios
limpios (sala con cola), asi que silencedetect no alcanza.

Corre con: ../_assets/audio-venv/Scripts/python montaje/armar.py   (desde la carpeta del proyecto)
"""
import json, subprocess
import numpy as np

FPS = 60000 / 1001
VOZ = 0.65   # el export llega a -10,6 LUFS; asi la pieza queda cerca de -14
MAT = "material/entrevista.mp4"
SR = 16000

# (capitulo, desde palabra, hasta palabra, texto). Los tiempos son inicio de la primera
# palabra y fin de la ultima, de cache/analisis/completo.json.
TRAMOS = [
    ("gancho",   186.10, 189.04, "este deporte me ha salvado de muchisimas formas"),
    ("intro",      0.38,   4.15, "Hola, hoy estamos en Team Leon. Buenas tardes Angelita."),
    ("intro",      5.96,   9.60, "Buenas tardes, mi nombre es Angela Patricia..."),
    ("antes",      9.64,  13.90, "Cuentame, como era un dia para ti antes de entrar a Team Leon?"),
    ("antes",     29.78,  31.18, "no hacia ningun deporte,"),
    ("antes",     33.24,  37.16, "pero no tenia como la disciplina que tengo pues hoy en dia."),
    ("miedo",     37.66,  41.66, "Angela, que pensaste la primera vez que entraste? Que te dio miedo?"),
    ("miedo",     51.10,  56.37, "y yo dije yo quiero, pero tambien estaba como el miedo que yo decia y si me pegan? y si me rompen la nariz?"),
    ("miedo",     64.48,  68.26, "cuando llegue yo miraba a todos como super fuertes y dije ay Dios mio,"),
    ("miedo",     68.72,  70.05, "me van a golpear"),
    ("miedo",     70.40,  72.24, "pero pues me di cuenta que no era asi."),
    ("pelea",     98.08, 103.88, "Angela, cuando te dijeron que el 12 de diciembre ibas a competir en Team Leon Fight Night, que pensaste?"),
    ("pelea",    110.74, 115.07, "yo le escribi al propio profe uno se puede inscribir? y me dijo no, yo los escojo"),
    ("pelea",    136.54, 140.58, "yo dije ya no me escoge ya que, y me dijo ya le tengo pelea, y yo como asi que ya tengo pelea?"),
    ("pelea",    150.42, 154.20, "y ya yo contenta mami, mami, voy a competir y mama, que bien y yo ay"),
    ("pelea",    154.76, 156.69, "y contentisima estaba ese dia"),
    ("hoy",      156.82, 159.94, "Angela, que tienes hoy que no tenias hace un ano?"),
    ("hoy",      162.10, 170.72, "algo que yo siento que obtuve gracias a este deporte fue una mentalidad totalmente diferente y mas disciplina porque este deporte no es"),
    ("hoy",      171.32, 173.41, "solamente golpes, patadas, derribos,"),
    ("hoy",      173.80, 175.43, "sino que detras de todo eso"),
    ("hoy",      176.16, 178.18, "vienen sacrificios que uno hace,"),
    ("hoy",      206.34, 214.31, "yo antes era muy pesimista y este deporte me ha ensenado que si no nos sale hoy pues manana nos puede salir y si no lo seguimos intentando hasta que salga"),
    ("cierre",   235.14, 243.45, "quiero hacerles una invitacion para que a partir de hoy todo diciembre y todo enero estaran disponibles las inscripciones y los esperamos con el mayor gusto"),
]
# Bordes puestos a mano sobre la energia de la voz limpia (clave: inicio del tramo). Whisper
# se corre hasta 0,3 s en esta entrevista y no siempre hacia el mismo lado; estos los delato
# la transcripcion de control del borrador 2.
AJUSTES = {
    33.24: {"in": 32.93},    # "pero no tenia...": el "pe" arranca en 32,96
    51.10: {"out": 56.15},   # "...la nariz": la "o" siguiente arranca en 56,18
}
# El gancho cae en el plano abierto de los dos: punch-in hacia Angela (derecha del cuadro).
ZOOM_GANCHO = {"tipo": "fijo", "intensidad": 1.35, "hacia": {"x": 72, "y": 50}}

# Despues de la ultima frase la toma sigue muda en camara lenta mientras cierra la musica (R4).
COLA = (243.60, 0.4)   # in, velocidad; el largo lo da la musica (golpe final + COLA_TRAS_GOLPE)
COLA_TRAS_GOLPE = 2.6

# Efecto por cambio de capitulo: (capitulo que entra, archivo, pico dentro del archivo, volumen)
EFECTOS = {
    "intro":  ("transition.wav", 1.00, 0.40),
    "antes":  ("woosh.wav",      0.49, 0.40),
    "miedo":  ("woosh-2.wav",    0.68, 0.40),
    "pelea":  ("cinematic.wav",  0.31, 0.40),
    "hoy":    ("slow-woosh.wav", 0.77, 0.40),
    "cierre": ("woosh.wav",      0.49, 0.35),
}

# Zoom alternado contra el salto de corte (manual 4e): nada / in / out en ciclo; el capitulo
# arranca en punch-in fijo.
CICLO = [None, {"tipo": "in", "intensidad": 1.08}, {"tipo": "out", "intensidad": 1.08}]


def energia():
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", "material/voz-limpia.wav", "-ac", "1",
                          "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32)
    h = SR // 100
    e = np.sqrt(np.convolve(x[: len(x) // h * h].reshape(-1, h).__pow__(2).mean(1), np.ones(3) / 3, "same"))
    return e  # una muestra cada 10 ms


def valle(e, a, b):
    i, j = int(a * 100), int(b * 100)
    if j <= i + 1:
        return a
    return (i + int(np.argmin(e[i:j]))) / 100


def cuadro(t):
    return round(t * FPS) / FPS


def main():
    palabras = [(w["startMs"] / 1000, w["endMs"] / 1000) for w in json.load(open("cache/analisis/completo.json", encoding="utf8"))]
    e = energia()

    def vecinos(t0, t1):
        antes = max([w[1] for w in palabras if w[1] <= t0 + 0.01] or [0])
        despues = min([w[0] for w in palabras if w[0] >= t1 - 0.01] or [t1 + 0.5])
        return antes, despues

    clips, efectos, t, cap_prev, k = [], [], 0.0, None, 0
    for cap, p0, p1, texto in TRAMOS:
        antes, despues = vecinos(p0, p1)
        # entrada: valle entre la palabra anterior y la primera; salida: valle tras la ultima
        # Los bordes no pasan de la palabra vecina (en el borrador 1 se colaban el "y"/"o" que
        # seguian), y la entrada se adelanta un poco: whisper marca el inicio tarde ("pe-ro").
        i = valle(e, max(antes, p0 - 0.35), p0 - 0.02)
        i = max(antes, i - 0.04)
        o = valle(e, p1 - 0.02, min(despues - 0.10, p1 + 0.40))
        o = min(despues - 0.10, o + 0.03)
        aj = AJUSTES.get(p0, {})
        i, o = cuadro(aj.get("in", i)), cuadro(aj.get("out", o))
        clip = {"archivo": MAT, "in_s": round(i, 4), "out_s": round(o, 4), "volumen": VOZ, "_texto": texto}
        if cap_prev is None:
            clip["zoom"] = ZOOM_GANCHO
            clip["filtro"] = FILTRO_GANCHO
            clip["volumen"] = 0          # su voz va con eco en `pistas` (gancho_eco)
            gancho = (i, o)
        nuevo = cap != cap_prev
        if nuevo:
            k = 0
            if cap_prev is not None:
                clip["zoom"] = {"tipo": "fijo", "intensidad": 1.1}
                clip["transicion"] = {"tipo": "desenfoque", "duracion_s": 0.13}
                f, pico, vol = EFECTOS[cap]
                efectos.append({"archivo": f"material/efectos/{f}", "en_s": round(t - pico, 3), "volumen": vol, "_capitulo": cap})
        else:
            k += 1
            z = CICLO[k % len(CICLO)]
            if z:
                clip["zoom"] = z
            clip["transicion"] = {"tipo": "desenfoque", "duracion_s": 0.1}
        clips.append(clip)
        t += o - i
        cap_prev = cap
    fin_voz = t
    golpe_t = momento_golpe(fin_voz)
    ci, cv = COLA
    co = ci + (golpe_t + COLA_TRAS_GOLPE - t) * cv
    clips.append({"archivo": MAT, "in_s": cuadro(ci), "out_s": cuadro(co), "velocidad": cv, "volumen": 0,
                  "zoom": {"tipo": "in", "intensidad": 1.06}, "_texto": "(cola muda en camara lenta)"})
    t += (cuadro(co) - cuadro(ci)) / cv

    print(f"voz hasta {fin_voz:.2f} s, total {t:.2f} s, {len(clips)} clips")
    for c in clips:
        print(f"  {c['in_s']:8.3f}-{c['out_s']:8.3f}  {c['_texto'][:70]}")

    manifest = {
        "slug": "team-leon-06-entrevista",
        "fps": 59.94,
        "formatos": ["9x16"],
        "acento": "#E8772E",
        "_notas": [
            "Team Leon 06: entrevista a Angela (peleadora del Fight Night 12 dic). Material: material/entrevista.mp4 = E:/CREALAB 2023/FOTOGRAFÍA/Daniel Pelaez/Team Leon/Team Leon 06/Team Leon 06.mp4 (4:06, montaje multicamara de Mauricio en After Effects, 59,94 fps, SDR, sin musica ni textos).",
            "Pedido de Mauricio (16 dic): resumen de 1:40 sin espacios muertos, musica de fondo de accion deportiva, efectos del paquete nuevo (Premium Sound Effects) en las transiciones importantes. Sin guion: el orden es el de la entrevista con el gancho al frente. Fuera el bloque 'que te dijeron en tu casa'.",
            "Este manifest lo escribe montaje/armar.py: los cortes se cambian ahi (TRAMOS) y se vuelve a correr.",
            "Musica: material/musica/cama.wav, armada por montaje/armar.py desde kulakovka-boxing-283968.mp3 (Pixabay): tramo del inicio y salto en el mismo pulso a la seccion de 2:03,6 para que el golpe final caiga despues de la ultima palabra; baja bajo la voz y sube cuando Angela termina (S1).",
        ],
        "clips": clips,
        "pistas": [{"archivo": "material/voz/gancho-eco.wav", "in_s": 0, "out_s": round(gancho[1] - gancho[0] + ECO_COLA, 3),
                    "en_s": 0, "limpiar": False, "ganancia_db": round(20 * np.log10(VOZ), 2), "volumen": 1,
                    "fundido_s": [0.02, 0.3]}],
        "musica": {"archivo": "material/musica/cama.wav", "volumen": 1},
        "efectos": efectos,
    }
    # Subtitulos: las frases viven en montaje/frases.json (las escribe el editor sobre whisper).
    try:
        frases = json.load(open("montaje/frases.json", encoding="utf8"))
        manifest["subtitulos"] = {"activo": True, "estilo": "editorial", "marca": "team-leon-centrado",
                                  "sombra": True, "pos": {"y": 68}, "frases": frases}
    except FileNotFoundError:
        pass
    json.dump(manifest, open("manifest.json", "w", encoding="utf8"), ensure_ascii=False, indent=2)
    gancho_eco(*gancho)
    cama(t, fin_voz)


# --- Gancho en blanco y negro con eco (Mauricio, 17 dic) ---------------------------------
FILTRO_GANCHO = "hue=s=0,eq=contrast=1.12:brightness=-0.02"
ECO_COLA = 0.6   # el eco de "formas" se deja sonar un poco sobre la entrada de la presentacion


def gancho_eco(i, o):
    # Voz del gancho del audio original + dos rebotes cortos (180 y 360 ms), bajos: "un poco de eco".
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{i:.4f}", "-t", f"{o - i:.4f}", "-i", MAT, "-vn",
                    "-af", f"apad=pad_dur={ECO_COLA},aecho=0.9:0.85:180|360:0.32|0.16,afade=t=out:st={o - i:.3f}:d={ECO_COLA}",
                    "-ar", "48000", "-ac", "2", "material/voz/gancho-eco.wav"], check=True)
    print("  -> material/voz/gancho-eco.wav")


# --- Cama de musica ---------------------------------------------------------------------
CANCION = "material/musica/kulakovka-boxing-283968.mp3"
PULSO = 0.858
COMPAS = PULSO * 4
FASE = 0.06
SALTO_A = 123.6 - 0.0      # inicio de la seccion despues de la pausa de la cancion
GOLPE = 180.0               # golpe final de la cancion
BAJO_VOZ_DB = -21           # musica bajo la voz, relativa a la cancion masterizada
ALTO_DB = -9                # musica sola, en la cola


def salto(fin_voz):
    # El golpe final cae al menos 1 s despues de la ultima palabra; el salto, en un compas.
    a_ideal = fin_voz + 1.0 - (GOLPE - SALTO_A)
    m = int(np.ceil((a_ideal - FASE) / COMPAS))
    return FASE + m * COMPAS


def momento_golpe(fin_voz):
    return salto(fin_voz) + (GOLPE - SALTO_A)


def cama(total, fin_voz):
    a = salto(fin_voz)
    golpe_t = momento_golpe(fin_voz)
    largo = total + 0.3
    print(f"musica: 0-{a:.2f} de la cancion, salto a {SALTO_A:.2f}; golpe final en {golpe_t:.2f} s del video (voz hasta {fin_voz:.2f})")
    x = 0.25  # cruce
    sube = fin_voz + 0.3
    vol = (f"if(lt(t,{sube:.3f}),{10 ** (BAJO_VOZ_DB / 20):.4f},"
           f"{10 ** (BAJO_VOZ_DB / 20):.4f}+({10 ** (ALTO_DB / 20):.4f}-{10 ** (BAJO_VOZ_DB / 20):.4f})*min(1,(t-{sube:.3f})/0.8))")
    filtro = (
        f"[0]atrim=0:{a + x / 2:.3f},asetpts=PTS-STARTPTS[a];"
        f"[0]atrim={SALTO_A - x / 2:.3f},asetpts=PTS-STARTPTS[b];"
        f"[a][b]acrossfade=d={x}:c1=tri:c2=tri,atrim=0:{largo:.3f},"
        f"afade=t=in:d=0.6,volume='{vol}':eval=frame,afade=t=out:st={largo - 1.2:.3f}:d=1.2[o]"
    )
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", CANCION, "-filter_complex", filtro, "-map", "[o]",
                    "-ar", "48000", "-ac", "2", "material/musica/cama.wav"], check=True)
    print("  -> material/musica/cama.wav")


if __name__ == "__main__":
    main()
