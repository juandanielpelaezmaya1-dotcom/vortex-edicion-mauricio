import React, { useEffect, useState } from "react";
import { AbsoluteFill, cancelRender, continueRender, delayRender, Easing, Freeze, Img, interpolate, OffthreadVideo, random, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

/**
 * Jesus Bastidas, reel 07 (año nuevo 2027): subtitulos en franjas inclinadas (la caja de BASTIDAS
 * del logo), fuegos artificiales DETRAS de las personas, un deseo por toma y el 2026 que rueda a 2027.
 * Linea grafica del post de año nuevo: DIN Next, Alex Brush, naranja/amarillo/blanco.
 * Tiempos y textos: jesus-bastidas-reel-07/montaje.json (--props). --public-dir=../jesus-bastidas-reel-07
 */
type Fuego = [en: number, x: number, y: number, radio: number, color: number];
type Icono = "corazon" | "estrella" | "casa" | "maletin" | "planta" | "gente" | "puerta";
export type JBProps = {
  /** `*` al comienzo de una linea = franja naranja (la palabra clave). */
  frases: { de: number; a: number; lineas: [string, number][] }[];
  deseos: { icono: Icono; en: number; a: number; x: number; y: number }[];
  fuegos: Fuego[]; fuegos_cierre: Fuego[];
  /** Para probar cuadros antes de tener material/persona.webm. */
  sinPersona?: boolean;
};
export const FPS_JB = 25, DURACION_JB_S = 33.72;
const NARANJA = "#EA831C", AMARILLO = "#FFC20E", CAFE = "#7A3500";
const W = 1080, H = 1920;
const FINAL = 26.4, RUEDA = 28.0;
const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const r01 = (t: number, a: number, b: number, e = Easing.out(Easing.cubic)) => interpolate(t, [a, b], [0, 1], { ...cl, easing: e });
const useT = () => useCurrentFrame() / useVideoConfig().fps;
const golpe = (t: number, en: number, damping = 11, stiffness = 190) =>
  t < en ? 0 : spring({ frame: (t - en) * FPS_JB, fps: FPS_JB, config: { damping, stiffness, mass: 0.6 } });

const useFuentes = () => {
  const [h] = useState(() => delayRender("fuentes Jesus Bastidas"));
  const [ok, setOk] = useState(false);
  useEffect(() => {
    Promise.all(([["DINJB", "dinnextw1g_blackitalic.otf", "900"], ["DINJB", "dinnextw1g_bolditalic.otf", "700"], ["AlexJB", "AlexBrush-Regular.ttf", "400"]] as const)
      .map(async ([f, a, weight]) => document.fonts.add(await new FontFace(f, `url(${staticFile("material/fuentes/" + a)})`, { weight }).load())))
      .then(() => { setOk(true); continueRender(h); }).catch((e) => cancelRender(e));
  }, [h]);
  return ok;
};

/** Tamaño y presencia de los fuegos (nota del borrador 1: mucho mas pequeños y sutiles). */
const ESCALA_F = 0.42, OPACIDAD_F = 0.62;
/** Cohete que sube, estalla en tres anillos de rayos y cae un poco. */
const Fuegos: React.FC<{ lista: Fuego[]; cohete?: boolean }> = ({ lista, cohete = true }) => {
  const t = useT();
  const PALETA = [["#FFFFFF", AMARILLO], [AMARILLO, "#FFE9A0"], ["#FFFFFF", "#FFE9A0"]];
  return (
    <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
      <defs><radialGradient id="halo"><stop offset="0" stopColor="#FFF3C0" stopOpacity="0.75" /><stop offset="0.5" stopColor={AMARILLO} stopOpacity="0.22" /><stop offset="1" stopColor={AMARILLO} stopOpacity="0" /></radialGradient></defs>
      {lista.map(([en, px, py, R0, c], k) => {
        const R = R0 * ESCALA_F;
        const e = t - en, x = (px / 100) * W, y = (py / 100) * H;
        if (e < -0.45 || e > 1.5) return null;
        if (e < 0) {
          if (!cohete) return null;
          const p = r01(e, -0.45, 0), q = r01(e, -0.6, -0.15), y0 = y + 240;
          return <line key={k} x1={x} x2={x} y1={y0 + (y - y0) * p} y2={y0 + (y - y0) * q} stroke={AMARILLO} strokeWidth={2} strokeLinecap="round" opacity={0.4} />;
        }
        const abre = 1 - Math.pow(1 - Math.min(1, e / 1.0), 4), cola = r01(e, 0.12, 1.45, Easing.inOut(Easing.quad)), vive = 1 - r01(e, 0.75, 1.5, Easing.linear), N = 16;
        return (
          <g key={k} opacity={vive * OPACIDAD_F}>
            <circle cx={x} cy={y} r={R * (0.6 + abre * 0.6)} fill="url(#halo)" opacity={0.35 * (1 - r01(e, 0, 0.9))} />
            {[0.46, 0.73, 1].map((an, j) => Array.from({ length: N }, (_, i) => {
              const s = `${k}-${j}-${i}`, a = ((i + random(s) * 0.7) / N) * Math.PI * 2, L = R * an * (0.88 + random(s + "l") * 0.2);
              const f = L * abre, d = L * (0.1 + 0.82 * cola) * Math.min(1, abre * 1.2), cae = 24 * e * e;
              const x2 = x + Math.cos(a) * f, y2 = y + Math.sin(a) * f + cae;
              const br = e > 0.6 ? 0.45 + 0.55 * random(s + Math.floor(t * 12)) : 1;
              return (
                <g key={s} opacity={br}>
                  <line x1={x + Math.cos(a) * d} y1={y + Math.sin(a) * d + cae * 0.7} x2={x2} y2={y2} stroke={PALETA[c][j % 2]} strokeWidth={1.7} strokeLinecap="round" />
                  <circle cx={x2} cy={y2} r={2.2} fill="#FFFFFF" />
                </g>
              );
            }))}
          </g>
        );
      })}
    </svg>
  );
};

/** Iconos de linea blancos, 100x100. `k` = segundos desde que entro. */
const Dibujo: React.FC<{ icono: Icono; k: number }> = ({ icono, k }) => {
  const p = r01(k, 0.15, 0.7), late = 1 + 0.08 * Math.max(0, Math.sin(k * 9));
  const g = { fill: "none", stroke: "#FFFFFF", strokeWidth: 6.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  const traza = { pathLength: 1, strokeDasharray: 1, strokeDashoffset: 1 - p };
  return (
    <svg width={128} height={128} viewBox="0 0 100 100" style={{ overflow: "visible" }}>
      <g {...g}>
        {icono === "corazon" && <g transform={`translate(50 50) scale(${late}) translate(-50 -50)`}>
          <path d="M50 84S14 62 14 37c0-12 9-20 19-20 8 0 14 5 17 12 3-7 9-12 17-12 10 0 19 8 19 20 0 25-36 47-36 47z" fill="#FFFFFF" fillOpacity={p} {...traza} />
          <path d="M26 48h12l7-13 10 25 6-12h13" stroke={NARANJA} strokeWidth={5.5} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - r01(k, 0.5, 1.1)} /></g>}
        {icono === "estrella" && <><g transform={`rotate(${Math.sin(k * 5) * 4} 50 40)`}><path d="M50 22L92 40 50 58 8 40z" fill="#FFFFFF" fillOpacity={p} {...traza} />
          <path d="M26 50v18c12 12 36 12 48 0V50" {...traza} /></g><path d="M86 43v25" {...traza} /><circle cx={86} cy={74} r={4 * p} fill="#FFFFFF" /></>}
        {icono === "casa" && <><path d="M10 50L50 15l40 35" {...traza} /><path d="M21 44v41h58V44" {...traza} /><rect x={41} y={58} width={18} height={27} fill={AMARILLO} fillOpacity={r01(k, 0.6, 0.9)} {...traza} /></>}
        {icono === "maletin" && <><rect x={11} y={32} width={78} height={52} rx={8} {...traza} /><path d="M35 32v-9a6 6 0 0 1 6-6h18a6 6 0 0 1 6 6v9M11 54h30M59 54h30" {...traza} /><rect x={41} y={47} width={18} height={15} rx={3} fill={AMARILLO} fillOpacity={p} {...traza} /></>}
        {icono === "planta" && <><path d="M22 87h56" {...traza} /><path d="M50 87V40" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - r01(k, 0.1, 0.7)} />
          <g transform={`translate(50 58) scale(${golpe(k, 0.4)}) translate(-50 -58)`}><path d="M50 58C28 58 18 46 17 32c18 0 31 8 33 26z" fill="#FFFFFF" /></g>
          <g transform={`translate(50 44) scale(${golpe(k, 0.65)}) translate(-50 -44)`}><path d="M50 44c0-20 13-30 34-31 1 20-13 31-34 31z" fill={AMARILLO} /></g></>}
        {icono === "gente" && [[22, 0.12], [78, 0.24], [50, 0]].map(([x, d]) => (
          <g key={x} transform={`translate(${x} ${x === 50 ? 52 : 46}) scale(${golpe(k, 0.1 + d) * (x === 50 ? 1 : 0.76)})`}><circle cy={-20} r={12} fill={x === 50 ? AMARILLO : "#FFFFFF"} /><path d="M-21 28V18C-21 4-12-1 0-1s21 5 21 19v10z" fill="#FFFFFF" stroke={NARANJA} strokeWidth={4} /></g>))}
        {icono === "puerta" && (() => { const a = r01(k, 0.35, 0.95, Easing.inOut(Easing.cubic)); return <>
          <path d="M25 88V14h50v74" fill={AMARILLO} fillOpacity={a} {...traza} /><path d="M12 88h76" {...traza} />
          <path d={`M25 14L${75 - 30 * a} ${14 + 9 * a}V${88 + 7 * a}L25 88z`} fill="#FFFFFF" /><circle cx={67 - 28 * a} cy={53 + 4 * a} r={2.5} stroke={NARANJA} fill={NARANJA} /></>; })()}
      </g>
    </svg>
  );
};

