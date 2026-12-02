"""Genera manifest.json de las dos partes de la serie Cuota alimentaria (Accion Juridica).

    python cuota-alimentaria-parte-1/montaje/armar.py     (desde la raiz)

Los cortes salen de montaje/cortes.json: tiempos DTW de whisper + valle de energia (cortes2.py
sobre guion.json) y despues los ajustes a mano de final.py.
Todo va a 1,1x. Version de 2 min (2026-11-30): ampliar.py agrego tramos y partir.py los cortes internos.
Este script solo arma el manifest: zooms, viñetas, luces, frases.
"""
import json, os

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
C = json.load(open(os.path.join(RAIZ, "cuota-alimentaria-parte-1", "montaje", "cortes.json"), encoding="utf-8"))
V = 1.1
FPS = 29.97

# Foco de cada abogado en el cuadro vertical (cara)
FOCO = {"79": {"x": 60, "y": 37}, "80": {"x": 48, "y": 40}, "81": {"x": 50, "y": 37}}
# Altura de subtitulos: hombres sobre el traje oscuro, debajo del microfono blanco (a 64 lo pisaba); Marcela sobre la pared oscura, encima
# de la cabeza (su blusa blanca se come el texto blanco)
YSUB = {"79": 73, "80": 74, "81": 20}

VINETA = {
    "80": ("Víctor Rosales", "Abogado · Derecho penal"),
    "79": ("Mauricio Cepeda", "Abogado · Derecho de familia"),
    "81": ("Marcela Gómez", "Abogada · Derecho laboral"),
}

# Zoom: ciclo sobre todos los planos (tramos y sus cortes internos "partes"); dos planos seguidos
# nunca quedan a la misma escala, asi el corte dentro de la misma toma se lee como jump cut
CICLO = [("in", 1.12), ("fijo", 1.22), ("out", 1.1), ("fijo", 1.16), ("in", 1.08), ("fijo", 1.28)]
# Titulo inicial (pedido del 2026-11-30): de que trata cada parte. La Parte 2 abre con la misma
# pregunta con que cierra la Parte 1, para que se lean como serie.
TITULO = {
    "p1": {"toma": "80", "in_s": 201.6, "ante": "CUOTA ALIMENTARIA · PARTE 1", "texto": "¿Cuándo nace / la *cuota alimentaria?*"},
    "p2": {"toma": "80", "in_s": 4.4, "ante": "CUOTA ALIMENTARIA · PARTE 2", "texto": "¿Qué le pasa / a quien *no paga?*"},
}
# Donde va la viñeta de cada abogado (id del tramo, segundos dentro del tramo)
# Vacias a proposito: hablan sin pausa y la viñeta chocaba con los subtitulos (T1). Los nombres
# van en el texto del post. Para volver a ponerlas: {"80": ("a2", 0.6), "79": ("c", 0.4), ...}
VIN_EN = {"p1": {}, "p2": {}}
# Fuga de luz (con whoosh) al entrar estos tramos: cambio de capitulo
LUZ = {"p1": ["ej", "i"], "p2": ["c", "jc"]}

