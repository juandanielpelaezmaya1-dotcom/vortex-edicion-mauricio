"""Saca las formas vectoriales de una pagina del PDF del logo (Illustrator) a JSON.

    .venv/Scripts/python -I logo-tradicion-abuela/herramientas/pdf-a-formas.py "<pdf>" <obj contenido> <salida.json>

Solo entiende lo que trae este PDF: q/Q, cm, m l c v y h re, rg, f/f*, gs y un Do (el corazon,
un Form XObject). Cada forma rellena sale con su color, su path en coordenadas SVG (y hacia abajo)
y su caja. Sin dependencias: zlib y regex.
"""
import json, re, sys, zlib

pdf, obj, salida = sys.argv[1], [a for a in sys.argv[2:-1] if not a.startswith("--")], sys.argv[-1]
d = open(pdf, "rb").read()


def stream(n):
    m = re.search(rb"\r%d 0 obj(.*?)stream\r?\n(.*?)endstream" % n, d, re.S)
    return zlib.decompress(m.group(2)), m.group(1)


H = 566.929
TOK = re.compile(rb"/[^\s/\[\]()<>]+|[-+]?(?:\d+\.?\d*|\.\d+)|[A-Za-z\*']+|\[|\]")


def mul(a, b):
    return [a[0]*b[0]+a[1]*b[2], a[0]*b[1]+a[1]*b[3], a[2]*b[0]+a[3]*b[2], a[2]*b[1]+a[3]*b[3],
            a[4]*b[0]+a[5]*b[2]+b[4], a[4]*b[1]+a[5]*b[3]+b[5]]


formas = []


def correr(data, ctm0, alpha0=1.0, xobjs=None):
    ctm, color, alpha = ctm0[:], (0, 0, 0), alpha0
    pila, ops, path, xmin = [], [], [], None
    cur = (0, 0)
    start = (0, 0)

    def P(x, y):
        X = ctm[0]*x + ctm[2]*y + ctm[4]
        Y = ctm[1]*x + ctm[3]*y + ctm[5]
        return (round(X, 3), round(H - Y, 3))

    for t in TOK.findall(data):
        try:
            ops.append(float(t)); continue
        except ValueError:
            pass
        if t.startswith(b"/") or t in (b"[", b"]"):
            ops.append(t); continue
        o = t.decode()
        a = ops
        if o == "q": pila.append((ctm[:], color, alpha))
        elif o == "Q": ctm, color, alpha = pila.pop()
        elif o == "cm": ctm = mul(a[-6:], ctm)
        elif o == "rg": color = tuple(a[-3:])
        elif o == "g": color = (a[-1],)*3
        elif o == "m":
            cur = start = (a[-2], a[-1]); path.append(("M", [P(*cur)]))
        elif o == "l":
            cur = (a[-2], a[-1]); path.append(("L", [P(*cur)]))
        elif o == "c":
            path.append(("C", [P(a[-6], a[-5]), P(a[-4], a[-3]), P(a[-2], a[-1])])); cur = (a[-2], a[-1])
        elif o == "v":
            path.append(("C", [P(*cur), P(a[-4], a[-3]), P(a[-2], a[-1])])); cur = (a[-2], a[-1])
        elif o == "y":
            path.append(("C", [P(a[-4], a[-3]), P(a[-2], a[-1]), P(a[-2], a[-1])])); cur = (a[-2], a[-1])
        elif o == "h": path.append(("Z", []))
        elif o == "re":
            x, y, w, h = a[-4:]; path = []  # solo el clip de la pagina
        elif o in ("f", "f*", "F"):
            pts = [p for _, ps in path for p in ps]
            xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
            dstr = " ".join(c + " ".join(f"{p[0]:g} {p[1]:g}" for p in ps) for c, ps in path)
            formas.append({"i": len(formas), "color": "#%02x%02x%02x" % tuple(round(c*255) for c in color),
                           "alpha": alpha, "regla": "evenodd" if o == "f*" else "nonzero", "d": dstr,
                           "caja": [min(xs), min(ys), max(xs), max(ys)]})
            path = []
        elif o == "n": path = []
        elif o == "Do":
            fm = xobjs[a[-1].decode()]
            sdata, cab = stream(fm)
            mt = re.search(rb"/Matrix\[([^\]]*)\]", cab)
            m = [float(v) for v in mt.group(1).split()] if mt else [1, 0, 0, 1, 0, 0]
            correr(sdata, mul(m, ctm), alpha)
        elif o == "gs":
            pass
        ops = []


page = b"".join(stream(int(n))[0] + b"\n" for n in obj)
# XObject del corazon: lo buscamos en los recursos de la pagina
pg = re.search(rb"/Contents (\d+) 0 R.*?/XObject<<(.*?)>>", d, re.S)
xo = {}
for nombre, ref in re.findall(rb"/(\w+) (\d+) 0 R", re.search(rb"\r1 0 obj(.*?)endobj", d, re.S).group(1).split(b"/XObject<<")[1].split(b">>")[0]):
    xo["/" + nombre.decode()] = int(ref)
correr(page, [1, 0, 0, 1, 0, 0], 1.0, xo)
json.dump({"ancho": H, "alto": H, "formas": formas}, open(salida, "w"), indent=0)
print(len(formas), "formas")


# ---------------------------------------------------------------- grupos del logo Tradicion de mi Abuela
# Indices de la pagina 2 del PDF (obj 2), mirados sobre un render numerado. La animacion de
# _render/src/TradicionAbuela.tsx decide el movimiento por grupo.
def grupo(f):
    i, c = f["i"], f["color"]
    if 165 <= i <= 183:
        return "letra"
    if i <= 15:
        return "hoja-izq"
    if 16 <= i <= 31 or i == 71:
        return "hoja-der"
    if i in (33, 35):
        return "tallo"
    if i == 32:
        return "tulipan"
    if i == 34 or 36 <= i <= 45:
        return "flor"
    if i == 46:
        return "camisa"
    if i in (51, 52, 72, 73, 74):
        return "pliegue"
    if i == 47:
        return "pelo"
    if i in (49, 50):
        return "piel"
    if i in (91, 147, 148):
        return "mejilla"
    if i == 164:
        return "corazon"
    if i in (48, 86, 89) or 149 <= i <= 163:
        return "rostro"
    if c == "#654832":
        return "rizo"
    if c == "#18100b":
        return "contorno"
    return "otro"


if True:
    datos = json.load(open(salida))
    for f in datos["formas"]:
        f["grupo"] = grupo(f)
    letras = [f for f in datos["formas"] if f["grupo"] == "letra"]
    for k, f in enumerate(letras):
        f["letra"] = k
        f["linea"] = 0 if k < 9 else 1
    import collections
    print(collections.Counter(f["grupo"] for f in datos["formas"]))
    json.dump(datos, open(salida, "w"), separators=(",", ":"))
