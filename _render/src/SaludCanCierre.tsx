import React from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  random,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

/**
 * Cortina final de Salud Can (casa veterinaria). Se renderiza con canal alfa (WebM VP9) y entra
 * como overlay sobre el final del video: los dos circulos se abren encima de la ultima toma.
 * Capas sacadas del logo del cliente con salud-can-video-01/capas.py (material/capas/).
 * Render con --public-dir=../salud-can-video-01
 *
 * Orden: circulo ambar y circulo azul se abren · fondo azul por capas (patron de la marca,
 * manchas, vineta, grano) · los dibujos de linea entran con resorte y flotan · la mitad del perro
 * baja y la del gato sube, encajan con rebote y una onda · "SaludCan" sube por mascara · "CASA
 * VETERINARIA" cierra el espaciado con dos rayas ambar · cada mitad hace un gesto chico.
 */

// Tabla de tiempos (s). Una correccion es cambiar un numero.
// Otra pieza puede pasar sus propios tiempos y el origen de los circulos (props); sin props,
// la cortina es la del video 01.
const T_BASE = {
  ambar: [0.0, 0.4],
  azul: [0.07, 0.46],
  dibujos: 0.3, // el primero; luego escalonados
  pasoDibujo: 0.045,
  perro: 0.42, // empieza a bajar
  gato: 0.5, // empieza a subir
  encaje: 0.92, // se tocan: rebote + onda
  wordmark: 1.08,
  tagline: 1.38,
  gestoPerro: 2.35,
  gestoGato: 2.6,
};
export const DURACION_SC_S = 3.45;

const AZUL = "#0068F0";
const AZUL_OSCURO = "#0049B8";
const AZUL_CLARO = "#2D86FF";
const AMBAR = "#F5A20A";
const MARINO = "#06244A";

const ENTRA = Easing.bezier(0.16, 1, 0.3, 1);
const SUAVE = Easing.bezier(0.45, 0, 0.25, 1);

// Lienzo de las capas del logo (px del PNG) y escala en pantalla.
const LIENZO = { w: 3556, h: 3184 };
const ANCHO_LOGO = 720;
const ESC = ANCHO_LOGO / LIENZO.w;
const LOGO_Y = 610; // borde superior del logo en pantalla
// Centros de cada mitad en el lienzo (de capas.py, +20 del margen).
const C_PERRO = { x: 1778, y: 668 };
const C_GATO = { x: 1778, y: 1613 };

// Dibujos de linea alrededor del logo: archivo, centro (px de pantalla), ancho, giro base.
const DIBUJOS: { f: string; x: number; y: number; w: number; r: number }[] = [
  { f: "11", x: 190, y: 250, w: 300, r: -8 }, // perro saltando
  { f: "18", x: 900, y: 230, w: 230, r: 14 }, // estetoscopio
  { f: "10", x: 560, y: 170, w: 170, r: -24 }, // hueso
  { f: "16", x: 140, y: 760, w: 230, r: 6 }, // gato
  { f: "09", x: 960, y: 700, w: 190, r: -10 }, // frasco con corazon
  { f: "07", x: 950, y: 1420, w: 230, r: 8 }, // corazon de manos
  { f: "03", x: 150, y: 1430, w: 220, r: -6 }, // ovillo
  { f: "08", x: 830, y: 1760, w: 250, r: 6 }, // perro con corazon
  { f: "01", x: 300, y: 1730, w: 300, r: -4 }, // persona con perro
  { f: "02", x: 590, y: 1860, w: 170, r: 10 }, // pajaro
];

const Grano: React.FC<{ frame: number }> = ({ frame }) => (
  <AbsoluteFill style={{ opacity: 0.07, mixBlendMode: "overlay" }}>
    <svg width="100%" height="100%">
      <filter id="grano">
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={Math.floor(frame / 2)} />
        <feColorMatrix type="saturate" values="0" />
      </filter>
      <rect width="100%" height="100%" filter="url(#grano)" />
    </svg>
  </AbsoluteFill>
);

export type SaludCanCierreProps = { tiempos?: Partial<typeof T_BASE>; origen?: { x: number; y: number } };

