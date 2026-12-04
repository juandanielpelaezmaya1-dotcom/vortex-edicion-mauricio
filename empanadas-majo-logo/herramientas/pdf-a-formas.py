"""Saca las formas vectoriales de una pagina del PDF del logo (Illustrator) a JSON.

    .venv/Scripts/python -I logo-tradicion-abuela/herramientas/pdf-a-formas.py "<pdf>" <obj contenido> <salida.json>

Solo entiende lo que trae este PDF: q/Q, cm, m l c v y h re, rg, f/f*, gs y un Do (el corazon,
un Form XObject). Cada forma rellena sale con su color, su path en coordenadas SVG (y hacia abajo)
y su caja. Sin dependencias: zlib y regex.
"""
import json, re, sys, zlib

args = sys.argv[1:]
PAGINA = 1  # objeto de la pagina (para sus recursos): 1 = pagina 2 del PDF, 6 = pagina 3 (circulo negro)
if "--pagina" in args:
    k = args.index("--pagina"); PAGINA = int(args[k + 1]); del args[k:k + 2]
pdf, obj, salida = args[0], args[1:-1], args[-1]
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
    # Recorte curvo activo ("W n" con curvas). Un rectangulo relleno dentro de el es la forma
    # recortada: asi viene el circulo negro de la pagina 3 (rectangulo + recorte circular).
    clip, de_re = None, False
    trazo_color, trazo_ancho = (0, 0, 0), 1.0  # RG y w: el borde blanco de las letras de la pagina 3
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
        if o == "q": pila.append((ctm[:], color, alpha, clip))
        elif o == "Q": ctm, color, alpha, clip = pila.pop()
        elif o == "W":
            clip = path[:] if any(c == "C" for c, _ in path) else None
        elif o == "cm": ctm = mul(a[-6:], ctm)
        elif o == "rg": color = tuple(a[-3:])
        elif o == "g": color = (a[-1],)*3
        elif o == "RG": trazo_color = tuple(a[-3:])
        elif o == "w": trazo_ancho = a[-1]
        elif o in ("S", "s"):
            # Un trazo: sale como forma sin relleno, con su color y su grosor (y limpia el path:
            # si no, se colaba en la forma rellena siguiente).
            if o == "s": path.append(("Z", []))
            pts = [p for _, ps in path for p in ps]
            xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
            dstr = " ".join(c + " ".join(f"{p[0]:g} {p[1]:g}" for p in ps) for c, ps in path)
            escala = abs(ctm[0]*ctm[3] - ctm[1]*ctm[2]) ** 0.5
            formas.append({"i": len(formas), "color": "none", "alpha": alpha, "regla": "nonzero", "d": dstr,
                           "trazo": {"color": "#%02x%02x%02x" % tuple(round(c*255) for c in trazo_color),
                                     "ancho": round(trazo_ancho * escala, 3)},
                           "caja": [min(xs), min(ys), max(xs), max(ys)]})
            path = []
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
            x, y, w, h = a[-4:]  # rectangulo: clip de la pagina (lo borra "n") o una forma rellena
            de_re = True
            path += [("M", [P(x, y)]), ("L", [P(x + w, y)]), ("L", [P(x + w, y + h)]), ("L", [P(x, y + h)]), ("Z", [])]
        elif o in ("f", "f*", "F"):
            if not path:
                ops = []; continue
            if de_re and clip:
                path = clip
            de_re = False
            pts = [p for _, ps in path for p in ps]
            xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
            dstr = " ".join(c + " ".join(f"{p[0]:g} {p[1]:g}" for p in ps) for c, ps in path)
            formas.append({"i": len(formas), "color": "#%02x%02x%02x" % tuple(round(c*255) for c in color),
                           "alpha": alpha, "regla": "evenodd" if o == "f*" else "nonzero", "d": dstr,
                           "caja": [min(xs), min(ys), max(xs), max(ys)]})
            path = []
        elif o == "n": path = []; de_re = False
        elif o == "Do":
            fm = xobjs[a[-1].decode()]
            sdata, cab = stream(fm)
            mt = re.search(rb"/Matrix\[([^\]]*)\]", cab)
            m = [float(v) for v in mt.group(1).split()] if mt else [1, 0, 0, 1, 0, 0]
            correr(sdata, mul(m, ctm), alpha)
        elif o == "gs":
            alpha = GS.get(a[-1].decode(), alpha)
        ops = []


