"""Version de 2 minutos (pedido del 2026-11-30): amplia montaje/cortes.json con tramos nuevos.
Correr una vez desde cuota-alimentaria-parte-1/montaje (usa cortes2.palabra/corte_in/corte_out con
los DTW de cache/audio). Idempotente: si un id ya existe no lo vuelve a calcular."""
import json, os, sys
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "cache"))
import importlib.util
src = open(os.path.join("..", "montaje", "cortes2.py"), encoding="utf-8").read().split("S=json.load")[0]
src = src.replace('f"audio/dtw{t}.json"', 'f"audio/dtw{t}.json"')
ns = {}; exec(src, ns)
palabra, corte_in, corte_out = ns["palabra"], ns["corte_in"], ns["corte_out"]
os.chdir(os.path.join("..", "montaje"))
ns2 = {}
src2 = src.replace('f"audio/dtw{t}.json"', 'f"../cache/audio/dtw{t}.json"').replace('f"audio/{t}.wav"', 'f"../cache/audio/{t}.wav"')
exec(src2, ns2); palabra, corte_in, corte_out = ns2["palabra"], ns2["corte_in"], ns2["corte_out"]

C = json.load(open("cortes.json", encoding="utf-8"))
def get(p, i): return next((s for s in C[p] if s["id"] == i), None)
def tramo(t, de, a, texto, x=45, i=None, o=None):
    ia = i if i is not None else round(corte_in(t, palabra(t, de[0], de[1], "ini"))[0] - 0.02, 2)
    oz = o if o is not None else round(corte_out(t, palabra(t, a[0], a[1], "fin"))[0] + 0.06, 2)
    return {"toma": t, "in_s": ia, "out_s": oz, "texto": texto, "x": x}

NUEVO = {
 "p1": [
  ("ej", tramo("79", ("ponemos", 56.1), None, "Ponemos por ejemplo a una madre que tenga a su hijo menor de edad con la necesidad de una cuota alimentaria y el padre sea el que no responde.", o=67.83)),
  ("h", tramo("79", ("acudimos", 77.9), None, "Acudimos a centros de conciliación privados o públicos,", o=82.32)),
  ("q", tramo("79", ("que", 101.7), ("partes", 108.3), "¿Qué pasa si en esta audiencia de conciliación no se llega a un acuerdo entre las partes?")),
  ("juz", tramo("79", ("acudimos", 161.7), ("familia", 164.3), "Acudimos a un juzgado de familia.")),
  ("apo", tramo("79", ("es", 174.8), ("edad", 183.3), "Es aconsejable que se acuda siempre a través de la representación de un apoderado judicial para que se haga velar los derechos de los menores de edad.")),
 ],
 "p2": [
  ("mito", tramo("80", ("pensar", 35.1), ("penal", 55.9), "Pensar que con el pago que se realice de la obligación alimentaria se extingue tanto el carácter civil de esta obligación como el carácter penal es un error, dado que la inasistencia alimentaria transita por un ámbito civil y también trasciende por un ámbito diferente: el ámbito penal.")),
  ("med", tramo("81", ("eso", 73.2), ("alimentario", 84.7), "Eso no quiere decir que de entrada se va a embargar un 50 %, sino que esa medición que se hace va a responder un poco a esa necesidad que tiene el alimentario.")),
  ("jc", tramo("80", None, None, "Una connotación muy importante en el derecho penal es que la sustracción de cumplir con la obligación alimentaria se haga sin justa causa.", i=90.10, o=104.17)),
  ("g2", tramo("80", ("una", 181.8), None, "Una persona que se encuentre en incapacidad total también tiene una justificación.", o=186.74)),
  ("con", tramo("80", ("este", 267.0), ("conciliacion", 274.8), "Este delito de inasistencia alimentaria puede verse resuelto en los escenarios de la conciliación,")),
  ("con2", tramo("80", ("no", 289.4), ("partes", 295.8), "no todos los casos tienen que irse a juicio, sino que también podemos llegar a preacuerdos y acuerdos entre las partes.")),
 ],
}
for p, L in NUEVO.items():
    for i, s in L:
        if get(p, i) is None:
            s["id"] = i; C[p].append(s)
# Tramos que se alargan
b2 = get("p1", "b2"); c = get("p1", "c")
if c:
    b2["out_s"] = c["out_s"]; b2["texto"] = "no en el momento en que el padre o madre o el responsable de una menor de edad, de un discapaz, de una persona de la tercera edad, no ha cumplido con sus deberes."; C["p1"].remove(c)
d = get("p1", "d")
if d["in_s"] > 80:
    d["in_s"] = round(corte_in("80", palabra("80", "la", 71.5, "ini"))[0] - 0.02, 2)
    d["texto"] = "La inasistencia alimentaria nace una vez se ha configurado la obligación alimentaria en un elemento jurídico, que sea una conciliación o que sea una sentencia, un acuerdo previo que establezca esta deuda alimentaria. No nace únicamente con el vínculo."
h2 = get("p1", "h2")
if h2["out_s"] < 95:
    h2["out_s"] = round(corte_out("79", palabra("79", "alimentaria", 100.5, "fin"))[0] + 0.06, 2)
    h2["texto"] = "o podemos acudir al Instituto Colombiano de Bienestar Familiar para poder llegar a ese evento que es una audiencia donde se podrá fijar una cuota alimentaria."
j = get("p1", "j")
if j["in_s"] > 260:
    j["in_s"] = round(corte_in("79", palabra("79", "si", 257.9, "ini"))[0] - 0.02, 2)
    j["texto"] = "Si no se puede acceder en la parte civil al pago de la cuota alimentaria, tenemos una consecuencia ya no sólo civil, sino penal."

# Borrador 4 (2026-12-01, "no es clara la respuesta del abogado"): la excepcion arranca con la premisa
g = get("p2", "g")
if g["in_s"] > 160:
    g["in_s"] = 154.68
    g["texto"] = "No es siempre en todos los casos que la inasistencia alimentaria se constituye en un delito. " + g["texto"]

# q, juz y apo (que pasa si no hay acuerdo -> juzgado -> apoderado) se midieron pero no entran: con ellos la
# Parte 1 pasaba de 2:15. Para volver a ponerlos, agregalos al orden despues de "h2".
ORDEN = {"p1": ["a", "b", "b2", "d", "f", "e", "ej", "g", "h", "h2", "i", "k", "j"],
         "p2": ["a", "a2", "mito", "c", "d", "d2", "med", "e", "f", "jc", "g", "g2", "con", "con2", "h", "h2"]}
for p in C:
    C[p] = [get(p, i) for i in ORDEN[p]]
    t = 0
    for s in C[p]:
        t += s["out_s"] - s["in_s"]
        print(f"{p}-{s['id']:5} {s['toma']} {s['in_s']:7.2f} {s['out_s']:7.2f} ({s['out_s']-s['in_s']:5.2f})  {s['texto'][:70]}")
    print(f"  {p}: {t:.1f} s fuente -> {t/1.1:.1f} s a 1,1x")
json.dump(C, open("cortes.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
