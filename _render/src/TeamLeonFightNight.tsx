import React, { useEffect, useState } from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  OffthreadVideo,
  Sequence,
  cancelRender,
  continueRender,
  delayRender,
  interpolate,
  random,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
// Fjalla One: la condensada mas cercana a la de las carteleras. Montserrat: los rotulos
// espaciados ("LUGAR BOULEVARD PLAZA"). Las dos OFL, ver fuentes/OFL-*.txt.
import fjalla from "./fuentes/fjalla-one.ttf";
import montserrat from "./fuentes/montserrat.ttf";
import { SubtitulosEditorial, type Pagina, type Pieza } from "./SubtitulosEditorial";

/**
 * Team Leon Fight Night (12 de diciembre): promo de pelea en cinco actos, todo descrito en
 * el manifest del proyecto (team-leon-fight-night-12-dic/manifest.json, va como --props).
 *
 *   apertura    tomas de apoyo de la pelea estelar (Galviz y El Gallo), cortes con transicion
 *   titulo      el logo del poster cae con el drop de la cancion
 *   recap       cada peleador dice su nombre: corte seco con transicion que pasa por encima
 *   cara a cara cada peleador en guardia sobre el fondo del poster, uno se desvanece y
 *               aparece el otro, con su voz diciendo la modalidad
 *   estelar     titulo, tomas de los dos entrenando y su poster (respiro de la cancion)
 *   cartelera   la camara recorre la cartelera tarjeta por tarjeta (segundo drop)
 *   cierre      el poster principal: fecha, lugar y boleteria (R4)
 *
 * Las transiciones copian las referencias: el plano que sale se va con desenfoque de
 * movimiento (barrido, giro o golpe) y el que entra llega igual, con estelas de luz por
 * encima del corte. NO solapan: son animaciones de los 4 cuadros a cada lado del corte.
 */

export type Transicion = "barrido" | "giro" | "golpe";
export type Dir = "izq" | "der" | "arriba" | "abajo";

export type Toma = { in_s: number; out_s: number; transicion?: Transicion; desde?: Dir; velocidad?: number };

type RecapClip = {
  in_s: number; out_s: number; voz_hasta_s?: number;
  /** Toma de otro archivo (p. ej. una presentacion que llego aparte) y su voz limpia. */
  video?: string; voz?: string;
  nombre: string; apellido: string; equipo: string;
  transicion?: Transicion; desde?: Dir;
};
type Peleador = {
  in_s: number; nombre: string; apellido: string; modalidad: string;
  voz: [number, number]; recorte?: string; fin_toma_s?: number;
  /** Toma de otro archivo y su voz limpia (`voz` son los segundos dentro de `voz_archivo`). */
  video?: string; voz_archivo?: string;
  /** Subtitulos de su frase (estilo editorial, perfil team-leon). `texto`: " / " parte la linea y
   *  `*...*` va en la serif italica naranja. `t`: segundo (en el archivo de su voz) en que se dice
   *  cada palabra, una por palabra. */
  subtitulos?: { texto: string; t: number[] }[];
};

export type FightNightProps = {
  fps?: number;
  duracion_s: number;
  acento?: string;
  /** `salto_desde_s`: en la cartelera la cancion salta a ese segundo (se come el respiro y el drop cae en las tarjetas). */
  musica: { archivo: string; desde_s: number; salto_desde_s?: number; volumen?: number; volumen_bajo_voz?: number };
  voz: string;
  video_peleadores: string;
  video_cara_a_cara: string;
  graficos: { logo: string; fecha: string; leon: string; fondo: string; cartel_principal: string; cartel_estelar: string; cartelera: string };
  efectos: string;
  video_estelar?: string;
  apertura?: Toma[];
  estelar?: { titulo_s: number; tomas: Toma[]; cartel?: Transicion };
  /** Cartelera en cortes secos: el titulo CARTELERA y luego una tarjeta por golpe. */
  cartelera_cortes?: { titulo_s: number; corte_s: number };
  /** Sin bloque estelar el total sale de sumar: lo que dura el cierre. */
  cierre_s?: number;
  titulo_s: number;
  recap: RecapClip[];
  cara_a_cara: { titulo_s: number; por_peleador_s: number; peleadores: Peleador[]; usar_recortes?: boolean; subtitulos_y?: number };
  estelar_hasta_s?: number;
  cartelera_paradas_s?: number;
  /** Sin musica: la mezcla para poner la cancion desde la biblioteca de Instagram (S3). */
  sin_musica?: boolean;
};

export const NARANJA = "#E8772E";
export const FUEGO = "#ff6a1a";
export const W = 1080;
export const H = 1920;
const VENTANA = 4; // cuadros de transicion a cada lado del corte
const CRUCE = 9; // cuadros del fundido entre peleadores del cara a cara

// Fin de cada toma en cara-a-cara.mp4 (los cortes del archivo, medidos con scene detect).
const CORTES_CARA = [0, 4.004, 6.64, 8.458, 10.294, 12.079, 13.997, 15.883, 17.935, 20.037, 22.055, 24.0];
// Las diez tarjetas individuales (la primera parada es la palabra CARTELERA).
const TARJETAS = () => PARADAS_CARTELERA.slice(1);
const finDeToma = (in_s: number) => CORTES_CARA.find((c) => c > in_s + 0.05) ?? 24;

// Paradas de la camara sobre la cartelera (cartel-4, 2700x4800): centro y zoom (1 = el
// poster a lo ancho). Fila 1 de izquierda a derecha, fila 2 de vuelta, fila 3 de ida.
const PARADAS_CARTELERA: [number, number, number][] = [
  [1350, 820, 2.4],
  [560, 1540, 3.2], [1352, 1540, 3.2], [2146, 1540, 3.2],
  [2280, 2364, 4.0], [1660, 2364, 4.0], [1032, 2364, 4.0], [432, 2364, 4.0],
  [724, 3012, 4.0], [1348, 3012, 4.0], [1972, 3012, 4.0],
];

// ---------------------------------------------------------------------------------------
// Linea de tiempo
// ---------------------------------------------------------------------------------------

export const planFightNight = (p: FightNightProps) => {
  const fps = p.fps ?? 30;
  const F = (s: number) => Math.round(s * fps);
  let t = 0;
  const durToma = (x: Toma) => F((x.out_s - x.in_s) / (x.velocidad ?? 1));
  const apertura = (p.apertura ?? []).map((x) => {
    const r = { desde: t, dur: durToma(x), x };
    t += r.dur;
    return r;
  });
  const titulo = { desde: t, dur: F(p.titulo_s) };
  t += titulo.dur;
  const recap = p.recap.map((c) => {
    const r = { desde: t, dur: F(c.out_s - c.in_s), c };
    t += r.dur;
    return r;
  });
  const caraTitulo = { desde: t, dur: F(p.cara_a_cara.titulo_s) };
  t += caraTitulo.dur;
  const cara = p.cara_a_cara.peleadores.map((pe) => {
    const r = { desde: t, dur: F(p.cara_a_cara.por_peleador_s), pe };
    t += r.dur;
    return r;
  });
  const est = p.estelar;
  const estelar = { desde: t, dur: est ? F(p.estelar_hasta_s ?? 0) - t : 0 };
  const estTitulo = { desde: t, dur: est ? F(est.titulo_s) : 0 };
  let te = t + estTitulo.dur;
  const estTomas = (est?.tomas ?? []).map((x) => {
    const r = { desde: te, dur: durToma(x), x };
    te += r.dur;
    return r;
  });
  const estCartel = { desde: te, dur: estelar.desde + estelar.dur - te };
  if (est && estCartel.dur < F(2)) throw new Error(`El poster estelar queda con ${estCartel.dur} cuadros: sobran tomas en estelar.tomas`);
  t += estelar.dur;
  const cc = p.cartelera_cortes;
  const parada = F(p.cartelera_paradas_s ?? 0.5);
  const tituloCart = cc ? F(cc.titulo_s) : 0;
  const corte = cc ? F(cc.corte_s) : 0;
  const cartelera = { desde: t, dur: cc ? tituloCart + TARJETAS().length * corte : PARADAS_CARTELERA.length * parada, parada, titulo: tituloCart, corte };
  t += cartelera.dur;
  const total = p.cierre_s != null ? t + F(p.cierre_s) : F(p.duracion_s);
  const cierre = { desde: t, dur: total - t };
  return { fps, F, apertura, titulo, recap, caraTitulo, cara, estelar, estTitulo, estTomas, estCartel, cartelera, cierre, total };
};

