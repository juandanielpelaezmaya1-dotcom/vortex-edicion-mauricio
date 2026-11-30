"""Color vivo toma por toma (pedido de Mauricio, 2026-11-30): aclarar las tomas oscuras y
llevar todo al color de la salida de casa (V 0-4,02: Y 126, saturacion 92, R-B 43).

Cada toma lleva su medida (color/medir.py). De ahi sale la correccion:
  gamma   -> sube la luz media hacia Y_OBJ sin quemar las altas
  sat     -> saturacion hacia S_OBJ
  calidez -> colorbalance en medios/sombras hacia R-B de la referencia
Los valores cambian en cada corte con sendcmd (un solo pase). AJUSTE corrige a mano.

Uso (desde la carpeta del proyecto):  ../.venv/Scripts/python color/vivo.py [nombre]
"""
import math, subprocess, sys, os

Y_OBJ, S_OBJ, RB_OBJ = 122.0, 90.0, 40.0
CONTRASTE = 1.06  # un punto mas de cuerpo, como la referencia (p95 210)

# fuente, salida, [(desde_s, Y, S, R-B)] medidos sobre la fuente
TOMAS = {
    'final': ('material/final-sin-subtitulos.mp4', 'material/final-vivo.mp4', [
        (0.00, 126.0, 91.5, 42.8),   # salida de casa: la referencia
        (4.02, 109.8, 65.0, 24.9),   # baul del carro
        (6.42, 69.6, 113.9, 33.0),   # enfermera en la ventana
        (9.39, 124.4, 51.9, 24.4),   # fachada Pasto
        (12.61, 132.1, 49.7, 27.7),  # carretera
        (13.93, 86.6, 78.3, 32.2),   # dentro del carro
        (14.965, 126.0, 91.5, 42.8), # toma del carro (no entra en el montaje)
        (17.968, 109.7, 93.4, 40.4), # recepcion de las alas
        (20.22, 82.3, 101.8, 26.2),
        (20.70, 134.7, 65.9, 31.5),  # puerta
        (22.27, 134.5, 45.6, 21.9),  # fachada Ipiales
        (24.14, 116.7, 53.5, 23.2),  # Gaby en la sala
        (31.20, 91.4, 51.4, 17.4),
        (31.97, 77.2, 79.0, 26.9),   # cinta
        (36.24, 74.5, 105.8, 33.1),  # aplausos
        (37.15, 52.3, 90.0, 26.7),
        (37.89, 90.2, 70.8, 25.6),
        (38.74, 76.6, 86.3, 28.3),   # brindis
        (40.39, 111.0, 65.2, 26.8),  # Gaby sentada
        (45.78, 129.1, 38.7, 11.5),  # grupo en la fachada
    ]),
    'apoyo-5546': ('material/apoyo-5546-color.mp4', 'material/apoyo-5546-vivo.mp4', [
        (0.0, 84.1, 88.7, 30.9), (4.0, 74.9, 84.3, 22.4)]),
    'apoyo-5448': ('material/apoyo-5448-color.mp4', 'material/apoyo-5448-vivo.mp4', [
        (0.0, 95.8, 81.5, 25.5)]),
    'dron': ('material/dron-rampa.mp4', 'material/dron-vivo.mp4', [
        (0.0, 136.0, 70.0, 31.5)]),
}
# correcciones a mano despues de mirar el render: (nombre, desde_s) -> {gamma, sat, calidez}
AJUSTE = {
    ('final', 22.27): {'calidez': 0.14},  # fachada Ipiales: blanca y fria
    ('final', 45.78): {'calidez': 0.15},  # grupo en la fachada
}


def correccion(Y, S, RB):
    g = 1.0
    if Y < Y_OBJ:
        g = math.log(Y / 255) / math.log(Y_OBJ / 255)
    g = min(max(g, 1.0), 1.8)
    sat = min(max(S_OBJ / S, 1.08), 1.7)
    cal = min(max((RB_OBJ - RB) / 25 * 0.10, 0.0), 0.12)
    # la gamma sola lava las sombras: lo que se levanta se compensa con contraste y color
    con = min(CONTRASTE + 0.30 * (g - 1), 1.28)
    sat = min(sat * (1 + 0.45 * (g - 1)), 1.75)
    return g, sat, cal, con


def comandos(nombre, tomas):
    lineas = []
    for desde, Y, S, RB in tomas:
        g, sat, cal, con = correccion(Y, S, RB)
        a = AJUSTE.get((nombre, desde), {})
        g, sat, cal = a.get('gamma', g), a.get('sat', sat), a.get('calidez', cal)
        con = a.get('contraste', con)
        print(f'  {nombre} {desde:6.2f}s  gamma {g:.2f}  contraste {con:.2f}  sat {sat:.2f}  calidez {cal:.3f}', file=sys.stderr)
        t = max(desde - 0.005, 0)
        lineas.append(f'{t:.3f} eq contrast {con:.3f}, eq gamma {g:.3f}, eq saturation {sat:.3f}, '
                      f'colorbalance rm {cal:.3f}, colorbalance bm {-cal:.3f}, '
                      f'colorbalance rs {cal * 0.6:.3f}, colorbalance bs {-cal * 0.8:.3f};')
    return '\n'.join(lineas) + '\n'


def render(nombre):
    src, out, tomas = TOMAS[nombre]
    cmd_file = f'cache/vivo-{nombre}.cmd'
    os.makedirs('cache', exist_ok=True)
    open(cmd_file, 'w').write(comandos(nombre, tomas))
    # 16 bits y SIN pl=1: la preservacion de luz de colorbalance desborda los naranjas
    # saturados (manchas cian en piel, pelo y madera)
    vf = (f"sendcmd=f={cmd_file},format=yuv444p16le,eq=contrast={CONTRASTE}:gamma=1:saturation=1,"
          "format=gbrp16le,colorbalance=rm=0:bm=0:rs=0:bs=0,format=yuv420p")
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-vf', vf, '-an',
                    '-c:v', 'libx264', '-crf', '14', '-preset', 'medium', '-pix_fmt', 'yuv420p',
                    '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', out], check=True)
    print(f'-> {out}', file=sys.stderr)


if __name__ == '__main__':
    for n in (sys.argv[1:] or TOMAS):
        render(n)
