import React, { useEffect, useState } from "react";
import {
  AbsoluteFill,
  Audio,
  cancelRender,
  continueRender,
  delayRender,
  Easing,
  Img,
  interpolate,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { SaludCanCierre } from "./SaludCanCierre";

/**
 * Transicion del logo viejo de Salud Can (placa cian) al nuevo (la S del perro y el gato),
 * contada por la voz en off «Cambiamos de logo... pero no de corazon» (material/voz/voz.mp3).
 * Render con --public-dir=../salud-can-transicion-logo
 *
 * Minimalista: un motivo por frase, linea blanca, el ambar solo de acento.
 *  «Cambiamos de logo»            el logo viejo entra sobre el fondo marino con el patron.
 *  «pero no de corazon»           el logo viejo se va; se dibuja un corazon que late en «corazon».
 *  (pausa)                        del corazon se abre la cortina del video 01 (ambar y azul).
 *  «la misma casa / calidad /     tres iconos de linea se dibujan en fila, con su palabra; en
 *   amor por tu mascota»          «mascota» aparece una huella dentro del corazon.
 *  «Salud Can, casa veterinaria»  los iconos se recogen; el perro y el gato encajan en «Salud»,
 *                                 entran «SaludCan» y «CASA VETERINARIA» (SaludCanCierre).
 *  «Nueva imagen, la esencia      dos lineas de texto debajo del logo.
 *   de siempre»
 * Tiempos de la voz: subtitulos/captions.json (whisper). Sonido: audio/sonido.py.
 */

// Tabla de tiempos (s, sobre la voz). Una correccion es cambiar un numero.
const T = {
  viejoEntra: 0.05, // «Cambiamos»
  viejoSale: [1.35, 1.75], // «pero»
  corazonDibuja: [1.7, 2.2],
  latidos: [2.22, 2.6], // «corazon»
  cortina: 2.95, // los circulos se abren desde el corazon
  corazonSale: [3.0, 3.25],
  casa: 3.25, // «La misma casa» (casa 3,78)
  calidad: 4.6, // «la misma calidad» (calidad 5,1)
  amor: 5.85, // «el mismo amor» (amor 6,38)
  huella: 6.85, // «mascota»
  iconosSalen: [7.5, 7.85],
  encaje: 8.15, // «Salud»: el perro y el gato se tocan y entra el wordmark
  tagline: 9.3, // «casa veterinaria»
  nueva: 10.8, // «Nueva imagen»
  esencia: 12.0, // «la esencia de siempre»
};
export const DURACION_SCT_S = 14.8;

const W = 1080;
const MARINO = "#06244A";
const MARINO_OSCURO = "#031631";
const CIAN = "#0398C2"; // el color del logo viejo
const AMBAR = "#F5A20A";
const FUENTE = '"Causten Round", sans-serif';
const ANCHO_VIEJO = 820;
const ALTO_VIEJO = (ANCHO_VIEJO * 668) / 1600;
const CENTRO = { x: W / 2, y: 930 }; // logo viejo, corazon y origen de la cortina

const ENTRA = Easing.bezier(0.16, 1, 0.3, 1);
const lerp = (s: number, a: number[], b: number[], ease?: (x: number) => number) =>
  interpolate(s, a, b, { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });

const useCausten = () => {
  const [espera] = useState(() => delayRender("Causten Round"));
  useEffect(() => {
    const f = [
      new FontFace("Causten Round", `url(${staticFile("material/fuentes/caustenround-medium.otf")}) format("opentype")`, { weight: "500" }),
      new FontFace("Causten Round", `url(${staticFile("material/fuentes/caustenround-bold.otf")}) format("opentype")`, { weight: "700" }),
    ];
    Promise.all(f.map((x) => x.load()))
      .then(() => { f.forEach((x) => document.fonts.add(x)); continueRender(espera); })
      .catch((e: unknown) => cancelRender(e));
  }, [espera]);
};

// ---------- iconos de linea (viewBox 100x100) ----------
const P_CORAZON =
  "M50 84 C22 66 12 50 12 37 C12 25 21 17 32 17 C40 17 46 21 50 28 C54 21 60 17 68 17 C79 17 88 25 88 37 C88 50 78 66 50 84 Z";
const P_CASA = "M14 50 L50 19 L86 50 M25 41 L25 83 L75 83 L75 41 M43 83 L43 63 L57 63 L57 83";
const P_ESTRELLA = (() => {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 37 : 16;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    pts.push(`${(50 + r * Math.cos(a)).toFixed(1)} ${(53 + r * Math.sin(a)).toFixed(1)}`);
  }
  return `M${pts.join(" L")} Z`;
})();