export const framesFightNight = (p: FightNightProps) => planFightNight(p).total;

// ---------------------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------------------

export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
export const SALE = Easing.bezier(0.55, 0, 0.9, 0.4);
export const ENTRA = Easing.bezier(0.1, 0.6, 0.3, 1);

export const useFuentes = () => {
  const [espera] = useState(() => delayRender("Fuentes Fight Night"));
  useEffect(() => {
    const f = [
      new FontFace("Fjalla One", `url(${fjalla}) format("truetype")`),
      new FontFace("Montserrat", `url(${montserrat}) format("truetype")`, { weight: "100 900" }),
    ];
    Promise.all(f.map((x) => x.load()))
      .then((ok) => {
        ok.forEach((x) => document.fonts.add(x));
        continueRender(espera);
      })
      .catch((e: unknown) => cancelRender(e));
  }, [espera]);
};

/** Desenfoque direccional: CSS no lo tiene; un filtro SVG con stdDeviation "x y" si. */
export const Desenfoque: React.FC<{ id: string; x: number; y: number }> = ({ id, x, y }) => (
  <svg width={0} height={0} style={{ position: "absolute" }}>
    <filter id={id} x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation={`${x.toFixed(1)} ${y.toFixed(1)}`} edgeMode="duplicate" />
    </filter>
  </svg>
);

/** Sacudida de camara que decae: el golpe. */
export const sacudida = (f: number, semilla: string, amp: number, dura = 10) => {
  if (f < 0 || f > dura) return { x: 0, y: 0, r: 0 };
  const k = amp * Math.pow(1 - f / dura, 2);
  return {
    x: (random(`${semilla}x${f}`) - 0.5) * 2 * k,
    y: (random(`${semilla}y${f}`) - 0.5) * 2 * k,
    r: (random(`${semilla}r${f}`) - 0.5) * 0.08 * k,
  };
};

/**
 * Como se ve un plano en los cuadros pegados al corte. `k` va de 0 (lejos del corte) a 1
 * (en el corte); `sale` dice si el plano se va (true) o llega (false).
 */
const estiloTransicion = (tipo: Transicion, dir: Dir, k: number, sale: boolean, id: string) => {
  if (k <= 0) return { style: {} as React.CSSProperties, filtro: null as React.ReactNode };
  const s = sale ? 1 : -1; // el que sale sigue el movimiento; el que entra viene de atras
  const horizontal = dir === "izq" || dir === "der";
  // `desde: der` = el nuevo llega desde la derecha: todo se mueve hacia la izquierda.
  const signo = dir === "der" || dir === "abajo" ? -1 : 1;
  let transform = "";
  let bx = 0;
  let by = 0;
  let extra = "";
  if (tipo === "barrido") {
    const d = k * 38 * signo * s;
    transform = horizontal ? `translateX(${d}%)` : `translateY(${d}%)`;
    transform += ` scale(${1 + k * 0.12})`;
    if (horizontal) bx = k * 110; else by = k * 110;
  } else if (tipo === "giro") {
    transform = `rotate(${k * 34 * s}deg) scale(${1 + k * 0.45})`;
    bx = k * 38;
    by = k * 38;
    extra = ` brightness(${1 + k * 0.5})`;
  } else {
    transform = `scale(${sale ? 1 + k * 0.6 : 1 + k * 0.4})`;
    bx = k * 24;
    by = k * 24;
    extra = ` brightness(${1 + k * 0.35}) contrast(${1 + k * 0.2})`;
  }
  return {
    style: { transform, filter: `url(#${id})${extra}` } as React.CSSProperties,
    filtro: <Desenfoque id={id} x={bx} y={by} />,
  };
};

/** Envuelve un plano con su entrada y su salida. */
export const Plano: React.FC<{
  dur: number; id: string;
  entra?: { tipo: Transicion; dir: Dir };
  sale?: { tipo: Transicion; dir: Dir };
  children: React.ReactNode;
}> = ({ dur, id, entra, sale, children }) => {
  const f = useCurrentFrame();
  let t = { style: {} as React.CSSProperties, filtro: null as React.ReactNode };
  let bn = false;
  if (entra && f < VENTANA) {
    const k = interpolate(f, [0, VENTANA], [1, 0], { ...clamp, easing: ENTRA });
    t = estiloTransicion(entra.tipo, entra.dir, k, false, `${id}-e`);
    // Referencia 02: los dos primeros cuadros del que llega van en blanco y negro duro.
    bn = entra.tipo !== "giro" && f < 2;
  } else if (sale && f >= dur - VENTANA) {
    const k = interpolate(f, [dur - VENTANA - 1, dur - 1], [0, 1], { ...clamp, easing: SALE });
    t = estiloTransicion(sale.tipo, sale.dir, k, true, `${id}-s`);
  }
  const filtroBn = bn ? " grayscale(1) contrast(1.5) brightness(0.95)" : "";
  return (
    <AbsoluteFill style={{ overflow: "hidden", backgroundColor: "#000" }}>
      {t.filtro}
      <AbsoluteFill style={{ ...t.style, filter: `${t.style.filter ?? ""}${filtroBn}` || undefined }}>{children}</AbsoluteFill>
    </AbsoluteFill>
  );
};

