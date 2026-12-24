import React, { useEffect, useMemo, useState } from "react";
import {
  AbsoluteFill,
  cancelRender,
  continueRender,
  delayRender,
  Easing,
  interpolate,
  OffthreadVideo,
  random,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import unbounded from "./fuentes/unbounded.ttf";
import LOGO from "./khronox-logo.json";
import FRASES from "./khronox-frases.json";
import { Gancho } from "./KhronoxGancho";

/**
 * Khronox Times — Video 01 Navidad (khronox-video-01-navidad). Pedido de Mauricio (2026-12-23):
 * motion de navidad con la linea grafica de Khronox (distinto a lo hecho antes), subtitulos bold
 * con tamanos distintos y palabras clave en color con resplandor, y cortina final con el logo.
 *
 * Fuente: export de AE de Mauricio (1080x1920, 59,94, voz + musica mezcladas). Tomas: el frente
 * al arbol 0-8,04 | ella con el Papa Noel 8,04-19,02 | el en el centro comercial 19,02-24,61 |
 * los dos en el trono 24,61-33,38 | negro 33,38-37,54 (el hueco de la cortina, con musica).
 *
 * Identidad (manual del cliente, PDF de Corel 2021): azul #0C0CF5 (medido del PDF), negro, blanco.
 * Logo a vectores con motion/logo.py (khronox-logo.json): 7 piezas de letras + 7 del simbolo
 * (cronometro-infinito). Lema «extreme time chronometrics» a curvas (Helvetica Neue del PDF).
 * Subtitulos: Unbounded (OFL), ancha y redonda como KHRONOX: base Bold, ^mediana^ Black blanca,
 * *grande* Black azul con resplandor. Frases en motion/frases.py.
 *
 * Concepto (nuevo, «navidad cronometrada»): esferas de navidad que son cronometros (la esfera con
 * la corona del reloj es el simbolo de la marca), digitos de siete segmentos de tablero de
 * carrera, luces de arranque que son luces de navidad, carriles de pista, rafagas hechas con las
 * marcas de un dial y una cortina con barrido de foto finish.
 */

export const FPS_KX = 59.94;
/** Gancho de deportes extremos (pedido de Mauricio, 2026-12-23) antes del video de AE. */
export const GANCHO_S = 4.42;
const FIN_CUERPO = 37.5375; // el export de AE, con el hueco de la cortina
export const DURACION_KX_S = GANCHO_S + FIN_CUERPO;
const VIDEO = "material/Video 01 Navidad.mp4";

const AZUL = "#0C0CF5";
const AZUL_LUZ = "#5A64FF";
const AZUL_CLARO = "#B9BEFF";
const W = 1080;
const H = 1920;

type Pieza = { t: string; k: "b" | "m" | "g"; ms: number };
type Pagina = { desde: number; hasta: number; y: number; lineas: Pieza[][] };
const PAGINAS = FRASES as Pagina[];

const ip = (t: number, a: [number, number], b: [number, number], e: (x: number) => number = Easing.linear) =>
  interpolate(t, a, b, { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: e });
const salida = Easing.out(Easing.cubic);
const entrada = Easing.in(Easing.cubic);
/** Sube en `[a, a+d]` y baja en `[b-d2, b]`: 0..1 */
const ventana = (t: number, a: number, b: number, d = 0.25, d2 = 0.2) =>
  Math.min(ip(t, [a, a + d], [0, 1], salida), ip(t, [b - d2, b], [1, 0], entrada));

function useFuentes() {
  const [h] = useState(() => delayRender("fuentes Khronox"));
  useEffect(() => {
    const f = new FontFace("Unbounded", `url(${unbounded}) format("truetype")`, { weight: "200 900" });
    f.load()
      .then((x) => {
        document.fonts.add(x);
        return document.fonts.ready;
      })
      .then(() => continueRender(h))
      .catch((e) => cancelRender(e));
  }, [h]);
}

/* ------------------------------------------------------------------ logo */

type PiezaLogo = { d: string; x: number; y: number; w: number; h: number };
const P = LOGO.piezas as PiezaLogo[];
// piezas: 0 O, 1 N, 2 O, 3 R, 4 H, 5-6 K | 7 aro de abajo, 8 aguja, 9-11 puntos de la corona,
// 12 aro de arriba, 13 la X
const LETRAS = [6, 5, 4, 3, 2, 1, 0];
const SIMBOLO = { x: 309.9, y: 0, w: 52.84, h: 131.67 };

/** Transformacion de una pieza alrededor de su propio centro. */
const tr = (p: PiezaLogo, sx: number, sy: number, rot = 0, dx = 0, dy = 0) => {
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;
  return `translate(${cx + dx} ${cy + dy}) rotate(${rot}) scale(${sx} ${sy}) translate(${-cx} ${-cy})`;
};

/** El simbolo (cronometro-infinito) que se arma por piezas desde `t0`. */
const SimboloPiezas: React.FC<{ t: number; t0: number; color: string }> = ({ t, t0, color }) => {
  const k = (i: number, d = 0.32) => ip(t, [t0 + i, t0 + i + d], [0, 1], Easing.out(Easing.back(1.6)));
  const a = (i: number, d = 0.2) => ip(t, [t0 + i, t0 + i + d], [0, 1]);
  return (
    <g fill={color}>
      {/* aros: giran media vuelta y crecen desde su centro */}
      <path d={P[12].d} opacity={a(0)} transform={tr(P[12], k(0), k(0), (1 - k(0)) * -120)} />
      <path d={P[7].d} opacity={a(0.08)} transform={tr(P[7], k(0.08), k(0.08), (1 - k(0.08)) * 120)} />
      {/* la X entra de golpe */}
      <path d={P[13].d} opacity={a(0.18, 0.1)} transform={tr(P[13], 1.6 - 0.6 * k(0.18), 1.6 - 0.6 * k(0.18), (1 - k(0.18)) * 45)} />
      {/* corona: tres puntos que saltan y la aguja que cae */}
      {[11, 10, 9].map((i, n) => (
        <path key={i} d={P[i].d} opacity={a(0.3 + n * 0.06, 0.1)} transform={tr(P[i], k(0.3 + n * 0.06), k(0.3 + n * 0.06), 0, 0, (1 - k(0.3 + n * 0.06)) * -14)} />
      ))}
      <path d={P[8].d} opacity={a(0.5, 0.1)} transform={tr(P[8], 1, k(0.5), 0)} />
    </g>
  );
};

/* -------------------------------------------------- digitos de 7 segmentos */

const SEG: Record<string, string> = {
  a: "M6 0 H34 L28 7 H12 Z",
  b: "M35 2 L40 7 V31 L35 35 L30 31 V9 Z",
  c: "M35 37 L40 41 V65 L35 70 L30 63 V41 Z",
  d: "M12 65 H28 L34 72 H6 Z",
  e: "M5 37 L10 41 V63 L5 70 L0 65 V41 Z",
  f: "M5 2 L10 9 V31 L5 35 L0 31 V7 Z",
  g: "M7 36 L12 32 H28 L33 36 L28 40 H12 Z",
};
const DIGITO: Record<string, string> = {
  "0": "abcdef", "1": "bc", "2": "abged", "3": "abgcd", "4": "fgbc", "5": "afgcd",
  "6": "afgedc", "7": "abc", "8": "abcdefg", "9": "abcdfg",
};
const Digito: React.FC<{ c: string; x: number; luz: string; brillo?: number }> = ({ c, x, luz, brillo = 1 }) => {
  if (c === ":" || c === ".") {
    return (
      <g transform={`translate(${x} 0)`} fill={luz} opacity={brillo}>
        {c === ":" ? (<><rect x={2} y={20} width={7} height={7} /><rect x={2} y={46} width={7} height={7} /></>) : <rect x={2} y={64} width={7} height={7} />}
      </g>
    );
  }
  const on = DIGITO[c] ?? "";
  return (
    <g transform={`translate(${x} 0) skewX(-6)`}>
      {Object.keys(SEG).map((s) => (
        <path key={s} d={SEG[s]} fill={on.includes(s) ? luz : "rgba(255,255,255,0.07)"} opacity={on.includes(s) ? brillo : 1} />
      ))}
    </g>
  );
};
/** Ancho de una cadena en unidades de digito (40 + 10 de aire; ":" y "." 12). */
const anchoDig = (s: string) => [...s].reduce((a, c) => a + (c === ":" || c === "." ? 14 : 50), 0) - 10;
const Display: React.FC<{ texto: string; luz?: string; brillo?: number; escala: number }> = ({ texto, luz = AZUL_CLARO, brillo = 1, escala }) => {
  let x = 0;
  const w = anchoDig(texto);
  return (
    <svg width={w * escala} height={72 * escala} viewBox={`-2 -1 ${w + 4} 74`} style={{ overflow: "visible", filter: `drop-shadow(0 0 ${6 * escala}px ${AZUL}) drop-shadow(0 0 ${16 * escala}px rgba(12,12,245,0.8))` }}>
      {[...texto].map((c, i) => {
        const el = <Digito key={i} c={c} x={x} luz={luz} brillo={brillo} />;
        x += c === ":" || c === "." ? 14 : 50;
        return el;
      })}
    </svg>
  );
};

/** Vidrio oscuro con borde azul: el tablero del cronometro. */
const Tablero: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <div
    style={{
      position: "absolute",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      background: "linear-gradient(180deg, rgba(8,8,40,0.82), rgba(2,2,18,0.9))",
      border: `3px solid ${AZUL_LUZ}`,
      borderRadius: 22,
      boxShadow: `0 0 24px rgba(12,12,245,0.85), inset 0 0 22px rgba(12,12,245,0.45), 0 10px 40px rgba(0,0,0,0.5)`,
      ...style,
    }}
  >
    {children}
  </div>
);