FRASES = {
 "p1": [
  ("a", "No puede existir / *delitos*"),
  ("a", "si previamente / no existió"),
  ("a", "una _fijación_ / de una cuota / alimentaria."),
  ("b", "Las cuotas / alimentarias"),
  ("b", "nacen desde / el momento"),
  ("b", "en que / *se fijan,*"),
  ("b2", "no en el / momento en que"),
  ("b2", "el padre / o madre"),
  ("b2", "o el responsable / de un menor / de edad,"),
  ("b2", "de un discapaz,"),
  ("b2", {"texto": "de una persona / de la _tercera edad,_", "palabras": 6}),
  ("b2", {"texto": "no ha cumplido / con sus deberes.", "palabras": 6}),
  ("d", {"texto": "La _inasistencia_ / alimentaria / nace", "palabras": 5}),
  ("d", "una vez se ha / configurado / la obligación"),
  ("d", "alimentaria / en un elemento / jurídico"),
  ("d", "que sea una / _conciliación_"),
  ("d", "o que sea / una _sentencia,_"),
  ("d", "un acuerdo previo / que establezca"),
  ("d", "esta deuda / alimentaria."),
  ("d", "No nace / _únicamente_ / con el vínculo."),
  ("f", "Es muy / importante / que iniciemos"),
  ("f", "con la _fijación_ / de la cuota / alimentaria,"),
  ("f", "porque con esto / *nace* / el derecho"),
  ("f", "para que / posteriormente / se pueda exigir."),
  ("e", "Ya cuando se adquiere / esa responsabilidad"),
  ("e", "y esa obligación / de deber alimentos,"),
  ("e", "realmente surgen / _responsabilidades._"),
  ("ej", {"texto": "Ponemos por ejemplo / a una madre", "palabras": 7}),
  ("ej", {"texto": "que tenga / a su hijo / menor de edad", "palabras": 7}),
  ("ej", "con la necesidad / de una cuota / alimentaria"),
  ("ej", "y el padre / sea el que / *no responde.*"),
  ("g", "¿Qué va a hacer / esta madre?"),
  ("g", "La madre, / lo primero / que va a hacer"),
  ("g", "es un proceso / de _conciliación_"),
  ("g", "para fijar / esta cuota / alimentaria."),
  ("h", "Acudimos a centros / de conciliación"),
  ("h", "privados / o públicos,"),
  ("h2", "o podemos / acudir al / Instituto"),
  ("h2", "Colombiano / de Bienestar / Familiar"),
  ("h2", "para poder llegar / a ese evento"),
  ("h2", "que es una / _audiencia_"),
  ("h2", "donde se podrá fijar / una cuota alimentaria."),
  ("i", "Si ya tenemos / fijada una cuota / alimentaria,"),
  ("i", "la parte / obligada / *no cumple...*"),
  ("k", {"texto": "ahí es donde entramos / a hablar de _embargos_", "palabras": 9}),
  ("j", {"texto": "Si no se puede / acceder en la / parte civil", "palabras": 10}),
  ("j", "al pago / de la cuota / alimentaria,"),
  ("j", "tenemos una / consecuencia"),
  ("j", {"texto": "ya no solo civil, / sino *penal.*", "palabras": 7}),
 ],
 "p2": [
  ("a", "El legislador / ha decidido"),
  ("a", "que la falta / de pago"),
  ("a", "o la _inasistencia_ / _alimentaria_"),
  ("a2", "se constituya / en un *delito.*"),
  ("a2", "No solo / se trata de / una deuda"),
  ("a2", "en la materia / civil,"),
  ("a2", "sino que / trascienda / el ámbito"),
  ("a2", "de afectar / por ese / incumplimiento"),
  ("a2", "la *libertad* / de las personas."),
  ("mito", {"texto": "Pensar que / con el pago", "palabras": 6}),
  ("mito", "que se realice / de la obligación / alimentaria"),
  ("mito", "se extingue / tanto el / carácter civil"),
  ("mito", "de esta obligación / como el / carácter penal"),
  ("mito", "*es un error,*"),
  ("mito", "dado que la / _inasistencia alimentaria_"),
  ("mito", "transita por un / ámbito civil"),
  ("mito", "y también / trasciende"),
  ("mito", "por un ámbito / diferente:"),
  ("mito", "en el ámbito *penal.*"),
  ("c", "El éxito / del proceso / ejecutivo"),
  ("c", "son los / *embargos*"),
  ("c", "que se pueda / realizar:"),
  ("c", "ya sea / salarios,"),
  ("c", "ya sea bienes / inmuebles,"),
  ("c", "vehículos / automotores,"),
  ("c", "establecimientos / de comercio."),
  ("d", {"texto": "Se permite el embargo / del salario", "palabras": 7}),
  ("d2", {"texto": "y en este caso / es hasta el *50 %.*", "palabras": 8}),
  ("med", "Eso no quiere decir / que de entrada"),
  ("med", {"texto": "se va a embargar / *un 50 %,*", "palabras": 6}),
  ("med", "sino que esa medición / que se hace"),
  ("med", "va a responder / un poco"),
  ("med", "a esa necesidad / también que tiene"),
  ("med", "el _alimentario._"),
  ("e", "Es importante también / recordar que la ley"),
  ("e", "del _código de infancia_ / _y adolescencia_"),
  ("e", "permite también / el embargo de las"),
  ("e", "_prestaciones sociales._"),
  ("f", "Que los empleadores / también cumplan"),
  ("f", "cuando les llega / una orden."),
  ("jc", "Una connotación / muy importante"),
  ("jc", "en el _derecho penal_ / es que"),
  ("jc", "la sustracción / de cumplir"),
  ("jc", "con la obligación / alimentaria"),
  ("jc", "se haga / *sin justa causa.*"),
  ("g", "No es siempre / en todos los casos"),
  ("g", "que la inasistencia / alimentaria"),
  ("g", "se constituye / en un *delito.*"),
  ("g", "Hay / circunstancias / en las que"),
  ("g", "*no* / se constituye,"),
  ("g", "como, por / ejemplo,"),
  ("g", "cuando / el deudor / alimentario"),
  ("g", "acredita / que está / _desempleado_"),
  ("g", "y puede / demostrar"),
  ("g", "que está / buscando / un empleo."),
  ("g2", "Una persona / que se encuentre"),
  ("g2", "en _incapacidad total_"),
  ("g2", "también tiene / una *justificación.*"),
  ("con", {"texto": "Este *delito* / de inasistencia / alimentaria", "palabras": 4}),
  ("con", "puede verse / resuelto"),
  ("con", "en los escenarios / de la _conciliación._"),
  ("con2", {"texto": "No todos los casos / tienen que / irse a juicio,", "palabras": 10}),
  ("con2", "sino que también / podemos llegar"),
  ("con2", "a _preacuerdos_ / y acuerdos"),
  ("con2", "entre las partes."),
  ("h", "Entonces / los invitamos"),
  ("h", "a nuestros / oyentes"),
  ("h", "a que nos / *consulten*"),
  ("h2", "a través de los canales / de **Acción Jurídica.**"),
 ],
}

