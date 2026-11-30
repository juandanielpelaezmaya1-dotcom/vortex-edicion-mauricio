"""Despues de `subtitular`: quita de subtitulos/captions.json las palabras que whisper oyo en los clips
mudos (volumen 0: titulo inicial y cola). El estudio transcribe el audio de los clips sin aplicar `volumen`,
y esas palabras corrian todas las frases. Correr desde la raiz:
    python cuota-alimentaria-parte-1/montaje/mudos.py cuota-alimentaria-parte-1 cuota-alimentaria-parte-2"""
import json, os, sys
for carpeta in sys.argv[1:]:
    m = json.load(open(os.path.join(carpeta, "manifest.json"), encoding="utf-8"))
    fps, t, mudos = m.get("fps", 30), 0.0, []
    for c in m["clips"]:
        d = round((c["out_s"] - c["in_s"]) / c.get("velocidad", 1) * fps) / fps
        if c.get("volumen", 1) == 0:
            mudos.append((t * 1000, (t + d) * 1000))
        t += d
    ruta = os.path.join(carpeta, "subtitulos", "captions.json")
    cap = json.load(open(ruta, encoding="utf-8"))
    # whisper parte palabras en sub-tokens: se decide por palabra (el token con espacio delante manda)
    fuera, quedan, quitar_palabra = [], [], False
    for c in cap:
        if c["text"].startswith(" ") or not quedan and not fuera:
            mitad = (c["startMs"] + c["endMs"]) / 2
            # margen: la primera palabra del gancho y la ultima antes de la cola caen pegadas al borde
            quitar_palabra = any((a + 250 if a > 0 else 0) <= mitad <= (b - 120 if a == 0 else b + 500) for a, b in mudos)
        (fuera if quitar_palabra else quedan).append(c)
    json.dump(quedan, open(ruta, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(carpeta, "mudos", [(round(a / 1000, 1), round(b / 1000, 1)) for a, b in mudos], "-> quitadas:", "".join(c["text"] for c in fuera))
