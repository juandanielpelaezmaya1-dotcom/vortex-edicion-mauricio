"""Logo de Nexus (organizador) vectorizado en blanco: material/logo/nexus-blanco.svg
Uso: python motion/nexus.py  (desde la carpeta del proyecto; venv _assets/mascara-venv + fonttools)

El JPEG del cliente es un render 3D (bronce y letras negras con sombra sobre pared). El trazo
automatico salia mordido por brillos y sombras, asi que se reconstruye en geometria medida sobre
la foto (coordenadas del JPEG, 1206x644). Los huecos medidos (donde se ve la pared) calzan con:

 - Simbolo, simetrico con giro de 180 grados alrededor de (176,355): caja x 52-300, y 211-499.
   Dos barras verticales (x 52-100 y 252-300) y cuatro bandas diagonales de pendiente 0,733,
   una desde cada esquina, de a dos paralelas con una costura fina:
     A  desde arriba-izq., termina con corte recto dentro del hueco derecho (x=242)
     D  desde abajo-der., termina dentro del hueco izquierdo (x=110)
     X1 desde arriba-der., pasa por debajo de D y termina en su borde de abajo
     X2 desde abajo-izq., pasa por debajo de A y termina en su borde de arriba
   La costura A|D corre entera por el centro: ahi A y D van por encima de X1/X2.
 - «NEXUS»: Montserrat 700 (OFL), cada letra en su x medida, alto de mayuscula 174.
 - «COMUNIDAD EMPRESARIAL»: Montserrat 700, alto 34, espaciada de x=323 a x=1152.
Si Nexus entrega su vector original (lo diseno Monica), reemplaza este.
"""
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

FUENTE = "../_render/src/fuentes/montserrat.ttf"

# ---------- simbolo ----------
S = 0.733
X0S, X1S, Y0S, Y1S = 52, 300, 211, 499


def linea(px, py, m):
    """y = py + m*(x - px)"""
    return lambda x: py + m * (x - px)


A_ARR, A_ABA = linea(52, 211, S), linea(100, 298, S)
D_ARR, D_ABA = linea(252, 412, S), linea(300, 499, S)
X1_ARR, X1_ABA = linea(300, 211, -S), linea(249, 298, -S)
X2_ARR, X2_ABA = linea(103, 412, -S), linea(52, 499, -S)


def recorta(poly, dentro, corte):
    """Sutherland-Hodgman contra un semiplano. dentro(p)->bool, corte(a,b)->punto."""
    out = []
    for i in range(len(poly)):
        a, b = poly[i - 1], poly[i]
        if dentro(b):
            if not dentro(a):
                out.append(corte(a, b))
            out.append(b)
        elif dentro(a):
            out.append(corte(a, b))
    return out


def bajo(f):   # y >= f(x)
    def corte(a, b):
        ga, gb = a[1] - f(a[0]), b[1] - f(b[0])
        t = ga / (ga - gb)
        return (a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]))
    return (lambda p: p[1] >= f(p[0]) - 1e-9), corte


def sobre(f):  # y <= f(x)
    d, c = bajo(f)
    return (lambda p: p[1] <= f(p[0]) + 1e-9), c


def x_menor(x0):
    return (lambda p: p[0] <= x0 + 1e-9), (lambda a, b: (x0, a[1] + (x0 - a[0]) * (b[1] - a[1]) / (b[0] - a[0])))


def x_mayor(x0):
    d, c = x_menor(x0)
    return (lambda p: p[0] >= x0 - 1e-9), c


def pieza(*semiplanos):
    poly = [(X0S, Y0S), (X1S, Y0S), (X1S, Y1S), (X0S, Y1S)]
    for d, c in semiplanos:
        poly = recorta(poly, d, c)
    return poly


