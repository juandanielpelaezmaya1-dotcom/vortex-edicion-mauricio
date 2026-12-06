import React from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  OffthreadVideo,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { FPS, Reel, ReelProps, duracionTotal } from "./Reel";

/**
 * Accion Juridica, Video 06 (saludo de navidad, dic-2026). Pedido de JD/Mauricio:
 *  1. motion graphics alusivo a la navidad donde haga falta,
 *  2. subtitulos sutiles (perfil `accion-juridica-sutil` de SubtitulosEditorial),
 *  3. una transicion navidena distinta y sutil en cada corte,
 *  4. efectos de sonido sutiles y distintos entre si,
 *  5. la cortina final del cliente con su logotipo.
 *
 * El montaje (clips, voz aparte, subtitulos) es el de Reel. Encima: degradado navy abajo (el look
 * de la referencia del Video 04), nieve suave todo el video, las transiciones en cada corte, las
 * insignias (icono navideno en un disco navy con aro dorado, uno por idea), los brillos del
 * "Feliz Navidad" y la cortina. La musica y los efectos los maneja esta composicion (no Reel)
 * porque siguen sonando sobre la cortina.
 *
 * Las transiciones NO solapan clips (manual, 4e): son capas encima del corte, centradas en el.
 * Todo lo navideno va en dorado/blanco/rojo suave; la identidad (navy, azul, lila, Montserrat,
 * logo) es la del manual de AJ.
 */

export type TransicionNav = {
  tipo: "estrellas" | "nieve" | "destello" | "bokeh" | "guirnalda" | "polvo";
  en_s: number;
  duracion_s?: number;
  /** Punto de origen (destello) o centro (polvo), en % del cuadro. */
  x?: number;
  y?: number;
  intensidad?: number;
};
export type Insignia = { icono: "regalo" | "corona" | "escudo" | "balanza" | "campana"; desde_s: number; hasta_s: number; x: number; y: number };
export type Brillos = { desde_s: number; hasta_s: number; x: number; y: number; ancho?: number; alto?: number };
export type CierreNav = { archivo: string; in_s: number; out_s: number; volumen?: number };
export type SonidoNav = { archivo: string; en_s: number; volumen?: number };
export type MusicaNav = { archivo: string; volumen?: number; volumen_final?: number; sube_en_s?: number; in_s?: number };
export type CineNav = {
  degradado?: number;
  nieve?: { cantidad?: number; opacidad?: number };
  transiciones?: TransicionNav[];
  insignias?: Insignia[];
  brillos?: Brillos[];
  cierre?: CierreNav;
  musica?: MusicaNav;
  efectos?: SonidoNav[];
};
export type AJNavidadProps = ReelProps & { cine?: CineNav };

const ORO = "#F3D58A";
const ORO_FUERTE = "#E2B95C";
const NAVY = "19, 25, 55";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const tramo = (t: number, a: number, b: number, ease = Easing.out(Easing.cubic)) =>
  interpolate(t, [a, b], [0, 1], { ...clamp, easing: ease });
/** Pseudoaleatorio determinista en [0,1). */
const rnd = (n: number) => {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
};
/** Joroba suave 0 -> 1 -> 0 con el pico en `c`. */
const joroba = (t: number, c: number, ancho = 0.5) =>
  interpolate(t, [c - ancho * c, c, c + ancho * (1 - c)], [0, 1, 0], { ...clamp, easing: Easing.inOut(Easing.sin) });

const durCierre = (c?: CierreNav) => (c ? Math.max(0, c.out_s - c.in_s) : 0);
export const framesAJNavidad = (p: AJNavidadProps) => {
  const fps = p.fps ?? FPS;
  return duracionTotal(p.clips ?? [], fps) + Math.round(durCierre(p.cine?.cierre) * fps);
};

/** Estrella de cuatro puntas (el destello navideno), centrada en 0,0 con radio 1. */
const ESTRELLA = "M0 -1 C0.1 -0.1 0.1 -0.1 1 0 C0.1 0.1 0.1 0.1 0 1 C-0.1 0.1 -0.1 0.1 -1 0 C-0.1 -0.1 -0.1 -0.1 0 -1Z";

const Estrellita: React.FC<{ x: number; y: number; r: number; o: number; rot?: number; color?: string }> = ({ x, y, r, o, rot = 0, color = ORO }) =>
  o <= 0.01 || r <= 0.2 ? null : (
    <svg style={{ position: "absolute", left: x - r * 2, top: y - r * 2, width: r * 4, height: r * 4, overflow: "visible", opacity: o }} viewBox="-2 -2 4 4">
      <circle r={0.9} fill={color} opacity={0.22} style={{ filter: "blur(0.25px)" }} />
      <path d={ESTRELLA} fill="#FFF8E6" transform={`rotate(${rot})`} style={{ filter: `drop-shadow(0 0 0.25px ${color}) drop-shadow(0 0 0.6px ${color})` }} />
    </svg>
  );

