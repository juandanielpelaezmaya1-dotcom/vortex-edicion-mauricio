/**
 * Gancho de fotos del resumen Dejaste Huella 02 (pedido de Mauricio, 2026-12-01).
 *
 * Cuatro fotos de homenajes (Iris, Lucas, Orion, Martin) entran una por una como fotos impresas
 * sobre la pared de arriba (de 8 % a 34 % del alto: debajo empiezan las caras y en 56-60 %
 * van los subtitulos), se apilan y se van juntas antes del segundo 10, cuando entra la toma a
 * color. WebM con alfa, puesto como overlay en 0 s.
 *
 * Render (desde _render/):
 *   npx remotion render DH02Fotos ../dejaste-huella-resumen/material/mg/fotos.webm \
 *     --public-dir=../dejaste-huella-resumen --codec=vp8 --pixel-format=yuva420p --image-format=png
 */
import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

export const DURACION_DH02_FOTOS = 10; // s

type Foto = { src: string; ancho: number; alto: number; x: number; y: number; w: number; rot: number; t: number };

// x, y = centro en px (lienzo 1080x1920); w = ancho de la foto sin el borde; t = entrada en s
const FOTOS: Foto[] = [
  { src: "material/fotos/foto-1-iris.jpg", ancho: 960, alto: 1280, x: 290, y: 400, w: 320, rot: -7, t: 0.25 },
  { src: "material/fotos/foto-2-lucas.jpg", ancho: 960, alto: 1280, x: 790, y: 390, w: 320, rot: 6, t: 2.45 },
  { src: "material/fotos/foto-3-orion.jpg", ancho: 960, alto: 1280, x: 480, y: 415, w: 330, rot: -2.5, t: 4.65 },
  { src: "material/fotos/foto-4-martin.jpg", ancho: 1280, alto: 960, x: 640, y: 440, w: 470, rot: 3, t: 6.85 },
];
const BORDE = 14;
const ENTRADA = 0.9; // s
const SALIDA = [9.15, 9.85]; // todas juntas, antes de la toma a color (9,26 s en adelante)

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const Tarjeta: React.FC<{ f: Foto; s: number; k: number }> = ({ f, s, k }) => {
  const e = interpolate(s, [f.t, f.t + ENTRADA], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  if (e <= 0) return null;
  const sale = interpolate(s, SALIDA, [0, 1], { ...clamp, easing: Easing.in(Easing.quad) });
  // mientras sigue en pantalla respira muy lento; cuando entra otra encima, se aparta un poco
  const vida = interpolate(s, [f.t, DURACION_DH02_FOTOS], [0, 1], clamp);
  const siguiente = FOTOS[k + 1];
  const atras = siguiente ? interpolate(s, [siguiente.t, siguiente.t + ENTRADA], [0, 1], { ...clamp, easing: Easing.inOut(Easing.quad) }) : 0;
  const h = (f.w * f.alto) / f.ancho;
  const rot = f.rot + (1 - e) * (f.rot > 0 ? 5 : -5) + atras * (f.rot > 0 ? 1.5 : -1.5);
  const escala = (1.08 - 0.08 * e) * (1 + 0.025 * vida) * (1 - 0.03 * atras) * (1 - 0.04 * sale);
  const dy = (1 - e) * 46 - sale * 30;
  return (
    <div
      style={{
        position: "absolute",
        left: f.x - f.w / 2 - BORDE,
        top: f.y - h / 2 - BORDE + dy,
        padding: BORDE,
        background: "#FBF8F2",
        borderRadius: 6,
        boxShadow: "0 22px 48px rgba(0,0,0,0.38), 0 4px 10px rgba(0,0,0,0.25)",
        transform: `rotate(${rot}deg) scale(${escala})`,
        opacity: e * (1 - sale),
        filter: `blur(${(1 - e) * 8 + sale * 6}px)`,
      }}
    >
      <Img src={staticFile(f.src)} style={{ display: "block", width: f.w, height: h, objectFit: "cover", borderRadius: 2 }} />
    </div>
  );
};

export const DH02Fotos: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = frame / fps;
  return (
    <AbsoluteFill style={{ backgroundColor: "transparent" }}>
      {FOTOS.map((f, k) => (
        <Tarjeta key={k} f={f} s={s} k={k} />
      ))}
    </AbsoluteFill>
  );
};