/** Lo que pasa por encima del corte: estelas de luz, arcos o destello. 10 cuadros. */
export const Rafaga: React.FC<{ tipo: Transicion; dir: Dir; semilla: string }> = ({ tipo, dir, semilla }) => {
  const f = useCurrentFrame(); // 0..9, el corte en 5
  const k = interpolate(f, [0, 5, 9], [0, 1, 0], clamp);
  const avance = interpolate(f, [0, 9], [-0.6, 1.6]);
  const horizontal = dir === "izq" || dir === "der";
  const signo = dir === "der" || dir === "abajo" ? -1 : 1;
  if (tipo === "giro") {
    const arcos = Array.from({ length: 7 }, (_, i) => i);
    return (
      <AbsoluteFill style={{ mixBlendMode: "screen", opacity: k, filter: "blur(6px)" }}>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
          {arcos.map((i) => {
            const r = 180 + i * 120 + random(`${semilla}r${i}`) * 60;
            const largo = 2 * Math.PI * r * (0.18 + random(`${semilla}l${i}`) * 0.2);
            const giro = f * 26 + random(`${semilla}g${i}`) * 360;
            return (
              <circle key={i} cx={W / 2} cy={H * 0.45} r={r} fill="none"
                stroke={i % 3 === 0 ? NARANJA : "#fff"} strokeWidth={10 + random(`${semilla}w${i}`) * 22}
                strokeDasharray={`${largo} ${2 * Math.PI * r}`} strokeLinecap="round"
                transform={`rotate(${giro} ${W / 2} ${H * 0.45})`} opacity={0.75} />
            );
          })}
        </svg>
      </AbsoluteFill>
    );
  }
  if (tipo === "golpe") {
    const rayos = Array.from({ length: 22 }, (_, i) => i);
    return (
      <AbsoluteFill style={{ mixBlendMode: "screen" }}>
        <AbsoluteFill style={{ backgroundColor: "#fff", opacity: f === 5 ? 0.4 : f === 6 ? 0.18 : f === 4 ? 0.1 : 0 }} />
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ opacity: k * 0.85, filter: "blur(3px)" }}>
          {rayos.map((i) => {
            const a = (i / rayos.length) * Math.PI * 2 + random(`${semilla}a${i}`) * 0.2;
            const r0 = 250 + avance * 500;
            const r1 = r0 + 300 + random(`${semilla}b${i}`) * 500;
            const cx = W / 2;
            const cy = H * 0.45;
            return (
              <line key={i} x1={cx + Math.cos(a) * r0} y1={cy + Math.sin(a) * r0}
                x2={cx + Math.cos(a) * r1} y2={cy + Math.sin(a) * r1}
                stroke={i % 4 === 0 ? NARANJA : "#fff"} strokeWidth={6 + random(`${semilla}c${i}`) * 10} strokeLinecap="round" />
            );
          })}
        </svg>
      </AbsoluteFill>
    );
  }
  // barrido: barras de luz que cruzan el cuadro en la direccion del movimiento
  const barras = Array.from({ length: 9 }, (_, i) => i);
  return (
    <AbsoluteFill style={{ mixBlendMode: "screen", opacity: k }}>
      <Desenfoque id={`raf-${semilla}`} x={horizontal ? 40 : 2} y={horizontal ? 2 : 40} />
      <AbsoluteFill style={{ filter: `url(#raf-${semilla})` }}>
        {barras.map((i) => {
          const pos = random(`${semilla}p${i}`) * 100;
          const grosor = 6 + random(`${semilla}g${i}`) * 50;
          const largo = 40 + random(`${semilla}l${i}`) * 70;
          const v = 0.7 + random(`${semilla}v${i}`) * 0.8;
          const x = (-signo * (avance * v * 160 - 60)).toFixed(1);
          const color = i % 3 === 0 ? NARANJA : i % 3 === 1 ? "#fff" : "#ffd9b0";
          const st: React.CSSProperties = horizontal
            ? { left: `${x}%`, top: `${pos}%`, width: `${largo}%`, height: grosor }
            : { top: `${x}%`, left: `${pos}%`, height: `${largo}%`, width: grosor };
          return <div key={i} style={{ position: "absolute", ...st, background: color, borderRadius: grosor, opacity: 0.85 }} />;
        })}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------
// Fondo por capas del poster (C2): textura del poster, fuego, humo, chispas, leon, grano
// ---------------------------------------------------------------------------------------

export const Chispas: React.FC<{ n?: number; semilla: string }> = ({ n = 46, semilla }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ mixBlendMode: "screen" }}>
      {Array.from({ length: n }, (_, i) => {
        const vel = 3 + random(`${semilla}v${i}`) * 7;
        const ciclo = 1920 / vel;
        const fase = random(`${semilla}f${i}`) * ciclo;
        const y = H + 40 - (((f + fase) % ciclo) * vel);
        const x = random(`${semilla}x${i}`) * W + Math.sin((f + fase) / 14 + i) * 30;
        const s = 3 + random(`${semilla}s${i}`) * 6;
        const vida = ((f + fase) % ciclo) / ciclo;
        return (
          <div key={i} style={{
            position: "absolute", left: x, top: y, width: s, height: s, borderRadius: s,
            background: i % 4 === 0 ? "#ffd27a" : FUEGO,
            boxShadow: `0 0 ${s * 3}px ${FUEGO}`,
            opacity: Math.sin(vida * Math.PI) * 0.9,
          }} />
        );
      })}
    </AbsoluteFill>
  );
};

export const FondoPoster: React.FC<{ g: FightNightProps["graficos"]; semilla?: string }> = ({ g, semilla = "fp" }) => {
  const f = useCurrentFrame();
  const parpadeo = 0.82 + 0.18 * Math.sin(f / 5.3) * Math.sin(f / 2.7 + 1);
  const humo = [0, 1, 2, 3, 4];
  return (
    <AbsoluteFill style={{ backgroundColor: "#0a0605", overflow: "hidden" }}>
      {/* La textura del poster (jaula, humo, luz de los lados), estirada y difusa */}
      <Img src={staticFile(g.fondo)} style={{
        position: "absolute", width: "100%", height: "100%", objectFit: "cover",
        filter: "blur(5px) brightness(0.62) saturate(1.1)", transform: `scale(${1.08 + f * 0.0004})`,
      }} />
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(10,6,5,0.65) 0%, rgba(10,6,5,0.1) 35%, rgba(10,6,5,0.25) 60%, rgba(10,6,5,0.0) 100%)" }} />
      {/* Fuego de abajo y de los lados, como en las carteleras */}
      <AbsoluteFill style={{ opacity: parpadeo, background: `radial-gradient(ellipse 90% 45% at 50% 105%, ${FUEGO} 0%, ${NARANJA}aa 28%, ${NARANJA}33 52%, transparent 72%)` }} />
      <AbsoluteFill style={{ opacity: 0.7 * parpadeo, background: `radial-gradient(ellipse 40% 60% at -5% 55%, ${NARANJA}cc 0%, transparent 70%), radial-gradient(ellipse 40% 60% at 105% 40%, ${NARANJA}aa 0%, transparent 70%)` }} />
      {/* El leon del Team Leon, gigante y apenas visible */}
      <Img src={staticFile(g.leon)} style={{
        position: "absolute", width: 1250, left: (W - 1250) / 2, top: 260,
        opacity: 0.07, mixBlendMode: "screen", filter: "grayscale(0.3) blur(1px)", transform: `scale(${1 + f * 0.0006})`,
      }} />
      {/* Humo: manchas grandes y difusas que se arrastran */}
      {humo.map((i) => {
        const x = random(`${semilla}hx${i}`) * W + Math.sin(f / (60 + i * 11) + i) * 120;
        const y = 300 + random(`${semilla}hy${i}`) * 1300 - f * (0.25 + i * 0.05);
        const s = 600 + random(`${semilla}hs${i}`) * 500;
        return <div key={i} style={{
          position: "absolute", left: x - s / 2, top: y - s / 2, width: s, height: s, borderRadius: s,
          background: "radial-gradient(circle, rgba(210,200,190,0.16) 0%, transparent 65%)", filter: "blur(30px)",
        }} />;
      })}
      <Chispas semilla={semilla} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 75% 60% at 50% 45%, transparent 45%, rgba(0,0,0,0.72) 100%)" }} />
    </AbsoluteFill>
  );
};

/** Grano de pelicula: ruido que cambia cada cuadro. */
export const Grano: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ opacity: 0.11, mixBlendMode: "overlay", pointerEvents: "none" }}>
      <svg width={W} height={H}>
        <filter id={`grano-${f % 6}`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={f % 6} />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width={W} height={H} filter={`url(#grano-${f % 6})`} />
      </svg>
    </AbsoluteFill>
  );
};

/** Look de las tomas: contraste de pelea, un poco desaturado, luz naranja abajo, vineta. */
export const Look: React.FC = () => (
  <>
    <AbsoluteFill style={{ background: `linear-gradient(180deg, transparent 55%, ${NARANJA}38 100%)`, mixBlendMode: "soft-light" }} />
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 80% 65% at 50% 40%, transparent 50%, rgba(0,0,0,0.62) 100%)" }} />
  </>
);
export const GRADO = "contrast(1.14) saturate(0.88) brightness(0.97)";

// ---------------------------------------------------------------------------------------
// Rotulos
// ---------------------------------------------------------------------------------------