// ---------------------------------------------------------------- nieve suave, todo el video
const Nieve: React.FC<{ cantidad: number; opacidad: number }> = ({ cantidad, opacidad }) => {
  const frame = useCurrentFrame();
  const { fps, width: W, height: H } = useVideoConfig();
  const s = frame / fps;
  const k = W / 1080;
  const entra = interpolate(s, [0, 0.8], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ opacity: opacidad * entra, pointerEvents: "none" }}>
      {Array.from({ length: cantidad }, (_, i) => {
        const tam = (3 + rnd(i * 4.1) * 7) * k;
        const vel = (55 + rnd(i * 2.3) * 85) * k * (tam / (8 * k)) ** 0.5;
        const y = ((rnd(i * 9.7) * (H + 60) + vel * s) % (H + 60)) - 30;
        const x = rnd(i * 5.3) * W + Math.sin(s * (0.6 + rnd(i * 3.3)) + i) * (10 + rnd(i * 6.1) * 22) * k;
        const lejos = tam > 7.5 * k;
        return (
          <div key={i} style={{
            position: "absolute", left: x, top: y, width: tam, height: tam, borderRadius: "50%",
            background: "radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0.6) 55%, rgba(255,255,255,0) 100%)",
            opacity: 0.45 + rnd(i * 7.9) * 0.45,
            filter: lejos ? `blur(${1.6 * k}px)` : undefined,
          }} />
        );
      })}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- las seis transiciones
const C = 0.45; // el corte cae al 45 % de cada transicion

/** 1. Estela de estrellas doradas que cruza en diagonal (abajo-izquierda -> arriba-derecha). */
const TEstrellas: React.FC<{ t: number; I: number }> = ({ t, I }) => {
  const { width: W, height: H } = useVideoConfig();
  const k = W / 1080;
  const u = interpolate(t, [0, 1], [-0.15, 1.15]);
  const lavado = joroba(t, C, 0.55) * 0.22 * I;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <AbsoluteFill style={{
        mixBlendMode: "screen", opacity: joroba(t, C, 0.8) * 0.75 * I,
        background: `radial-gradient(ellipse 60% 38% at ${u * 100}% ${100 - u * 100}%, rgba(255,214,130,0.85), rgba(255,170,80,0.25) 50%, rgba(0,0,0,0) 80%)`,
      }} />
      <AbsoluteFill style={{ background: `rgba(255,236,190,${lavado})`, mixBlendMode: "screen" }} />
      {Array.from({ length: 44 }, (_, i) => {
        const a = rnd(i * 3.1);
        const o = (rnd(i * 7.7) - 0.5) * 0.55;
        const nace = a * 0.62;
        const vida = (t - nace) / 0.34;
        if (vida <= 0 || vida >= 1) return null;
        const x = (a * 1.1 - 0.05 + o * 0.5) * W;
        const y = (1.05 - a * 1.1 + o * 0.5) * H - vida * 40 * k;
        const r = (8 + rnd(i * 1.3) * 20) * k * Math.sin(Math.PI * vida);
        return <Estrellita key={i} x={x} y={y} r={r} o={I} rot={vida * 60} />;
      })}
    </AbsoluteFill>
  );
};

/** 2. Rafaga de nieve: copos con estela que barren de izquierda a derecha y un velo blanco suave. */
const TNieve: React.FC<{ t: number; I: number }> = ({ t, I }) => {
  const { width: W, height: H } = useVideoConfig();
  const k = W / 1080;
  const velo = joroba(t, C, 0.5);
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <AbsoluteFill style={{ backdropFilter: `blur(${velo * 9 * I}px)`, WebkitBackdropFilter: `blur(${velo * 9 * I}px)` }} />
      <AbsoluteFill style={{ background: `linear-gradient(100deg, rgba(255,255,255,0) 0%, rgba(240,246,255,${0.4 * velo * I}) 45%, rgba(255,255,255,0) 100%)` }} />
      {Array.from({ length: 130 }, (_, i) => {
        const y = rnd(i * 2.7) * H + Math.sin(t * 6 + i) * 18 * k;
        const ret = rnd(i * 5.9) * 0.35;
        const p = (t - ret) / 0.65;
        if (p <= 0 || p >= 1) return null;
        const x = interpolate(p, [0, 1], [-0.25 * W, 1.25 * W], { easing: Easing.inOut(Easing.quad) });
        const largo = (18 + rnd(i * 1.7) * 70) * k * Math.sin(Math.PI * p);
        const alto = (2.5 + rnd(i * 8.3) * 5) * k;
        return (
          <div key={i} style={{
            position: "absolute", left: x - largo, top: y, width: largo + alto, height: alto, borderRadius: alto,
            background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.95))",
            opacity: (0.5 + rnd(i * 4.4) * 0.5) * I, filter: rnd(i) > 0.6 ? `blur(${1.5 * k}px)` : undefined,
          }} />
        );
      })}
    </AbsoluteFill>
  );
};

