"""Muletillas y pausas muertas (pedido del 2026-11-30). Escribe "quitar" en cortes.json: tramos de la
toma que se saltan dentro de un corte (cada salto es un jump cut con cambio de zoom en armar.py).
Bordes medidos en el perfil de energia (cortes2.energia) y verificados uno por uno transcribiendo
1,6 s antes + 1,6 s despues del salto con whisper medium. Correr desde cuota-alimentaria-parte-1/montaje."""
import json
Q = {
 ("p1", "b2"): [[7.85, 8.25], [19.68, 20.0]],  # pausa en "en que | el padre"; "no ha ... cumplido"
 ("p1", "e"):  [[32.65, 33.85]],               # "surgen eh responsabilidades"
 ("p1", "ej"): [[63.39, 63.61]],               # pausa "menor de edad | con la necesidad"
 ("p1", "h"):  [[79.2, 79.65]],                # "acudimos a | centros"
 ("p1", "i"):  [[197.6, 199.45]],              # "si eh ya tenemos" (1,9 s)
 ("p2", "a"):  [[9.28, 9.9]],                  # "ha decidido que eh la falta"
 ("p2", "mito"): [[42.29, 42.78]],             # "tanto pues el caracter" -> "tanto el caracter" (el 42,3-43,28 se comia el "el")
 ("p2", "med"): [[79.10, 79.62], [80.69, 81.01]],  # "esa la medicion", "se hace pues va"
 ("p2", "e"):  [[90.36, 91.52]],               # "la ley de infancia, el codigo" -> "que el codigo" (falso arranque)
 ("p2", "f"):  [[132.65, 132.86]],             # pausa "tambien | cumplan"
 ("p2", "jc"): [[92.93, 96.58], [98.62, 99.50]],  # "que se tiene en cuenta ... esta conducta"; "de la obligacion de" repetido
 ("p2", "g"):  [[155.56, 158.68]],             # "no es digamos ... siempre"
 ("p2", "con"): [[267.65, 268.05]],            # "este | delito"
 ("p2", "con2"): [[294.80, 295.10]],           # "acuerdos pues entre"
 ("p2", "h"):  [[354.21, 354.56]],             # "oyentes pues a que"
}
# Bordes puestos a mano (2026-12-02, verificados con whisper): limpiar.py no los mueve ("fijo")
BORDE = {("p1", "a"): {"in_s": 203.64},     # sin la cola de "es que" antes de "No puede existir"
         ("p2", "a"): {"in_s": 6.46},       # sin el "eh" antes de "El legislador"
         ("p2", "con2"): {"in_s": 289.50},  # sin el "que" (289,40 aun lo dejaba oir en el render)
         ("p2", "h2"): {"out_s": 365.62},   # sin el arranque de "Cabe"
         ("p2", "d"): {"in_s": 61.66},      # sin el "que" antes de "Se permite"
         ("p2", "con"): {"out_s": 275.84}}  # sin el arranque de "es decir"
C = json.load(open("cortes.json", encoding="utf-8"))
for p in C:
    for s in C[p]:
        s.pop("quitar", None)
        s["fijo"] = list(BORDE.get((p, s["id"]), {}))
        s.update(BORDE.get((p, s["id"]), {}))
        if (p, s["id"]) in Q:
            s["quitar"] = Q[(p, s["id"])]
            # un corte interno que cae dentro o muy cerca de un salto sobra
            s["partes"] = [x for x in s.get("partes", []) if all(x < a - 1.0 or x > b + 1.0 for a, b in s["quitar"])]
json.dump(C, open("cortes.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(sum(b - a for L in Q.values() for a, b in L), "s quitados")
