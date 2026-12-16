import React, { useEffect, useState } from "react";
import {
  AbsoluteFill,
  Audio,
  cancelRender,
  continueRender,
  delayRender,
  Easing,
  interpolate,
  OffthreadVideo,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import greatVibes from "./fuentes/great-vibes.ttf";
import montserrat from "./fuentes/montserrat.ttf";

/**
 * Julissa Katherin CX — Video 03 «Tips de creacion de contenido» (julissa-k-video-03-tips).
 * Pedido de Mauricio (2026-12-16): subtitulos elegantes (script + basica, sutiles), TIP 1/2/3
 * grandes y tenues DETRAS de Julissa, y motion que explique cada tip.
 *
 * Capas: video -> titulo TIP + graficos "de fondo" -> Julissa recortada (persona.webm, alfa de
 * motion/mascara.py) -> graficos "de encima" -> subtitulos.
 * Identidad: la de su logo (firma en script + palo seco fino, negro/blanco). Script = Great Vibes
 * (la mas cercana a la firma), basica = Montserrat Light. El champan sale del satin de su ropa.
 *
 *  - TIP 01 (4,3-24,5 s, pared blanca): regla del 80/20 = un anillo fino que se dibuja detras de
 *    ella; el arco del 80 % se llena en «el 80 %», tres puntos en inspirar/educar/resolver, y el
 *    del 20 % en «el 20 %» (vender).
 *  - TIP 02 (24,5-34,8 s, escalera): detras de camaras = visor de camara (REC, tiempo, esquinas,
 *    cuadro de foco que se fija en «confianza»); en «lado humano» el visor se va (la luz calida ya viene en el export).
 *  - TIP 03 (34,85-45,15 s, gris): antes y despues = la imagen pasa a blanco y negro (antes) y una
 *    cortina con tirador revela el color (despues); en «impacto» una onda sale detras de ella.
 *  - 45,15-50,05: el original queda en negro; ahi entra la firma animada (destello blanco).
 */

export const FPS_JKT = 59.94;
export const DURACION_JKT_S = 50.05;

const VIDEO = "material/video-03-tips.mp4";
const PERSONA = "material/persona.webm";
const LOGO = "material/logo/logo-julissa-k-9x16.mp4";

const SCRIPT = '"Great Vibes", cursive';
const BASE = '"Montserrat", sans-serif';
const CHAMPAN = "#C9AE7E";
const ORO = "#8E7146"; // lineas sobre la pared blanca
const TAUPE = "#3B3228";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const tramo = (t: number, a: number, b: number, ease = Easing.out(Easing.cubic)) =>
  interpolate(t, [a, b], [0, 1], { ...clamp, easing: ease });

// --- tomas (cortes del export de Mauricio) ---------------------------------------------------
const TIPS = [
  { n: "01", desde: 4.3, hasta: 24.5, color: TAUPE, opac: 0.15, y: 17 },
  { n: "02", desde: 24.6, hasta: 34.78, color: TAUPE, opac: 0.2, y: 15 },
  { n: "03", desde: 34.86, hasta: 45.1, color: "#FFFFFF", opac: 0.24, y: 15 },
];
const FIN_VIDEO = 45.15;

// --- subtitulos: [primera palabra, ultima palabra] (1 = primera de captions.json) ------------
// *x* = script grande · _x_ = script chica · / parte la linea. "primer tip" y "tip numero
// dos/tres" no se subtitulan: los dice el titulo de fondo.
type Frase = { texto: string; de: number; a: number };
const FRASES: Frase[] = [
  { texto: "Tips de creación / de contenido", de: 1, a: 5 },
  { texto: "para / *marketing digital*", de: 6, a: 8 },
  { texto: "aplica la regla / del *80/20*", de: 11, a: 15 },
  { texto: "es decir que / el 80 %", de: 16, a: 20 },
  { texto: "del contenido / que subas", de: 21, a: 24 },
  { texto: "dedícalo netamente / a _generar valor_", de: 25, a: 30 },
  { texto: "es decir, / a _inspirar_,", de: 31, a: 35 },
  { texto: "a _educar_", de: 36, a: 37 },
  { texto: "o a / _resolver dudas_", de: 38, a: 40 },
  { texto: "y solamente / el *20 %*", de: 41, a: 44 },
  { texto: "lo vas a enfocar / a _vender_", de: 45, a: 50 },
  { texto: "tu producto / o tu servicio", de: 51, a: 55 },
  { texto: "registra el / *detrás de cámaras*", de: 59, a: 63 },
  { texto: "así le generas / a tu cliente", de: 64, a: 69 },
  { texto: "mucha _confianza_", de: 70, a: 71 },
  { texto: "y le das / a conocer", de: 72, a: 76 },
  { texto: "tu *lado humano*", de: 77, a: 79 },
  { texto: "registra / el _antes_ y el _después_", de: 83, a: 88 },
  { texto: "de tu servicio / o producto", de: 89, a: 93 },
  { texto: "generando / _evidencia_", de: 94, a: 96 },
  { texto: "y un *impacto* / a tu cliente", de: 97, a: 101 },
];
const SUB_Y = 67; // % del alto: sobre el vestido en las tres tomas

type Palabra = { text: string; startMs: number; endMs: number };

const useDatos = () => {
  const [palabras, setPalabras] = useState<Palabra[] | null>(null);
  const [espera] = useState(() => delayRender("captions + fuentes JulissaKTips"));
  useEffect(() => {
    const fuentes = [
      new FontFace("Great Vibes", `url(${greatVibes}) format("truetype")`),
      new FontFace("Montserrat", `url(${montserrat}) format("truetype")`, { weight: "100 900" }),
    ];
    Promise.all([
      ...fuentes.map((f) => f.load().then((x: FontFace) => document.fonts.add(x))),
      fetch(staticFile("subtitulos/captions.json")).then((r) => r.json() as Promise<Palabra[]>).then((j) => setPalabras(j)),
    ]).then(() => continueRender(espera)).catch((e) => cancelRender(e));
  }, [espera]);
  return palabras;
};

// ---------------------------------------------------------------------------------------------
// Subtitulos
// ---------------------------------------------------------------------------------------------
type Trozo = { txt: string; tipo: "base" | "chica" | "grande"; linea: number };

const partir = (texto: string): Trozo[] => {
  const out: Trozo[] = [];
  texto.split(" / ").forEach((linea, li) => {
    const re = /(\*[^*]+\*|_[^_]+_)/g;
    linea.split(re).filter((s) => s.trim()).forEach((seg) => {
      const tipo = seg.startsWith("*") ? "grande" : seg.startsWith("_") ? "chica" : "base";
      const limpio = tipo === "base" ? seg : seg.slice(1, -1);
      limpio.split(" ").filter(Boolean).forEach((w) => out.push({ txt: w, tipo, linea: li }));
    });
  });
  return out;
};

const Subtitulos: React.FC<{ palabras: Palabra[]; t: number }> = ({ palabras, t }) => {
  const { width: W, height: H } = useVideoConfig();
  const idx = FRASES.findIndex((f, i) => {
    const ini = palabras[f.de - 1].startMs / 1000 - 0.12;
    const sig = FRASES[i + 1];
    const fin = Math.min(palabras[f.a - 1].endMs / 1000 + 0.35, sig ? palabras[sig.de - 1].startMs / 1000 - 0.12 : 99);
    return t >= ini && t < fin;
  });
  if (idx < 0) return null;
  const f = FRASES[idx];
  const sig = FRASES[idx + 1];
  const fin = Math.min(palabras[f.a - 1].endMs / 1000 + 0.35, sig ? palabras[sig.de - 1].startMs / 1000 - 0.12 : 99);
  const trozos = partir(f.texto);
  // tiempos: reparto lineal de las palabras de whisper sobre los trozos (los conteos casi calzan)
  const n = f.a - f.de + 1;
  const tiempoDe = (k: number) => {
    const w = Math.min(n - 1, Math.floor((k * n) / trozos.length));
    return palabras[f.de - 1 + w].startMs / 1000 - 0.08;
  };
  const sale = tramo(t, fin - 0.22, fin, Easing.in(Easing.quad));
  const lineas = Math.max(...trozos.map((x) => x.linea)) + 1;
  const tam = W * 0.05;
  return (
    <div style={{
      position: "absolute", left: W * 0.08, width: W * 0.84, top: (SUB_Y / 100) * H, transform: "translateY(-50%)",
      display: "flex", flexDirection: "column", alignItems: "center", opacity: 1 - sale,
      filter: sale > 0.01 ? `blur(${sale * 6}px)` : undefined,
    }}>
      {Array.from({ length: lineas }, (_, li) => (
        <div key={li} style={{ display: "flex", alignItems: "baseline", justifyContent: "center", gap: tam * 0.32, lineHeight: 1.05 }}>
          {trozos.map((tr, k) => {
            if (tr.linea !== li) return null;
            const e = tramo(t, tiempoDe(k), tiempoDe(k) + 0.42);
            const script = tr.tipo !== "base";
            const size = tr.tipo === "grande" ? tam * 2.3 : tr.tipo === "chica" ? tam * 1.55 : tam;
            return (
              <span key={k} style={{
                fontFamily: script ? SCRIPT : BASE,
                fontWeight: script ? 400 : 300,
                fontSize: size,
                letterSpacing: script ? 0 : "0.06em",
                color: tr.tipo === "grande" ? "#FFF6E6" : "#FFFFFF",
                opacity: e,
                transform: `translateY(${(1 - e) * 14}px)`,
                filter: e < 0.99 ? `blur(${(1 - e) * 5}px)` : undefined,
                textShadow: "0 1px 2px rgba(0,0,0,0.35), 0 2px 14px rgba(0,0,0,0.25)",
                marginTop: tr.tipo === "grande" ? -tam * 0.35 : 0,
                paddingRight: script ? tam * 0.12 : 0, // el remate de la script no se corta
              }}>{tr.txt}</span>
            );
          })}
        </div>
      ))}
    </div>
  );
};

// ---------------------------------------------------------------------------------------------
// TIP 0N, grande y tenue, detras de ella
// ---------------------------------------------------------------------------------------------
const TituloTip: React.FC<{ t: number }> = ({ t }) => {
  const { width: W, height: H } = useVideoConfig();
  const tip = TIPS.find((x) => t >= x.desde - 0.05 && t < x.hasta + 0.05);
  if (!tip) return null;
  const lt = t - tip.desde;
  const entra = tramo(lt, 0, 1.1, Easing.out(Easing.quad));
  const sale = tramo(t, tip.hasta - 0.35, tip.hasta, Easing.in(Easing.quad));
  const deriva = lt * 6; // nunca quieto (M1)
  // cede el protagonismo cuando entra el grafico del tip (anillo, antes/despues)
  const cede = Math.max(tramo(t, T80.regla, T80.regla + 0.8) * (1 - tramo(t, T80.fin - 0.5, T80.fin)),
    tramo(t, TAD.antes - 0.2, TAD.antes + 0.4) * (1 - tramo(t, TAD.evidencia, TAD.evidencia + 0.6)));
  const op = tip.opac * entra * (1 - sale) * (1 - 0.55 * cede);
  return (
    <div style={{
      position: "absolute", left: 0, right: 0, top: (tip.y / 100) * H, transform: `translateY(-50%) translateY(${(1 - entra) * 40 - deriva * 0.4}px)`,
      display: "flex", alignItems: "center", justifyContent: "center", opacity: op,
      filter: entra < 0.99 ? `blur(${(1 - entra) * 12}px)` : undefined, color: tip.color,
    }}>
      <span style={{ fontFamily: SCRIPT, fontSize: W * 0.25, marginRight: W * 0.01, transform: `translate(${-deriva}px, ${W * 0.02}px)` }}>Tip</span>
      <span style={{ fontFamily: BASE, fontWeight: 200, fontSize: W * 0.33, letterSpacing: "-0.02em", transform: `translateX(${deriva}px)` }}>{tip.n}</span>
    </div>
  );
};

// ---------------------------------------------------------------------------------------------
// TIP 01 — anillo 80/20 (fondo)
// ---------------------------------------------------------------------------------------------
const T80 = { regla: 5.9, ochenta: 8.75, inspirar: 15.35, educar: 16.45, resolver: 17.55, veinte: 19.85, vender: 22.15, fin: 24.3 };

const Anillo8020: React.FC<{ t: number }> = ({ t }) => {
  const { width: W, height: H } = useVideoConfig();
  if (t < T80.regla - 0.1 || t > T80.fin + 0.1) return null;
  const cx = W * 0.5;
  const cy = H * 0.355;
  const R = W * 0.43;
  const C = 2 * Math.PI * R;
  const gira = -90 + (t - T80.regla) * 1.2; // rota muy lento
  const dibuja = tramo(t, T80.regla, T80.regla + 1.3, Easing.inOut(Easing.cubic));
  const a80 = tramo(t, T80.ochenta, T80.ochenta + 1.6, Easing.inOut(Easing.cubic));
  const a20 = tramo(t, T80.veinte, T80.veinte + 1.0, Easing.inOut(Easing.cubic));
  const sale = tramo(t, T80.fin - 0.45, T80.fin, Easing.in(Easing.quad));
  const pulso = (x: number) => Math.exp(-Math.pow((t - x - 0.15) / 0.25, 2));
  // los tres puntos sobre el arco del 80 % (inspirar, educar, resolver)
  const puntos = [T80.inspirar, T80.educar, T80.resolver].map((x, i) => {
    const ang = ((-90 + gira + 90) + 360 * 0.8 * (0.2 + i * 0.3)) * (Math.PI / 180);
    return { x: cx + R * Math.cos(ang - Math.PI / 2), y: cy + R * Math.sin(ang - Math.PI / 2), e: tramo(t, x, x + 0.35, Easing.out(Easing.back(2))) };
  });
  return (
    <svg width={W} height={H} style={{ position: "absolute", inset: 0, opacity: 1 - sale }}>
      <defs>
        <linearGradient id="oro80" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={ORO} />
          <stop offset="100%" stopColor={CHAMPAN} />
        </linearGradient>
      </defs>
      <g transform={`rotate(${gira} ${cx} ${cy})`}>
        {/* guia fina */}
        <circle cx={cx} cy={cy} r={R} fill="none" stroke={TAUPE} strokeOpacity={0.28} strokeWidth={2}
          strokeDasharray={`${C * dibuja} ${C}`} />
        {/* 80 % */}
        <circle cx={cx} cy={cy} r={R} fill="none" stroke="url(#oro80)" strokeWidth={9 + 4 * pulso(T80.ochenta)} strokeLinecap="round"
          strokeDasharray={`${C * 0.8 * a80 - 14} ${C}`} strokeDashoffset={-7} opacity={a80 > 0 ? 0.9 : 0} />
        {/* 20 % */}
        <circle cx={cx} cy={cy} r={R} fill="none" stroke={TAUPE} strokeWidth={5} strokeLinecap="round"
          strokeDasharray={`${C * 0.2 * a20 - 14} ${C}`} strokeDashoffset={-(C * 0.8 + 7)} opacity={a20 > 0 ? 0.75 : 0} />
        {/* marcas de 10 % */}
        {Array.from({ length: 10 }, (_, i) => {
          const an = (i / 10) * 2 * Math.PI;
          const e = tramo(dibuja, i / 10, i / 10 + 0.1);
          return <line key={i} x1={cx + (R - 16) * Math.cos(an)} y1={cy + (R - 16) * Math.sin(an)} x2={cx + (R + 16) * Math.cos(an)} y2={cy + (R + 16) * Math.sin(an)}
            stroke={TAUPE} strokeOpacity={0.35 * e} strokeWidth={2} />;
        })}
      </g>
      {puntos.map((p, i) => (
        <g key={i} opacity={p.e}>
          <circle cx={p.x} cy={p.y} r={30 * p.e} fill="none" stroke={CHAMPAN} strokeWidth={2} opacity={0.6} />
          <circle cx={p.x} cy={p.y} r={11 * p.e} fill="#FFFFFF" stroke={ORO} strokeWidth={3} />
        </g>
      ))}
    </svg>
  );
};

// Las cifras del anillo van ENCIMA de ella (en la pared, a los lados de la cabeza)
const Cifras8020: React.FC<{ t: number }> = ({ t }) => {
  const { width: W, height: H } = useVideoConfig();
  if (t < T80.ochenta - 0.1 || t > T80.fin + 0.1) return null;
  const sale = tramo(t, T80.fin - 0.45, T80.fin, Easing.in(Easing.quad));
  const e80 = tramo(t, T80.ochenta, T80.ochenta + 0.7);
  const e20 = tramo(t, T80.veinte, T80.veinte + 0.7);
  const n80 = Math.round(80 * tramo(t, T80.ochenta, T80.ochenta + 1.6, Easing.inOut(Easing.cubic)));
  const n20 = Math.round(20 * tramo(t, T80.veinte, T80.veinte + 1.0, Easing.inOut(Easing.cubic)));
  const eVal = tramo(t, 13.3, 13.9);
  const eVen = tramo(t, T80.vender, T80.vender + 0.6);
  const bloque = (x: number, e: number, num: number, palabra: string, ep: number, alinea: "flex-start" | "flex-end") => (
    <div style={{
      position: "absolute", top: H * 0.33, [alinea === "flex-start" ? "left" : "right"]: W * x,
      display: "flex", flexDirection: "column", alignItems: alinea, opacity: e * (1 - sale),
      transform: `translateY(${(1 - e) * 20}px)`, filter: e < 0.99 ? `blur(${(1 - e) * 8}px)` : undefined, color: TAUPE,
    }}>
      <div style={{ fontFamily: BASE, fontWeight: 200, fontSize: W * 0.105, lineHeight: 1, letterSpacing: "-0.02em" }}>
        {num}<span style={{ fontSize: W * 0.05, marginLeft: 4 }}>%</span>
      </div>
      <div style={{ fontFamily: SCRIPT, fontSize: W * 0.075, lineHeight: 0.9, color: ORO, opacity: ep, transform: `translateY(${(1 - ep) * 10}px)` }}>{palabra}</div>
    </div>
  );
  return (
    <>
      {bloque(0.045, e80, n80, "valor", eVal, "flex-start")}
      {bloque(0.045, e20, n20, "venta", eVen, "flex-end")}
    </>
  );
};

// ---------------------------------------------------------------------------------------------
// TIP 02 — visor de camara (encima)
// ---------------------------------------------------------------------------------------------
const TBTS = { entra: 26.45, confianza: 31.0, humano: 33.95, fin: 34.78 }; // corte a la toma gris: 34,82

const Visor: React.FC<{ t: number }> = ({ t }) => {
  const { width: W, height: H } = useVideoConfig();
  if (t < TBTS.entra - 0.05 || t > TBTS.humano + 0.6) return null;
  const lt = t - TBTS.entra;
  const e = tramo(lt, 0, 0.5, Easing.out(Easing.cubic));
  const sale = tramo(t, TBTS.humano - 0.1, TBTS.humano + 0.5, Easing.in(Easing.quad));
  const op = e * (1 - sale);
  // esquinas: entran desde afuera
  const m = W * 0.065 + (1 - e) * 40;
  const top = H * 0.1 + (1 - e) * 40;
  const bot = H * 0.79 - (1 - e) * 40;
  const L = W * 0.09;
  const esquina = (x: number, y: number, sx: number, sy: number) => (
    <path d={`M ${x} ${y + sy * L} L ${x} ${y} L ${x + sx * L} ${y}`} fill="none" stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" />
  );
  // cuadro de foco sobre la cara: busca (oscila y se achica) y se fija en «confianza»
  const fija = tramo(t, TBTS.confianza, TBTS.confianza + 0.35, Easing.out(Easing.back(2.5)));
  const busca = 1 - tramo(t, TBTS.entra + 0.4, TBTS.confianza, Easing.inOut(Easing.cubic));
  const fx = W * 0.53 + Math.sin(lt * 3.1) * 22 * busca;
  const fy = H * 0.215 + Math.cos(lt * 2.3) * 16 * busca;
  const fw = W * (0.3 + 0.12 * busca) * (1 - 0.06 * fija);
  const fh = fw * 1.15;
  const colorFoco = fija > 0.5 ? CHAMPAN : "#FFFFFF";
  const fl = fw * 0.16;
  const rec = Math.floor(lt * 1.6) % 2 === 0;
  const frames = Math.floor(t * 30);
  const tc = `00:00:${String(Math.floor(lt + 12)).padStart(2, "0")}:${String(frames % 30).padStart(2, "0")}`;
  const mono = { fontFamily: BASE, fontWeight: 400, fontSize: W * 0.03, letterSpacing: "0.14em", color: "#FFFFFF" };
  return (
    <AbsoluteFill style={{ opacity: op, filter: "drop-shadow(0 1px 3px rgba(0,0,0,0.35))" }}>
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        {esquina(m, top, 1, 1)}
        {esquina(W - m, top, -1, 1)}
        {esquina(m, bot, 1, -1)}
        {esquina(W - m, bot, -1, -1)}
        {/* cruz central fina */}
        <g stroke="#FFFFFF" strokeOpacity={0.5} strokeWidth={2}>
          <line x1={W / 2 - 18} y1={H * 0.445} x2={W / 2 + 18} y2={H * 0.445} />
          <line x1={W / 2} y1={H * 0.445 - 18} x2={W / 2} y2={H * 0.445 + 18} />
        </g>
        {/* foco */}
        <g stroke={colorFoco} strokeWidth={3 + fija} fill="none" strokeLinecap="round">
          {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sy], i) => {
            const x = fx + (sx * fw) / 2;
            const y = fy + (sy * fh) / 2;
            return <path key={i} d={`M ${x} ${y - sy * fl} L ${x} ${y} L ${x - sx * fl} ${y}`} />;
          })}
        </g>
      </svg>
      {/* REC y tiempo */}
      <div style={{ position: "absolute", left: m + 26, top: top + 22, display: "flex", alignItems: "center", gap: 14, ...mono }}>
        <div style={{ width: W * 0.022, height: W * 0.022, borderRadius: "50%", background: "#E0483E", opacity: rec ? 1 : 0.25 }} />
        REC
      </div>
      <div style={{ position: "absolute", right: m + 26, top: top + 22, ...mono }}>{tc}</div>
      <div style={{ position: "absolute", left: m + 26, top: bot - 22 - W * 0.04, ...mono, fontSize: W * 0.026, opacity: 0.85 }}>4K · 60 FPS</div>
      {/* AF bloqueado */}
      <div style={{
        position: "absolute", left: fx - fw / 2, top: fy + fh / 2 + 14, ...mono, fontSize: W * 0.024, color: CHAMPAN,
        opacity: fija, transform: `translateY(${(1 - fija) * 8}px)`,
      }}>AF · LOCK</div>
    </AbsoluteFill>
  );
};