/** 3. Destello de estrella: nace en la estrella del arbol (x,y) con rayos largos y un halo. */
const TDestello: React.FC<{ t: number; I: number; x: number; y: number }> = ({ t, I, x, y }) => {
  const { width: W, height: H } = useVideoConfig();
  const k = W / 1080;
  const p = joroba(t, C, 0.75);
  const cx = (x / 100) * W;
  const cy = (y / 100) * H;
  const giro = interpolate(t, [0, 1], [-12, 18]);
  const halo = tramo(t, C - 0.1, 1);
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <AbsoluteFill style={{
        mixBlendMode: "screen", opacity: p * 0.55 * I,
        background: `radial-gradient(circle at ${x}% ${y}%, rgba(255,240,200,0.95), rgba(255,200,120,0.35) 22%, rgba(0,0,0,0) 55%)`,
      }} />
      <div style={{ position: "absolute", left: cx, top: cy, transform: `translate(-50%,-50%) rotate(${giro}deg)`, opacity: p * I, mixBlendMode: "screen" }}>
        <div style={{ position: "absolute", left: -W * 0.75 * p, top: -2.5 * k, width: W * 1.5 * p, height: 5 * k, background: "linear-gradient(90deg, rgba(255,230,170,0), rgba(255,250,235,1), rgba(255,230,170,0))", filter: `blur(${1.2 * k}px)` }} />
        <div style={{ position: "absolute", top: -H * 0.22 * p, left: -2 * k, height: H * 0.44 * p, width: 4 * k, background: "linear-gradient(180deg, rgba(255,230,170,0), rgba(255,250,235,1), rgba(255,230,170,0))", filter: `blur(${1.2 * k}px)` }} />
      </div>
      <Estrellita x={cx} y={cy} r={70 * k * p} o={I} rot={giro} />
      <div style={{
        position: "absolute", left: cx, top: cy, width: 2, height: 2, borderRadius: "50%",
        boxShadow: `0 0 0 ${(40 + halo * 380) * k}px rgba(255,225,160,0)`,
        outline: `${3 * k}px solid rgba(255,228,170,${(1 - halo) * 0.6 * I})`, outlineOffset: `${(30 + halo * 360) * k}px`,
      }} />
    </AbsoluteFill>
  );
};

/** 4. Bokeh de luces navidenas: el cuadro se desenfoca en el corte y flotan luces de colores. */
const COLORES_BOKEH = ["255,90,90", "255,206,110", "120,220,150", "255,240,214", "255,150,90"];
const TBokeh: React.FC<{ t: number; I: number }> = ({ t, I }) => {
  const { width: W, height: H } = useVideoConfig();
  const k = W / 1080;
  const p = joroba(t, C, 0.62);
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <AbsoluteFill style={{ backdropFilter: `blur(${p * 16 * I}px)`, WebkitBackdropFilter: `blur(${p * 16 * I}px)` }} />
      <AbsoluteFill style={{ mixBlendMode: "screen" }}>
        {Array.from({ length: 28 }, (_, i) => {
          const r = (45 + rnd(i * 3.7) * 110) * k;
          const x = rnd(i * 1.9) * W;
          const y = rnd(i * 6.1) * H - t * (60 + rnd(i * 2.2) * 120) * k;
          const o = joroba(t, C + (rnd(i * 8.8) - 0.5) * 0.18, 0.7) * (0.35 + rnd(i * 4.2) * 0.45) * I;
          const col = COLORES_BOKEH[i % COLORES_BOKEH.length];
          return (
            <div key={i} style={{
              position: "absolute", left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: "50%",
              background: `radial-gradient(circle, rgba(${col},0.75) 0%, rgba(${col},0.55) 58%, rgba(${col},0.85) 68%, rgba(${col},0) 72%)`,
              opacity: o, filter: `blur(${(3 + rnd(i * 9.1) * 5) * k}px)`,
            }} />
          );
        })}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/** 5. Guirnalda de luces: dos cables con bombillos que bajan barriendo el cuadro. */
const COLORES_BOMBILLO = ["#FF6B6B", "#FFD36B", "#7BE0A0", "#FFF1D6", "#FF9F5A", "#9CC8FF"];
const TGuirnalda: React.FC<{ t: number; I: number }> = ({ t, I }) => {
  const { width: W, height: H } = useVideoConfig();
  const k = W / 1080;
  const cables = [0, 0.13].map((retraso, c) => {
    const p = tramo(t - retraso, 0, 0.85, Easing.inOut(Easing.cubic));
    const y0 = interpolate(p, [0, 1], [-0.22 * H, 1.18 * H]);
    const comba = (0.1 + c * 0.04) * H;
    const yDe = (x: number) => y0 + comba * (1 - ((x / W) * 2 - 1) ** 2);
    const puntos = Array.from({ length: 25 }, (_, j) => (j / 24) * W);
    const d = puntos.map((x, j) => `${j ? "L" : "M"}${x.toFixed(1)} ${yDe(x).toFixed(1)}`).join(" ");
    const n = 11 + c * 2;
    return (
      <g key={c} opacity={I * (c ? 0.8 : 1)}>
        <path d={d} fill="none" stroke="rgba(40,60,40,0.85)" strokeWidth={3 * k} />
        {Array.from({ length: n }, (_, j) => {
          const x = ((j + 0.5 + c * 0.5) / n) * W;
          const y = yDe(x) + 14 * k;
          const col = COLORES_BOMBILLO[(j + c * 3) % COLORES_BOMBILLO.length];
          const titila = 0.65 + 0.35 * Math.sin(t * 40 + j * 1.7);
          return (
            <g key={j}>
              <circle cx={x} cy={y} r={34 * k} fill={col} opacity={0.28 * titila} style={{ filter: `blur(${10 * k}px)` }} />
              <rect x={x - 5 * k} y={y - 18 * k} width={10 * k} height={8 * k} rx={2 * k} fill="#3c4a3c" />
              <ellipse cx={x} cy={y} rx={8 * k} ry={13 * k} fill={col} opacity={0.75 + 0.25 * titila} />
            </g>
          );
        })}
      </g>
    );
  });
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <AbsoluteFill style={{ background: `rgba(255,200,120,${joroba(t, C, 0.5) * 0.12 * I})`, mixBlendMode: "screen" }} />
      <svg width={W} height={H} style={{ position: "absolute", inset: 0, overflow: "visible" }}>{cables}</svg>
    </AbsoluteFill>
  );
};