export const SaludCanCierre: React.FC<SaludCanCierreProps> = ({ tiempos, origen: origenProp }) => {
  const T = { ...T_BASE, ...(tiempos ?? {}) };
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const s = frame / fps;
  const k = (desde: number, hasta: number, ease = ENTRA) =>
    interpolate(s, [desde, hasta], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const resorte = (desde: number, damping = 11, mass = 0.8) =>
    spring({ frame: frame - desde * fps, fps, config: { damping, mass, stiffness: 120 } });

  // --- Entrada: dos circulos desde abajo al centro ---
  const radioMax = Math.hypot(width, height) * 1.05;
  const origen = origenProp ?? { x: width * 0.5, y: height * 0.62 };
  const rAmbar = k(T.ambar[0], T.ambar[1], Easing.bezier(0.65, 0, 0.35, 1)) * radioMax;
  const rAzul = k(T.azul[0], T.azul[1], Easing.bezier(0.65, 0, 0.35, 1)) * radioMax;
  const circulo = (r: number) => `circle(${r}px at ${origen.x}px ${origen.y}px)`;

  // Camara: empuje lento todo el tiempo
  const camara = interpolate(s, [0.3, DURACION_SC_S], [1.06, 1.0], { extrapolateLeft: "clamp", easing: SUAVE });

  // --- Logo ---
  const bajaPerro = resorte(T.perro, 12, 0.9);
  const subeGato = resorte(T.gato, 12, 0.9);
  const yPerro = (1 - bajaPerro) * -900;
  const yGato = (1 - subeGato) * 900;
  const rotPerro = (1 - bajaPerro) * -28;
  const rotGato = (1 - subeGato) * 28;
  // Encaje: un golpe de escala (squash) y vuelve
  const golpe = interpolate(s, [T.encaje, T.encaje + 0.08, T.encaje + 0.32], [1, 1.07, 1], {
    extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: SUAVE,
  });
  // Gestos al final: el perro inclina la cabeza, el gato contesta
  const gesto = (t0: number, grados: number) =>
    interpolate(s, [t0, t0 + 0.18, t0 + 0.42, t0 + 0.62], [0, grados, -grados * 0.35, 0], {
      extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: SUAVE,
    });
  const giroPerro = rotPerro + gesto(T.gestoPerro, -5);
  const giroGato = rotGato + gesto(T.gestoGato, 5);

  // Onda del encaje
  const onda = k(T.encaje, T.encaje + 0.75, Easing.out(Easing.cubic));
  const centroSimbolo = { x: width / 2, y: LOGO_Y + 1143 * ESC };

  // Wordmark: sube por mascara, con desenfoque que se va
  const wm = k(T.wordmark, T.wordmark + 0.55);
  const tg = k(T.tagline, T.tagline + 0.6);

  const capa = (src: string, extra: React.CSSProperties) => (
    <Img
      src={staticFile(src)}
      style={{ position: "absolute", left: 0, top: 0, width: LIENZO.w * ESC, height: LIENZO.h * ESC, ...extra }}
    />
  );
  const origenDe = (c: { x: number; y: number }) => `${c.x * ESC}px ${c.y * ESC}px`;

  // Chispas ambar del encaje
  const chispas = Array.from({ length: 12 }, (_, i) => {
    const ang = (i / 12) * Math.PI * 2 + random(`a${i}`) * 0.4;
    const dist = 230 + random(`d${i}`) * 140;
    const p = k(T.encaje + 0.02, T.encaje + 0.62, Easing.out(Easing.quad));
    const vida = interpolate(s, [T.encaje, T.encaje + 0.1, T.encaje + 0.62], [0, 1, 0], {
      extrapolateLeft: "clamp", extrapolateRight: "clamp",
    });
    const tam = 10 + random(`t${i}`) * 10;
    return (
      <div
        key={i}
        style={{
          position: "absolute",
          left: centroSimbolo.x + Math.cos(ang) * dist * p - tam / 2,
          top: centroSimbolo.y + Math.sin(ang) * dist * p - tam / 2,
          width: tam,
          height: tam,
          borderRadius: "50%",
          background: i % 3 === 0 ? "#FFFFFF" : AMBAR,
          opacity: vida,
          transform: `scale(${1 - p * 0.5})`,
        }}
      />
    );
  });

  return (
    <AbsoluteFill>
      {/* Circulo ambar: el primero en abrir */}
      <AbsoluteFill style={{ background: AMBAR, clipPath: circulo(rAmbar) }} />

      {/* Todo lo azul vive dentro del segundo circulo */}
      <AbsoluteFill style={{ clipPath: circulo(rAzul), overflow: "hidden" }}>
        <AbsoluteFill style={{ transform: `scale(${camara})` }}>
          {/* Fondo: degradado */}
          <AbsoluteFill
            style={{
              background: `radial-gradient(ellipse 75% 55% at 50% 45%, ${AZUL_CLARO} 0%, ${AZUL} 45%, ${AZUL_OSCURO} 100%)`,
            }}
          />
          {/* Patron de la marca en blanco, a la deriva */}
          <AbsoluteFill style={{ opacity: 0.06 }}>
            <Img
              src={staticFile("material/capas/patron.png")}
              style={{
                position: "absolute",
                width: 2200,
                height: 2102,
                left: -560 + s * 22,
                top: -90 - s * 30,
                filter: "brightness(0) invert(1)",
                transform: `rotate(${-6 + s * 0.8}deg) scale(1.05)`,
              }}
            />
          </AbsoluteFill>
          {/* Manchas difusas */}
          <div
            style={{
              position: "absolute", width: 900, height: 900, borderRadius: "50%",
              left: -380 + Math.sin(s * 1.3) * 40, top: 1250 + Math.cos(s) * 30,
              background: AMBAR, opacity: 0.22, filter: "blur(160px)",
            }}
          />
          <div
            style={{
              position: "absolute", width: 1000, height: 1000, borderRadius: "50%",
              left: 520 + Math.cos(s * 1.1) * 50, top: -380 + Math.sin(s * 0.9) * 40,
              background: "#7FC0FF", opacity: 0.3, filter: "blur(170px)",
            }}
          />
          {/* Halo detras del logo */}
          <div
            style={{
              position: "absolute", width: 980, height: 980, borderRadius: "50%",
              left: width / 2 - 490, top: LOGO_Y + 340 - 490,
              background: "radial-gradient(circle, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0) 65%)",
              opacity: k(T.encaje - 0.1, T.encaje + 0.4),
            }}
          />

          {/* Dibujos de linea */}
          {DIBUJOS.map((d, i) => {
            const t0 = T.dibujos + i * T.pasoDibujo;
            const e = resorte(t0, 9, 0.6);
            const flota = Math.sin(s * 2.1 + i * 1.7) * 9;
            const gira = d.r + Math.sin(s * 1.6 + i) * 3;
            return (
              <Img
                key={d.f}
                src={staticFile(`material/capas/dibujos/${d.f}.png`)}
                style={{
                  position: "absolute",
                  width: d.w,
                  left: d.x - d.w / 2,
                  top: d.y - d.w / 2 + flota,
                  filter: "brightness(0) invert(1)",
                  opacity: 0.36 * Math.min(1, e * 1.4),
                  transform: `scale(${0.4 + e * 0.6}) rotate(${gira}deg)`,
                }}
              />
            );
          })}

          {/* Onda del encaje */}
          <div
            style={{
              position: "absolute",
              left: centroSimbolo.x - 300,
              top: centroSimbolo.y - 300,
              width: 600,
              height: 600,
              borderRadius: "50%",
              border: `${14 * (1 - onda) + 2}px solid rgba(255,255,255,${0.55 * (1 - onda)})`,
              transform: `scale(${0.5 + onda * 1.4})`,
              opacity: s >= T.encaje ? 1 : 0,
            }}
          />
          {chispas}

          {/* Logo */}
          <div
            style={{
              position: "absolute",
              left: (width - ANCHO_LOGO) / 2,
              top: LOGO_Y,
              width: ANCHO_LOGO,
              height: LIENZO.h * ESC,
              transform: `scale(${golpe})`,
              transformOrigin: `50% ${1143 * ESC}px`,
              filter: `drop-shadow(0 18px 40px rgba(6,36,74,0.35))`,
            }}
          >
            {capa("material/capas/simbolo-arriba.png", {
              transform: `translateY(${yPerro}px) rotate(${giroPerro}deg)`,
              transformOrigin: origenDe(C_PERRO),
              opacity: s >= T.perro ? 1 : 0,
            })}
            {capa("material/capas/simbolo-abajo.png", {
              transform: `translateY(${yGato}px) rotate(${giroGato}deg)`,
              transformOrigin: origenDe(C_GATO),
              opacity: s >= T.gato ? 1 : 0,
            })}
            {/* SaludCan: mascara que sube */}
            <div
              style={{
                position: "absolute", left: 0, top: 2300 * ESC, width: ANCHO_LOGO, height: 650 * ESC,
                overflow: "hidden",
              }}
            >
              {capa("material/capas/wordmark.png", {
                top: -2300 * ESC,
                transform: `translateY(${(1 - wm) * 150}px)`,
                filter: wm < 1 ? `blur(${(1 - wm) * 10}px)` : undefined,
                opacity: Math.min(1, wm * 1.6),
              })}
            </div>
            {/* CASA VETERINARIA: cierra el espaciado (escala horizontal) */}
            {capa("material/capas/casa-veterinaria.png", {
              transform: `scaleX(${1.35 - tg * 0.35})`,
              transformOrigin: `50% ${3095 * ESC}px`,
              opacity: tg,
              filter: tg < 1 ? `blur(${(1 - tg) * 6}px)` : undefined,
            })}
            {/* Rayas ambar a los lados del lema */}
            {[-1, 1].map((lado) => (
              <div
                key={lado}
                style={{
                  position: "absolute",
                  top: 3095 * ESC - 2,
                  height: 4,
                  borderRadius: 2,
                  width: 80 * k(T.tagline + 0.15, T.tagline + 0.7),
                  background: AMBAR,
                  ...(lado < 0
                    ? { right: ANCHO_LOGO / 2 + 215 }
                    : { left: ANCHO_LOGO / 2 + 215 }),
                }}
              />
            ))}
          </div>

          {/* Vineta */}
          <AbsoluteFill
            style={{
              background: `radial-gradient(ellipse 80% 70% at 50% 48%, rgba(0,0,0,0) 55%, ${MARINO}88 100%)`,
            }}
          />
          <Grano frame={frame} />
        </AbsoluteFill>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
