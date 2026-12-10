import React, { useEffect, useState } from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  cancelRender,
  continueRender,
  delayRender,
  interpolate,
  random,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

/**
 * Motion graphics de Salud Can, video 01. Cada pieza se renderiza aparte con canal alfa
 * (WebM VP9) y entra como overlay del manifest en su `desde`. Los tiempos son los del VIDEO
 * (segundos de la linea de tiempo final, sacados de subtitulos/captions.json), asi una
 * correccion es cambiar un numero aqui y volver a renderizar esa pieza.
 * Render: --props='{"pieza":"horario"}' --public-dir=../salud-can-video-01
 *
 * Linea grafica: los dibujos de linea de la marca (material/capas/dibujos), el simbolo S,
 * azul vivo #0068F0, marino #0B3B6B, ambar #F5A20A y Causten Round.
 */

export const PIEZAS_SC = {
  integral: [1.35, 6.0], // insignias que se juntan en el simbolo: "tecnologia integral, en un mismo lugar"
  corazones: [7.85, 9.45], // "tiempo real en cada paciente" (toma del gato blanco, corta en 9,49)
  renovando: [12.1, 16.42], // destellos: "renovando nuestros espacios, transformando cada detalle"
  fiesta: [21.6, 26.28], // confeti: "celebraremos nuestra nueva reinauguracion"
  horario: [28.3, 32.45], // tarjeta: de 8 a. m. a 8 p. m., jornada continua
  promo: [32.5, 39.15], // cupon: si reservas de 3 a 6 p. m., 10 % de descuento en la consulta
  gracias: [39.2, 41.55], // insignia de manos en corazon antes de la cortina (41,6)
} as const;
export type PiezaSC = keyof typeof PIEZAS_SC;
export type SaludCanMotionProps = { pieza: PiezaSC };
export const framesPiezaSC = (p: SaludCanMotionProps, fps: number) =>
  Math.round((PIEZAS_SC[p.pieza][1] - PIEZAS_SC[p.pieza][0]) * fps);

const AZUL = "#0068F0";
const MARINO = "#0B3B6B";
const AMBAR = "#F5A20A";
const CELESTE = "#7FC0FF";
const LINEA = "#183050"; // el trazo de los dibujos
const FUENTE = '"Causten Round", sans-serif';

const ESCALA_TARJETA = 0.7; // horario y cupon: chicos, debajo de la cara del doctor
const ENTRA = Easing.bezier(0.16, 1, 0.3, 1);
const SUAVE = Easing.bezier(0.45, 0, 0.25, 1);

// ---------- utilidades ----------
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