PIEZAS = [
    pieza(x_menor(100), bajo(A_ARR), sobre(X2_ABA)),                 # barra izquierda
    pieza(x_mayor(252), bajo(X1_ARR), sobre(D_ABA)),                 # barra derecha
    pieza(bajo(A_ARR), sobre(A_ABA), x_menor(242)),                  # A
    pieza(bajo(D_ARR), sobre(D_ABA), x_mayor(110)),                  # D
    pieza(bajo(X1_ARR), sobre(X1_ABA), sobre(D_ABA)),                # X1
    pieza(bajo(X2_ARR), sobre(X2_ABA), bajo(A_ARR)),                 # X2
]


def poli(pts):
    return "M" + " L".join(f"{x:.2f},{y:.2f}" for x, y in pts) + " Z"


# costura A|D: el hueco natural entre A y D es de ~2,6; se marca de 4 sobre X1/X2
COSTURA = 4.0
CA0 = (110, (A_ABA(110) + D_ARR(110)) / 2)
CA1 = (242, (A_ABA(242) + D_ARR(242)) / 2)

# ---------- letras ----------
def instancia(w):
    return instantiateVariableFont(TTFont(FUENTE), {"wght": w})


def glifos(font, texto, cap, xs=None, x_ini=None, x_fin=None, base_y=0):
    gs = font.getGlyphSet()
    cmap = font.getBestCmap()
    bp = BoundsPen(gs)
    gs[cmap[ord("H")]].draw(bp)
    k = cap / (bp.bounds[3] - bp.bounds[1])
    letras = [c for c in texto]
    # ancho natural para repartir el espaciado
    caja = []
    for c in letras:
        if c == " ":
            caja.append(None)
            continue
        b = BoundsPen(gs)
        gs[cmap[ord(c)]].draw(b)
        caja.append(b.bounds)
    if xs is None:
        vis = [b for b in caja if b]
        tinta = sum((b[2] - b[0]) * k for b in vis)
        huecos = len(vis) - 1 + letras.count(" ")  # el espacio vale dos pasos
        paso = (x_fin - x_ini - tinta) / huecos
        xs, x = [], x_ini
        for c, b in zip(letras, caja):
            if b is None:
                xs.append(None)
                x += paso
                continue
            xs.append(x)
            x += (b[2] - b[0]) * k + paso
    d = []
    for c, b, x in zip(letras, caja, xs):
        if b is None:
            continue
        pen = SVGPathPen(gs)
        tp = TransformPen(pen, (k, 0, 0, -k, x - b[0] * k, base_y))
        gs[cmap[ord(c)]].draw(tp)
        d.append(pen.getCommands())
    return " ".join(d)


nexus = glifos(instancia(700), "NEXUS", 174, xs=[319, 514, 667, 849, 1027], base_y=433)
lema = glifos(instancia(700), "COMUNIDAD EMPRESARIAL", 34, x_ini=323, x_fin=1152, base_y=504)

# ---------- svg ----------
X0, Y0, X1, Y1 = 40, 200, 1180, 515
w, h = X1 - X0, Y1 - Y0
svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="{X0} {Y0} {w} {h}" width="{w * 4}" height="{h * 4}">
  <defs>
    <mask id="costuras" maskUnits="userSpaceOnUse" x="{X0}" y="{Y0}" width="{w}" height="{h}">
      <rect x="{X0}" y="{Y0}" width="{w}" height="{h}" fill="#fff"/>
      <line x1="{CA0[0]:.2f}" y1="{CA0[1]:.2f}" x2="{CA1[0]:.2f}" y2="{CA1[1]:.2f}" stroke="#000" stroke-width="{COSTURA}"/>
    </mask>
  </defs>
  <g fill="#FFFFFF" fill-rule="evenodd">
    <path mask="url(#costuras)" fill-rule="nonzero" d="{" ".join(poli(p) for p in PIEZAS)}"/>
    <path fill-rule="nonzero" d="{nexus}"/>
    <path fill-rule="nonzero" d="{lema}"/>
  </g>
</svg>
'''
open("material/logo/nexus-blanco.svg", "w", encoding="utf-8").write(svg)
print("nexus-blanco.svg", w, "x", h, "|", [len(p) for p in PIEZAS], "vertices por pieza")