const Estrella: React.FC<{ x: number; y: number; w: number; giro: number; s?: number }> = ({ x, y, w, giro, s = 1 }) => (
  <Img src={staticFile("material/marca/estrella.png")} style={{ position: "absolute", left: x - w / 2, top: y - w / 2, width: w, transform: `rotate(${giro}deg) scale(${s})` }} />
);

/** La caja inclinada de BASTIDAS, con el deseo adentro y dos estrellas del post. */
const Deseo: React.FC<JBProps["deseos"][number]> = ({ icono, en, a, x, y }) => {
  const t = useT(); if (t < en || t >= a) return null;
  const k = t - en, s = golpe(t, en), fuera = 1 - r01(t, a - 0.16, a, Easing.in(Easing.cubic)), D = 206;
  return (
    <div style={{ position: "absolute", left: (x / 100) * W - D / 2, top: (y / 100) * H - D / 2 + Math.sin(k * 2.6) * 6, width: D, height: D, transform: `scale(${s * fuera})` }}>
      <div style={{ position: "absolute", inset: 0, transform: "translate(13px,13px) skewX(-10deg)", background: AMARILLO, borderRadius: 34 }} />
      <div style={{ position: "absolute", inset: 0, transform: "skewX(-10deg)", background: NARANJA, border: "6px solid #FFFFFF", boxSizing: "border-box", borderRadius: 34, boxShadow: "0 14px 34px rgba(60,25,0,.4)" }} />
      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}><Dibujo icono={icono} k={k} /></div>
      <Estrella x={D + 6} y={2} w={74} giro={-16 + k * 14} s={golpe(t, en + 0.12)} />
      <Estrella x={-2} y={D - 4} w={50} giro={18 - k * 18} s={golpe(t, en + 0.22)} />
    </div>
  );
};