/* --------------------------------------------- gancho: el reloj de carrera */

const fmt = (s: number) => {
  const m = Math.floor(s / 60);
  const ss = Math.floor(s % 60);
  const cc = Math.floor((s * 100) % 100);
  return `${String(m).padStart(2, "0")}:${String(ss).padStart(2, "0")}.${String(cc).padStart(2, "0")}`;
};

/** «el tiempo no solo se mide en segundos»: el cronometro corre desde «tiempo» y se congela en
 *  «sino»; en «momentos» se deshace y en su lugar se arma el simbolo de Khronox. */
const RelojGancho: React.FC<{ t: number }> = ({ t }) => {
  if (t < 1.3 || t > 8.0) return null;
  const T_CORRE = 2.78, T_PARA = 5.24, T_SIMB = 6.84;
  const corrido = Math.max(0, Math.min(t, T_PARA) - T_CORRE);
  const vis = Math.min(ip(t, [1.38, 1.7], [0, 1], salida), ip(t, [T_SIMB - 0.05, T_SIMB + 0.3], [1, 0]));
  const parpadeo = t > T_PARA && t < T_SIMB ? (Math.floor((t - T_PARA) * 4) % 2 === 0 ? 1 : 0.35) : 1;
  // golpe en «segundos» (4,32): el tablero late
  const golpe = 1 + 0.08 * Math.exp(-Math.max(0, t - 4.32) * 8) * (t > 4.32 ? 1 : 0);
  const esc = 1.35;
  const wDisp = anchoDig("00:00.00") * esc;
  const ancho = wDisp + 90;
  const escS = 1.55; // simbolo: 131,67 de alto -> ~205 px
  const simbVis = ip(t, [7.75, 7.98], [1, 0]);
  return (
    <>
      <Tablero
        style={{
          left: W / 2 - ancho / 2,
          top: 0.115 * H - 72,
          width: ancho,
          height: 144,
          opacity: vis,
          transform: `scale(${(0.85 + 0.15 * vis) * golpe})`,
          filter: `blur(${(1 - vis) * 8}px)`,
          flexDirection: "column",
        }}
      >
        <div style={{ fontFamily: "Unbounded", fontWeight: 600, fontSize: 17, letterSpacing: "0.35em", color: AZUL_CLARO, marginBottom: 8, opacity: 0.9 }}>
          {t < T_CORRE ? "LISTOS" : t < T_PARA ? "● TIEMPO" : "■ PAUSA"}
        </div>
        <Display texto={fmt(corrido)} escala={esc} brillo={parpadeo} />
      </Tablero>
      {t > T_SIMB - 0.1 && (
        <svg
          width={W}
          height={260}
          viewBox={`0 0 ${W} 260`}
          style={{ position: "absolute", left: 0, top: 0.115 * H - 130, overflow: "visible", opacity: simbVis, filter: `drop-shadow(0 0 10px ${AZUL}) drop-shadow(0 0 26px ${AZUL}) drop-shadow(0 0 2px #fff)` }}
        >
          <g transform={`translate(${W / 2 - (SIMBOLO.w * escS) / 2} ${130 - (SIMBOLO.h * escS) / 2}) scale(${escS}) translate(${-SIMBOLO.x} 0)`}>
            <SimboloPiezas t={t} t0={T_SIMB} color="#ffffff" />
          </g>
        </svg>
      )}
      {/* chispas: los digitos se deshacen hacia el simbolo */}
      {t > T_SIMB - 0.05 && t < T_SIMB + 0.9 &&
        Array.from({ length: 26 }).map((_, i) => {
          const u = ip(t, [T_SIMB + random(`kd${i}`) * 0.15, T_SIMB + 0.6 + random(`ke${i}`) * 0.2], [0, 1], Easing.inOut(Easing.cubic));
          const x0 = W / 2 + (random(`kx${i}`) - 0.5) * wDisp;
          const y0 = 0.115 * H + (random(`ky${i}`) - 0.5) * 60;
          const x = x0 + (W / 2 - x0) * u;
          const y = y0 + (0.115 * H - y0) * u - Math.sin(u * Math.PI) * 60 * random(`kz${i}`);
          const s = 4 + random(`ks${i}`) * 6;
          return <div key={i} style={{ position: "absolute", left: x - s / 2, top: y - s / 2, width: s, height: s, borderRadius: 2, background: i % 3 ? AZUL_CLARO : "#fff", boxShadow: `0 0 12px ${AZUL}`, opacity: Math.sin(u * Math.PI) }} />;
        })}
    </>
  );
};