export const Antetitulo: React.FC<{ texto: string; p: number; tam?: number }> = ({ texto, p, tam = 30 }) => (
  <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 22, opacity: p }}>
    <div style={{ height: 3, width: 90 * p, background: NARANJA }} />
    <div style={{
      fontFamily: "Montserrat", fontWeight: 700, fontSize: tam, letterSpacing: "0.32em",
      color: NARANJA, textTransform: "uppercase", paddingLeft: "0.32em", whiteSpace: "nowrap",
    }}>{texto}</div>
    <div style={{ height: 3, width: 90 * p, background: NARANJA }} />
  </div>
);

/** Nombre a la manera de la cartelera: el nombre chico y espaciado, el apellido grande. */
export const Nombre: React.FC<{ nombre: string; apellido: string; ante: string; f: number; dur: number; y: number; tam?: number }> = ({
  nombre, apellido, ante, f, dur, y, tam = 150,
}) => {
  const entra = interpolate(f, [2, 9], [0, 1], { ...clamp, easing: ENTRA });
  // Los textos no cruzan el corte: se van 2 cuadros antes.
  const sale = interpolate(f, [dur - 6, dur - 2], [1, 0], clamp);
  const golpe = sacudida(f - 5, `n${apellido}`, 14, 8);
  return (
    <div style={{
      position: "absolute", left: 0, right: 0, top: `${y}%`, transform: `translate(${golpe.x}px, calc(-50% + ${golpe.y}px))`,
      display: "flex", flexDirection: "column", alignItems: "center", opacity: sale,
    }}>
      <Antetitulo texto={ante} p={interpolate(f, [0, 8], [0, 1], clamp)} />
      {nombre ? (
        <div style={{
          fontFamily: "Montserrat", fontWeight: 500, fontSize: tam * 0.27, letterSpacing: "0.4em", paddingLeft: "0.4em",
          color: "#fff", textTransform: "uppercase", marginTop: 18, opacity: entra,
          textShadow: "0 2px 18px rgba(0,0,0,0.9)",
        }}>{nombre}</div>
      ) : null}
      {/* padding arriba: las tildes y la Ñ de las mayusculas sobresalen de la caja y la mascara las cortaba */}
      <div style={{ overflow: "hidden", padding: `${tam * 0.22}px 30px 0`, marginTop: (nombre ? 8 : 12) - tam * 0.14 }}>
        <div style={{
          fontFamily: "Fjalla One", fontSize: tam, lineHeight: 1.02, color: "#fff", textTransform: "uppercase",
          letterSpacing: "0.01em", transform: `translateY(${(1 - entra) * 105}%) scale(${1 + (1 - entra) * 0.25})`,
          textShadow: "0 0.04em 0.12em rgba(0,0,0,0.85), 0 0 0.5em rgba(0,0,0,0.5)",
        }}>{apellido}</div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------------------
// Actos
// ---------------------------------------------------------------------------------------

/** Toma de apoyo (pelea estelar): sin rotulo, con zoom alternado. */
export const TomaApoyo: React.FC<{ src: string; x: Toma; dur: number; i: number }> = ({ src, x, dur, i }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const modo = i % 3;
  const z = modo === 0 ? interpolate(f, [0, dur], [1.03, 1.12]) : modo === 1 ? 1.14 : interpolate(f, [0, dur], [1.14, 1.04]);
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ transform: `scale(${z})`, transformOrigin: "50% 40%" }}>
        <OffthreadVideo src={staticFile(src)} trimBefore={Math.round(x.in_s * fps)} playbackRate={x.velocidad ?? 1} muted style={{ width: "100%", height: "100%", objectFit: "cover", filter: GRADO }} />
      </AbsoluteFill>
      <Look />
      <Grano />
    </AbsoluteFill>
  );
};

const Titulo: React.FC<{ g: FightNightProps["graficos"]; dur: number }> = ({ g, dur }) => {
  const f = useCurrentFrame();
  const cae = interpolate(f, [0, 5], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
  const esc = f < 5 ? 2.4 - 1.4 * cae : 1 + (f - 5) * 0.0018;
  const sac = sacudida(f - 5, "titulo", 26, 12);
  const fecha = interpolate(f, [14, 22], [0, 1], { ...clamp, easing: ENTRA });
  const brillo = interpolate(f, [20, 40], [-40, 140], clamp);
  return (
    <AbsoluteFill style={{ transform: `translate(${sac.x}px, ${sac.y}px) rotate(${sac.r}deg)` }}>
      <FondoPoster g={g} semilla="titulo" />
      <Desenfoque id="titulo-cae" x={(1 - cae) * 40} y={(1 - cae) * 40} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 560, display: "flex", justifyContent: "center" }}>
        <div style={{ position: "relative", width: 980, transform: `scale(${esc})`, opacity: interpolate(f, [0, 3], [0, 1], clamp), filter: f < 5 ? "url(#titulo-cae)" : undefined }}>
          <Img src={staticFile(g.logo)} style={{ width: "100%", filter: "drop-shadow(0 20px 40px rgba(0,0,0,0.8))" }} />
          {/* barrido de luz sobre el metal */}
          <div style={{
            position: "absolute", inset: 0, mixBlendMode: "overlay",
            background: `linear-gradient(105deg, transparent ${brillo - 12}%, rgba(255,255,255,0.9) ${brillo}%, transparent ${brillo + 12}%)`,
            WebkitMaskImage: `url(${staticFile(g.logo)})`, WebkitMaskSize: "100% 100%", maskImage: `url(${staticFile(g.logo)})`, maskSize: "100% 100%",
          }} />
        </div>
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 1300, display: "flex", justifyContent: "center", opacity: fecha, transform: `translateY(${(1 - fecha) * 60}px)` }}>
        <Img src={staticFile(g.fecha)} style={{ width: 560, filter: "drop-shadow(0 10px 24px rgba(0,0,0,0.85))" }} />
      </div>
      <Grano />
    </AbsoluteFill>
  );
};

const RecapPlano: React.FC<{ p: FightNightProps; c: RecapClip; dur: number; i: number }> = ({ p, c, dur, i }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  // Zoom alternado (manual 4e): empuja, punch-in fijo, abre.
  const modo = i % 3;
  const z = modo === 0
    ? interpolate(f, [0, dur], [1.04, 1.13])
    : modo === 1 ? 1.16 : interpolate(f, [0, dur], [1.16, 1.05]);
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ transform: `scale(${z})`, transformOrigin: "50% 26%" }}>
        <OffthreadVideo src={staticFile(c.video ?? p.video_peleadores)} trimBefore={Math.round(c.in_s * fps)} muted style={{ width: "100%", height: "100%", filter: GRADO }} />
      </AbsoluteFill>
      <Look />
      <AbsoluteFill style={{ background: "linear-gradient(180deg, transparent 52%, rgba(0,0,0,0.55) 78%, rgba(0,0,0,0.2) 100%)" }} />
      <Nombre nombre={c.nombre} apellido={c.apellido} ante={c.equipo} f={f} dur={dur} y={68} tam={132} />
    </AbsoluteFill>
  );
};