/** Trazo que se dibuja: p de 0 a 1. */
const Trazo: React.FC<{ d: string; p: number; ancho?: number; color?: string }> = ({ d, p, ancho = 4.5, color = "white" }) => (
  <path
    d={d}
    pathLength={1}
    fill="none"
    stroke={color}
    strokeWidth={ancho}
    strokeLinecap="round"
    strokeLinejoin="round"
    strokeDasharray="1 1"
    strokeDashoffset={1 - p}
  />
);

const Huella: React.FC<{ e: number }> = ({ e }) => (
  <g transform={`translate(50 52) scale(${e}) translate(-50 -52)`} fill="white">
    <ellipse cx={50} cy={60} rx={10} ry={8.5} />
    <circle cx={37.5} cy={47} r={4.6} />
    <circle cx={46} cy={41} r={4.6} />
    <circle cx={54} cy={41} r={4.6} />
    <circle cx={62.5} cy={47} r={4.6} />
  </g>
);

const Grano: React.FC<{ frame: number }> = ({ frame }) => (
  <AbsoluteFill style={{ opacity: 0.07, mixBlendMode: "overlay" }}>
    <svg width="100%" height="100%">
      <filter id="grano-sct">
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={Math.floor(frame / 2)} />
        <feColorMatrix type="saturate" values="0" />
      </filter>
      <rect width="100%" height="100%" filter="url(#grano-sct)" />
    </svg>
  </AbsoluteFill>
);

// ---------- acto 1: fondo con el patron + logo viejo ----------
const Apertura: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = frame / fps;

  const camara = lerp(s, [0, T.cortina + 0.4], [1.08, 1.0], Easing.bezier(0.45, 0, 0.25, 1));
  const e = spring({ frame: frame - T.viejoEntra * fps, fps, config: { damping: 12, mass: 0.8, stiffness: 120 } });
  const sale = lerp(s, T.viejoSale, [0, 1], Easing.in(Easing.cubic));
  const flota = Math.sin(s * 2.2) * 6;
  const esc = (0.6 + 0.4 * e) * (1 - sale * 0.9);
  const opacidad = Math.min(1, e * 1.5) * (1 - sale);

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: `scale(${camara})` }}>
        <AbsoluteFill
          style={{ background: `radial-gradient(ellipse 80% 60% at 50% 45%, #0A3A72 0%, ${MARINO} 50%, ${MARINO_OSCURO} 100%)` }}
        />
        {/* Patron de dibujos de la marca: la textura */}
        <AbsoluteFill style={{ opacity: 0.1 }}>
          <Img
            src={staticFile("material/capas/patron.png")}
            style={{
              position: "absolute", width: 2200, height: 2102,
              left: -560 + s * 18, top: -90 - s * 24,
              filter: "brightness(0) invert(1)",
              transform: `rotate(${-6 + s * 0.6}deg) scale(1.05)`,
            }}
          />
        </AbsoluteFill>
        <div
          style={{
            position: "absolute", width: 1000, height: 1000, borderRadius: "50%",
            left: 480 + Math.cos(s * 1.1) * 50, top: -360 + Math.sin(s * 0.9) * 40,
            background: CIAN, opacity: 0.26, filter: "blur(170px)",
          }}
        />
        <div
          style={{
            position: "absolute", width: 900, height: 900, borderRadius: "50%",
            left: -420 + Math.sin(s * 1.3) * 40, top: 1240 + Math.cos(s) * 30,
            background: CIAN, opacity: 0.16, filter: "blur(160px)",
          }}
        />
      </AbsoluteFill>

      <div
        style={{
          position: "absolute", left: CENTRO.x - ANCHO_VIEJO / 2, top: CENTRO.y + flota - ALTO_VIEJO / 2,
          width: ANCHO_VIEJO, height: ALTO_VIEJO,
          transform: `scale(${esc})`, opacity: opacidad,
          filter: `blur(${(1 - Math.min(1, e)) * 10 + sale * 8}px) drop-shadow(0 22px 40px rgba(0,10,30,0.45))`,
        }}
      >
        <Img src={staticFile("material/capas/logo-viejo.png")} style={{ width: ANCHO_VIEJO, height: ALTO_VIEJO }} />
      </div>

      <AbsoluteFill
        style={{ background: `radial-gradient(ellipse 80% 70% at 50% 48%, rgba(0,0,0,0) 55%, ${MARINO_OSCURO}AA 100%)` }}
      />
      <Grano frame={frame} />
    </AbsoluteFill>
  );
};