/* ------------------------------------------ la esfera de navidad-cronometro */

/** Esfera de navidad con la corona de Khronox (tres marcas y el boton) y un dial que corre.
 *  Cuelga de un hilo desde el borde de arriba; entra con resorte y oscila amortiguada. */
const Esfera: React.FC<{ t: number; x: number; largo: number; r: number; entra: number; sale: number; fase: number }> = ({ t, x, largo, r, entra, sale, fase }) => {
  const { fps } = useVideoConfig();
  if (t < entra - 0.05 || t > sale + 0.05) return null;
  const f = Math.round((t - entra) * fps);
  const baja = spring({ frame: f, fps, config: { damping: 11, stiffness: 120, mass: 0.9 } });
  const sube = ip(t, [sale - 0.4, sale], [0, 1], Easing.in(Easing.back(1.4)));
  const dy = -(largo + r * 3) * (1 - baja) - (largo + r * 3) * sube;
  const dt = Math.max(0, t - entra);
  const angulo = 14 * Math.exp(-dt * 1.6) * Math.sin(dt * 5.2 + fase) + 2.2 * Math.sin(t * 1.3 + fase * 2);
  const s = r / 90; // la esfera se dibuja con radio 90
  const aguja = (t * 360) / 2.5 + fase * 57; // una vuelta cada 2,5 s
  const id = `esf${Math.round(x * 10)}${Math.round(entra * 100)}`;
  const brilloDial = 0.6 + 0.4 * Math.max(0, Math.sin(t * 6 + fase));
  return (
    <div style={{ position: "absolute", left: (x / 100) * W, top: 0, width: 0, height: 0, transform: `translateY(${dy}px) rotate(${angulo}deg)`, transformOrigin: "0 0" }}>
      <div style={{ position: "absolute", left: -1.5, top: -10, width: 3, height: largo + 10, background: "linear-gradient(180deg, rgba(255,255,255,0.25), rgba(255,255,255,0.85))" }} />
      <svg
        width={200 * s}
        height={270 * s}
        viewBox="0 0 200 270"
        style={{ position: "absolute", left: -100 * s, top: largo - 14 * s, overflow: "visible", filter: `drop-shadow(0 0 ${18 * s}px rgba(12,12,245,0.75)) drop-shadow(0 ${10 * s}px ${20 * s}px rgba(0,0,0,0.45))` }}
      >
        <defs>
          <radialGradient id={`${id}g`} cx="0.36" cy="0.34" r="0.75">
            <stop offset="0" stopColor="#9AA2FF" />
            <stop offset="0.35" stopColor="#2A35FF" />
            <stop offset="0.7" stopColor={AZUL} />
            <stop offset="1" stopColor="#02024A" />
          </radialGradient>
          <linearGradient id={`${id}c`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#9aa0b8" />
            <stop offset="0.45" stopColor="#ffffff" />
            <stop offset="1" stopColor="#7d8299" />
          </linearGradient>
          <filter id={`${id}b`}><feGaussianBlur stdDeviation="5" /></filter>
        </defs>
        {/* argolla, boton y las dos marcas de la corona (como el simbolo) */}
        <circle cx={100} cy={14} r={9} fill="none" stroke="#e8eaff" strokeWidth={4} />
        <rect x={91} y={24} width={18} height={13} rx={2} fill={`url(#${id}c)`} />
        <rect x={60} y={40} width={16} height={8} rx={2} fill="#ffffff" transform="rotate(-32 68 44)" />
        <rect x={124} y={40} width={16} height={8} rx={2} fill="#ffffff" transform="rotate(32 132 44)" />
        <rect x={80} y={36} width={40} height={20} rx={5} fill={`url(#${id}c)`} />
        {/* esfera */}
        <circle cx={100} cy={160} r={90} fill={`url(#${id}g)`} />
        <circle cx={100} cy={160} r={88} fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth={2} />
        {/* dial: marcas de minutos y la aguja que corre */}
        <circle cx={100} cy={160} r={60} fill="rgba(2,2,40,0.35)" stroke="#ffffff" strokeWidth={3} opacity={0.95} />
        {Array.from({ length: 12 }).map((_, i) => (
          <rect key={i} x={98.5} y={104} width={3} height={i % 3 === 0 ? 14 : 8} fill="#fff" transform={`rotate(${i * 30} 100 160)`} opacity={0.9} />
        ))}
        <g transform={`rotate(${aguja} 100 160)`}>
          <rect x={98} y={112} width={4} height={52} rx={2} fill="#ffffff" />
          <rect x={98} y={112} width={4} height={52} rx={2} fill={AZUL_CLARO} filter={`url(#${id}b)`} opacity={brilloDial} />
        </g>
        <circle cx={100} cy={160} r={6} fill="#fff" />
        {/* brillo especular */}
        <ellipse cx={66} cy={116} rx={24} ry={11} fill="#ffffff" opacity={0.55} transform="rotate(-38 66 116)" filter={`url(#${id}b)`} />
        <ellipse cx={62} cy={112} rx={9} ry={4} fill="#ffffff" opacity={0.9} transform="rotate(-38 62 112)" />
      </svg>
    </div>
  );
};

/** Destello de cuatro puntas (las luces del arbol, las esferas). */
const Destello: React.FC<{ x: number; y: number; t: number; t0: number; tam: number; dur?: number }> = ({ x, y, t, t0, tam, dur = 0.5 }) => {
  if (t < t0 || t > t0 + dur) return null;
  const u = (t - t0) / dur;
  const o = Math.sin(u * Math.PI);
  return (
    <svg width={tam} height={tam} viewBox="-50 -50 100 100" style={{ position: "absolute", left: x - tam / 2, top: y - tam / 2, opacity: o * 0.9, transform: `rotate(${u * 45}deg) scale(${0.5 + o * 0.6})`, filter: `drop-shadow(0 0 8px ${AZUL_LUZ})` }}>
      <path d="M0 -50 Q4 -4 50 0 Q4 4 0 50 Q-4 4 -50 0 Q-4 -4 0 -50Z" fill="#ffffff" />
    </svg>
  );
};

/* ------------------------------------- tarjeta del soporte (URL), T1: sin subtitulo */

const URL = "cronometrajeinstantaneo.com";
const TarjetaSoporte: React.FC<{ t: number }> = ({ t }) => {
  const A = 14.08, B = 16.1;
  if (t < A - 0.05 || t > B) return null;
  const v = ventana(t, A, B, 0.3, 0.22);
  const letras = Math.floor(ip(t, [A + 0.15, A + 0.95], [0, URL.length]));
  const vivo = 0.45 + 0.55 * Math.abs(Math.sin(t * 5));
  const ancho = 940;
  return (
    <Tablero
      style={{
        left: W / 2 - ancho / 2,
        top: 0.6 * H - 85,
        width: ancho,
        height: 170,
        opacity: v,
        transform: `translateY(${(1 - v) * 40}px) scale(${0.94 + 0.06 * v})`,
        flexDirection: "column",
        filter: `blur(${(1 - v) * 6}px)`,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 14, fontFamily: "Unbounded", fontWeight: 600, fontSize: 21, letterSpacing: "0.3em", color: AZUL_CLARO, marginBottom: 16 }}>
        <div style={{ width: 14, height: 14, borderRadius: 7, background: "#fff", boxShadow: `0 0 14px ${AZUL_LUZ}, 0 0 4px #fff`, opacity: vivo }} />
        SOPORTE PERMANENTE
      </div>
      <div style={{ fontFamily: "Unbounded", fontWeight: 800, fontSize: 37, color: "#fff", letterSpacing: "-0.01em", whiteSpace: "nowrap", textShadow: `0 0 18px rgba(12,12,245,0.9)` }}>
        {URL.slice(0, letras)}
        <span style={{ opacity: letras < URL.length || Math.floor(t * 3) % 2 === 0 ? 1 : 0, color: AZUL_CLARO }}>▍</span>
      </div>
    </Tablero>
  );
};

/* ------------------------- «caminan a nuestro lado»: carriles de pista en el piso */

const Carriles: React.FC<{ t: number }> = ({ t }) => {
  const A = 16.3, B = 18.95;
  if (t < A || t > B) return null;
  const dibujo = ip(t, [A, A + 0.6], [0, 1], salida);
  const op = ip(t, [B - 0.25, B], [1, 0]);
  const lineas: [number, number, number, number][] = [
    [-60, 1920, 300, 1560], [200, 1920, 420, 1560], [1140, 1920, 780, 1560], [880, 1920, 660, 1560],
  ];
  return (
    <svg width={W} height={H} style={{ position: "absolute", inset: 0, opacity: op }}>
      <defs>
        <linearGradient id="carril" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor={AZUL_LUZ} stopOpacity={0.95} />
          <stop offset="1" stopColor={AZUL_LUZ} stopOpacity={0} />
        </linearGradient>
      </defs>
      {lineas.map(([x1, y1, x2, y2], i) => {
        return (
          <g key={i} style={{ filter: `drop-shadow(0 0 10px ${AZUL})` }}>
            <line x1={x1} y1={y1} x2={x1 + (x2 - x1) * dibujo} y2={y1 + (y2 - y1) * dibujo} stroke="url(#carril)" strokeWidth={i % 2 ? 5 : 8} gradientUnits="userSpaceOnUse" />
            {/* trazos que avanzan: caminar juntos */}
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#fff" strokeWidth={i % 2 ? 4 : 6} strokeDasharray="26 70" strokeDashoffset={-((t - A) * 160) % 96} opacity={0.75 * dibujo} strokeLinecap="round" />
          </g>
        );
      })}
    </svg>
  );
};

/* ------------------- «más que un equipo… gran familia»: luces de arranque navidenas */

const BOMBILLOS = [0.16, 0.33, 0.5, 0.67, 0.84];
const T_BOMB = [19.32, 19.64, 19.96, 20.42, 20.96];
const T_FAMILIA = 21.42;
const cableY = (fx: number) => 0.06 * H + 0.055 * H * (1 - Math.pow((fx - 0.5) / 0.52, 2));

const LucesArranque: React.FC<{ t: number }> = ({ t }) => {
  const A = 19.1, B = 24.55;
  if (t < A || t > B) return null;
  const dibujo = ip(t, [A, A + 0.35], [0, 1], salida);
  const op = ip(t, [B - 0.25, B], [1, 0]);
  const pts = Array.from({ length: 41 }).map((_, i) => {
    const fx = -0.03 + (1.06 * i) / 40;
    return `${fx * W},${cableY(fx)}`;
  });
  const flash = t > T_FAMILIA ? Math.exp(-(t - T_FAMILIA) * 3.5) : 0;
  return (
    <div style={{ position: "absolute", inset: 0, opacity: op }}>
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        <polyline points={pts.join(" ")} fill="none" stroke="#11122a" strokeWidth={5} strokeDasharray={2000} strokeDashoffset={2000 * (1 - dibujo)} />
        <polyline points={pts.join(" ")} fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth={1.5} strokeDasharray={2000} strokeDashoffset={2000 * (1 - dibujo)} />
      </svg>
      {BOMBILLOS.map((fx, i) => {
        const cy = cableY(fx);
        const on = t >= T_BOMB[i] ? Math.min(1, (t - T_BOMB[i]) / 0.08) : 0;
        const titila = t > 21.9 ? 0.82 + 0.18 * Math.sin(t * 7 + i * 1.7) : 1;
        const luz = on * titila + flash * 0.6;
        const aparece = ip(t, [A + 0.05 * i, A + 0.05 * i + 0.3], [0, 1], Easing.out(Easing.back(2)));
        const vaiven = 4 * Math.sin(t * 2.2 + i);
        return (
          <div key={i} style={{ position: "absolute", left: fx * W, top: cy, transform: `rotate(${vaiven}deg) scale(${aparece})`, transformOrigin: "0 0" }}>
            {/* halo */}
            <div style={{ position: "absolute", left: -90, top: -10, width: 180, height: 180, borderRadius: 90, background: `radial-gradient(circle, rgba(90,100,255,${0.55 * luz}) 0%, rgba(12,12,245,${0.3 * luz}) 40%, rgba(12,12,245,0) 70%)` }} />
            <svg width={56} height={110} viewBox="0 0 56 110" style={{ position: "absolute", left: -28, top: -4, overflow: "visible" }}>
              <rect x={17} y={0} width={22} height={26} rx={3} fill="#1a1b2e" stroke="#3a3c5a" strokeWidth={2} />
              <path d="M28 104 C8 84 6 54 14 38 C18 30 22 27 28 27 C34 27 38 30 42 38 C50 54 48 84 28 104Z"
                fill={luz > 0.05 ? `rgba(${Math.round(120 + 135 * flash)},${Math.round(130 + 125 * flash)},255,${0.35 + 0.65 * luz})` : "rgba(40,42,90,0.75)"}
                stroke={luz > 0.05 ? "#ffffff" : "rgba(255,255,255,0.25)"} strokeWidth={luz > 0.05 ? 2 : 1.5}
                style={{ filter: luz > 0.05 ? `drop-shadow(0 0 ${10 + 20 * luz}px ${AZUL_LUZ}) drop-shadow(0 0 6px #fff)` : "none" }} />
              <ellipse cx={22} cy={50} rx={4} ry={10} fill="#fff" opacity={0.35 + 0.5 * luz} />
            </svg>
          </div>
        );
      })}
      {flash > 0.02 && BOMBILLOS.map((fx, i) => <Destello key={`d${i}`} x={fx * W} y={cableY(fx) + 70} t={t} t0={T_FAMILIA + i * 0.04} tam={150} dur={0.55} />)}
    </div>
  );
};

/* ------------------------- «próspero año nuevo»: 2026 -> 2027 en el tablero */

const Anio: React.FC<{ t: number }> = ({ t }) => {
  const A = 26.88, NUEVO = 27.68, B = 28.6;
  if (t < A - 0.05 || t > B) return null;
  const v = ventana(t, A, B, 0.3, 0.25);
  // en «nuevo» el ultimo digito rueda del 6 al 7
  const rueda = ip(t, [NUEVO - 0.12, NUEVO + 0.1], [0, 1], Easing.inOut(Easing.cubic));
  const golpe = t > NUEVO ? Math.exp(-(t - NUEVO) * 5) : 0;
  const esc = 1.25;
  const anchoUlt = 40 * esc;
  const ancho = anchoDig("2027") * esc + 80;
  return (
    <Tablero style={{ left: W / 2 - ancho / 2, top: 0.11 * H - 62, width: ancho, height: 124, opacity: v, transform: `scale(${(0.88 + 0.12 * v) * (1 + 0.07 * golpe)})`, filter: `blur(${(1 - v) * 6}px)`, boxShadow: `0 0 ${24 + 50 * golpe}px rgba(12,12,245,${0.85}), inset 0 0 22px rgba(12,12,245,0.45)` }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 * esc }}>
        <Display texto="202" escala={esc} />
        <div style={{ position: "relative", width: anchoUlt, height: 72 * esc, overflow: "hidden" }}>
          <div style={{ position: "absolute", top: -rueda * 72 * esc, left: 0 }}>
            <Display texto="6" escala={esc} />
          </div>
          <div style={{ position: "absolute", top: (1 - rueda) * 72 * esc, left: 0 }}>
            <Display texto="7" escala={esc} luz={golpe > 0.1 ? "#ffffff" : AZUL_CLARO} />
          </div>
        </div>
      </div>
    </Tablero>
  );
};