type Reloj = { t: number; fps: number; frame: number; desde: number };
const useReloj = (pieza: PiezaSC): Reloj => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const desde = PIEZAS_SC[pieza][0];
  return { t: desde + frame / fps, fps, frame, desde };
};
const rango = (t: number, a: number, b: number, ease = ENTRA) =>
  interpolate(t, [a, b], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
const resorte = (r: Reloj, en: number, damping = 11, stiffness = 140, mass = 0.8) =>
  spring({ frame: Math.round((r.t - en) * r.fps), fps: r.fps, config: { damping, stiffness, mass } });
/** Salida comun: se encoge y se va en `dur` antes del fin de la pieza. */
const salida = (r: Reloj, pieza: PiezaSC, dur = 0.25) => {
  const fin = PIEZAS_SC[pieza][1];
  return 1 - rango(r.t, fin - dur, fin - 0.02, SUAVE);
};

const Corazon: React.FC<{ size: number; color: string; style?: React.CSSProperties }> = ({ size, color, style }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" style={style}>
    <path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.6 2.7 4.5 6.6 4.5c2.2 0 3.9 1.3 5.4 3.2 1.5-1.9 3.2-3.2 5.4-3.2 3.9 0 5.7 4.1 4.2 7.3C19.5 16.4 12 21 12 21z" fill={color} />
  </svg>
);
const Estrella: React.FC<{ size: number; color: string; style?: React.CSSProperties }> = ({ size, color, style }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" style={style}>
    <path d="M12 0c.6 6.2 5.8 11.4 12 12-6.2.6-11.4 5.8-12 12-.6-6.2-5.8-11.4-12-12C6.2 11.4 11.4 6.2 12 0z" fill={color} />
  </svg>
);

/**
 * Insignia redonda: el aro ambar se dibuja, el disco entra con resorte y el dibujo de linea
 * de la marca adentro. `azul` la pinta en el azul de la marca (para el simbolo blanco).
 */
const Insignia: React.FC<{
  r: Reloj; en: number; x: number; y: number; d: number; azul?: boolean; children: React.ReactNode; escalaExtra?: number;
}> = ({ r, en, x, y, d, azul, children, escalaExtra = 1 }) => {
  const e = resorte(r, en, 10, 150, 0.7);
  const aro = rango(r.t, en + 0.05, en + 0.55);
  const flota = Math.sin((r.t - en) * 2.4) * 5;
  const R = d / 2 + 9;
  const largo = 2 * Math.PI * R;
  return (
    <div
      style={{
        position: "absolute", left: x - d / 2, top: y - d / 2 + flota, width: d, height: d,
        transform: `scale(${e * escalaExtra})`, opacity: r.t >= en ? 1 : 0,
      }}
    >
      <div
        style={{
          position: "absolute", inset: 0, borderRadius: "50%", background: azul ? AZUL : "#FFFFFF",
          boxShadow: "0 14px 34px rgba(6,36,74,0.35)", overflow: "hidden",
          display: "flex", alignItems: "center", justifyContent: "center",
        }}
      >
        {children}
      </div>
      <svg
        width={d + 30} height={d + 30}
        style={{ position: "absolute", left: -15, top: -15, transform: "rotate(-90deg)" }}
      >
        <circle
          cx={(d + 30) / 2} cy={(d + 30) / 2} r={R} fill="none" stroke={AMBAR} strokeWidth={7} strokeLinecap="round"
          strokeDasharray={largo} strokeDashoffset={largo * (1 - aro)}
        />
      </svg>
    </div>
  );
};
const Dibujo: React.FC<{ f: string; w: number; blanco?: boolean; style?: React.CSSProperties }> = ({ f, w, blanco, style }) => (
  <Img
    src={staticFile(`material/capas/dibujos/${f}.png`)}
    style={{ width: w, height: w, objectFit: "contain", filter: blanco ? "brightness(0) invert(1)" : undefined, ...style }}
  />
);
const Simbolo: React.FC<{ w: number }> = ({ w }) => {
  // Las dos mitades del simbolo en el lienzo del logo (3556x3184); el simbolo ocupa x 860-2698, y 17-2270.
  const esc = w / 1838;
  const st: React.CSSProperties = { position: "absolute", left: -860 * esc, top: -17 * esc, width: 3556 * esc, height: 3184 * esc };
  return (
    <div style={{ position: "relative", width: w, height: 2253 * esc }}>
      <Img src={staticFile("material/capas/simbolo-arriba.png")} style={st} />
      <Img src={staticFile("material/capas/simbolo-abajo.png")} style={st} />
    </div>
  );
};

/** Confeti con fisica simple: sale de `origen` con un abanico de velocidades, cae y aletea. */
const Confeti: React.FC<{
  r: Reloj; en: number; n: number; origen: { x: number; y: number }; angulo: number; abanico: number;
  vel: [number, number]; semilla: string; lluvia?: boolean; escala?: number; opacidad?: number;
}> = ({ r, en, n, origen, angulo, abanico, vel, semilla, lluvia, escala = 1, opacidad = 1 }) => {
  const { width } = useVideoConfig();
  const dt = r.t - en;
  if (dt < 0) return null;
  const COLORES = [AZUL, AMBAR, "#FFFFFF", MARINO, CELESTE, AMBAR];
  return (
    <>
      {Array.from({ length: n }, (_, i) => {
        const rnd = (k: string) => random(`${semilla}-${k}-${i}`);
        let x: number, y: number;
        const g = 1500;
        if (lluvia) {
          const retraso = rnd("r") * 0.7;
          const tt = Math.max(0, dt - retraso);
          x = rnd("x") * width + Math.sin(tt * 3 + i) * 40;
          y = -60 + tt * (420 + rnd("v") * 380);
          if (dt < retraso) return null;
        } else {
          const a = ((angulo + (rnd("a") - 0.5) * abanico) * Math.PI) / 180;
          const v = vel[0] + rnd("v") * (vel[1] - vel[0]);
          const arrastre = Math.min(dt, 0.6) + Math.max(0, dt - 0.6) * 0.35; // frena en el aire
          x = origen.x + Math.cos(a) * v * arrastre + Math.sin(dt * 4 + i) * 22 * Math.min(1, dt);
          y = origen.y - Math.sin(a) * v * arrastre + 0.5 * g * Math.max(0, dt - 0.35) ** 2 * 0.35;
        }
        const tam = (14 + rnd("t") * 16) * escala;
        const forma = rnd("f");
        const giro = dt * (200 + rnd("g") * 500) * (rnd("s") > 0.5 ? 1 : -1);
        const aleteo = Math.abs(Math.cos(dt * (6 + rnd("w") * 6) + i));
        return (
          <div
            key={i}
            style={{
              position: "absolute", left: x, top: y, width: tam, height: forma < 0.55 ? tam * 0.45 : tam,
              background: COLORES[i % COLORES.length],
              borderRadius: forma < 0.55 ? 3 * escala : forma < 0.8 ? "50%" : 4 * escala,
              transform: `rotate(${giro}deg) scaleY(${0.25 + aleteo * 0.75})`,
              boxShadow: "0 2px 4px rgba(0,0,0,0.15)", opacity: opacidad,
            }}
          />
        );
      })}
    </>
  );
};

// ---------- piezas ----------

/** "Cada diagnostico ... tecnologia integral, en un mismo lugar": tres insignias que se juntan en la S. */
const Integral: React.FC = () => {
  const r = useReloj("integral");
  const { width, height } = useVideoConfig();
  const X = width * 0.82;
  const Y = [height * 0.19, height * 0.305, height * 0.42];
  const juntar = rango(r.t, 4.78, 5.15, Easing.bezier(0.6, 0, 0.4, 1)); // "en un mismo"
  const D = 170;
  const fuera = salida(r, "integral");
  const items: [string, number, number][] = [["18", 1.4, 0], ["09", 3.42, 1], ["10", 4.12, 2]]; // estetoscopio, frasco, hueso
  return (
    <AbsoluteFill style={{ opacity: fuera }}>
      {juntar < 1 && items.map(([f, en, i]) => (
        <Insignia key={f} r={r} en={en} x={X} y={Y[i] + (Y[1] - Y[i]) * juntar} d={D} escalaExtra={1 - juntar * 0.7}>
          <Dibujo f={f} w={D * 0.64} />
        </Insignia>
      ))}
      {/* "lugar": todo en uno, el simbolo de Salud Can */}
      <Insignia r={r} en={5.1} x={X} y={Y[1]} d={D * 1.25} azul>
        <Simbolo w={D * 1.25 * 0.5} />
      </Insignia>
      {/* destello del encaje */}
      {r.t > 5.1 && (
        <div
          style={{
            position: "absolute", left: X - 160, top: Y[1] - 160, width: 320, height: 320, borderRadius: "50%",
            border: `4px solid ${AMBAR}`, opacity: 1 - rango(r.t, 5.1, 5.6),
            transform: `scale(${0.6 + rango(r.t, 5.1, 5.6) * 0.8})`,
          }}
        />
      )}
    </AbsoluteFill>
  );
};

/** "tiempo real en cada paciente": corazones que suben desde el gato. */
const Corazones: React.FC = () => {
  const r = useReloj("corazones");
  const { width, height } = useVideoConfig();
  const fuera = salida(r, "corazones", 0.3);
  return (
    <AbsoluteFill style={{ opacity: fuera }}>
      {Array.from({ length: 11 }, (_, i) => {
        const en = 7.95 + i * 0.1 + random(`c${i}`) * 0.08;
        const dt = r.t - en;
        if (dt < 0) return null;
        const e = resorte(r, en, 9, 170, 0.6);
        const x = width * (0.2 + random(`x${i}`) * 0.3) + Math.sin(dt * 3 + i) * 26;
        const y = height * (0.55 - random(`y${i}`) * 0.05) - dt * (230 + random(`v${i}`) * 140);
        const tam = 70 + random(`t${i}`) * 60;
        const color = [AMBAR, "#FFFFFF", AZUL, AMBAR][i % 4];
        return (
          <Corazon
            key={i} size={tam} color={color}
            style={{
              position: "absolute", left: x, top: y, transform: `scale(${e}) rotate(${Math.sin(dt * 2 + i) * 14}deg)`,
              filter: "drop-shadow(0 6px 12px rgba(6,36,74,0.35))", opacity: 1 - rango(dt, 1.0, 1.5),
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

/** "renovando nuestros espacios, transformando cada detalle": destellos y un barrido de luz. */
const Renovando: React.FC = () => {
  const r = useReloj("renovando");
  const { width, height } = useVideoConfig();
  const fuera = salida(r, "renovando", 0.3);
  // posiciones a los lados de la doctora (cara en x 40-55 %, y 25-35 %)
  const PUNTOS: [number, number, number, number, string][] = [
    [0.17, 0.2, 12.15, 110, AMBAR], [0.82, 0.24, 12.3, 80, "#FFFFFF"], [0.13, 0.42, 12.85, 70, "#FFFFFF"],
    [0.86, 0.43, 12.95, 120, AMBAR], [0.27, 0.13, 13.4, 60, AZUL], [0.73, 0.12, 13.95, 90, AMBAR],
    [0.2, 0.58, 14.05, 85, AMBAR], [0.8, 0.6, 14.3, 60, "#FFFFFF"],
  ];
  const barrido = rango(r.t, 12.75, 13.55, SUAVE); // "transformando"
  return (
    <AbsoluteFill style={{ opacity: fuera }}>
      {r.t > 12.75 && r.t < 13.6 && (
        <div
          style={{
            position: "absolute", left: -width * 0.6 + barrido * width * 1.8, top: -height * 0.1, width: width * 0.35, height: height * 1.2,
            transform: "rotate(18deg)", background: "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.16) 50%, rgba(255,255,255,0) 100%)",
            mixBlendMode: "screen",
          }}
        />
      )}
      {PUNTOS.map(([x, y, en, tam, color], i) => {
        const e = resorte(r, en, 8, 180, 0.6) * 0.6; // chicas y sutiles
        const brillo = 0.75 + 0.25 * Math.sin((r.t - en) * 5 + i);
        return (
          <Estrella
            key={i} size={tam} color={color}
            style={{
              position: "absolute", left: width * x - tam / 2, top: height * y - tam / 2,
              transform: `scale(${e * brillo}) rotate(${(r.t - en) * 40}deg)`, opacity: r.t >= en ? 0.8 : 0,
              filter: `drop-shadow(0 0 ${tam * 0.15}px ${color === AZUL ? "rgba(0,104,240,0.45)" : "rgba(255,200,80,0.5)"})`,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

/** "Muy pronto celebraremos nuestra nueva reinauguracion": dos tandas de confeti de la marca. */
const Fiesta: React.FC = () => {
  const r = useReloj("fiesta");
  const { width, height } = useVideoConfig();
  const fuera = salida(r, "fiesta", 0.45);
  return (
    <AbsoluteFill style={{ opacity: fuera }}>
      {/* "celebraremos": dos cañones suaves desde las esquinas de abajo (sutil, papel chico) */}
      <Confeti r={r} en={21.78} n={24} origen={{ x: -20, y: height * 0.8 }} angulo={62} abanico={30} vel={[1000, 1700]} semilla="izq" escala={0.5} opacidad={0.85} />
      <Confeti r={r} en={21.78} n={24} origen={{ x: width + 20, y: height * 0.8 }} angulo={118} abanico={30} vel={[1000, 1700]} semilla="der" escala={0.5} opacidad={0.85} />
      {/* "reinauguracion": lluvia fina desde arriba */}
      <Confeti r={r} en={23.2} n={38} origen={{ x: 0, y: 0 }} angulo={0} abanico={0} vel={[0, 0]} semilla="lluvia" lluvia escala={0.45} opacidad={0.8} />
      <DestelloFachada r={r} />
    </AbsoluteFill>
  );
};

/**
 * Posicion del simbolo (perro y gato) pintado en la fachada: centro y alto en pixeles,
 * medidos cuadro a cuadro con salud-can-video-01/seguir-logo.py (la camara se abre y baja).
 */
const FACHADA: [number, number, number, number][] = [
  // t, x, y, alto
  [24.05, 220, 230, 404], [24.3, 236, 282, 388], [24.55, 252, 332, 368], [24.8, 268, 380, 352],
  [25.05, 286, 424, 336], [25.3, 306, 468, 328], [25.55, 324, 508, 312], [25.8, 342, 548, 304],
  [26.33, 378, 640, 290], // extrapolado: al final de la toma la medicion se confunde con las ventanas
];
const enFachada = (t: number) => {
  const ts = FACHADA.map((k) => k[0]);
  const v = (j: number) => interpolate(t, ts, FACHADA.map((k) => k[j]), { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return { x: v(1), y: v(2), alto: v(3) };
};

/**
 * Destello sobre el logo de la fachada: resplandor, una estrella grande con su haz de luz
 * y dos chispas, que siguen al logo mientras la camara se mueve. Sin mascara con la forma:
 * el logo de la pared esta en perspectiva y una forma plana encima se nota corrida.
 */
const DestelloFachada: React.FC<{ r: Reloj }> = ({ r }) => {
  const EN = 24.6;
  if (r.t < EN) return null;
  const { x, y, alto } = enFachada(r.t);
  const ancho = alto * 0.76;
  const brillo = Math.sin(rango(r.t, EN, EN + 1.1, SUAVE) * Math.PI); // sube y baja
  const chispa = (en: number, fin: number) => resorte(r, en, 8, 180, 0.6) * (1 - rango(r.t, fin, fin + 0.35, SUAVE));
  const principal = chispa(EN + 0.1, EN + 1.0);
  const haz = Math.sin(rango(r.t, EN + 0.1, EN + 0.75, SUAVE) * Math.PI);
  const T = 140;
  const estrellas: [number, number, number, number, string][] = [
    // x e y relativos al simbolo, tamaño, entrada, color
    [0.12, 0.66, 70, EN + 0.35, AMBAR],
    [0.62, 0.96, 55, EN + 0.55, "#FFFFFF"],
  ];
  return (
    <div style={{ position: "absolute", left: x - ancho / 2, top: y - alto / 2, width: ancho, height: alto }}>
      {/* resplandor sobre el logo */}
      <div
        style={{
          position: "absolute", inset: -alto * 0.22, borderRadius: "50%",
          background: "radial-gradient(closest-side, rgba(255,255,255,0.5), rgba(255,255,255,0.12) 60%, rgba(255,255,255,0))",
          opacity: brillo, mixBlendMode: "screen",
        }}
      />
      {/* haz horizontal de la estrella principal */}
      <div
        style={{
          position: "absolute", left: ancho * 0.86 - 260, top: alto * 0.1 - 3, width: 520, height: 6, borderRadius: 3,
          background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.95), rgba(255,255,255,0))",
          transform: `scaleX(${haz})`, opacity: haz, filter: "blur(1px) drop-shadow(0 0 8px rgba(255,214,120,0.9))",
        }}
      />
      <Estrella
        size={T} color="#FFFFFF"
        style={{
          position: "absolute", left: ancho * 0.86 - T / 2, top: alto * 0.1 - T / 2,
          transform: `scale(${principal}) rotate(${(r.t - EN) * 50}deg)`,
          filter: "drop-shadow(0 0 22px rgba(255,214,120,0.95))",
        }}
      />
      {estrellas.map(([ex, ey, tam, en, color], i) => (
        <Estrella
          key={i} size={tam} color={color}
          style={{
            position: "absolute", left: ancho * ex - tam / 2, top: alto * ey - tam / 2,
            transform: `scale(${chispa(en, en + 0.6)}) rotate(${(r.t - en) * -70}deg)`,
            filter: `drop-shadow(0 0 ${tam * 0.2}px rgba(255,200,80,0.9))`,
          }}
        />
      ))}
    </div>
  );
};

/** Tarjeta blanca comun a horario y promo: entra con resorte desde abajo y se revela. */
const Tarjeta: React.FC<{ r: Reloj; en: number; fuera: number; y: number; w: number; h: number; children: React.ReactNode; fondo?: string }> = ({
  r, en, fuera, y, w, h, children, fondo = "#FFFFFF",
}) => {
  const { width } = useVideoConfig();
  const e = resorte(r, en, 13, 150, 0.8);
  return (
    <div
      style={{
        position: "absolute", left: (width - w) / 2, top: y - h / 2, width: w, height: h,
        transform: `translateY(${(1 - e) * 140}px) scale(${(0.85 + e * 0.15) * (0.9 + fuera * 0.1)})`,
        opacity: Math.min(1, e * 2) * fuera, borderRadius: 46, background: fondo,
        boxShadow: "0 26px 60px rgba(6,36,74,0.4)", fontFamily: FUENTE, color: MARINO,
      }}
    >
      {children}
    </div>
  );
};
const PatronSuave: React.FC<{ opacidad: number; blanco?: boolean }> = ({ opacidad, blanco }) => (
  <Img
    src={staticFile("material/capas/patron.png")}
    style={{
      position: "absolute", width: 1400, left: -200, top: -300, opacity: opacidad,
      filter: blanco ? "brightness(0) invert(1)" : undefined,
    }}
  />
);
const Palabra: React.FC<{ r: Reloj; en: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ r, en, children, style }) => {
  const a = rango(r.t, en, en + 0.35);
  return (
    <div style={{ opacity: a, transform: `translateY(${(1 - a) * 26}px)`, filter: a < 1 ? `blur(${(1 - a) * 6}px)` : undefined, ...style }}>
      {children}
    </div>
  );
};

/** Horario: reloj de linea que da la vuelta de 8 a 8 y "Jornada continua". */
const Horario: React.FC = () => {
  useCausten();
  const r = useReloj("horario");
  const { height } = useVideoConfig();
  const fuera = salida(r, "horario");
  // aguja horaria: en las 8 (240 grados); entre "a 8 de la noche" da la vuelta completa
  const vuelta = rango(r.t, 29.75, 30.75, Easing.bezier(0.5, 0, 0.2, 1));
  const hora = 240 + vuelta * 360;
  const minuto = vuelta * 360 * 12;
  const D = 240;
  // Mas chica y abajo de la barbilla del doctor (cara en y 15-45 %): termina en el 73 %.
  const Y = height * 0.64;
  return (
    <AbsoluteFill style={{ transform: `scale(${ESCALA_TARJETA})`, transformOrigin: `50% ${Y}px` }}>
      <Tarjeta r={r} en={28.32} fuera={fuera} y={Y} w={880} h={470}>
        <div style={{ position: "absolute", inset: 0, borderRadius: 46, overflow: "hidden" }}>
          <PatronSuave opacidad={0.07} />
        </div>
        {/* Reloj de linea, con el trazo de los dibujos */}
        <div style={{ position: "absolute", left: 50, top: (470 - D) / 2, width: D, height: D, transform: `scale(${resorte(r, 28.45, 9, 160, 0.6)})` }}>
          <svg width={D} height={D} viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="44" fill={AZUL} />
            <circle cx="50" cy="50" r="44" fill="none" stroke={LINEA} strokeWidth="4.5" />
            {Array.from({ length: 12 }, (_, i) => {
              const a = (i / 12) * Math.PI * 2;
              return <line key={i} x1={50 + Math.sin(a) * 34} y1={50 - Math.cos(a) * 34} x2={50 + Math.sin(a) * 38} y2={50 - Math.cos(a) * 38} stroke="#FFFFFF" strokeWidth={i % 3 ? 2 : 3.5} strokeLinecap="round" />;
            })}
            <line x1="50" y1="50" x2={50 + Math.sin((minuto * Math.PI) / 180) * 30} y2={50 - Math.cos((minuto * Math.PI) / 180) * 30} stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" />
            <line x1="50" y1="50" x2={50 + Math.sin((hora * Math.PI) / 180) * 21} y2={50 - Math.cos((hora * Math.PI) / 180) * 21} stroke={AMBAR} strokeWidth="5.5" strokeLinecap="round" />
            <circle cx="50" cy="50" r="4.5" fill={AMBAR} stroke={LINEA} strokeWidth="1.5" />
          </svg>
        </div>
        <div style={{ position: "absolute", left: 330, top: 52, right: 30 }}>
          <Palabra r={r} en={28.5} style={{ fontSize: 38, fontWeight: 700, letterSpacing: "0.16em", color: AZUL }}>HORARIO</Palabra>
          <div style={{ display: "flex", alignItems: "baseline", gap: 18, marginTop: 6 }}>
            <Palabra r={r} en={28.62} style={{ fontSize: 98, fontWeight: 700, lineHeight: 1.02 }}>8 a. m.</Palabra>
          </div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 16 }}>
            <Palabra r={r} en={29.78} style={{ fontSize: 56, fontWeight: 500, color: AZUL }}>a</Palabra>
            <Palabra r={r} en={30.0} style={{ fontSize: 98, fontWeight: 700, lineHeight: 1.02 }}>8 p. m.</Palabra>
          </div>
          {/* "en jornada continua" */}
          <div
            style={{
              display: "inline-block", marginTop: 14, padding: "10px 26px 12px", borderRadius: 40, background: AMBAR, color: "#FFFFFF",
              fontSize: 44, fontWeight: 700, transform: `scale(${resorte(r, 30.95, 9, 170, 0.6)})`, transformOrigin: "left center",
            }}
          >
            Jornada continua
          </div>
        </div>
      </Tarjeta>
    </AbsoluteFill>
  );
};

/** Cupon: "si reservas de 3 a 6 de la tarde, tienes un 10 % de descuento en la consulta". */
const Promo: React.FC = () => {
  useCausten();
  const r = useReloj("promo");
  const { width, height } = useVideoConfig();
  const fuera = salida(r, "promo");
  const W = 820, H = 640, ARRIBA = 250;
  // Mas chico y abajo de la barbilla: se escala desde el borde de arriba, que queda en el 50,5 %.
  const TOP = height * 0.505;
  const Y = TOP + H / 2;
  // el 10 rueda de 0 a 10 cuando lo dice
  const cuenta = Math.round(interpolate(r.t, [35.82, 36.45], [0, 10], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) }));
  const golpe = interpolate(r.t, [36.42, 36.52, 36.8], [1, 1.12, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const perro = resorte(r, 33.05, 10, 130, 0.8);
  // Hasta "tienes un" el cupon es solo la parte azul; la blanca se despliega cuando lo dice.
  const abre = resorte(r, 35.45, 14, 120, 0.8);
  const alto = ARRIBA + (H - ARRIBA) * abre;
  return (
    <AbsoluteFill style={{ transform: `scale(${ESCALA_TARJETA})`, transformOrigin: `50% ${TOP}px` }}>
      {/* El perrito se asoma por encima del cupon */}
      <div
        style={{
          position: "absolute", left: (width + W) / 2 - 250, top: TOP - 175 + (1 - perro) * 170,
          opacity: fuera * (r.t > 33.05 ? 1 : 0), transform: `rotate(${Math.sin((r.t - 33) * 2.2) * 4}deg)`,
        }}
      >
        <Dibujo f="08" w={210} style={{ filter: "drop-shadow(0 0 6px rgba(255,255,255,0.9))" }} />
      </div>
      <Tarjeta r={r} en={32.52} fuera={fuera} y={TOP + alto / 2} w={W} h={alto}>
        {/* parte de arriba: azul con el patron */}
        <div style={{ position: "absolute", left: 0, top: 0, width: W, height: ARRIBA, borderRadius: abre > 0.15 ? "46px 46px 0 0" : 46, background: AZUL, overflow: "hidden" }}>
          <PatronSuave opacidad={0.1} blanco />
        </div>
        <div style={{ position: "absolute", left: 0, right: 0, top: 44, textAlign: "center", color: "#FFFFFF" }}>
          <Palabra r={r} en={32.75} style={{ fontSize: 64, fontWeight: 700 }}>Si reservas</Palabra>
          <div
            style={{
              display: "inline-block", marginTop: 14, padding: "8px 30px 10px", borderRadius: 40, background: "#FFFFFF", color: AZUL,
              fontSize: 46, fontWeight: 700, transform: `scale(${resorte(r, 33.78, 9, 170, 0.6)})`,
            }}
          >
            de 3 a 6 p. m.
          </div>
        </div>
        {/* troquel del cupon: linea punteada */}
        <svg width={W} height={4} style={{ position: "absolute", left: 0, top: ARRIBA - 2, opacity: abre }}>
          <line x1="50" y1="2" x2={W - 50} y2="2" stroke="#FFFFFF" strokeWidth="4" strokeDasharray="14 12" strokeLinecap="round" />
        </svg>
        {/* parte de abajo: el 10 % */}
        <div style={{ position: "absolute", left: 0, right: 0, top: ARRIBA + 20, textAlign: "center", height: alto - ARRIBA - 20, overflow: "hidden" }}>
          <Palabra r={r} en={35.6} style={{ fontSize: 44, fontWeight: 500 }}>tienes un</Palabra>
          <div
            style={{
              fontSize: 200, fontWeight: 700, color: AZUL, lineHeight: 0.95, letterSpacing: "-0.02em",
              opacity: rango(r.t, 35.8, 35.95), transform: `scale(${golpe})`,
            }}
          >
            {cuenta}<span style={{ color: AMBAR }}>%</span>
          </div>
          <Palabra r={r} en={37.1} style={{ fontSize: 50, fontWeight: 700, color: MARINO, marginTop: 4 }}>
            de descuento <span style={{ fontWeight: 500 }}>en la consulta</span>
          </Palabra>
        </div>
      </Tarjeta>
      {/* chispas del 10 % */}
      {fuera > 0.5 && <Confeti r={r} en={36.45} n={40} origen={{ x: width / 2, y: Y + 60 }} angulo={90} abanico={150} vel={[700, 1400]} semilla="promo" />}
    </AbsoluteFill>
  );
};

/** "Gracias por hacer parte de SaludCan": insignia de manos en corazon y corazones. */
const Gracias: React.FC = () => {
  const r = useReloj("gracias");
  const { width, height } = useVideoConfig();
  const fuera = salida(r, "gracias");
  const X = width * 0.2, Y = height * 0.46;
  return (
    <AbsoluteFill style={{ opacity: fuera }}>
      {Array.from({ length: 7 }, (_, i) => {
        const en = 39.65 + i * 0.2;
        const dt = r.t - en;
        if (dt < 0) return null;
        const x = X + (random(`gx${i}`) - 0.5) * 300 + Math.sin(dt * 3 + i) * 18;
        const y = Y - 60 - dt * (200 + random(`gv${i}`) * 80);
        const tam = 34 + random(`gt${i}`) * 30;
        return (
          <Corazon key={i} size={tam} color={i % 2 ? AMBAR : "#FFFFFF"}
            style={{ position: "absolute", left: x - tam / 2, top: y, transform: `scale(${resorte(r, en, 9, 170, 0.6)})`, opacity: 1 - rango(dt, 0.9, 1.4), filter: "drop-shadow(0 4px 8px rgba(6,36,74,0.35))" }} />
        );
      })}
      <Insignia r={r} en={39.3} x={X} y={Y} d={200}>
        <Dibujo f="07" w={130} />
      </Insignia>
    </AbsoluteFill>
  );
};

const PIEZA: Record<PiezaSC, React.FC> = {
  integral: Integral, corazones: Corazones, renovando: Renovando, fiesta: Fiesta,
  horario: Horario, promo: Promo, gracias: Gracias,
};

export const SaludCanMotion: React.FC<SaludCanMotionProps> = ({ pieza }) => {
  const C = PIEZA[pieza];
  return (
    <AbsoluteFill>
      <C />
    </AbsoluteFill>
  );
};