page = b"".join(stream(int(n))[0] + b"\n" for n in obj)
# XObject del corazon: lo buscamos en los recursos de la pagina
pg = re.search(rb"/Contents (\d+) 0 R.*?/XObject<<(.*?)>>", d, re.S)
recursos = re.search(rb"\r%d 0 obj(.*?)endobj" % PAGINA, d, re.S).group(1)
xo = {}
for nombre, ref in re.findall(rb"/(\w+) (\d+) 0 R", recursos.split(b"/XObject<<")[1].split(b">>")[0]):
    xo["/" + nombre.decode()] = int(ref)
GS = {}
for nombre, ref in re.findall(rb"/(GS\d+) (\d+) 0 R", recursos):
    ca = re.search(rb"/ca ([\d.]+)", re.search(rb"\r%s 0 obj(.*?)endobj" % ref, d, re.S).group(1))
    GS["/" + nombre.decode()] = float(ca.group(1)) if ca else 1.0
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
    if c in ("#18100b", "#19100a"):
        return "contorno"
    return "otro"


# Pagina 3 (circulo negro, --pagina 6): la misma ilustracion a 0,8435 de escala, corrida, con
# el circulo (0), el @ de Instagram (1-4 icono, 5-27 letras), y cada letra del nombre en tres
# capas: relleno blanco + trazo blanco de 12,8 (192-229, en pares) y la letra negra (230-248).
# El corazon (Form XObject) sale al final (249).
P3_ESCALA = 0.8435
P3_DESDE = (183.941, 259.032)  # esquina de la camisa en la pagina 2
P3_HASTA = (183.699, 240.259)  # y en la pagina 3


def a_p3(x, y):
    return (round(P3_HASTA[0] + (x - P3_DESDE[0]) * P3_ESCALA, 3), round(P3_HASTA[1] + (y - P3_DESDE[1]) * P3_ESCALA, 3))


def grupo_p3(f):
    i = f["i"]
    if i == 0:
        return "circulo", None
    if 1 <= i <= 4:
        return "insta-icono", None
    if 5 <= i <= 27:
        return "insta-texto", i - 5
    if 28 <= i <= 191:
        g = grupo(dict(f, i=i - 28))
        return g, None
    if 192 <= i <= 229:
        return "borde", (i - 192) // 2
    if 230 <= i <= 248:
        return "letra", i - 230
    if i == 249:
        return "corazon", None
    return "otro", None


# Anclas de la animacion en coordenadas de la pagina 2 (se pasan a la 3 con a_p3).
ANCLAS = {"cuello": (312, 262), "flor": (402.9, 288.6), "base_izq": (200, 392), "base_der": (384, 392)}

if True:
    datos = json.load(open(salida))
    circulo = PAGINA == 6
    for f in datos["formas"]:
        if circulo:
            g, k = grupo_p3(f)
            f["grupo"] = g
            if k is not None:
                f["letra" if g in ("letra", "borde") else "orden"] = k
        else:
            f["grupo"] = grupo(f)
        if f["grupo"] in ("hoja-izq", "hoja-der"):
            f["rama"] = f["color"] in ("#af7bb2", "#b17bb3")  # rama y venas: se dibujan
    if not circulo:
        for k, f in enumerate([f for f in datos["formas"] if f["grupo"] == "letra"]):
            f["letra"] = k
    for f in datos["formas"]:
        if f["grupo"] in ("letra", "borde"):
            f["linea"] = 0 if f["letra"] < 9 else 1
    conv = a_p3 if circulo else (lambda x, y: (x, y))
    datos["anclas"] = {k: conv(*v) for k, v in ANCLAS.items()}
    cor = [f for f in datos["formas"] if f["grupo"] == "corazon"][0]["caja"]
    datos["anclas"]["corazon"] = ((cor[0] + cor[2]) / 2, (cor[1] + cor[3]) / 2)
    # Caja visible: el circulo en la pagina 3, el ArtBox de la ilustracion en la 2.
    datos["caja"] = [41.444, 41.444, 525.485, 525.485] if circulo else [98.1, 64.5, 468.8, 502.4]
    import collections
    print(collections.Counter(f["grupo"] for f in datos["formas"]))
    json.dump(datos, open(salida, "w"), separators=(",", ":"))
