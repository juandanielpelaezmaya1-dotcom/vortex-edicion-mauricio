"""Mide los colores del logo de Cubanitos (JPEG del cliente).
El logo NO se recorta: «express» y «Las Cuadras» van con contorno blanco directo sobre el rojo y
sueltas quedan mordidas. En el video va como tarjeta recortada del JPEG (fondo rojo con dibujos). Uso: python motion/logo.py  (desde la carpeta del proyecto)

El JPEG trae el logo sobre fondo rojo con dibujos. El logo esta encerrado por un contorno
blanco grueso: se toma lo blanco, se cierra, se rellenan los huecos y queda la silueta.
"""
import cv2
import numpy as np

SRC = "material/logo/logo-cubanitos.jpg"
img = cv2.imread(SRC)
h, w = img.shape[:2]
hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)

# blanco del contorno: brillo alto, saturacion baja (los dibujos del fondo son rosados, no blancos)
blanco = ((hsv[..., 2] > 215) & (hsv[..., 1] < 60)).astype(np.uint8) * 255
blanco = cv2.morphologyEx(blanco, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))

# componentes: el contorno del logo es la mancha blanca mas grande; "express" puede ir aparte
n, lab, stats, _ = cv2.connectedComponentsWithStats(blanco, 8)
orden = np.argsort(-stats[1:, cv2.CC_STAT_AREA]) + 1
mayor = stats[orden[0]]
caja = (mayor[0], mayor[1], mayor[0] + mayor[2], mayor[1] + mayor[3])
mask = np.zeros_like(blanco)
for i in orden:
    x, y, ww, hh, area = stats[i]
    if area < 300:
        continue
    # se queda con las piezas que tocan la caja del logo (agrandada) -> "express"
    if x + ww >= caja[0] - 40 and x <= caja[2] + 60 and y + hh >= caja[1] - 80 and y <= caja[3] + 40:
        mask[lab == i] = 255

# rellenar huecos (las letras quedan dentro del contorno)
ff = mask.copy()
cv2.floodFill(ff, np.zeros((h + 2, w + 2), np.uint8), (0, 0), 255)
mask = mask | cv2.bitwise_not(ff)
mask = cv2.GaussianBlur(mask, (3, 3), 0)


def medir(nombre, sel):
    px = img[sel]
    b, g, r = np.median(px, axis=0).astype(int)
    print(f"{nombre}: #{r:02X}{g:02X}{b:02X}  ({len(px)} px)")

medir("fondo rojo", (mask < 10) & (hsv[..., 1] > 180) & (hsv[..., 0] < 8) | (mask < 10) & (hsv[..., 0] > 172) & (hsv[..., 1] > 180))
dentro = mask > 200
medir("amarillo C", dentro & (hsv[..., 0] > 15) & (hsv[..., 0] < 35) & (hsv[..., 1] > 150))
medir("rojo letras", dentro & ((hsv[..., 0] < 6) | (hsv[..., 0] > 174)) & (hsv[..., 1] > 200) & (hsv[..., 2] > 150))
