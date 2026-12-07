/**
 * Fotos flotando detras de Gabriela en los primeros 10 s de Dejaste Huella 03
 * (pedido de Mauricio, 2026-12-06: «slides de fotografias atras de ella, como si estuvieran en
 * el aire, no tan pequenas y en movimiento»).
 *
 * Cuatro fotos impresas (borde crema, sombra larga de objeto que flota) entran una tras otra
 * desde el fondo, quedan suspendidas meciendose (sube y baja, giro y vaiven en 3D, cada una a
 * su ritmo) y se van juntas hacia arriba antes del segundo 10. Viven entre 8 % y 61 % del alto:
 * los subtitulos van en 63-66 %.
 *
 * Sale como WebM con alfa; motion/fotos.sh lo pone entre la pared y Gabriela con su mascara.
 * Render (desde _render/):
 *   node node_modules/@remotion/cli/remotion-cli.js render src/index.ts DH03Fotos \
 *     ../dejaste-huella-03/material/fotos/fotos.webm --public-dir=../dejaste-huella-03 \
 *     --codec=vp8 --pixel-format=yuva420p --image-format=png
 */
import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

// Tabla de tiempos (s): una correccion es cambiar un numero
export const T_DH03_FOTOS = {
  entradas: [0.25, 1.55, 2.85, 4.15], // una foto por entrada, en el orden de FOTOS
  entrada: 1.1, // lo que tarda en llegar desde el fondo
  salida: [9.2, 10.1] as [number, number], // todas juntas, hacia arriba
  total: 10.4,
};

type Foto = {
  src: string;
  ancho: number;
  alto: number;
  x: number; // centro en px (lienzo 1080x1920)
  y: number;
  w: number; // ancho de la foto sin el borde
  rot: number; // giro de reposo
  periodo: number; // s de un vaiven completo
  fase: number;
  desde: [number, number]; // de donde llega (px relativos)
};

const FOTOS: Foto[] = [
  { src: "material/fotos/foto-2.jpg", ancho: 960, alto: 1280, x: 820, y: 470, w: 440, rot: 6, periodo: 4.2, fase: 0.0, desde: [260, -120] },
  { src: "material/fotos/foto-1.jpg", ancho: 960, alto: 1280, x: 255, y: 520, w: 440, rot: -6, periodo: 3.7, fase: 1.3, desde: [-260, -80] },
  { src: "material/fotos/foto-4.jpg", ancho: 1280, alto: 960, x: 300, y: 945, w: 520, rot: 4, periodo: 4.6, fase: 2.1, desde: [-280, 140] },
  { src: "material/fotos/foto-3.jpg", ancho: 960, alto: 1280, x: 815, y: 870, w: 400, rot: -5, periodo: 3.9, fase: 3.4, desde: [280, 160] },
];
const BORDE = 16;

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const Tarjeta: React.FC<{ f: Foto; s: number; t0: number }> = ({ f, s, t0 }) => {
  const e = interpolate(s, [t0, t0 + T_DH03_FOTOS.entrada], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  if (e <= 0) return null;
  const sale = interpolate(s, T_DH03_FOTOS.salida, [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
  const h = (f.w * f.alto) / f.ancho;

  // flotando: sube y baja, se mece y gira un poco en 3D; nunca quieta
  const w = (2 * Math.PI * (s - t0)) / f.periodo + f.fase;
  const flota = Math.min(1, e * 1.5);
  const bob = Math.sin(w) * 22 * flota;
  const deriva = Math.sin(w * 0.5 + 1) * 14 * flota;
  const vaiven = Math.sin(w + 0.8) * 2.2 * flota;
  const rotY = Math.sin(w * 0.8) * 9 * flota;
  const rotX = Math.cos(w * 0.7) * 6 * flota;

  // llega desde el fondo: pequena, borrosa y de lado
  const dx = (1 - e) * f.desde[0] + deriva;
  const dy = (1 - e) * f.desde[1] + bob - sale * 520;
  const escala = (0.55 + 0.45 * e) * (1 + 0.04 * Math.sin(w * 0.35)) * (1 - 0.1 * sale);
  const rot = f.rot + (1 - e) * (f.rot > 0 ? 14 : -14) + vaiven;

  // sombra de objeto en el aire: mas lejos y mas suave cuando la foto sube
  const alturaSombra = 36 + bob * -0.6;
  return (
    <div
      style={{
        position: "absolute",
        left: f.x - f.w / 2 - BORDE,
        top: f.y - h / 2 - BORDE,
        padding: BORDE,
        background: "#FBF8F2",
        borderRadius: 6,
        boxShadow: `0 ${alturaSombra}px ${alturaSombra * 1.6}px rgba(0,0,0,0.34), 0 6px 14px rgba(0,0,0,0.22)`,
        transform: `perspective(1400px) translate(${dx}px, ${dy}px) rotateX(${rotX}deg) rotateY(${rotY}deg) rotate(${rot}deg) scale(${escala})`,
        opacity: Math.min(1, e * 1.6) * (1 - sale),
        filter: `blur(${(1 - e) * 10 + sale * 8}px)`,
      }}
    >
      <Img src={staticFile(f.src)} style={{ display: "block", width: f.w, height: h, objectFit: "cover", borderRadius: 2 }} />
    </div>
  );
};

export const DH03Fotos: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = frame / fps;
  return (
    <AbsoluteFill style={{ backgroundColor: "transparent" }}>
      {FOTOS.map((f, k) => (
        <Tarjeta key={k} f={f} s={s} t0={T_DH03_FOTOS.entradas[k]} />
      ))}
    </AbsoluteFill>
  );
};