/* --------------- «felices fiestas»: rafagas hechas con las marcas de un dial */

const RAFAGAS = [
  { x: 0.2, y: 0.13, t0: 28.36, R: 190 },
  { x: 0.8, y: 0.1, t0: 28.6, R: 210 },
  { x: 0.55, y: 0.09, t0: 29.06, R: 240 },
  { x: 0.3, y: 0.24, t0: 29.3, R: 150 },
];
const Rafagas: React.FC<{ t: number }> = ({ t }) => (
  <>
    {RAFAGAS.map((r, k) => {
      const u = (t - r.t0) / 0.9;
      if (u < 0 || u > 1) return null;
      const e = Easing.out(Easing.cubic)(u);
      const op = u < 0.12 ? u / 0.12 : 1 - Math.pow((u - 0.12) / 0.88, 1.6);
      const n = 30;
      return (
        <svg key={k} width={r.R * 2.4} height={r.R * 2.4} viewBox={`${-r.R * 1.2} ${-r.R * 1.2} ${r.R * 2.4} ${r.R * 2.4}`} style={{ position: "absolute", left: r.x * W - r.R * 1.2, top: r.y * H - r.R * 1.2, opacity: op, filter: `drop-shadow(0 0 8px ${AZUL}) drop-shadow(0 0 3px #fff)` }}>
          {Array.from({ length: n }).map((_, i) => {
            const largo = i % 5 === 0 ? 0.24 : 0.12;
            const r0 = r.R * (0.15 + 0.85 * e);
            return (
              <rect key={i} x={-(i % 5 === 0 ? 3.5 : 2.5)} y={-r0} width={i % 5 === 0 ? 7 : 5} height={r.R * largo * (1 - 0.5 * e)} rx={2} fill={i % 2 ? "#ffffff" : AZUL_CLARO} transform={`rotate(${(i * 360) / n + k * 7})`} />
            );
          })}
          <circle r={r.R * 0.12 * (1 - e)} fill="#fff" />
        </svg>
      );
    })}
  </>
);

