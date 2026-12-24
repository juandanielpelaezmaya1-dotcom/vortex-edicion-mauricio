"""Subtitulos de Khronox: frases escritas a mano + tiempos de whisper (subtitulos/captions.json).
Marcado: *palabra* = grande, azul de marca con resplandor | ^palabra^ = mediana, blanca Black |
' / ' = salto de linea | el resto, la base (Unbounded Bold blanca).
Cada frase cubre `n` palabras de whisper en orden; {"saltar": n} se come palabras sin subtitulo
(la URL va en tarjeta, T1). `y` = altura del centro en % (por toma, T3).
Salida: _render/src/khronox-frases.json (lo lee KhronoxNavidad.tsx). Desde la carpeta del proyecto."""
import json, re

W = json.load(open("subtitulos/captions.json", encoding="utf-8"))
# Tomas: arbol 0-8,04 (y 50, sobre la camisa negra) | ella 8,04-19,02 (y 70, pantalon negro) |
# el en el centro comercial 19,02-24,61 (y 60, camisa) | los dos 24,61-33,38 (y 68, piernas)
FRASES = [
    ("En *KHRONOX TIMES*", 3, 50),
    ("estamos convencidos / de que el ^tiempo^", 6, 50),
    ("no solo se mide / en *segundos*", 6, 50),
    ("sino también / en todos los", 5, 50),
    ("*momentos* / ^compartidos^", 2, 50, 8.0),
    ("Gracias a nuestros / *clientes*", 4, 70),
    ("por la ^confianza^", 3, 70),
    ("a cada *proveedor*", 3, 70),
    ("a cada *aliado*", 3, 70),
    ("a nuestro soporte / ^permanente^", 4, 70, 14.1),
    {"saltar": 1},  # cronometrajeinstantaneo.com -> tarjeta
    ("y a todos quienes / caminan a / ^nuestro lado^", 8, 70, 18.98),
    ("Más que / un ^equipo^", 4, 60),
    ("somos una / *gran familia*", 4, 60),
    ("gracias por ser parte / de ^nuestra historia^", 7, 60, 24.58),
    ("Te deseamos una / *feliz Navidad*", 5, 68),
    ("y un ^próspero^ / ^año nuevo^", 5, 68),
    ("y unas / *felices fiestas*", 4, 68),
    ("de parte de toda / la ^familia^", 6, 68),
    ("*KHRONOX* / *TIMES*", 2, 68, 32.95),
]

def piezas(texto):
    lineas = []
    for linea in texto.split(" / "):
        out = []
        for m in re.finditer(r"\*([^*]+)\*|\^([^^]+)\^|([^*^\s]+)", linea):
            if m.group(1): out += [{"t": w, "k": "g"} for w in m.group(1).split()]
            elif m.group(2): out += [{"t": w, "k": "m"} for w in m.group(2).split()]
            else: out.append({"t": m.group(3), "k": "b"})
        lineas.append(out)
    return lineas

i = 0; paginas = []
for f in FRASES:
    if isinstance(f, dict):
        print("  (sin subtitulo:", " ".join(w["text"].strip() for w in W[i:i + f["saltar"]]), ")")
        i += f["saltar"]; continue
    texto, n, y = f[0], f[1], f[2]
    ws = W[i:i + n]; i += n
    lineas = piezas(texto)
    planas = [p for l in lineas for p in l]
    assert len(planas) == n, (texto, len(planas), [w["text"] for w in ws])
    for p, w in zip(planas, ws):
        p["ms"] = w["startMs"]
    desde = ws[0]["startMs"] / 1000
    hasta = f[3] if len(f) > 3 else None
    paginas.append({"desde": desde, "hasta": hasta, "y": y, "lineas": lineas,
                    "_whisper": " ".join(w["text"].strip() for w in ws)})
# cada pagina dura hasta que empieza la siguiente (tope 0,9 s despues de su ultima palabra)
for a, b in zip(paginas, paginas[1:] + [None]):
    fin_voz = max(p["ms"] for l in a["lineas"] for p in l) / 1000 + 0.9
    if a["hasta"] is None:
        a["hasta"] = round(min(b["desde"] if b else fin_voz, fin_voz + 0.6), 3)
assert i == len(W), (i, len(W))
for p in paginas:
    print("%6.2f-%6.2f y%d  %-50s | %s" % (p["desde"], p["hasta"], p["y"],
          " / ".join(" ".join(x["t"] for x in l) for l in p["lineas"]), p.pop("_whisper")))
json.dump(paginas, open("../_render/src/khronox-frases.json", "w", encoding="utf-8"), ensure_ascii=False)