// en «lado humano» entra una luz calida (encima, en pantalla)
const LuzCalida: React.FC<{ t: number }> = ({ t }) => {
  const { width: W, height: H } = useVideoConfig();
  const e = tramo(t, TBTS.humano - 0.2, TBTS.humano + 0.6) * (1 - tramo(t, TBTS.fin - 0.25, TBTS.fin + 0.05));
  if (e <= 0) return null;
  const x = 20 + (t - TBTS.humano) * 18;
  return (
    <AbsoluteFill style={{
      mixBlendMode: "screen", opacity: e * 0.3,
      background: `radial-gradient(ellipse 45% 32% at ${x}% 28%, rgba(255,196,130,0.9) 0%, rgba(255,160,90,0.35) 45%, rgba(0,0,0,0) 75%)`,
      width: W, height: H,
    }} />
  );
};

// ---------------------------------------------------------------------------------------------
// TIP 03 — antes / despues
// ---------------------------------------------------------------------------------------------
const TAD = { antes: 38.15, despues: 39.1, barre: 39.15, barreFin: 41.0, evidencia: 42.3, impacto: 43.5, fin: 45.1 };

// posicion de la cortina (en fraccion del ancho): lo que queda a la DERECHA es «antes»
const cortina = (t: number) => interpolate(t, [TAD.barre, TAD.barreFin], [0.0, 1.0], { ...clamp, easing: Easing.inOut(Easing.cubic) });