/** 6. Polvo magico dorado que gira hacia el centro (donde aparece el logo) y el cuadro se va a navy. */
const TPolvo: React.FC<{ t: number; I: number; x: number; y: number }> = ({ t, I, x, y }) => {
  const { width: W, height: H } = useVideoConfig();
  const k = W / 1080;
  const cx = (x / 100) * W;
  const cy = (y / 100) * H;
  const navy = interpolate(t, [0.1, C - 0.02, C, 0.75], [0, 0.85, 0.85, 0], { ...clamp, easing: Easing.inOut(Easing.sin) });
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <AbsoluteFill style={{ background: `rgba(${NAVY},${navy})` }} />
      <AbsoluteFill style={{ mixBlendMode: "screen", opacity: joroba(t, C + 0.08, 0.7) * 0.5 * I, background: `radial-gradient(circle at ${x}% ${y}%, rgba(255,220,150,0.8), rgba(0,0,0,0) 35%)` }} />
      {Array.from({ length: 70 }, (_, i) => {
        const th0 = rnd(i * 2.9) * Math.PI * 2;
        const ret = rnd(i * 6.6) * 0.3;
        const p = tramo(t - ret, 0, 0.62, Easing.in(Easing.quad));
        if (p <= 0 || p >= 0.995) return null;
        const rad = (1 - p) * (0.45 + rnd(i * 1.1) * 0.45) * H;
        const th = th0 + p * 3.2;
        const px = cx + Math.cos(th) * rad * 0.62;
        const py = cy + Math.sin(th) * rad * 0.62;
        const r = (3 + rnd(i * 3.4) * 9) * k * (0.4 + Math.sin(Math.PI * p));
        return rnd(i * 5.5) > 0.7
          ? <Estrellita key={i} x={px} y={py} r={r * 1.6} o={I} rot={p * 90} />
          : <div key={i} style={{ position: "absolute", left: px - r / 2, top: py - r / 2, width: r, height: r, borderRadius: "50%", background: ORO, boxShadow: `0 0 ${8 * k}px ${ORO_FUERTE}`, opacity: 0.85 * I }} />;
      })}
    </AbsoluteFill>
  );
};

const UnaTransicion: React.FC<{ tr: TransicionNav; total: number }> = ({ tr, total }) => {
  const frame = useCurrentFrame();
  const t = frame / Math.max(1, total - 1);
  const I = tr.intensidad ?? 1;
  switch (tr.tipo) {
    case "estrellas": return <TEstrellas t={t} I={I} />;
    case "nieve": return <TNieve t={t} I={I} />;
    case "destello": return <TDestello t={t} I={I} x={tr.x ?? 50} y={tr.y ?? 25} />;
    case "bokeh": return <TBokeh t={t} I={I} />;
    case "guirnalda": return <TGuirnalda t={t} I={I} />;
    case "polvo": return <TPolvo t={t} I={I} x={tr.x ?? 50} y={tr.y ?? 42} />;
  }
};