let lienzo: CanvasRenderingContext2D | null = null;
const ancho = (s: string, clave: boolean) => {
  lienzo ??= document.createElement("canvas").getContext("2d")!;
  lienzo.font = `italic ${clave ? 900 : 700} 100px DINJB`; return lienzo.measureText(s).width / 100;
};
/** Franja inclinada que se despliega de izquierda a derecha con su texto. */
const Franja: React.FC<{ texto: string; en: number; i?: number }> = ({ texto, en, i = 0 }) => {
  const t = useT(), clave = texto.startsWith("*");
  const s = clave ? texto.slice(1).toUpperCase() : texto;
  const fs = Math.min(clave ? 88 : 58, (582 - (clave ? 68 : 48)) / ancho(s, clave)), p = r01(t, en - 0.06, en + 0.16);
  return (
    <div style={{ position: "relative", zIndex: clave ? 2 : 1, height: clave ? 108 : 78, marginTop: i ? -5 : 0, padding: clave ? "0 34px" : "0 24px", display: "flex", alignItems: "center", opacity: t < en - 0.06 ? 0 : 1 }}>
      <div style={{ position: "absolute", inset: 0, transform: `skewX(-10deg) scaleX(${p})`, transformOrigin: "0 50%", borderRadius: 14, background: clave ? NARANJA : "#FFFFFF", boxShadow: clave ? `9px 9px 0 ${AMARILLO}` : "0 6px 18px rgba(60,25,0,.22)" }} />
      <div style={{ position: "relative", fontFamily: "DINJB", fontWeight: clave ? 900 : 700, fontStyle: "italic", fontSize: fs, lineHeight: 1, paddingTop: fs * 0.1, whiteSpace: "nowrap", color: clave ? "#FFFFFF" : CAFE, opacity: r01(t, en, en + 0.14), transform: `translateX(${(1 - p) * -26}px)` }}>{s}</div>
    </div>
  );
};
const Subtitulos: React.FC<{ frases: JBProps["frases"] }> = ({ frases }) => {
  const t = useT(), f = frases.find((q) => t >= q.de - 0.06 && t < q.a);
  if (!f) return null;
  return (
    <div style={{ position: "absolute", left: 0, width: W, top: H * 0.665, transform: "translateY(-50%)", display: "flex", flexDirection: "column", alignItems: "center", opacity: 1 - r01(t, f.a - 0.1, f.a) }}>
      {f.lineas.map(([s, en], i) => <Franja key={i} texto={s} en={en} i={i} />)}
    </div>
  );
};

