import React from "react";
import { AbsoluteFill, Audio, Freeze, OffthreadVideo, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

/**
 * Reel de comida para Ambrosia (ambrosia-reel-01): tomas de gimbal con rampa de velocidad,
 * al estilo «a dash of speed and a pinch of gimbal». Cada toma entra rapido (con desenfoque de
 * movimiento por mezcla de cuadros) y frena al llegar al plato; o al reves (`acelera`) para
 * salir con el barrido de la propia toma. Los cortes caen al pulso de la musica.
 *
 * El montaje vive en `ambrosia-reel-01/montaje.json` (se pasa con --props) y las tomas son
 * los proxys 1080x1920 que deja `ambrosia-reel-01/proxys.py` en cache/tomas/<id>.mp4, ya
 * cortados desde `in_s`: el cuadro 0 del proxy es `in_s` del original.
 *
 * Render (desde _render/):
 *   node node_modules/@remotion/cli/remotion-cli.js render src/index.ts AmbrosiaReel9x16 \
 *     ../ambrosia-reel-01/cache/borrador.mp4 --public-dir=../ambrosia-reel-01 \
 *     --props=../ambrosia-reel-01/montaje.json
 */
export type TomaAmbrosia = {
  id: string;
  in_s: number;
  out_s: number;
  /** Duracion en la linea de tiempo, en pulsos de la musica. */
  pulsos: number;
  /** `frena`: entra rapido y termina a velocidad `fin`. `acelera`: empieza a `fin` y sale rapido.
   *  `ninguna`: velocidad pareja (la que da el tramo en los pulsos). */
  rampa: "frena" | "acelera" | "ninguna";
  fin: number;
  zoom?: "in" | "out";
  /** Proxy pasado por vidstab (proxys.py lo deja con `_e`); un numero es el recorte en % (`_e10`). */
  estabilizar?: boolean | number;
  nota?: string;
};

export type AmbrosiaProps = {
  fps: number;
  bpm: number;
  musica?: string;
  /** `calido` (version A, referencia gimbal) o `cine` (version B: dorado en las luces, sombras frias). */
  look?: "calido" | "cine";
  /** `golpe`: cada toma entra con un acercamiento y desenfoque de 4 cuadros. `seco`: corte limpio. */
  entrada?: "golpe" | "seco";
  tomas: TomaAmbrosia[];
};

/** Proxy de la toma: uno por tramo, para que dos versiones con cortes distintos no se pisen. */
export const proxyAmbrosia = (t: { id: string; in_s: number; out_s: number; estabilizar?: boolean | number }) =>
  `cache/tomas/${t.id}_${t.in_s}_${t.out_s}${t.estabilizar === true ? "_e" : typeof t.estabilizar === "number" ? `_e${t.estabilizar}` : ""}.mp4`;

const segPulso = (p: AmbrosiaProps) => 60 / p.bpm;

/** Cuadro de inicio de cada toma (y el total al final), redondeado al pulso. */
export const cortesAmbrosia = (p: AmbrosiaProps, fps: number) => {
  const r: number[] = [0];
  let pulsos = 0;
  for (const t of p.tomas) {
    pulsos += t.pulsos;
    r.push(Math.round(pulsos * segPulso(p) * fps));
  }
  return r;
};

export const framesAmbrosia = (p: AmbrosiaProps, fps: number) => {
  const c = cortesAmbrosia(p, fps);
  return Math.max(1, c[c.length - 1]);
};

/** Perfil de velocidad: v(u) = vB + (vA - vB)·(1-u)² (frena) o ·u² (acelera), con media k. */
const perfil = (t: TomaAmbrosia, durOut: number) => {
  const D = t.out_s - t.in_s;
  const k = D / durOut;
  const vB = t.rampa === "ninguna" ? k : Math.min(t.fin, k);
  const vA = vB + 3 * (k - vB);
  const pos = (u: number) => {
    const x = Math.max(0, Math.min(1, u));
    return t.rampa === "frena"
      ? durOut * (vB * x + ((vA - vB) * (1 - Math.pow(1 - x, 3))) / 3)
      : durOut * (vB * x + ((vA - vB) * Math.pow(x, 3)) / 3);
  };
  const vel = (u: number) => (t.rampa === "frena" ? vB + (vA - vB) * Math.pow(1 - u, 2) : vB + (vA - vB) * u * u);
  return { pos, vel, D };
};

const Capa: React.FC<{ src: string; n: number; op: number }> = ({ src, n, op }) => (
  <AbsoluteFill style={{ opacity: op }}>
    <Freeze frame={n}>
      <OffthreadVideo src={src} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
    </Freeze>
  </AbsoluteFill>
);

const Toma: React.FC<{ t: TomaAmbrosia; f: number; dur: number; fps: number; idx: number; seco: boolean }> = ({ t, f, dur, fps, idx, seco }) => {
  const durOut = dur / fps;
  const { pos, vel, D } = perfil(t, durOut);
  const u = f / dur;
  const ult = Math.floor(D * fps) - 1;
  const v = vel(u);
  const src = staticFile(proxyAmbrosia(t));
  // Muestras del intervalo que cubre este cuadro (obturador de 180°): mas rapido, mas cuadros mezclados.
  const s0 = pos(u) * fps;
  const s1 = pos(u + 0.5 / dur) * fps;
  const n = Math.max(1, Math.min(6, Math.round(v * 0.9)));
  const capas: { n: number; op: number }[] = [];
  if (n === 1) {
    // Velocidad <= 1: mezcla con el cuadro siguiente para que la camara lenta no salte.
    const a = Math.min(ult, Math.floor(s0));
    const fr = s0 - Math.floor(s0);
    capas.push({ n: a, op: 1 });
    if (fr > 0.15 && a + 1 <= ult) capas.push({ n: a + 1, op: fr });
  } else {
    for (let i = 0; i < n; i++) {
      const s = s0 + ((s1 - s0) * i) / (n - 1);
      capas.push({ n: Math.min(ult, Math.round(s)), op: 1 / (i + 1) });
    }
  }
  // Zoom lento alternado + golpe de entrada de 4 cuadros al pulso.
  const z = t.zoom === "out" ? interpolate(u, [0, 1], [1.08, 1.02]) : interpolate(u, [0, 1], [1.02, 1.08]);
  const golpe = seco ? 0 : interpolate(f, [0, 4], [0.06, 0], { extrapolateRight: "clamp" });
  const desenf = seco ? 0 : interpolate(f, [0, 3], [6, 0], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ transform: `scale(${z + golpe})`, filter: desenf > 0.1 && idx > 0 ? `blur(${desenf}px)` : undefined }}>
      {capas.map((c, i) => (
        <Capa key={i} src={src} n={c.n} op={c.op} />
      ))}
    </AbsoluteFill>
  );
};