// ---------------------------------------------------------------- iconos de linea de luz (uno por idea)
// Solo la linea (Mauricio, borrador 2): un trazo de luz calida, nucleo crema y borde dorado-naranja
// con resplandor. Se dibuja al entrar y se recoge al salir. Encima va el movimiento 3D: entra
// girando desde abajo con rebote, flota y se balancea, y sale girando hacia arriba.

const Defs: React.FC = () => (
  <defs>
    <linearGradient id="ajn-linea" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor="#FFE6A6" /><stop offset="0.5" stopColor="#FFB547" /><stop offset="1" stopColor="#FF7E3A" />
    </linearGradient>
  </defs>
);

/** Un trazo de luz: borde calido grueso + nucleo crema fino, los dos con el mismo avance. */
const Luz: React.FC<{ d: string; p: number; ancho?: number; color?: string }> = ({ d, p, ancho = 3.4, color = "url(#ajn-linea)" }) => {
  if (p <= 0.001) return null;
  const comun = { d, fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const, pathLength: 1, strokeDasharray: 1, strokeDashoffset: 1 - Math.min(1, p) };
  return (
    <g>
      <path {...comun} stroke={color} strokeWidth={ancho} />
      <path {...comun} stroke="#FFF8E8" strokeWidth={ancho * 0.38} opacity={0.95} />
    </g>
  );
};

/** Estrellita de linea (cuatro puntas) para las chispas y la estrella del escudo. */
const estrellaD = (r: number) =>
  `M0 ${-r} C${r * 0.12} ${-r * 0.12} ${r * 0.12} ${-r * 0.12} ${r} 0 C${r * 0.12} ${r * 0.12} ${r * 0.12} ${r * 0.12} 0 ${r} C${-r * 0.12} ${r * 0.12} ${-r * 0.12} ${r * 0.12} ${-r} 0 C${-r * 0.12} ${-r * 0.12} ${-r * 0.12} ${-r * 0.12} 0 ${-r}Z`;

const pop = (frame: number, fps: number, d: number, damping = 10) =>
  spring({ frame: frame - Math.round(d * fps), fps, config: { damping, stiffness: 170, mass: 0.6 } });