/** Digitos dorados de motion/digitos.py. El ultimo es un rodillo: `v` 6 -> 7. */
const Numero: React.FC<{ y: number; w: number; en: number; v: number; sale?: number }> = ({ y, w, en, v, sale = 1 }) => {
  const t = useT(), paso = w / 4.02, d = paso * 1.13, alto = d * 1.32;
  const img = (n: number, st?: React.CSSProperties) => <Img src={staticFile(`material/marca/d${n}.png`)} style={{ position: "absolute", left: 0, top: 0, width: d, height: alto, ...st }} />;
  const base = Math.min(7, Math.floor(v)), f = v - base; // el rebote pasa un poco del 7
  return (
    <div style={{ position: "absolute", left: W / 2 - (paso * 3 + d) / 2, top: y, width: paso * 3 + d, height: alto, opacity: sale, filter: "drop-shadow(0 12px 14px rgba(70,28,0,.55))" }}>
      {[2, 0, 2, -1].map((n, i) => {
        const s = golpe(t, en + i * 0.06, 10, 210);
        return (
          <div key={i} style={{ position: "absolute", left: i * paso, top: 0, width: d, height: alto, transform: `translateY(${(1 - s) * 90}px) scale(${s})`, overflow: n < 0 && f > 0 ? "hidden" : "visible" }}>
            {n >= 0 ? img(n) : <>{img(base, { top: -f * alto })}{f > 0 && base < 7 && img(base + 1, { top: (1 - f) * alto })}</>}
          </div>
        );
      })}
    </div>
  );
};