const CaraTitulo: React.FC<{ g: FightNightProps["graficos"]; dur: number }> = ({ g, dur }) => {
  const f = useCurrentFrame();
  const a = interpolate(f, [0, 5], [0, 1], { ...clamp, easing: ENTRA });
  const b = interpolate(f, [6, 11], [0, 1], { ...clamp, easing: ENTRA });
  const sac = sacudida(f - 5, "cara", 22, 10);
  const sac2 = sacudida(f - 11, "cara2", 16, 8);
  return (
    <AbsoluteFill style={{ transform: `translate(${sac.x + sac2.x}px, ${sac.y + sac2.y}px)` }}>
      <FondoPoster g={g} semilla="caraT" />
      <div style={{ position: "absolute", left: 0, right: 0, top: "38%", transform: "translateY(-50%)", textAlign: "center" }}>
        <div style={{
          fontFamily: "Fjalla One", fontSize: 330, lineHeight: 0.92, color: "#fff",
          transform: `translateX(${(1 - a) * -120}%) skewX(${(1 - a) * -20}deg)`,
          textShadow: "0 0.05em 0.2em rgba(0,0,0,0.8)",
        }}>CARA</div>
        <div style={{
          fontFamily: "Fjalla One", fontSize: 330, lineHeight: 0.92, color: NARANJA,
          transform: `translateX(${(1 - b) * 120}%) skewX(${(1 - b) * 20}deg)`,
          textShadow: "0 0.05em 0.2em rgba(0,0,0,0.8)",
        }}>A CARA</div>
        <div style={{ marginTop: 40, opacity: interpolate(f, [14, 22, dur - 4, dur], [0, 1, 1, 0], clamp) }}>
          <Antetitulo texto="12 de diciembre" p={interpolate(f, [14, 24], [0, 1], clamp)} tam={34} />
        </div>
      </div>
      <Grano />
    </AbsoluteFill>
  );
};

/** Un peleador del cara a cara. Vive CRUCE cuadros antes y despues de su turno: ahi se funde. */
const Contrincante: React.FC<{ p: FightNightProps; pe: Peleador; turno: number; i: number; ultimo: boolean; primero: boolean }> = ({
  p, pe, turno, i, ultimo, primero,
}) => {
  const f = useCurrentFrame() - CRUCE; // 0 = empieza su turno
  const { fps } = useVideoConfig();
  const necesita = (turno + 2 * CRUCE) / fps;
  const fin = pe.fin_toma_s ?? finDeToma(pe.in_s);
  const recorte = p.cara_a_cara.usar_recortes === false ? undefined : pe.recorte;
  // Con material a 59,94 la camara lenta usa cuadros reales: la toma se estira hasta llenar el turno.
  const velocidad = Math.min(1, Math.max(0.35, (fin - pe.in_s - 0.06) / necesita));
  const aparece = primero ? 1 : interpolate(f, [-CRUCE, CRUCE], [0, 1], { ...clamp, easing: Easing.inOut(Easing.quad) });
  const desaparece = ultimo ? 1 : interpolate(f, [turno - CRUCE, turno + CRUCE], [1, 0], { ...clamp, easing: Easing.inOut(Easing.quad) });
  const lado = i % 2 === 0 ? 1 : -1;
  const x = interpolate(f, [-CRUCE, CRUCE * 2], [lado * 9, 0], { ...clamp, easing: ENTRA }) + interpolate(f, [turno - CRUCE, turno + CRUCE], [0, -lado * 7], clamp);
  const z = interpolate(f, [-CRUCE, turno + CRUCE], [1.02, 1.1]);
  const destello = interpolate(f, [-CRUCE, 0, CRUCE], [2.2, 1.6, 1], clamp);
  const humo = interpolate(f, [turno - CRUCE, turno + CRUCE], [0, 14], clamp);
  const video = (
    <OffthreadVideo
      src={staticFile(recorte ?? pe.video ?? p.video_cara_a_cara)}
      // El recorte ya empieza en in_s (herramientas/recortar-personas.py)
      trimBefore={recorte ? 0 : Math.round(pe.in_s * fps)}
      playbackRate={velocidad}
      muted
      transparent={Boolean(recorte)}
      style={{ width: "100%", height: "100%", filter: GRADO }}
    />
  );
  return (
    <AbsoluteFill style={{ opacity: aparece * desaparece }}>
      <AbsoluteFill style={{
        transform: `translateX(${x}%) scale(${z})`, transformOrigin: "50% 40%",
        filter: `brightness(${destello}) blur(${humo}px)`,
      }}>
        {recorte ? (
          <AbsoluteFill style={{ filter: `drop-shadow(0 0 40px ${NARANJA}66)` }}>{video}</AbsoluteFill>
        ) : (
          // Sin recorte todavia: la toma en un panel inclinado como las tarjetas de la cartelera.
          <AbsoluteFill>
            <div style={{
              position: "absolute", inset: 0,
              clipPath: "polygon(9% 5%, 93% 2.5%, 89% 80%, 6% 82.5%)",
              boxShadow: `inset 0 0 0 6px ${NARANJA}`,
            }}>{video}</div>
            <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
              <polygon points={`${0.09 * W},${0.05 * H} ${0.93 * W},${0.025 * H} ${0.89 * W},${0.8 * H} ${0.06 * W},${0.825 * H}`}
                fill="none" stroke={NARANJA} strokeWidth={7} style={{ filter: `drop-shadow(0 0 18px ${FUEGO})` }} />
            </svg>
          </AbsoluteFill>
        )}
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "linear-gradient(180deg, transparent 50%, rgba(10,6,5,0.75) 74%, rgba(10,6,5,0.35) 100%)" }} />
      <Sequence from={CRUCE} durationInFrames={turno} layout="none">
        <NombreCara pe={pe} dur={turno} />
      </Sequence>
    </AbsoluteFill>
  );
};

const NombreCara: React.FC<{ pe: Peleador; dur: number }> = ({ pe, dur }) => {
  const f = useCurrentFrame();
  return <Nombre nombre={pe.nombre} apellido={pe.apellido} ante={pe.modalidad} f={f} dur={dur} y={70} tam={170} />;
};

/** Camara sobre un poster: centro (px del poster) y zoom (1 = el poster a lo ancho). */
export const Camara: React.FC<{ src: string; ancho: number; cx: number; cy: number; zoom: number; blurX?: number; blurY?: number; id: string; extra?: string }> = ({
  src, ancho, cx, cy, zoom, blurX = 0, blurY = 0, id, extra = "",
}) => {
  const s = (W / ancho) * zoom;
  const tx = W / 2 - cx * s;
  const ty = H / 2 - cy * s;
  const filtro = blurX > 0.5 || blurY > 0.5;
  return (
    <AbsoluteFill style={{ overflow: "hidden", backgroundColor: "#000" }}>
      {filtro ? <Desenfoque id={id} x={blurX} y={blurY} /> : null}
      <Img src={staticFile(src)} style={{
        position: "absolute", left: 0, top: 0, width: ancho, transformOrigin: "0 0",
        transform: `translate(${tx}px, ${ty}px) scale(${s})`,
        filter: `${filtro ? `url(#${id}) ` : ""}${extra}` || undefined,
      }} />
    </AbsoluteFill>
  );
};

export const EstelarTitulo: React.FC<{ g: FightNightProps["graficos"] }> = ({ g }) => {
  const f = useCurrentFrame();
  const a = interpolate(f, [0, 6], [0, 1], { ...clamp, easing: ENTRA });
  const sac = sacudida(f - 6, "estelar", 24, 12);
  return (
    <AbsoluteFill style={{ transform: `translate(${sac.x}px, ${sac.y}px)` }}>
      <Camara src={g.cartel_estelar} ancho={2700} cx={1350} cy={2400} zoom={1.05 + f * 0.002} id="est-fondo" extra="blur(14px) brightness(0.35)" />
      <Chispas semilla="est" />
      <div style={{ position: "absolute", left: 0, right: 0, top: "40%", transform: `translateY(-50%) scale(${1 + (1 - a) * 0.8})`, textAlign: "center", opacity: a }}>
        <Antetitulo texto="Team León Fight Night" p={interpolate(f, [8, 18], [0, 1], clamp)} tam={30} />
        <div style={{ fontFamily: "Fjalla One", fontSize: 300, lineHeight: 0.95, color: "#fff", marginTop: 20, textShadow: "0 0.05em 0.2em rgba(0,0,0,0.8)" }}>PELEA</div>
        <div style={{ fontFamily: "Fjalla One", fontSize: 260, lineHeight: 0.95, color: NARANJA, textShadow: "0 0.05em 0.2em rgba(0,0,0,0.8)" }}>ESTELAR</div>
      </div>
      <Grano />
    </AbsoluteFill>
  );
};

/** El poster de la pelea estelar: de las caras de Galviz y El Gallo baja a sus nombres. */
const EstelarCartel: React.FC<{ g: FightNightProps["graficos"]; dur: number }> = ({ g, dur }) => {
  const f = useCurrentFrame();
  const e = Easing.inOut(Easing.sin)(Math.min(1, f / Math.max(1, dur - 1)));
  const cam = { cx: 1350, cy: 1750 + e * 1350, zoom: 1.25 + e * 0.2 };
  const entrada = interpolate(f, [0, 6], [1, 0], clamp);
  const brillo = interpolate(f, [dur * 0.55, dur * 0.85], [-30, 130], clamp);
  return (
    <AbsoluteFill>
      <Camara src={g.cartel_estelar} ancho={2700} cx={cam.cx} cy={cam.cy} zoom={cam.zoom * (1 + entrada * 0.3)}
        blurY={entrada * 30} blurX={entrada * 30} id="est-cartel" />
      <AbsoluteFill style={{ mixBlendMode: "overlay", background: `linear-gradient(110deg, transparent ${brillo - 10}%, rgba(255,255,255,0.5) ${brillo}%, transparent ${brillo + 10}%)` }} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 80% 65% at 50% 45%, transparent 55%, rgba(0,0,0,0.6) 100%)" }} />
      <Chispas semilla="est2" n={30} />
      <Grano />
    </AbsoluteFill>
  );
};