const RotulosAD: React.FC<{ t: number }> = ({ t }) => {
  const { width: W, height: H } = useVideoConfig();
  if (t < TAD.antes - 0.1 || t > TAD.evidencia + 0.3) return null;
  const c = cortina(t);
  const eA = tramo(t, TAD.antes, TAD.antes + 0.45) * (1 - tramo(t, TAD.barreFin - 0.4, TAD.barreFin));
  const eD = tramo(t, TAD.despues, TAD.despues + 0.45) * (1 - tramo(t, TAD.evidencia - 0.1, TAD.evidencia + 0.3));
  const enBarrido = t >= TAD.barre && t <= TAD.barreFin + 0.3;
  const eLinea = tramo(t, TAD.barre - 0.05, TAD.barre + 0.15) * (1 - tramo(t, TAD.barreFin, TAD.barreFin + 0.3));
  const rot = (txt: string, x: number, e: number, al: "left" | "right") => (
    <div style={{
      position: "absolute", top: H * 0.095, [al]: W * x, fontFamily: SCRIPT, fontSize: W * 0.1, color: "#FFFFFF",
      opacity: e, transform: `translateY(${(1 - e) * 12}px)`, textShadow: "0 2px 12px rgba(0,0,0,0.3)",
    }}>{txt}</div>
  );
  return (
    <>
      {rot("antes", 0.08, eA, "right")}
      {rot("después", 0.08, eD, "left")}
      {enBarrido && (
        <div style={{ position: "absolute", left: c * W - 1.5, top: 0, width: 3, height: H, background: "rgba(255,255,255,0.9)", opacity: eLinea, boxShadow: "0 0 18px rgba(255,255,255,0.6)" }}>
          <div style={{
            position: "absolute", left: -W * 0.04 + 1.5, top: H * 0.5 - W * 0.04, width: W * 0.08, height: W * 0.08, borderRadius: "50%",
            border: "3px solid #FFFFFF", background: "rgba(255,255,255,0.18)", backdropFilter: "blur(6px)",
            display: "flex", alignItems: "center", justifyContent: "center", color: "#FFFFFF", fontFamily: BASE, fontWeight: 300, fontSize: W * 0.035,
          }}>‹ ›</div>
        </div>
      )}
    </>
  );
};

