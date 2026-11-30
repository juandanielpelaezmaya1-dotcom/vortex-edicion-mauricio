"""Color toma por toma de dejaste-huella-03 (borrador 6, pedido de Mauricio 2026-11-30):
aclarar las tomas oscuras. Reemplaza el color global del manifest (contraste 1,22), que
hundia la cara y el pantalon contra la pared clara.

Medido sobre la fuente (centro = la persona):
  de pie (0-53,8)    Y 119  centro 98-108  p95 205  S 48  R-B 19  -> cara oscura
  sofa 1 (53,8-67,5) Y 124  centro 101     p95 164  S 33  R-B 14  -> plano y gris
  sofa 2 (67,5-fin)  Y 124  centro 100     p95 170  S 36  R-B 12  -> plano, gris y frio
Correccion: niveles (estirar negro/blanco), gamma para levantar la persona, saturacion y
calidez. Probado en cuadros sueltos (cache/prueba/hoja2.png). Un solo pase (tres tramos unidos), voz
copiada tal cual. Sale material/dejaste-huella-03-vivo.mp4 (mismos tiempos que la fuente).

Uso (desde la carpeta del proyecto):  ../.venv/Scripts/python color/vivo.py
"""
import os, subprocess

FUENTE = 'material/dejaste-huella-03.mp4'
SALIDA = 'material/dejaste-huella-03-vivo.mp4'

# desde_s: (negro, blanco R, blanco G, blanco B, gamma, saturacion, calidez medios, calidez sombras)
TOMAS = [
    (0.0,  (0.07, 0.86, 0.86, 0.88, 1.18, 1.30, 0.05, 0.03)),  # de pie
    (53.8, (0.09, 0.76, 0.77, 0.79, 1.05, 1.38, 0.04, 0.02)),  # sofa 1 (incluye la cuenta regresiva, no entra)
    (67.52, (0.09, 0.76, 0.77, 0.80, 1.05, 1.38, 0.055, 0.03)),  # sofa 2: mas frio en la fuente
]


FPS = 60000 / 1001


def cadena(n, wr, wg, wb, g, s, cm, cs):
    return (f'format=gbrp16le,colorlevels=rimin={n}:gimin={n}:bimin={n}:rimax={wr}:gimax={wg}:bimax={wb},'
            f'format=yuv444p16le,eq=gamma={g}:saturation={s},'
            f'format=gbrp16le,colorbalance=rm={cm}:bm={-cm - 0.01:.3f}:rs={cs}:bs={-cs - 0.01:.3f},format=yuv420p')


# Tres tramos con valores fijos, cortados por numero de cuadro y unidos (sendcmd no entregaba
# todos los comandos: el sofa salia con los valores de pie). 16 bits y sin pl=1 en colorbalance
# (trampa de la Funeraria: manchas cian en naranjas).
cuadros = [round(d * FPS) for d, _ in TOMAS] + [None]
partes, nombres = [], []
for i, (_, v) in enumerate(TOMAS):
    a, b = cuadros[i], cuadros[i + 1]
    rango = f'start_frame={a}' + (f':end_frame={b}' if b is not None else '')
    partes.append(f'[0:v]trim={rango},setpts=PTS-STARTPTS,{cadena(*v)}[v{i}]')
    nombres.append(f'[v{i}]')
fc = ';'.join(partes) + f";{''.join(nombres)}concat=n={len(TOMAS)}:v=1:a=0[v]"
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', FUENTE, '-filter_complex', fc, '-map', '[v]', '-map', '0:a',
                '-c:a', 'copy', '-r', '60000/1001',
                '-c:v', 'libx264', '-crf', '14', '-preset', 'medium', '-pix_fmt', 'yuv420p',
                '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', SALIDA],
               check=True)
print(f'-> {SALIDA}')