/** Cartelera en cortes secos al pulso: una tarjeta por golpe, con punch-in, sacudida y destello. */
const CarteleraCortes: React.FC<{ g: FightNightProps["graficos"]; titulo: number; corte: number }> = ({ g, titulo, corte }) => {
  const f = useCurrentFrame();
  if (f < titulo) {
    const [cx, cy, z] = PARADAS_CARTELERA[0];
    const e = Easing.in(Easing.cubic)(f / titulo);
    return (
      <AbsoluteFill>
        <Camara src={g.cartelera} ancho={2700} cx={cx} cy={cy + e * 300} zoom={z * (0.92 + e * 0.5)} blurY={e * e * 60} id="cart-t" />
        <AbsoluteFill style={{ background: "radial-gradient(ellipse 80% 65% at 50% 45%, transparent 55%, rgba(0,0,0,0.6) 100%)" }} />
        <Chispas semilla="cartT" n={30} />
        <Grano />
      </AbsoluteFill>
    );
  }
  const tarjetas = TARJETAS();
  const i = Math.min(tarjetas.length - 1, Math.floor((f - titulo) / corte));
  const local = f - titulo - i * corte;
  const [cx, cy, z] = tarjetas[i];
  const golpe = Easing.out(Easing.cubic)(Math.min(1, local / 5));
  const sac = sacudida(local, `cc${i}`, 18, 7);
  const lado = i % 2 === 0 ? 1 : -1;
  return (
    <AbsoluteFill style={{ transform: `translate(${sac.x}px, ${sac.y}px) rotate(${sac.r + (1 - golpe) * 2.5 * lado}deg)` }}>
      <Camara src={g.cartelera} ancho={2700} cx={cx} cy={cy} zoom={z * (1.22 - 0.22 * golpe) * (1 + local * 0.004)}
        id={`cc-${i}`} extra={local === 0 ? "grayscale(1) contrast(1.5)" : undefined} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 85% 70% at 50% 45%, transparent 60%, rgba(0,0,0,0.55) 100%)" }} />
      <AbsoluteFill style={{ backgroundColor: "#fff", opacity: local === 0 ? 0.35 : local === 1 ? 0.12 : 0 }} />
      <Grano />
    </AbsoluteFill>
  );
};

const Cartelera: React.FC<{ g: FightNightProps["graficos"]; parada: number }> = ({ g, parada }) => {
  const f = useCurrentFrame();
  const i = Math.min(PARADAS_CARTELERA.length - 1, Math.floor(f / parada));
  const local = f - i * parada;
  const mov = 5; // cuadros del viaje a la parada siguiente (al final de cada parada)
  const a = PARADAS_CARTELERA[i];
  const b = PARADAS_CARTELERA[Math.min(PARADAS_CARTELERA.length - 1, i + 1)];
  const t = i < PARADAS_CARTELERA.length - 1 ? interpolate(local, [parada - mov, parada], [0, 1], clamp) : 0;
  const e = Easing.inOut(Easing.cubic)(t);
  const cx = a[0] + (b[0] - a[0]) * e;
  const cy = a[1] + (b[1] - a[1]) * e;
  const zoom = a[2] + (b[2] - a[2]) * e;
  // desenfoque de movimiento proporcional a la velocidad del viaje
  const v = Math.sin(Math.PI * t);
  const s = (W / 2700) * zoom;
  const bx = Math.abs(b[0] - a[0]) * s * 0.035 * v;
  const by = Math.abs(b[1] - a[1]) * s * 0.035 * v;
  // cada llegada a una tarjeta es un golpecito
  const sac = sacudida(local, `cart${i}`, 10, 6);
  return (
    <AbsoluteFill style={{ transform: `translate(${sac.x}px, ${sac.y}px)` }}>
      <Camara src={g.cartelera} ancho={2700} cx={cx} cy={cy} zoom={zoom * (1 + 0.015 * (local / parada))} blurX={bx} blurY={by} id={`cart-${i}`} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 80% 65% at 50% 45%, transparent 55%, rgba(0,0,0,0.55) 100%)" }} />
      <Grano />
    </AbsoluteFill>
  );
};