/* ----------------------------------------------- polvo de luz (todo el video) */

const Polvo: React.FC<{ t: number }> = ({ t }) => (
  <>
    {Array.from({ length: 34 }).map((_, i) => {
      const vel = 40 + random(`pv${i}`) * 60;
      const y = (((random(`py${i}`) * (H + 200) - t * vel) % (H + 200)) + (H + 200)) % (H + 200) - 100;
      const x = random(`px${i}`) * W + Math.sin(t * 0.8 + i) * 18;
      const s = 3 + random(`ps${i}`) * 7;
      const o = (0.25 + 0.35 * random(`po${i}`)) * (0.6 + 0.4 * Math.sin(t * 2 + i * 2.1));
      return <div key={i} style={{ position: "absolute", left: x, top: y, width: s, height: s, borderRadius: s, background: i % 4 ? AZUL_CLARO : "#fff", opacity: o, boxShadow: `0 0 ${s * 2}px ${AZUL_LUZ}`, filter: `blur(${s > 7 ? 1.5 : 0.5}px)` }} />;
    })}
  </>
);

/* ------------------------------------------------------------- subtitulos */

const TAM = { b: 50, m: 66, g: 86 } as const;
const PESO = { b: 700, m: 900, g: 900 } as const;
let lienzo: CanvasRenderingContext2D | null = null;
const medir = (texto: string, k: Pieza["k"]) => {
  if (!lienzo) lienzo = document.createElement("canvas").getContext("2d");
  lienzo!.font = `${PESO[k]} ${TAM[k]}px Unbounded`;
  return lienzo!.measureText(k === "b" ? texto : texto.toUpperCase()).width;
};