// evidencia: un obturador (destello corto + esquinas de foto que se cierran) · impacto: onda detras
const Evidencia: React.FC<{ t: number }> = ({ t }) => {
  const { width: W, height: H } = useVideoConfig();
  const lt = t - TAD.evidencia;
  if (lt < -0.05 || lt > 1.3) return null;
  const flash = Math.exp(-Math.pow(lt / 0.09, 2)) * 0.5;
  const cierra = tramo(lt, 0, 0.35, Easing.out(Easing.cubic));
  const op = 1 - tramo(lt, 0.9, 1.3);
  const ins = 0.06 + 0.03 * cierra;
  const x0 = W * ins, x1 = W * (1 - ins), y0 = H * 0.09 + H * 0.02 * cierra, y1 = H * 0.79 - H * 0.02 * cierra;
  const L = W * 0.07;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ background: "#FFFFFF", opacity: flash }} />
      <svg width={W} height={H} style={{ position: "absolute", inset: 0, opacity: op }}>
        <g stroke={CHAMPAN} strokeWidth={4} fill="none" strokeLinecap="round">
          <path d={`M ${x0} ${y0 + L} L ${x0} ${y0} L ${x0 + L} ${y0}`} />
          <path d={`M ${x1 - L} ${y0} L ${x1} ${y0} L ${x1} ${y0 + L}`} />
          <path d={`M ${x0} ${y1 - L} L ${x0} ${y1} L ${x0 + L} ${y1}`} />
          <path d={`M ${x1 - L} ${y1} L ${x1} ${y1} L ${x1} ${y1 - L}`} />
        </g>
      </svg>
    </AbsoluteFill>
  );
};