def armar(p, carpeta):
    tramos = C[p]
    clips, inicio, t = [], {}, 0.0
    n_plano = 0
    # Titulo inicial: la toma del gancho, muda y en camara lenta bajo el velo (espejo de la tarjeta final)
    tit = TITULO[p]
    clips.append({"archivo": f"material/C20261124_57{tit['toma']}.MP4", "in_s": tit["in_s"], "out_s": round(tit["in_s"] + 1.4, 2),
                  "velocidad": 0.5, "volumen": 0, "zoom": {"tipo": "in", "hacia": FOCO[tit["toma"]], "intensidad": 1.12},
                  "_dice": "(titulo inicial, sin voz)"})
    t = round(round(1.4 / 0.5 * FPS) / FPS, 3)
    t_titulo = t
    anterior = "titulo"
    for s in tramos:
        # tramos que suenan: [in, out] menos lo que se quita (muletillas, pausas); cortes internos en "partes"
        trozos, x = [], s["in_s"]
        for a, b in s.get("quitar", []):
            trozos.append((x, a)); x = b
        trozos.append((x, s["out_s"]))
        bordes = []
        for x0, x1 in trozos:
            pts = [x0] + [c for c in s.get("partes", []) if x0 < c < x1] + [x1]
            bordes += list(zip(pts, pts[1:]))
        inicio[s["id"]] = (round(t, 2), s)
        for k, (x0, x1) in enumerate(bordes):
            tipo, z = CICLO[n_plano % len(CICLO)]; n_plano += 1
            clip = {"archivo": f"material/C20261124_57{s['toma']}.MP4", "in_s": x0, "out_s": x1,
                    "velocidad": V, "zoom": {"tipo": tipo, "hacia": FOCO[s["toma"]], "intensidad": z},
                    "_dice": s["texto"] if k == 0 else f"(sigue {s['id']}, corte interno)"}
            # desenfoque solo entre tramos; dentro del tramo el corte es seco (jump cut con cambio de escala)
            if anterior is not None and k == 0:
                clip["transicion"] = {"tipo": "desenfoque", "duracion_s": 0.13}
            clips.append(clip)
            t += round((x1 - x0) / V * FPS) / FPS
        anterior = s
    fin_voz = round(t, 2)

    frases = []
    # cuantas palabras de whisper cubre cada frase: lo calcula alinear.py despues de subtitular
    rp = os.path.join(RAIZ, "cuota-alimentaria-parte-1", "montaje", f"palabras-{p}.json")
    PAL = json.load(open(rp, encoding="utf-8")) if os.path.exists(rp) else {}
    for (i, txt) in FRASES[p]:
        f = dict(txt) if isinstance(txt, dict) else {"texto": txt}
        if f["texto"] in PAL:
            f.pop("palabras", None)
            if PAL[f["texto"]] != len(f["texto"].replace("/", " ").split()):
                f["palabras"] = PAL[f["texto"]]
        f["y"] = YSUB[inicio[i][1]["toma"]]
        frases.append(f)
    # La ultima frase de cada tramo se cierra en el corte (no cruza a la toma siguiente)
    ids = [i for (i, _) in FRASES[p]]
    orden = [s["id"] for s in tramos]
    for n, (i, _) in enumerate(FRASES[p]):
        ultima = n == len(ids) - 1 or ids[n + 1] != i
        if ultima:
            k = orden.index(i)
            fin = inicio[orden[k + 1]][0] if k + 1 < len(orden) else fin_voz
            frases[n]["hasta_s"] = round(fin - 0.05, 2)

    vinetas = []
    for toma, (i, d) in VIN_EN[p].items():
        a = inicio[i][0] + d
        s = inicio[i][1]
        dur_tramo = (s["out_s"] - s["in_s"]) / V
        h = min(inicio[i][0] + dur_tramo - 0.05, a + 4.2)
        nombre, cargo = VINETA[toma]
        vinetas.append({"nombre": nombre, "cargo": cargo, "desde_s": round(a, 2), "hasta_s": round(h, 2)})

    luces, efectos = [], []
    for n, i in enumerate(LUZ[p]):
        en = inicio[i][0]
        luces.append({"en_s": en, "duracion_s": 0.85, "intensidad": 0.55, "desde": "der" if n % 2 == 0 else "izq"})
        efectos.append({"archivo": "audio/whoosh.wav", "en_s": round(en - 0.25, 2), "volumen": 0.35})

    m = {
        "slug": carpeta,
        "fps": FPS,
        "formatos": ["9x16"],
        "composicion": "Abogados",
        "_nota": "Serie Cuota alimentaria (Accion Juridica, capsula en Ecos de Pasto 24-nov-2026). "
                 "Montaje exploratorio sin guion de JD: lo genera cuota-alimentaria-parte-1/montaje/armar.py. "
                 "Cortes en valles de energia sobre tiempos DTW; todo a 1,1x.",
        "progreso": True,
        "clips": clips,
        "musica": {"archivo": "material/musica.wav", "volumen": 0.3,
                   "_nota": "original, la genera cuota-alimentaria-parte-1/audio/musica.py (correr despues de armar.py)"},
        "efectos": efectos,
        "subtitulos": {"activo": True, "estilo": "editorial", "marca": "accion-juridica", "sombra": True,
                        "pos": {"y": 64}, "frases": frases},
        "cine": {"degradado": 0.6, "vinetas": vinetas, "luces": luces,
                 "cierre": {"archivo": "material/cortinilla-aj.mp4", "in_s": 0, "out_s": 5.4, "volumen": 0.8}},
    }

    m["velos"] = [{"desde_s": 0, "hasta_s": t_titulo, "opacidad": 0.6, "desenfoque": 14, "color": "#131937"}]
    m["textos"] = [
        {"texto": tit["ante"], "estilo": "antetitulo", "pos": {"x": 50, "y": 38}, "desde_s": 0.15, "hasta_s": round(t_titulo - 0.1, 2)},
        {"texto": tit["texto"], "estilo": "editorial", "sombra": True, "pos": {"x": 50, "y": 48},
         "desde_s": 0.35, "hasta_s": round(t_titulo - 0.1, 2)},
    ]
    m["efectos"].append({"archivo": "audio/whoosh-largo.wav", "en_s": round(t_titulo - 0.45, 2), "volumen": 0.4})
    if p == "p1":
        # Cola: Mauricio sigue en camara lenta bajo un velo, y la pregunta que abre la Parte 2.
        ult = tramos[-1]
        cola_in = ult["out_s"]
        clips.append({"archivo": "material/C20261124_5779.MP4", "in_s": cola_in, "out_s": round(cola_in + 1.6, 2),
                      "velocidad": 0.5, "volumen": 0,
                      "zoom": {"tipo": "in", "hacia": FOCO["79"], "intensidad": 1.12},
                      "_dice": "(cola sin voz, camara lenta)"})
        cola = round(1.6 / 0.5, 2)
        m["velos"] += [{"desde_s": fin_voz, "hasta_s": round(fin_voz + cola, 2), "opacidad": 0.6, "desenfoque": 14,
                       "color": "#131937"}]
        m["textos"] += [
            {"texto": "CUOTA ALIMENTARIA · PARTE 2", "estilo": "antetitulo", "pos": {"x": 50, "y": 38},
             "desde_s": round(fin_voz + 0.25, 2), "hasta_s": round(fin_voz + cola - 0.1, 2)},
            {"texto": "¿Qué le pasa / a quien *no paga?*", "estilo": "editorial", "sombra": True,
             "pos": {"x": 50, "y": 48}, "desde_s": round(fin_voz + 0.45, 2), "hasta_s": round(fin_voz + cola - 0.1, 2)},
        ]
        m["efectos"].append({"archivo": "audio/whoosh-largo.wav", "en_s": round(fin_voz - 0.2, 2), "volumen": 0.4})
        total = fin_voz + cola
    else:
        total = fin_voz
    m["acento"] = "#7FB6E6"
    os.makedirs(os.path.join(RAIZ, carpeta), exist_ok=True)
    json.dump(m, open(os.path.join(RAIZ, carpeta, "manifest.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"{carpeta}: voz {fin_voz:.1f} s, con cola {total:.1f} s, + cortinilla 5,4 = {total + 5.4:.1f} s")


armar("p1", "cuota-alimentaria-parte-1")
armar("p2", "cuota-alimentaria-parte-2")