const Cierre: React.FC<{ g: FightNightProps["graficos"]; dur: number }> = ({ g, dur }) => {
  const f = useCurrentFrame();
  // Empieza pegado al logo y abre hasta el poster entero, con la franja de boleteria
  // dentro de la zona segura (T2): el poster a 0,8 y arriba.
  const t = interpolate(f, [4, 34], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const zoomFinal = 0.8;
  const zoom = 2.0 + (zoomFinal - 2.0) * t + (t >= 1 ? (f - 34) * 0.0006 : 0);
  // centro: del logo (1370, 2850) al centro del poster corrido para que quede arriba
  const cyFinal = 2400 + (H / 2 - (0.03 * H + (2400 * (W / 2700) * zoomFinal))) / ((W / 2700) * zoomFinal);
  const cx = 1370 + (1350 - 1370) * t;
  const cy = 2850 + (cyFinal - 2850) * t;
  const sac = sacudida(f, "cierre", 26, 12);
  const v = Math.sin(Math.PI * t);
  const brillo = interpolate(f, [48, 78], [-30, 130], clamp);
  return (
    <AbsoluteFill style={{ transform: `translate(${sac.x}px, ${sac.y}px)` }}>
      <Camara src={g.cartel_principal} ancho={2700} cx={1350} cy={2400} zoom={1.15} id="cierre-fondo" extra="blur(22px) brightness(0.4)" />
      <Camara src={g.cartel_principal} ancho={2700} cx={cx} cy={cy} zoom={zoom} blurX={v * 6} blurY={v * 26} id="cierre" />
      <AbsoluteFill style={{
        mixBlendMode: "overlay", pointerEvents: "none",
        background: `linear-gradient(110deg, transparent ${brillo - 10}%, rgba(255,255,255,0.55) ${brillo}%, transparent ${brillo + 10}%)`,
      }} />
      <Chispas semilla="cierre" n={34} />
      <AbsoluteFill style={{ backgroundColor: "#fff", opacity: interpolate(f, [0, 1, 6], [0.55, 0.4, 0], clamp) }} />
      <Grano />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------
// La pieza
// ---------------------------------------------------------------------------------------

/** Las paginas de subtitulos del cara a cara, en ms de la linea de tiempo. La voz de cada uno
 *  empieza 6 cuadros despues de su turno (ver `voces`). */
const paginasCara = (plan: ReturnType<typeof planFightNight>, p: FightNightProps): Pagina[] => {
  const paginas: Pagina[] = [];
  plan.cara.forEach((r) => {
    const subs = r.pe.subtitulos ?? [];
    const cero = ((r.desde + 6) / plan.fps) * 1000 - r.pe.voz[0] * 1000;
    const ms = (t: number) => cero + t * 1000;
    const finTurno = ((r.desde + r.dur - 2) / plan.fps) * 1000;
    subs.forEach((sub, k) => {
      const lineas: Pieza[][] = [];
      let n = 0;
      let serif = false;
      for (const linea of sub.texto.split(" / ")) {
        const piezas: Pieza[] = [];
        for (const tok of linea.split(" ").filter(Boolean)) {
          const abre = tok.startsWith("*");
          if (abre) serif = true;
          const texto = tok.replace(/\*/g, "");
          if (n >= sub.t.length) throw new Error(`Subtitulo de ${r.pe.apellido}: "${sub.texto}" tiene mas palabras que tiempos`);
          piezas.push({ texto, tipo: serif ? "serif" : "sans", ms: ms(sub.t[n++]) });
          if (tok.endsWith("*") && (tok.length > 1 || !abre)) serif = false;
        }
        lineas.push(piezas);
      }
      if (n !== sub.t.length) throw new Error(`Subtitulo de ${r.pe.apellido}: "${sub.texto}" tiene ${n} palabras y ${sub.t.length} tiempos`);
      const siguiente = subs[k + 1];
      const hasta = siguiente ? ms(siguiente.t[0]) - 30 : Math.min(ms(r.pe.voz[1]) + 450, finTurno);
      paginas.push({ desde: ms(sub.t[0]) - 60, hasta, lineas });
    });
  });
  return paginas;
};

export const TeamLeonFightNight: React.FC<FightNightProps> = (p) => {
  useFuentes();
  const plan = planFightNight(p);
  const { F, fps } = plan;
  const g = p.graficos;
  const fx = (n: string) => staticFile(`${p.efectos}/${n}.wav`);

  // Cortes con transicion: [cuadro del corte, tipo, direccion]
  const cortes: [number, Transicion, Dir][] = [];
  plan.apertura.slice(1).forEach((r) => cortes.push([r.desde, r.x.transicion ?? "barrido", r.x.desde ?? "der"]));
  if (plan.apertura.length) cortes.push([plan.titulo.desde, "golpe", "der"]);
  plan.recap.forEach((r) => cortes.push([r.desde, r.c.transicion ?? "barrido", r.c.desde ?? "der"]));
  cortes.push([plan.caraTitulo.desde, "giro", "der"]);
  cortes.push([plan.cara[0].desde, "barrido", "der"]);
  if (p.estelar) {
    cortes.push([plan.estelar.desde, "golpe", "der"]);
    plan.estTomas.forEach((r) => cortes.push([r.desde, r.x.transicion ?? "barrido", r.x.desde ?? "der"]));
    cortes.push([plan.estCartel.desde, p.estelar.cartel ?? "golpe", "der"]);
  }
  cortes.push([plan.cartelera.desde, "golpe", "der"]);
  cortes.push([plan.cierre.desde, "golpe", "der"]);
  const tipoEn = (cuadro: number) => {
    const c = cortes.find((x) => x[0] === cuadro);
    return c ? { tipo: c[1], dir: c[2] } : undefined;
  };

  // Ventanas de voz: la musica baja debajo de cada una
  const voces: { desde: number; src_in: number; src_out: number; archivo: string }[] = [];
  plan.recap.forEach((r) => voces.push({ desde: r.desde, src_in: r.c.in_s, src_out: r.c.voz_hasta_s ?? r.c.out_s, archivo: r.c.voz ?? p.voz }));
  plan.cara.forEach((r) => voces.push({ desde: r.desde + 6, src_in: r.pe.voz[0], src_out: r.pe.voz[1], archivo: r.pe.voz_archivo ?? p.voz }));
  const enVoz = (fr: number) =>
    voces.some((v) => fr >= v.desde - 4 && fr <= v.desde + F(v.src_out - v.src_in) + 4);
  const salto = p.musica.salto_desde_s != null ? plan.cartelera.desde : null;
  const volMusica = (fr: number) => {
    const alto = p.musica.volumen ?? 0.5;
    const bajo = p.musica.volumen_bajo_voz ?? 0.2;
    // rampa de 6 cuadros: se mira alrededor
    let n = 0;
    for (let d = -3; d <= 3; d++) n += enVoz(fr + d) ? 1 : 0;
    const v = alto + (bajo - alto) * (n / 7);
    const fin = interpolate(fr, [plan.total - F(1.4), plan.total - 1], [1, 0], clamp);
    return v * fin;
  };

  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      {/* ---- imagen ---- */}
      {plan.apertura.map((r, i) => {
        const siguiente = i + 1 < plan.apertura.length ? plan.apertura[i + 1].desde : plan.titulo.desde;
        return (
          <Sequence key={`a${i}`} from={r.desde} durationInFrames={r.dur}>
            <Plano dur={r.dur} id={`apertura${i}`} entra={i > 0 ? tipoEn(r.desde) : undefined} sale={tipoEn(siguiente)}>
              <TomaApoyo src={p.video_estelar ?? ""} x={r.x} dur={r.dur} i={i} />
            </Plano>
          </Sequence>
        );
      })}
      <Sequence from={plan.titulo.desde} durationInFrames={plan.titulo.dur}>
        <Plano dur={plan.titulo.dur} id="titulo" sale={tipoEn(plan.recap[0].desde)}>
          <Titulo g={g} dur={plan.titulo.dur} />
        </Plano>
      </Sequence>
      {plan.recap.map((r, i) => {
        const siguiente = i + 1 < plan.recap.length ? plan.recap[i + 1].desde : plan.caraTitulo.desde;
        return (
          <Sequence key={`r${i}`} from={r.desde} durationInFrames={r.dur}>
            <Plano dur={r.dur} id={`recap${i}`} entra={tipoEn(r.desde)} sale={tipoEn(siguiente)}>
              <RecapPlano p={p} c={r.c} dur={r.dur} i={i} />
            </Plano>
          </Sequence>
        );
      })}
      <Sequence from={plan.caraTitulo.desde} durationInFrames={plan.caraTitulo.dur}>
        <Plano dur={plan.caraTitulo.dur} id="caraT" entra={tipoEn(plan.caraTitulo.desde)} sale={tipoEn(plan.cara[0].desde)}>
          <CaraTitulo g={g} dur={plan.caraTitulo.dur} />
        </Plano>
      </Sequence>
      {/* Cara a cara: un solo fondo y los peleadores fundiendose encima */}
      <Sequence from={plan.cara[0].desde} durationInFrames={plan.estelar.desde - plan.cara[0].desde}>
        <Plano dur={plan.estelar.desde - plan.cara[0].desde} id="cara" entra={tipoEn(plan.cara[0].desde)} sale={tipoEn(plan.estelar.desde)}>
          <FondoPoster g={g} semilla="cara" />
          {plan.cara.map((r, i) => {
            const primero = i === 0;
            const ultimo = i === plan.cara.length - 1;
            const desde = r.desde - plan.cara[0].desde - CRUCE;
            return (
              <Sequence key={`c${i}`} from={desde} durationInFrames={r.dur + 2 * CRUCE}>
                <Contrincante p={p} pe={r.pe} turno={r.dur} i={i} primero={primero} ultimo={ultimo} />
              </Sequence>
            );
          })}
          <Grano />
        </Plano>
      </Sequence>
      {p.estelar ? (
        <>
      <Sequence from={plan.estTitulo.desde} durationInFrames={plan.estTitulo.dur}>
        <Plano dur={plan.estTitulo.dur} id="estT" entra={tipoEn(plan.estTitulo.desde)} sale={tipoEn(plan.estTomas[0]?.desde ?? plan.estCartel.desde)}>
          <EstelarTitulo g={g} />
        </Plano>
      </Sequence>
      {plan.estTomas.map((r, i) => {
        const siguiente = i + 1 < plan.estTomas.length ? plan.estTomas[i + 1].desde : plan.estCartel.desde;
        return (
          <Sequence key={`e${i}`} from={r.desde} durationInFrames={r.dur}>
            <Plano dur={r.dur} id={`est${i}`} entra={tipoEn(r.desde)} sale={tipoEn(siguiente)}>
              <TomaApoyo src={p.video_estelar ?? ""} x={r.x} dur={r.dur} i={i + 1} />
            </Plano>
          </Sequence>
        );
      })}
      <Sequence from={plan.estCartel.desde} durationInFrames={plan.estCartel.dur}>
        <Plano dur={plan.estCartel.dur} id="estC" entra={tipoEn(plan.estCartel.desde)} sale={tipoEn(plan.cartelera.desde)}>
          <EstelarCartel g={g} dur={plan.estCartel.dur} />
        </Plano>
      </Sequence>
        </>
      ) : null}
      <Sequence from={plan.cartelera.desde} durationInFrames={plan.cartelera.dur}>
        <Plano dur={plan.cartelera.dur} id="cartelera" entra={tipoEn(plan.cartelera.desde)} sale={tipoEn(plan.cierre.desde)}>
          {p.cartelera_cortes ? (
            <CarteleraCortes g={g} titulo={plan.cartelera.titulo} corte={plan.cartelera.corte} />
          ) : (
            <Cartelera g={g} parada={plan.cartelera.parada} />
          )}
        </Plano>
      </Sequence>
      <Sequence from={plan.cierre.desde} durationInFrames={plan.cierre.dur}>
        <Plano dur={plan.cierre.dur} id="cierre" entra={tipoEn(plan.cierre.desde)}>
          <Cierre g={g} dur={plan.cierre.dur} />
        </Plano>
      </Sequence>

      {/* Subtitulos del cara a cara (perfil team-leon: el del video de la academia) */}
      <SubtitulosEditorial paginas={paginasCara(plan, p)} marca="team-leon" cursivaOro sombra pos={{ y: p.cara_a_cara.subtitulos_y ?? 15 }} />

      {/* Lo que pasa por encima de cada corte */}
      {cortes.map(([c, tipo, dir], i) => (
        <Sequence key={`raf${i}`} from={c - 5} durationInFrames={10}>
          <Rafaga tipo={tipo} dir={dir} semilla={`raf${i}`} />
        </Sequence>
      ))}

      {/* ---- sonido ---- */}
      {p.sin_musica ? null : salto == null ? (
        <Audio src={staticFile(p.musica.archivo)} trimBefore={Math.round(p.musica.desde_s * fps)} volume={volMusica} />
      ) : (
        <>
          <Sequence durationInFrames={salto + 1}>
            <Audio src={staticFile(p.musica.archivo)} trimBefore={Math.round(p.musica.desde_s * fps)}
              volume={(fr) => volMusica(fr) * interpolate(fr, [salto - 2, salto], [1, 0], clamp)} />
          </Sequence>
          <Sequence from={salto} durationInFrames={plan.total - salto}>
            <Audio src={staticFile(p.musica.archivo)} trimBefore={Math.round((p.musica.salto_desde_s ?? 0) * fps)}
              volume={(fr) => volMusica(fr + salto) * interpolate(fr, [0, 2], [0, 1], clamp)} />
          </Sequence>
        </>
      )}
      {voces.map((v, i) => (
        <Sequence key={`v${i}`} from={v.desde} durationInFrames={F(v.src_out - v.src_in) + 2}>
          <Audio src={staticFile(v.archivo)} trimBefore={Math.round(v.src_in * fps)} trimAfter={Math.round(v.src_out * fps)}
            volume={(fr) => interpolate(fr, [0, 2, F(v.src_out - v.src_in) - 3, F(v.src_out - v.src_in)], [0, 1, 1, 0], clamp)} />
        </Sequence>
      ))}
      {/* Efectos de pelea (S2: bajos, ~0,3-0,45) */}
      {cortes.map(([c, tipo], i) => (
        <React.Fragment key={`sfx${i}`}>
          <Sequence from={Math.max(0, c - 8)} durationInFrames={F(0.6)}>
            <Audio src={fx(tipo === "barrido" ? "barrido" : "barrido-corto")} volume={0.32} />
          </Sequence>
          {tipo === "golpe" ? (
            <Sequence from={c} durationInFrames={F(1.4)}>
              <Audio src={fx("impacto")} volume={0.4} />
            </Sequence>
          ) : null}
        </React.Fragment>
      ))}
      <Sequence from={plan.titulo.desde + 4} durationInFrames={F(2.5)}>
        <Audio src={fx("boom")} volume={0.42} />
      </Sequence>
      <Sequence from={plan.caraTitulo.desde + 3} durationInFrames={F(3)}>
        <Audio src={fx("campana")} volume={0.36} />
      </Sequence>
      <Sequence from={plan.caraTitulo.desde + 11} durationInFrames={F(0.4)}>
        <Audio src={fx("golpe")} volume={0.38} />
      </Sequence>
      {plan.cara.map((r, i) => (
        <React.Fragment key={`cfx${i}`}>
          {i > 0 ? (
            <Sequence from={r.desde - 7} durationInFrames={F(0.6)}>
              <Audio src={fx("barrido")} volume={0.26} />
            </Sequence>
          ) : null}
          <Sequence from={r.desde + 5} durationInFrames={F(0.4)}>
            <Audio src={fx("golpe")} volume={0.34} />
          </Sequence>
        </React.Fragment>
      ))}
      {p.estelar ? (
        <Sequence from={plan.estelar.desde + 6} durationInFrames={F(2.5)}>
          <Audio src={fx("boom")} volume={0.45} />
        </Sequence>
      ) : null}
      <Sequence from={plan.cartelera.desde + plan.cartelera.titulo - F(2.2)} durationInFrames={F(2.2)}>
        <Audio src={fx("subida")} volume={p.cartelera_cortes ? 0.24 : 0.3} />
      </Sequence>
      {p.cartelera_cortes ? (
        <>
          <Sequence from={plan.cartelera.desde + plan.cartelera.titulo} durationInFrames={F(2.5)}>
            <Audio src={fx("boom")} volume={0.4} />
          </Sequence>
          {TARJETAS().map((_, i) => (
            <Sequence key={`ccfx${i}`} from={plan.cartelera.desde + plan.cartelera.titulo + i * plan.cartelera.corte} durationInFrames={F(0.5)}>
              <Audio src={fx(i % 2 === 0 ? "golpe" : "barrido-corto")} volume={i % 2 === 0 ? 0.3 : 0.24} />
            </Sequence>
          ))}
        </>
      ) : null}
      {(p.cartelera_cortes ? [] : PARADAS_CARTELERA.slice(1)).map((_, i) => (
        <Sequence key={`pfx${i}`} from={plan.cartelera.desde + (i + 1) * plan.cartelera.parada - 6} durationInFrames={F(0.4)}>
          <Audio src={fx("barrido-corto")} volume={0.22} />
        </Sequence>
      ))}
      <Sequence from={plan.cierre.desde} durationInFrames={F(2.5)}>
        <Audio src={fx("boom")} volume={0.45} />
      </Sequence>
    </AbsoluteFill>
  );
};