const Palabra: React.FC<{ p: Pieza; t: number; esc: number }> = ({ p, t, esc }) => {
  const d = t - p.ms / 1000;
  const v = ip(d, [-0.02, 0.16], [0, 1], salida);
  const tam = TAM[p.k] * esc;
  const base: React.CSSProperties = {
    display: "inline-block",
    fontFamily: "Unbounded",
    fontWeight: PESO[p.k],
    fontSize: tam,
    lineHeight: 1.08,
    opacity: v,
    whiteSpace: "pre",
    letterSpacing: p.k === "b" ? "-0.01em" : "-0.02em",
    textTransform: p.k === "b" ? "none" : "uppercase",
  };
  if (p.k === "g") {
    const flash = d > 0 ? Math.exp(-d * 4) : 0;
    const e = ip(d, [-0.02, 0.28], [0, 1], Easing.out(Easing.back(1.8)));
    // dos capas: atras el resplandor (azul de marca, difuso), adelante la letra nitida con
    // degradado y un filo azul oscuro que la despega de fondos claros
    return (
      <span style={{ ...base, position: "relative", transform: `scale(${0.55 + 0.45 * e})` }}>
        <span
          aria-hidden
          style={{
            position: "absolute",
            inset: 0,
            color: AZUL,
            filter: `blur(${10 + 8 * flash}px)`,
            opacity: 0.95,
            textShadow: `0 0 ${20 + 20 * flash}px ${AZUL}, 0 0 ${40 + 30 * flash}px rgba(12,12,245,0.8)`,
          }}
        >
          {p.t}
        </span>
        <span
          style={{
            position: "relative",
            background: `linear-gradient(180deg, #F2F3FF 0%, #A9B0FF 34%, #4A55FF 68%, #2630FF 100%)`,
            WebkitBackgroundClip: "text",
            backgroundClip: "text",
            color: "transparent",
            filter: `drop-shadow(0 0 ${1.2 * esc}px #05057A) drop-shadow(0 ${2 * esc}px ${2 * esc}px rgba(0,0,40,0.55)) drop-shadow(0 0 ${2 + 6 * flash}px rgba(255,255,255,${0.25 + 0.5 * flash}))`,
          }}
        >
          {p.t}
        </span>
      </span>
    );
  }
  return (
    <span
      style={{
        ...base,
        color: "#ffffff",
        transform: `translateY(${(1 - v) * 22}px) scale(${1.1 - 0.1 * v})`,
        filter: `blur(${(1 - v) * 6}px)`,
        textShadow: "0 3px 12px rgba(0,0,0,0.6), 0 1px 3px rgba(0,0,0,0.55)",
      }}
    >
      {p.t}
    </span>
  );
};

const Subtitulos: React.FC<{ t: number }> = ({ t }) => {
  const pag = PAGINAS.find((p) => t >= p.desde - 0.04 && t < p.hasta);
  const anchos = useMemo(() => PAGINAS.map((p) => p.lineas.map((l) => l.reduce((a, w) => a + medir(w.t, w.k), 0) + (l.length - 1) * 16)), []);
  if (!pag) return null;
  const idx = PAGINAS.indexOf(pag);
  // frases bajas (>= 62 %): bloque acotado al 58 % del ancho, centrado (botones de IG a la derecha)
  const maxAncho = (pag.y >= 62 ? 0.6 : 0.86) * W;
  const sale = ip(t, [pag.hasta - 0.12, pag.hasta], [1, 0]);
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: (pag.y / 100) * H, transform: "translateY(-50%)", display: "flex", flexDirection: "column", alignItems: "center", opacity: sale, filter: `blur(${(1 - sale) * 5}px)` }}>
      {pag.lineas.map((l, i) => {
        const esc = Math.min(1, maxAncho / anchos[idx][i]);
        return (
          <div key={i} style={{ display: "flex", alignItems: "baseline", justifyContent: "center", gap: 16 * esc, marginTop: i ? -4 : 0 }}>
            {l.map((p, j) => <Palabra key={j} p={p} t={t} esc={esc} />)}
          </div>
        );
      })}
    </div>
  );
};