const Onda: React.FC<{ t: number }> = ({ t }) => {
  const { width: W, height: H } = useVideoConfig();
  const lt = t - TAD.impacto;
  if (lt < 0 || lt > 1.7) return null;
  return (
    <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
      {[0, 0.22, 0.44].map((d, i) => {
        const k = tramo(lt - d, 0, 1.2, Easing.out(Easing.cubic));
        if (lt - d < 0) return null;
        return <circle key={i} cx={W * 0.5} cy={H * 0.3} r={W * (0.1 + 0.62 * k)} fill="none" stroke="#FFFFFF" strokeWidth={3 - 2 * k} opacity={(1 - k) * 0.55} />;
      })}
    </svg>
  );
};

// ---------------------------------------------------------------------------------------------
// Escena: video + fondo + persona + encima. `bn` = version «antes» (blanco y negro, plana)
// ---------------------------------------------------------------------------------------------
const Escena: React.FC<{ t: number; bn?: boolean; sinPersona?: boolean }> = ({ t, bn, sinPersona }) => {
  const filtro = bn ? "grayscale(1) contrast(0.82) brightness(0.92)" : undefined;
  return (
    <AbsoluteFill style={{ filter: filtro }}>
      <OffthreadVideo src={staticFile(VIDEO)} muted />
      <TituloTip t={t} />
      <Anillo8020 t={t} />
      <Onda t={t} />
      {!sinPersona && <OffthreadVideo src={staticFile(PERSONA)} transparent muted />}
    </AbsoluteFill>
  );
};