// ---------- motivos encima de todo ----------
const Corazon: React.FC<{ s: number }> = ({ s }) => {
  if (s < T.corazonDibuja[0] || s > T.corazonSale[1]) return null;
  const p = lerp(s, T.corazonDibuja, [0, 1], Easing.inOut(Easing.cubic));
  const latido = (t0: number) =>
    interpolate(s, [t0, t0 + 0.09, t0 + 0.3], [0, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const esc = 1 + 0.14 * latido(T.latidos[0]) + 0.1 * latido(T.latidos[1]);
  const relleno = lerp(s, [T.latidos[0], T.latidos[0] + 0.2], [0, 1]);
  const sale = lerp(s, T.corazonSale, [0, 1], Easing.in(Easing.quad));
  const tam = 300;
  return (
    <svg
      viewBox="0 0 100 100"
      style={{
        position: "absolute", left: CENTRO.x - tam / 2, top: CENTRO.y - tam / 2, width: tam, height: tam,
        transform: `scale(${esc * (1 + sale * 0.4)})`, opacity: 1 - sale, overflow: "visible",
      }}
    >
      <path d={P_CORAZON} fill={AMBAR} opacity={relleno} />
      <Trazo d={P_CORAZON} p={p} ancho={3.5} />
    </svg>
  );
};

const ICONOS = [
  { t: T.casa, x: 220, palabra: "casa", d: P_CASA },
  { t: T.calidad, x: 540, palabra: "calidad", d: P_ESTRELLA },
  { t: T.amor, x: 860, palabra: "amor", d: P_CORAZON },
];
const ICONO_Y = 900;
const ICONO_TAM = 220;

const Valores: React.FC<{ s: number; frame: number; fps: number }> = ({ s, frame, fps }) => {
  if (s < T.casa || s > T.iconosSalen[1] + 0.1) return null;
  return (
    <AbsoluteFill>
      {ICONOS.map((ic, i) => {
        const p = lerp(s, [ic.t, ic.t + 0.55], [0, 1], Easing.inOut(Easing.cubic));
        const e = spring({ frame: frame - ic.t * fps, fps, config: { damping: 13, mass: 0.7, stiffness: 140 } });
        const txt = lerp(s, [ic.t + 0.3, ic.t + 0.7], [0, 1], ENTRA);
        const t0 = T.iconosSalen[0] + i * 0.06;
        const sale = lerp(s, [t0, t0 + 0.3], [0, 1], Easing.in(Easing.cubic));
        // Al irse, cada icono se recoge hacia el centro, donde encajan el perro y el gato.
        const dx = (CENTRO.x - ic.x) * sale;
        const huella = i === 2 ? spring({ frame: frame - T.huella * fps, fps, config: { damping: 10, mass: 0.6, stiffness: 150 } }) : 0;
        return (
          <div
            key={ic.palabra}
            style={{
              position: "absolute", left: ic.x - 170 + dx, top: ICONO_Y - ICONO_TAM / 2, width: 340,
              display: "flex", flexDirection: "column", alignItems: "center",
              opacity: Math.min(1, e * 2) * (1 - sale), transform: `scale(${(0.85 + 0.15 * e) * (1 - sale * 0.6)})`,
            }}
          >
            <svg viewBox="0 0 100 100" style={{ width: ICONO_TAM, height: ICONO_TAM, overflow: "visible" }}>
              <Trazo d={ic.d} p={p} />
              {i === 2 && <Huella e={huella} />}
            </svg>
            <div
              style={{
                marginTop: 26, fontFamily: FUENTE, fontWeight: 700, fontSize: 56, color: "white", letterSpacing: 0.5,
                opacity: txt, transform: `translateY(${(1 - txt) * 22}px)`,
              }}
            >
              {ic.palabra}
            </div>
            <div style={{ marginTop: 12, height: 5, borderRadius: 3, width: 54 * txt, background: AMBAR }} />
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

const Cierre: React.FC<{ s: number }> = ({ s }) => {
  const a = lerp(s, [T.nueva, T.nueva + 0.6], [0, 1], ENTRA);
  const b = lerp(s, [T.esencia, T.esencia + 0.6], [0, 1], ENTRA);
  if (a <= 0) return null;
  const linea = (v: number, texto: string, peso: number, tam: number, alfa: number) => (
    <div style={{ overflow: "hidden", height: tam * 1.3 }}>
      <div
        style={{
          fontFamily: FUENTE, fontWeight: peso, fontSize: tam, color: `rgba(255,255,255,${alfa})`, textAlign: "center",
          lineHeight: 1.3, transform: `translateY(${(1 - v) * tam * 1.3}px)`, opacity: v,
        }}
      >
        {texto}
      </div>
    </div>
  );
  return (
    <div style={{ position: "absolute", left: 0, width: W, top: 1400, display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
      {linea(a, "Nueva imagen,", 700, 54, 1)}
      {linea(b, "la esencia de siempre", 500, 46, 0.9)}
    </div>
  );
};

export const SaludCanTransicion: React.FC = () => {
  useCausten();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = frame / fps;
  const desde = Math.round(T.cortina * fps);
  // Tiempos de la cortina, relativos a su arranque: el encaje cae en «Salud».
  const r = (x: number) => x - T.cortina;
  const tiempos = {
    dibujos: r(T.encaje + 0.15),
    perro: r(T.encaje - 0.5),
    gato: r(T.encaje - 0.42),
    encaje: r(T.encaje),
    wordmark: r(T.encaje + 0.05),
    tagline: r(T.tagline),
    gestoPerro: r(T.nueva + 0.2),
    gestoGato: r(T.esencia + 0.2),
  };
  const fundido = lerp(s, [DURACION_SCT_S - 0.4, DURACION_SCT_S], [0, 1]);

  return (
    <AbsoluteFill style={{ backgroundColor: MARINO_OSCURO }}>
      <Sequence durationInFrames={Math.round((T.cortina + 0.8) * fps)}>
        <Apertura />
      </Sequence>
      <Sequence from={desde}>
        <SaludCanCierre tiempos={tiempos} origen={CENTRO} />
      </Sequence>
      <Corazon s={s} />
      <Valores s={s} frame={frame} fps={fps} />
      <Cierre s={s} />
      <AbsoluteFill style={{ backgroundColor: MARINO_OSCURO, opacity: fundido }} />
      <Audio src={staticFile("material/audio/mezcla.wav")} />
    </AbsoluteFill>
  );
};