const Grano: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ opacity: 0.06, mixBlendMode: "overlay" }}>
      <svg width="100%" height="100%">
        <filter id="ambrosia-grano">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={1} seed={f % 24} stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#ambrosia-grano)" />
      </svg>
    </AbsoluteFill>
  );
};

export const AmbrosiaReel: React.FC<AmbrosiaProps> = (p) => {
  const f = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const c = cortesAmbrosia(p, fps);
  let i = 0;
  while (i < p.tomas.length - 1 && f >= c[i + 1]) i++;
  const t = p.tomas[i];
  const cine = p.look === "cine";
  const volMusica = (x: number) => interpolate(x, [0, durationInFrames - fps * 1.2, durationInFrames], [1, 1, 0], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ backgroundColor: "black", overflow: "hidden" }}>
      {/* Look A: calido, contraste y negros profundos. Look B: de cine, dorado en las luces y sombras frias. */}
      <AbsoluteFill style={{ filter: cine ? "contrast(1.22) saturate(0.88) sepia(0.12) brightness(0.94)" : "contrast(1.1) saturate(1.08) brightness(0.97)" }}>
        {t ? <Toma t={t} f={f - c[i]} dur={c[i + 1] - c[i]} fps={fps} idx={i} seco={p.entrada === "seco"} /> : null}
      </AbsoluteFill>
      {cine ? (
        <>
          <AbsoluteFill style={{ backgroundColor: "#123c3a", mixBlendMode: "screen", opacity: 0.12 }} />
          <AbsoluteFill style={{ backgroundColor: "#ffae42", mixBlendMode: "soft-light", opacity: 0.16 }} />
        </>
      ) : (
        <AbsoluteFill style={{ backgroundColor: "#ff9a3c", mixBlendMode: "soft-light", opacity: 0.14 }} />
      )}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.45) 100%)" }} />
      <Grano />
      {p.musica ? <Audio src={staticFile(p.musica)} volume={volMusica} /> : null}
    </AbsoluteFill>
  );
};
