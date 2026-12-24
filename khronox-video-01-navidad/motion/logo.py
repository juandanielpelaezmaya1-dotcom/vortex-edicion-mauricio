"""Saca el logo de Khronox del PDF del cliente (pag. 2, azul) a vectores: una pieza por trazo,
en coordenadas del PDF trasladadas al origen del logo. Deja motion/logo.json para KhronoxNavidad.tsx."""
import json, sys
import pymupdf as fitz

d = fitz.open("material/marca/Identidad visual Khronox_logotipo.pdf")
pag = d[2]
piezas = []
for dr in pag.get_drawings():
    if not dr.get("fill"):
        continue
    partes = []
    for it in dr["items"]:
        op = it[0]
        if op == "l":
            partes.append(("L", [it[1], it[2]]))
        elif op == "c":
            partes.append(("C", [it[1], it[2], it[3], it[4]]))
        elif op == "re":
            r = it[1]
            partes.append(("R", [r]))
        elif op == "qu":
            q = it[1]
            partes.append(("Q", [q.ul, q.ur, q.lr, q.ll]))
    piezas.append({"rect": dr["rect"], "partes": partes, "close": dr.get("closePath")})

x0 = min(p["rect"].x0 for p in piezas); y0 = min(p["rect"].y0 for p in piezas)
x1 = max(p["rect"].x1 for p in piezas); y1 = max(p["rect"].y1 for p in piezas)
f = lambda pt: "%.2f %.2f" % (pt.x - x0, pt.y - y0)
salida = []
for p in piezas:
    dd = []; ultimo = None
    for op, pts in p["partes"]:
        if op == "R":
            r = pts[0]
            dd.append("M%s L%s L%s L%s Z" % (f(r.tl), f(r.tr), f(r.br), f(r.bl))); ultimo = None; continue
        if op == "Q":
            dd.append("M%s L%s L%s L%s Z" % tuple(f(x) for x in pts)); ultimo = None; continue
        if ultimo is None or abs(pts[0].x - ultimo.x) > 0.01 or abs(pts[0].y - ultimo.y) > 0.01:
            if dd and ultimo is not None: dd.append("Z")
            dd.append("M" + f(pts[0]))
        if op == "L": dd.append("L" + f(pts[1]))
        else: dd.append("C%s %s %s" % (f(pts[1]), f(pts[2]), f(pts[3])))
        ultimo = pts[-1]
    if ultimo is not None: dd.append("Z")
    r = p["rect"]
    salida.append({"d": " ".join(dd), "x": round(r.x0 - x0, 2), "y": round(r.y0 - y0, 2),
                   "w": round(r.width, 2), "h": round(r.height, 2)})
json.dump({"w": round(x1 - x0, 2), "h": round(y1 - y0, 2), "piezas": salida}, open("motion/logo.json", "w"), indent=1)
print("logo %.1f x %.1f" % (x1 - x0, y1 - y0))
for i, s in enumerate(salida): print(i, s["x"], s["y"], s["w"], s["h"], len(s["d"]))

# El lema "extreme time chronometrics" es texto (Helvetica Neue) en el PDF: sale a curvas desde el
# SVG de la pagina, solo los glifos, recortado a su caja. Coordenadas de pagina -> motion/lema.svg.
import re
svg = pag.get_svg_image(text_as_path=True)
caja = fitz.Rect()
for b in pag.get_text("dict")["blocks"]:
    for l in b.get("lines", []):
        for s in l["spans"]:
            caja |= fitz.Rect(s["bbox"])
defs = re.search(r"<defs>.*?</defs>", svg, re.S).group(0)
usos = "\n".join(re.findall(r"<use [^>]*/>", svg))
usos = re.sub(r'fill="[^"]*"', 'fill="currentColor"', usos)
m = 0.5
vb = (caja.x0 - m, caja.y0 - m, caja.width + 2 * m, caja.height + 2 * m)
open("motion/lema.svg", "w").write(
    '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="%.2f %.2f %.2f %.2f" fill="currentColor">\n%s\n%s\n</svg>\n'
    % (vb + (defs, usos)))
print("lema", [round(v, 2) for v in vb], "logo x0,y0", round(x0, 2), round(y0, 2))

# Para la composicion: piezas + lema (glifos y viewBox) en un JSON dentro de _render/src.
lema = open("motion/lema.svg").read()
json.dump({"w": round(x1 - x0, 2), "h": round(y1 - y0, 2), "piezas": salida,
           "lema": {"x": round(vb[0] - x0, 2), "y": round(vb[1] - y0, 2), "w": round(vb[2], 2), "h": round(vb[3], 2),
                    "viewBox": "%.2f %.2f %.2f %.2f" % vb,
                    "svg": re.sub(r"^<svg[^>]*>|</svg>\s*$", "", lema.strip()).strip()}},
          open("../_render/src/khronox-logo.json", "w"))