/** «Feliz año» manuscrito que se descubre de izquierda a derecha. */
const Script: React.FC<{ texto: string; en: number; y: number; fs: number; dura?: number }> = ({ texto, en, y, fs, dura = 0.55 }) => {
  const t = useT(), p = r01(t, en, en + dura, Easing.inOut(Easing.quad)) * 125; if (t < en) return null;
  const m = `linear-gradient(100deg,#000 ${p - 14}%,transparent ${p}%)`;
  return (
    <div style={{ position: "absolute", left: 0, width: W, top: y, display: "flex", justifyContent: "center", transform: "rotate(-5deg)", filter: "drop-shadow(0 4px 4px rgba(90,35,0,.7)) drop-shadow(0 0 16px rgba(90,35,0,.55))" }}>
      <div style={{ fontFamily: "AlexJB", fontSize: fs, lineHeight: 1.3, padding: "0 70px", whiteSpace: "nowrap", color: "#FFFFFF", WebkitTextStroke: "3px #FFFFFF", maskImage: m, WebkitMaskImage: m }}>{texto}</div>
    </div>
  );
};

/** Franjas de la cortina del cierre, para los dos cambios de capitulo. En `en` cubren el cuadro. */
const Cortina: React.FC<{ en: number }> = ({ en }) => {
  const t = useT(); if (t < en - 0.32 || t > en + 0.36) return null;
  const x = interpolate(t, [en - 0.32, en, en + 0.36], [W + 700, -560, -4100], cl);
  return <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}><g transform={`translate(${x} 0)`}>
    {[[0, 700, AMARILLO], [690, 260, "#FFFFFF"], [940, 1400, NARANJA], [2330, 130, "#FFFFFF"], [2450, 260, AMARILLO]].map(([a, b, c], i) =>
      <polygon key={i} points={`${a},0 ${+a + +b},0 ${+a + +b + 560},${H} ${+a + 560},${H}`} fill={c as string} />)}</g></svg>;
};

/** Papelillo y estrellas doradas: caen desde arriba. */
const Papelillo: React.FC<{ en: number; a: number; n: number; lados?: boolean }> = ({ en, a, n, lados }) => {
  const t = useT(); if (t < en || t > a) return null;
  return <AbsoluteFill style={{ opacity: 1 - r01(t, a - 0.25, a) }}>{Array.from({ length: n }, (_, i) => {
    const q = (s: string) => random(`pap${en}${i}${s}`), e = t - en - q("d") * 0.9; if (e < 0) return null;
    const y = -60 + e * (520 + q("v") * 520), g = q("g") * 360 + e * (q("w") - 0.5) * 700, w = 14 + q("s") * 16;
    const lado = q("x"), x = (lados ? (lado < 0.5 ? lado * 0.5 : 1 - (1 - lado) * 0.5) : lado) * W + Math.sin(e * 3 + i) * 34;
    if (i % 6 === 0) return <Estrella key={i} x={x} y={y} w={w * 2.4} giro={g} />;
    return <div key={i} style={{ position: "absolute", left: x, top: y, width: w, height: w * 0.55, background: [NARANJA, AMARILLO, "#FFFFFF"][i % 3], transform: `rotate(${g}deg) scaleY(${0.25 + 0.75 * Math.abs(Math.cos(e * 7 + i))})` }} />;
  })}</AbsoluteFill>;
};

/** Borde izquierdo (arriba) de la cortina original del cierre, medido cuadro a cuadro; abajo va 558 px a la
 *  derecha. Las capas de encima se recortan ahi: es la cortina la que las barre. */
const bordeCortina = (cuadro: number) => interpolate(cuadro, [730, 731, 733, 734, 735, 736, 737, 738, 739, 740], [1090, 1030, 900, 805, 690, 560, 390, 200, 60, -60], cl);