/** `v` es cuanto de la linea esta dibujado (sube al entrar, baja al salir). */
const Icono: React.FC<{ icono: Insignia["icono"]; t: number; frame: number; fps: number; v: number }> = ({ icono, t, frame, fps, v }) => {
  // Cada parte se dibuja en su turno: `en(a, b)` es el avance de una parte entre a y b segundos.
  const en = (a: number, b: number) => Math.min(tramo(t, a, b, Easing.inOut(Easing.cubic)), v);
  if (icono === "regalo") {
    // La tapa da un saltito y vuelve a cerrar; salen chispas: "enviarte nuestras mejores energias".
    const tapa = Math.sin(Math.PI * tramo(t, 0.85, 1.2, Easing.out(Easing.quad))) + 0.35 * Math.sin(Math.PI * tramo(t, 1.2, 1.4, Easing.linear));
    const chispas = tramo(t, 0.9, 1.8);
    return (
      <g transform="translate(0 6)">
        <Luz d="M-26 -2 H26 V32 H-26 Z" p={en(0.1, 0.65)} />
        <Luz d="M0 -2 V32" p={en(0.45, 0.75)} />
        <g transform={`translate(0 ${-8 * tapa}) rotate(${-6 * tapa} -30 -3)`}>
          <Luz d="M-30 -14 H30 V-3 H-30 Z" p={en(0.3, 0.8)} />
          <Luz d="M0 -14 C-8 -30 -26 -26 -14 -16 C-10 -13 -4 -13 0 -14 C4 -13 10 -13 14 -16 C26 -26 8 -30 0 -14" p={en(0.6, 1.05)} />
        </g>
        {Array.from({ length: 5 }, (_, j) => {
          const a = ((-56 + j * 28) * Math.PI) / 180;
          const r = 16 + 44 * chispas;
          const o = Math.sin(Math.PI * chispas) * v;
          return o > 0.02 ? (
            <g key={j} opacity={o} transform={`translate(${Math.sin(a) * r} ${-16 - Math.cos(a) * r})`}>
              <Luz d={estrellaD(3 + (j % 2) * 2)} p={1} ancho={1.8} />
            </g>
          ) : null;
        })}
      </g>
    );
  }
  if (icono === "corona") {
    // La corona se cierra como un circulo: "cerrar ciclos". Hojas, bayas y lazo, todo en linea.
    const cierra = en(0.05, 1.0);
    const pulso = interpolate(t, [1.0, 1.15, 1.5], [0, 1, 0], clamp);
    return (
      <g transform={`scale(${1 + 0.05 * pulso})`}>
        <g transform="rotate(-90)"><Luz d="M30 0 A30 30 0 1 1 -30 0 A30 30 0 1 1 30 0" p={cierra} /></g>
        {Array.from({ length: 12 }, (_, j) => {
          const a = (j / 12) * Math.PI * 2 - Math.PI / 2;
          const x = Math.cos(a) * 30;
          const y = Math.sin(a) * 30;
          const p = Math.min(tramo(cierra * 12 - j, 0, 1), v);
          const giro = (a * 180) / Math.PI + (j % 2 ? 40 : -40);
          return (
            <g key={j} transform={`translate(${x} ${y}) rotate(${giro})`}>
              <Luz d="M-9 0 C-4 -5 4 -5 9 0 C4 5 -4 5 -9 0" p={p} ancho={2.2} />
            </g>
          );
        })}
        {[[-17, -24], [20, -22], [29, 9], [-28, 10]].map(([x, y], j) => (
          <g key={j} transform={`translate(${x} ${y})`}><Luz d="M3.5 0 A3.5 3.5 0 1 1 -3.5 0 A3.5 3.5 0 1 1 3.5 0" p={en(0.9 + j * 0.06, 1.1 + j * 0.06)} ancho={2.2} /></g>
        ))}
        <g transform="translate(0 32)">
          <Luz d="M0 0 C-12 -12 -22 -2 -11 3 L0 0 C11 -12 22 -2 11 3 Z M-2 2 L-8 16 M2 2 L8 16" p={en(0.95, 1.35)} ancho={2.6} />
        </g>
      </g>
    );
  }
  if (icono === "escudo") {
    // "Proteger lo que te importa": escudo con una estrella que entra girando.
    const est = pop(frame, fps, 0.75, 8);
    const pulso = interpolate(t, [1.0, 1.15, 1.6], [0, 1, 0], clamp);
    const SH = "M0 -42 L34 -30 V-3 C34 22 19 36 0 44 C-19 36 -34 22 -34 -3 V-30 Z";
    return (
      <g>
        <g opacity={pulso * 0.7} transform={`scale(${1 + 0.25 * pulso})`}><Luz d={SH} p={1} ancho={1.6} /></g>
        <Luz d={SH} p={en(0.05, 0.75)} />
        <g transform="scale(0.78)"><Luz d={SH} p={en(0.35, 0.95)} ancho={2} /></g>
        <g transform={`scale(${est * v}) rotate(${(1 - est) * 140})`}><Luz d={estrellaD(15)} p={1} ancho={2.8} /></g>
      </g>
    );
  }
  if (icono === "balanza") {
    // "Imprevistos y situaciones legales": llega desequilibrada y se equilibra.
    const eq = spring({ frame: frame - Math.round(0.8 * fps), fps, config: { damping: 6, stiffness: 80, mass: 0.8 } });
    const ang = 18 * (1 - eq);
    const plato = (lado: -1 | 1) => {
      const bx = lado * 32 * Math.cos((ang * Math.PI) / 180);
      const by = -24 + lado * 32 * Math.sin((ang * Math.PI) / 180);
      return (
        <g key={lado} transform={`translate(${bx} ${by})`}>
          <Luz d="M0 0 L-13 24 M0 0 L13 24" p={en(0.5, 0.85)} ancho={2} />
          <Luz d="M-17 24 Q0 40 17 24 Z" p={en(0.65, 1.05)} ancho={2.8} />
        </g>
      );
    };
    return (
      <g>
        <Luz d="M-18 38 H18 M0 38 V-30" p={en(0.05, 0.5)} />
        <g transform={`rotate(${ang} 0 -24)`}><Luz d="M-34 -24 H34" p={en(0.3, 0.65)} /></g>
        <g transform="translate(0 -34)"><Luz d="M4 0 A4 4 0 1 1 -4 0 A4 4 0 1 1 4 0" p={en(0.35, 0.6)} ancho={2.4} /></g>
        {plato(-1)}
        {plato(1)}
      </g>
    );
  }
  // campana: "aqui estamos activos y listos": suena, vibra y lanza ondas.
  const vaiven = Math.sin(t * 13) * 20 * Math.exp(-1.2 * Math.max(0, t - 0.55)) * tramo(t, 0.5, 0.65);
  const badajo = Math.sin(t * 13 - 0.8) * 8 * Math.exp(-1.2 * Math.max(0, t - 0.55)) * tramo(t, 0.5, 0.65);
  const ondas = (t * 1.5) % 1;
  return (
    <g>
      {t > 0.6 ? [-1, 1].map((l) => (
        <g key={l} opacity={(1 - ondas) * 0.9 * v} transform={`translate(${l * ondas * 10} 0)`}>
          <Luz d={`M${l * 40} -8 Q${l * 49} 4 ${l * 40} 16`} p={1} ancho={2.4} />
          <g opacity={0.6}><Luz d={`M${l * 48} -14 Q${l * 59} 4 ${l * 48} 22`} p={1} ancho={1.8} /></g>
        </g>
      )) : null}
      <g transform={`rotate(${vaiven} 0 -32)`}>
        <Luz d="M-32 26 L-25 19 C-25 -4 -21 -28 0 -28 C21 -28 25 -4 25 19 L32 26 Z" p={en(0.05, 0.7)} />
        <g transform={`rotate(${badajo} 0 -10)`}>
          <g transform="translate(0 32)"><Luz d="M5 0 A5 5 0 1 1 -5 0 A5 5 0 1 1 5 0" p={en(0.5, 0.75)} ancho={2.6} /></g>
        </g>
        <g transform="translate(0 -32)">
          <Luz d="M0 0 C-6 -9 -18 -9 -22 -4 C-14 -1 -6 2 0 0 C6 2 14 -1 22 -4 C18 -9 6 -9 0 0" p={en(0.55, 0.95)} ancho={2.2} />
        </g>
      </g>
    </g>
  );
};