/* ----------------------------------------------------------------- cortina */

const T_CORT = 32.95;
const CORT_W = 920; // ancho del logo en la cortina

const Grano: React.FC<{ semilla: number }> = ({ semilla }) => (
  <svg width={W} height={H} style={{ position: "absolute", inset: 0, opacity: 0.12, mixBlendMode: "overlay" }}>
    <filter id={`grano${semilla}`}><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={semilla} /><feColorMatrix type="saturate" values="0" /></filter>
    <rect width={W} height={H} filter={`url(#grano${semilla})`} />
  </svg>
);

const Cortina: React.FC<{ t: number }> = ({ t }) => {
  if (t < T_CORT) return null;
  const c = t - T_CORT;
  // barrido de foto finish: una ranura de luz cruza de izquierda a derecha y deja la tarjeta
  const barr = ip(c, [0, 0.5], [0, 1], Easing.inOut(Easing.cubic));
  const xr = barr * (W + 80) - 40;
  const esc = CORT_W / LOGO.w;
  const lx = W / 2 - CORT_W / 2;
  const ly = 0.43 * H - (LOGO.h * esc) / 2;
  const L0 = T_CORT + 0.45; // arranca el simbolo
  const letra = (i: number) => ip(t, [L0 + 0.5 + i * 0.06, L0 + 0.5 + i * 0.06 + 0.4], [0, 1], Easing.out(Easing.cubic));
  const lema = ip(t, [L0 + 1.15, L0 + 1.75], [0, 1], Easing.inOut(Easing.cubic));
  const pulso = t > L0 + 1.9 ? Math.exp(-(t - L0 - 1.9) * 2.5) : 0;
  const deseo = ip(t, [L0 + 1.45, L0 + 1.95], [0, 1], salida);
  const deseo2 = ip(t, [L0 + 1.7, L0 + 2.2], [0, 1], salida);
  const giro = c * 9;
  const vuelta = ip(c, [0.3, 1.6], [0, 360], Easing.inOut(Easing.cubic));
  const fl = Math.round(t * 30);
  return (
    <>
      <div style={{ position: "absolute", inset: 0, clipPath: `inset(0 ${Math.max(0, W - xr)}px 0 0)` }}>
        {/* fondo por capas (C2) */}
        <div style={{ position: "absolute", inset: 0, background: "#01010d" }} />
        <div style={{ position: "absolute", inset: 0, background: `radial-gradient(ellipse 85% 55% at 50% 44%, rgba(12,12,245,0.75) 0%, rgba(12,12,245,0.28) 45%, rgba(1,1,13,0) 80%)` }} />
        <div style={{ position: "absolute", left: 140 + Math.sin(c * 0.9) * 120, top: 1180 + Math.cos(c * 0.7) * 80, width: 700, height: 700, borderRadius: 350, background: "rgba(60,40,255,0.45)", filter: "blur(140px)" }} />
        <div style={{ position: "absolute", left: 380 + Math.cos(c * 0.8) * 140, top: 180 + Math.sin(c * 1.1) * 90, width: 600, height: 600, borderRadius: 300, background: "rgba(12,90,255,0.35)", filter: "blur(130px)" }} />
        {/* cuadricula de pista: carriles y regla de distancias, con mascara radial */}
        <svg width={W} height={H} style={{ position: "absolute", inset: 0, opacity: 0.32, maskImage: "radial-gradient(ellipse 70% 50% at 50% 46%, #000 20%, transparent 75%)", WebkitMaskImage: "radial-gradient(ellipse 70% 50% at 50% 46%, #000 20%, transparent 75%)" }}>
          {Array.from({ length: 17 }).map((_, i) => (
            <line key={`h${i}`} x1={0} x2={W} y1={i * 120 + ((c * 40) % 120)} y2={i * 120 + ((c * 40) % 120)} stroke={AZUL_CLARO} strokeWidth={1} />
          ))}
          {Array.from({ length: 10 }).map((_, i) => (
            <line key={`v${i}`} x1={i * 120 + 0} x2={i * 120} y1={0} y2={H} stroke={AZUL_CLARO} strokeWidth={1} strokeDasharray="4 14" />
          ))}
        </svg>
        {/* motivo gigante en contorno: el dial del cronometro, con su aguja que da una vuelta */}
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0, opacity: 0.38 }}>
          <g transform={`translate(${W / 2} ${0.43 * H}) rotate(${giro})`}>
            <circle r={640} fill="none" stroke={AZUL_CLARO} strokeWidth={2} opacity={0.6} />
            <circle r={560} fill="none" stroke={AZUL_CLARO} strokeWidth={1} opacity={0.4} />
            {Array.from({ length: 60 }).map((_, i) => (
              <rect key={i} x={i % 5 === 0 ? -4 : -1.5} y={-640} width={i % 5 === 0 ? 8 : 3} height={i % 5 === 0 ? 46 : 22} fill="#fff" opacity={((i * 6 - vuelta + 360) % 360) < 40 && vuelta > 0 && vuelta < 360 ? 1 : 0.45} transform={`rotate(${i * 6})`} />
            ))}
          </g>
          <g transform={`translate(${W / 2} ${0.43 * H}) rotate(${vuelta})`} opacity={vuelta > 0 && vuelta < 360 ? 1 : 0}>
            <rect x={-2.5} y={-600} width={5} height={600} fill="#fff" style={{ filter: `drop-shadow(0 0 10px ${AZUL})` }} />
          </g>
        </svg>
        {/* esferas-cronometro colgando */}
        <Esfera t={t} x={17} largo={170} r={78} entra={T_CORT + 0.55} sale={FIN_CUERPO + 1} fase={0.6} />
        <Esfera t={t} x={84} largo={300} r={62} entra={T_CORT + 0.75} sale={FIN_CUERPO + 1} fase={2.1} />
        {/* logo completo, blanco sobre el azul */}
        <svg width={CORT_W} height={LOGO.h * esc} viewBox={`0 0 ${LOGO.w} ${LOGO.h}`} style={{ position: "absolute", left: lx, top: ly, overflow: "visible", filter: `drop-shadow(0 0 ${8 + 30 * pulso}px rgba(90,100,255,0.9)) drop-shadow(0 0 ${30 + 50 * pulso}px rgba(12,12,245,0.8))` }}>
          <defs>
            <clipPath id="kxLetras"><rect x={-2} y={40} width={312} height={56} /></clipPath>
            <clipPath id="kxLema"><rect x={LOGO.lema.x - 2} y={LOGO.lema.y - 4} width={(LOGO.lema.w + 4) * lema} height={LOGO.lema.h + 8} /></clipPath>
          </defs>
          <SimboloPiezas t={t} t0={L0} color="#ffffff" />
          <g clipPath="url(#kxLetras)" fill="#ffffff">
            {LETRAS.map((pi, i) => (
              <path key={pi} d={P[pi].d} transform={`translate(0 ${(1 - letra(i)) * 52})`} opacity={letra(i) > 0 ? 1 : 0} />
            ))}
          </g>
          <g clipPath="url(#kxLema)">
            <svg x={LOGO.lema.x} y={LOGO.lema.y} width={LOGO.lema.w} height={LOGO.lema.h} viewBox={LOGO.lema.viewBox} color="#ffffff" style={{ color: "#ffffff" }} dangerouslySetInnerHTML={{ __html: LOGO.lema.svg }} />
          </g>
        </svg>
        {/* el deseo, con las palabras que dijeron */}
        <div style={{ position: "absolute", left: 0, right: 0, top: 0.6 * H, display: "flex", flexDirection: "column", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 26, opacity: deseo, transform: `translateY(${(1 - deseo) * 30}px)`, filter: `blur(${(1 - deseo) * 8}px)` }}>
            <div style={{ width: 70 * deseo, height: 3, background: AZUL_CLARO, boxShadow: `0 0 10px ${AZUL_LUZ}` }} />
            <div style={{ fontFamily: "Unbounded", fontWeight: 900, fontSize: 74, letterSpacing: "-0.02em", background: `linear-gradient(180deg, #ffffff 0%, #C8CCFF 45%, #7C86FF 100%)`, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent", filter: `drop-shadow(0 0 14px rgba(12,12,245,0.95)) drop-shadow(0 0 34px rgba(12,12,245,0.7))` }}>FELIZ NAVIDAD</div>
            <div style={{ width: 70 * deseo, height: 3, background: AZUL_CLARO, boxShadow: `0 0 10px ${AZUL_LUZ}` }} />
          </div>
          <div style={{ marginTop: 18, fontFamily: "Unbounded", fontWeight: 500, fontSize: 27, letterSpacing: `${0.34 + 0.1 * (1 - deseo2)}em`, color: "#ffffff", opacity: deseo2 * 0.92 }}>Y PRÓSPERO AÑO NUEVO</div>
        </div>
        <Grano semilla={(fl % 6) + 1} />
        <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse 80% 65% at 50% 45%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.6) 100%)" }} />
      </div>
      {/* la ranura de luz y su estela */}
      {barr > 0 && barr < 1 && (
        <>
          <div style={{ position: "absolute", top: 0, bottom: 0, left: xr - 220, width: 220, background: `linear-gradient(90deg, rgba(12,12,245,0) 0%, rgba(12,12,245,0.35) 70%, rgba(150,160,255,0.7) 100%)`, mixBlendMode: "screen" }} />
          <div style={{ position: "absolute", top: 0, bottom: 0, left: xr - 4, width: 8, background: "#fff", boxShadow: `0 0 30px 10px ${AZUL_LUZ}, 0 0 80px 30px rgba(12,12,245,0.8)` }} />
        </>
      )}
    </>
  );
};