export const JesusBastidasAnoNuevo: React.FC<JBProps> = ({ frases, deseos, fuegos, fuegos_cierre, sinPersona }) => {
  const listo = useFuentes(), t = useT(), cuadro = useCurrentFrame();
  if (!listo) return null;
  // El cielo se oscurece un poco para que se lean los fuegos: apenas en sus tomas, mas en el «feliz año».
  const suave = t < 5.8 || t >= 16.6 ? 0.34 : t < 16.6 && !(t >= 12 && t < 14.48) ? 0.2 : 0;
  const noche = (suave + 0.36 * r01(t, FINAL - 0.5, FINAL + 0.4));
  const bx = bordeCortina(cuadro), vivo = cuadro < 742, rueda = 4 + 3 * r01(t, RUEDA + 0.1, RUEDA + 0.62, Easing.out(Easing.back(1.1)));
  const temblor = t > RUEDA + 0.55 ? Math.exp(-(t - RUEDA - 0.55) * 9) * Math.sin(t * 70) * 7 : 0;
  const recorte = cuadro >= 730 ? `polygon(0 0,${bx}px 0,${bx + 558}px ${H}px,0 ${H}px)` : undefined;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <AbsoluteFill style={{ transform: `translateY(${temblor}px) scale(${1 + Math.abs(temblor) * 0.0012})` }}>
        {/* El 243 del original es un cuadro negro entre dos tomas: se repite el 242. */}
        {/* El original sale con una cortina a negro desde el 829: el cierre se congela ahi y termina en naranja. */}
        <Freeze frame={cuadro === 243 ? 242 : 828} active={cuadro > 828 || cuadro === 243}><OffthreadVideo src={staticFile("material/reel-07.mp4")} muted /></Freeze>
        {vivo && <AbsoluteFill style={{ clipPath: recorte }}>
          <AbsoluteFill style={{ opacity: noche, background: "linear-gradient(#0B1230 0%,#1A1836 45%,rgba(60,28,20,.75) 75%,rgba(60,28,20,.5) 100%)" }} />
          <Fuegos lista={fuegos} />
          {/* el logo del video queda bajo el velo: se repone en el mismo sitio (motion/logo.py) */}
          <Img src={staticFile("material/marca/logo-chucho.png")} style={{ position: "absolute", left: 282, top: 184, width: 515, opacity: 0.86 * Math.min(1, noche / 0.2) }} />
          {!sinPersona && cuadro < 739 && <Freeze frame={242} active={cuadro === 243}><OffthreadVideo src={staticFile("material/persona.webm")} transparent muted style={{ position: "absolute", inset: 0 }} /></Freeze>}
        </AbsoluteFill>}
      </AbsoluteFill>
      {/* La cortina original deja una cuña negra abajo a la izquierda en estos cuadros. */}
      {cuadro >= 742 && cuadro <= 747 && <div style={{ position: "absolute", left: 0, top: H * 0.5, width: 300, height: H * 0.5, background: "rgb(253,191,0)", mixBlendMode: "lighten" }} />}
      {deseos.map((d) => <Deseo key={d.en} {...d} />)}
      <Papelillo en={0} a={3.2} n={46} lados />
      {t < 1.56 && <AbsoluteFill style={{ opacity: 1 - r01(t, 1.42, 1.55) }}>
        <Script texto="El año" en={0.16} y={H * 0.548} fs={170} dura={0.35} />
        <Numero y={H * 0.632} w={600} en={0.4} v={6} />
      </AbsoluteFill>}
      <Subtitulos frases={frases} />
      {t >= FINAL && vivo && <AbsoluteFill style={{ clipPath: recorte }}>
        <Papelillo en={FINAL} a={31} n={110} lados />
        <Script texto="Feliz año" en={FINAL + 0.02} y={H * 0.535} fs={190} />
        {t >= 27.05 && t < RUEDA && <div style={{ position: "absolute", left: 0, width: W, top: H * 0.665, display: "flex", flexDirection: "column", alignItems: "center", opacity: 1 - r01(t, RUEDA - 0.1, RUEDA) }}>
          <Franja texto="y un" en={27.15} /><Franja texto="*próspero año" en={27.38} i={1} /></div>}
        {t >= RUEDA && <Numero y={H * 0.648} w={620} en={RUEDA} v={rueda} />}
      </AbsoluteFill>}
      <Cortina en={5.8} /><Cortina en={16.6} />
      {t > 30 && <>
        <Fuegos lista={fuegos_cierre} cohete={false} />
        <Papelillo en={30.5} a={DURACION_JB_S + 1} n={60} lados />
        <Script texto="Feliz" en={30.75} y={H * 0.624} fs={155} />
        {t >= 31.1 && <Numero y={H * 0.698} w={490} en={31.1} v={7} />}
      </>}
    </AbsoluteFill>
  );
};