const UnaInsignia: React.FC<{ ins: Insignia; total: number }> = ({ ins, total }) => {
  const frame = useCurrentFrame();
  const { fps, width: W, height: H } = useVideoConfig();
  const k = W / 1080;
  const t = frame / fps;
  const dur = total / fps;
  // Entrada: sube desde abajo girando en 3D, con rebote.
  const e = spring({ frame, fps, config: { damping: 11, stiffness: 120, mass: 0.8 } });
  // Salida: gira hacia el otro lado y se va hacia arriba, desenfocandose.
  const q = tramo(t, dur - 0.45, dur, Easing.in(Easing.cubic));
  const S = 470 * k;
  const flota = Math.sin(t * 2.1) * 10 * k;
  const ry = (1 - e) * -85 + Math.sin(t * 1.6) * 14 + q * 85;
  const rx = Math.sin(t * 1.3 + 1) * 8 + (1 - e) * 25;
  const rz = (1 - e) * -22 + Math.sin(t * 1.1) * 4 - q * 10;
  const ty = (1 - e) * 130 * k + flota - q * 110 * k;
  const esc = (0.35 + 0.65 * e) * (1 - 0.45 * q);
  // La linea se dibuja al entrar y se recoge al salir.
  const v = 1 - tramo(t, dur - 0.5, dur - 0.05, Easing.in(Easing.quad));
  return (
    <div style={{
      position: "absolute", left: (ins.x / 100) * W - S / 2, top: (ins.y / 100) * H - S / 2, width: S, height: S,
      perspective: 900 * k, opacity: Math.min(1, e * 1.6) * (1 - q),
      filter: q > 0.01 ? `blur(${q * 9}px)` : undefined,
    }}>
      <div style={{
        position: "absolute", inset: 0, transformStyle: "preserve-3d",
        transform: `translateY(${ty}px) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg) scale(${esc})`,
      }}>
        <svg width={S} height={S} viewBox="-60 -60 120 120" style={{
          overflow: "visible",
          // resplandor de luz calida + una sombra muy leve para que la linea se lea sobre cielo claro
          filter: `drop-shadow(0 0 ${3 * k}px rgba(255,190,90,0.95)) drop-shadow(0 0 ${12 * k}px rgba(255,140,50,0.6)) drop-shadow(0 ${2 * k}px ${4 * k}px rgba(60,25,0,0.35))`,
        }}>
          <Defs />
          <Icono icono={ins.icono} t={t} frame={frame} fps={fps} v={v} />
        </svg>
      </div>
      {/* destellos que titilan alrededor */}
      {[0, 1, 2, 3].map((j) => {
        const a = (j / 4) * Math.PI * 2 + t * 0.7;
        const tw = Math.max(0, Math.sin(t * 4.5 + j * 1.9));
        return <Estrellita key={j} x={S / 2 + Math.cos(a) * S * 0.46} y={S / 2 + Math.sin(a) * S * 0.42 + ty * 0.6} r={(6 + 7 * tw) * k} o={tw * Math.min(1, e) * (1 - q)} rot={t * 40} />;
      })}
    </div>
  );
};