/* ------------------------------------------------------------- composicion */

/** El video de AE con todo su motion; corre en su propio tiempo (0 = primer cuadro de AE).
 *  Entra con un barrido desde abajo que viene del gancho. */
const Cuerpo: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const e = ip(t, [0, 0.2], [0, 1], Easing.out(Easing.cubic));
  const borr = (1 - e) * 60;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <AbsoluteFill style={{ transform: `translateY(${(1 - e) * 0.55 * H}px) scale(${1 + 0.12 * (1 - e)})`, filter: borr > 0.5 ? `url(#kxBorrY)` : "none" }}>
        <svg width={0} height={0} style={{ position: "absolute" }}>
          <filter id="kxBorrY" x="-10%" y="-30%" width="120%" height="160%"><feGaussianBlur stdDeviation={`2 ${borr}`} /></filter>
        </svg>
        <OffthreadVideo src={staticFile(VIDEO)} muted />
      </AbsoluteFill>
      {t < T_CORT + 0.5 && <Polvo t={t} />}
      {/* gancho: destellos en la estrella de neon del arbol */}
      <Destello x={0.29 * W} y={0.355 * H} t={t} t0={0.5} tam={170} dur={0.7} />
      <Destello x={0.29 * W} y={0.355 * H} t={t} t0={4.32} tam={200} dur={0.6} />
      <RelojGancho t={t} />
      {/* agradecimientos: una esfera-cronometro por cada uno */}
      <Esfera t={t} x={8} largo={330} r={66} entra={9.1} sale={18.85} fase={0} />
      <Esfera t={t} x={87} largo={170} r={78} entra={11.16} sale={18.75} fase={1.4} />
      <Esfera t={t} x={77} largo={520} r={56} entra={12.14} sale={18.65} fase={2.6} />
      <Destello x={0.08 * W} y={330 + 115} t={t} t0={9.45} tam={140} />
      <Destello x={0.87 * W} y={170 + 130} t={t} t0={11.5} tam={150} />
      <Destello x={0.77 * W} y={520 + 95} t={t} t0={12.45} tam={120} />
      <TarjetaSoporte t={t} />
      <Carriles t={t} />
      <LucesArranque t={t} />
      <Anio t={t} />
      <Rafagas t={t} />
      <Subtitulos t={t} />
      <Cortina t={t} />
    </AbsoluteFill>
  );
};

export const KhronoxNavidad: React.FC = () => {
  useFuentes();
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Sequence durationInFrames={Math.round(GANCHO_S * fps)}>
        <Gancho />
      </Sequence>
      <Sequence from={Math.round(GANCHO_S * fps)}>
        <Cuerpo />
      </Sequence>
    </AbsoluteFill>
  );
};