// sinPersona: vista previa mientras se calcula la mascara
export const JulissaKTips: React.FC<{ sinPersona?: boolean }> = ({ sinPersona }) => {
  const frame = useCurrentFrame();
  const { fps, width: W, height: H } = useVideoConfig();
  const t = frame / fps;
  const palabras = useDatos();
  const c = cortina(t);
  const antesVisible = t >= TAD.antes && t < TAD.barreFin + 0.02;
  const eBN = tramo(t, TAD.antes, TAD.antes + 0.35);
  // destello blanco hacia el logo
  const destello = interpolate(t, [FIN_VIDEO - 0.25, FIN_VIDEO, FIN_VIDEO + 0.5], [0, 0.95, 0], clamp);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Sequence durationInFrames={Math.round(FIN_VIDEO * fps) + 2}>
        <Escena t={t} sinPersona={sinPersona} />
        {antesVisible && (
          <AbsoluteFill style={{ clipPath: `inset(0 0 0 ${c * 100}%)`, opacity: eBN }}>
            <Escena t={t} bn sinPersona={sinPersona} />
          </AbsoluteFill>
        )}
        <Cifras8020 t={t} />
        <Visor t={t} />
        {/* sin LuzCalida: el export ya trae su fuga de luz en 34,5-35,2 y juntas queman la imagen */}
        <RotulosAD t={t} />
        <Evidencia t={t} />
      </Sequence>
      <Sequence from={Math.round(FIN_VIDEO * fps)}>
        <OffthreadVideo src={staticFile(LOGO)} muted playbackRate={1.35} startFrom={Math.round(0.35 * fps)} />
      </Sequence>
      {/* el audio del original entero: voz + musica, que sigue bajo el logo */}
      <Audio src={staticFile(VIDEO)} volume={0.56} /> {/* el export llega a -9 LUFS y toca 0 dBFS: -5 dB lo deja en ~-14 */}
      {palabras && <Subtitulos palabras={palabras} t={t} />}
      <AbsoluteFill style={{ background: "#FFFFFF", opacity: destello, width: W, height: H }} />
    </AbsoluteFill>
  );
};