// ---------------------------------------------------------------- brillos del "Feliz Navidad"
const UnosBrillos: React.FC<{ b: Brillos; total: number }> = ({ b, total }) => {
  const frame = useCurrentFrame();
  const { fps, width: W, height: H } = useVideoConfig();
  const k = W / 1080;
  const t = frame / fps;
  const dur = total / fps;
  const env = interpolate(t, [0, 0.3, dur - 0.4, dur], [0, 1, 1, 0], clamp);
  const aw = ((b.ancho ?? 62) / 100) * W;
  const ah = ((b.alto ?? 12) / 100) * H;
  const cx = (b.x / 100) * W;
  const cy = (b.y / 100) * H;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {Array.from({ length: 18 }, (_, i) => {
        const a = rnd(i * 4.4) * Math.PI * 2;
        const rr = 0.75 + rnd(i * 2.2) * 0.35;
        const x = cx + Math.cos(a) * (aw / 2) * rr;
        const y = cy + Math.sin(a) * (ah / 2) * rr - t * 12 * k;
        const tw = Math.max(0, Math.sin(t * (3 + rnd(i) * 3) + i * 1.3));
        return <Estrellita key={i} x={x} y={y} r={(5 + rnd(i * 7.1) * 9) * k * tw} o={env} rot={t * 50 + i * 20} />;
      })}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- composicion
const Degradado: React.FC<{ fuerza: number }> = ({ fuerza }) => (
  <AbsoluteFill style={{
    background: `linear-gradient(to bottom, rgba(${NAVY},0) 56%, rgba(${NAVY},${0.5 * fuerza}) 80%, rgba(${NAVY},${0.88 * fuerza}) 100%)`,
  }} />
);

const Cortina: React.FC<{ c: CierreNav }> = ({ c }) => {
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill style={{ backgroundColor: "#131937" }}>
      <OffthreadVideo
        src={staticFile(c.archivo)}
        startFrom={Math.round(c.in_s * fps)}
        endAt={Math.round(c.out_s * fps)}
        volume={(f) => interpolate(f, [0, 0.2 * fps], [0, c.volumen ?? 1], clamp)}
        style={{ width: "100%", height: "100%", objectFit: "cover" }}
      />
    </AbsoluteFill>
  );
};

export const AJNavidad: React.FC<AJNavidadProps> = (props) => {
  const { fps, durationInFrames } = useVideoConfig();
  const c = props.cine ?? {};
  const framesClips = duracionTotal(props.clips ?? [], fps);
  const m = c.musica;
  return (
    <AbsoluteFill style={{ backgroundColor: "black" }}>
      <Sequence durationInFrames={framesClips}>
        {/* La musica y los efectos van abajo: siguen sonando sobre la cortina. */}
        <Reel {...props} efectos={[]} musica={undefined} />
        {c.nieve ? <Nieve cantidad={c.nieve.cantidad ?? 70} opacidad={c.nieve.opacidad ?? 0.7} /> : null}
        {c.degradado !== 0 ? <Degradado fuerza={c.degradado ?? 0.8} /> : null}
        {(c.insignias ?? []).map((ins, i) => {
          const total = Math.max(1, Math.round((ins.hasta_s - ins.desde_s) * fps));
          return (
            <Sequence key={`in${i}`} from={Math.round(ins.desde_s * fps)} durationInFrames={total}>
              <UnaInsignia ins={ins} total={total} />
            </Sequence>
          );
        })}
        {(c.brillos ?? []).map((b, i) => {
          const total = Math.max(1, Math.round((b.hasta_s - b.desde_s) * fps));
          return (
            <Sequence key={`br${i}`} from={Math.round(b.desde_s * fps)} durationInFrames={total}>
              <UnosBrillos b={b} total={total} />
            </Sequence>
          );
        })}
      </Sequence>
      {c.cierre ? (
        <Sequence from={framesClips} durationInFrames={Math.round(durCierre(c.cierre) * fps)}>
          <Cortina c={c.cierre} />
        </Sequence>
      ) : null}
      {(c.transiciones ?? []).map((tr, i) => {
        const total = Math.max(2, Math.round((tr.duracion_s ?? 0.9) * fps));
        return (
          <Sequence key={`tr${i}`} from={Math.max(0, Math.round(tr.en_s * fps - total * C))} durationInFrames={total}>
            <UnaTransicion tr={tr} total={total} />
          </Sequence>
        );
      })}
      {(c.efectos ?? []).map((e, i) => (
        <Sequence key={`fx${i}`} from={Math.max(0, Math.round(e.en_s * fps))}>
          <Audio src={staticFile(e.archivo)} volume={e.volumen ?? 0.35} />
        </Sequence>
      ))}
      {m ? (
        <Audio
          src={staticFile(m.archivo)}
          startFrom={Math.round((m.in_s ?? 0) * fps)}
          volume={(f) => {
            const s = f / fps;
            const sube = m.sube_en_s ?? framesClips / fps;
            const v = interpolate(s, [0, 0.6, sube, sube + 0.8], [0, m.volumen ?? 0.15, m.volumen ?? 0.15, m.volumen_final ?? 0.3], clamp);
            return v * interpolate(f, [durationInFrames - 1.6 * fps, durationInFrames], [1, 0], clamp);
          }}
        />
      ) : null}
    </AbsoluteFill>
  );
};
