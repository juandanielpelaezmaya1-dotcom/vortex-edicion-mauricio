import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import vecBlanco from "./tradicion-abuela-vectores.json";
import vecCirculo from "./tradicion-abuela-circulo.json";

/**
 * Logo animado de Tradicion de mi Abuela (cliente de Empanadas Majo), sobre fondo blanco.
 * Los vectores salen del PDF del cliente (empanadas-majo-logo/herramientas/pdf-a-formas.py),
 * forma por forma y con su color: no se redibujo nada. Dos versiones:
 *   - "circulo" (pagina 3 del PDF, la que pidio JD el 2026-12-04): circulo negro, letras con
 *     borde blanco y el @ de Instagram en arco.
 *   - "blanco" (pagina 2): la ilustracion sola, letras negras.
 *
 *   0. (circulo) El circulo negro entra con resorte y suelta un anillo naranja.
 *   1. La abuela se abre en un circulo desde el cuello y se asienta con resorte.
 *   2. Las lineas se dibujan (contorno del pelo, rizos, cejas, ojos, boca, pliegues) con su
 *      grosor original, que no es uniforme: el trazo es una mascara sobre la forma rellena.
 *   3. Mejillas y corazon saltan; tallos crecen, hojas brotan desde la rama, flores abren.
 *   4. Las letras entran una por una cambiando de escala, posicion y giro (con su borde blanco).
 *   5. (circulo) El icono de Instagram salta y el @ se escribe letra por letra sobre el arco.
 *   6. Un brillo cruza las letras y el logo respira hasta el final.
 *
 * Todo el tiempo vive en T (segundos desde que arranca la tarjeta).
 */

export type VersionLogo = "blanco" | "circulo";

export const T_LOGO = {
  circulo: 0.02,
  abuela: 0.1, // se abre la abuela
  abuelaDur: 0.62,
  contorno: [0.28, 1.05], // ventana en la que arrancan los trazos de cada grupo
  rizos: [0.38, 1.4],
  rostro: [0.55, 1.05],
  pliegues: [0.7, 1.05],
  trazoDur: 0.55, // lo que tarda un trazo en dibujarse
  mejillas: 0.85,
  corazon: 1.08,
  tallos: 0.78,
  ramas: [0.85, 1.25],
  hojas: [0.95, 1.5],
  tulipan: 1.18,
  flor: 1.26,
  letras: 1.52,
  pasoLetra: 0.058,
  pausaLinea: 0.08,
  insta: 2.85,
  pasoInsta: 0.028,
  brillo: 3.0,
  brilloDur: 0.8,
  total: 6.0,
};

/** Con el circulo todo arranca un poco despues: primero tiene que entrar el circulo. */
const tiempos = (v: VersionLogo) => {
  if (v === "blanco") return T_LOGO;
  const d = 0.24;
  const corre = (x: number | number[]) => (Array.isArray(x) ? x.map((y) => y + d) : x + d);
  const T = { ...T_LOGO } as Record<string, number | number[]>;
  for (const k of ["abuela", "contorno", "rizos", "rostro", "pliegues", "mejillas", "corazon", "tallos", "ramas", "hojas", "tulipan", "flor", "letras"]) {
    T[k] = corre(T_LOGO[k as keyof typeof T_LOGO]);
  }
  T.brillo = 3.6;
  return T as typeof T_LOGO;
};

type Forma = {
  i: number;
  color: string;
  alpha: number;
  regla: string;
  d: string;
  caja: number[];
  grupo: string;
  letra?: number;
  linea?: number;
  orden?: number;
  rama?: boolean;
  trazo?: { color: string; ancho: number };
};
type Datos = { formas: Forma[]; anclas: Record<string, number[]>; caja: number[] };
const DATOS: Record<VersionLogo, Datos> = {
  blanco: vecBlanco as unknown as Datos,
  circulo: vecCirculo as unknown as Datos,
};

const ABUELA = new Set(["camisa", "pelo", "piel", "mejilla", "corazon", "rostro", "rizo", "contorno", "pliegue"]);
// Ojos, pestanas, cejas y boca ("rostro") NO se animan ni llevan relleno de base: salen tal cual
// el PDF con la cara (JD, 2026-12-04: las pestanas se veian como lineas mal vectorizadas).
const TRAZOS: Record<string, "contorno" | "rizos" | "pliegues"> = {
  contorno: "contorno",
  rizo: "rizos",
  pliegue: "pliegues",
};
const PROPIOS = new Set(["letra", "borde", "circulo", "insta-icono", "insta-texto"]);

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ENTRA = Easing.bezier(0.16, 1, 0.3, 1);
const SUAVE = Easing.bezier(0.65, 0, 0.35, 1);

/** Pseudoazar fijo por indice: el escalonado es organico pero igual en cada render. */
const azar = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

// Las formas base traen huecos donde van las lineas: mientras la linea no se dibuja, el hueco se
// tapa con el color de la base (si no, se ve el fondo).
const BASE_COLOR: Record<string, string> = {
  rizo: "#352415",
  contorno: "#352415",
  mejilla: "#fbcd97",
  pliegue: "#f08e12",
  corazon: "#f08e12",
};

const centro = (c: number[]) => [(c[0] + c[2]) / 2, (c[1] + c[3]) / 2];
const unir = (cs: number[][]) => [
  Math.min(...cs.map((c) => c[0])),
  Math.min(...cs.map((c) => c[1])),
  Math.max(...cs.map((c) => c[2])),
  Math.max(...cs.map((c) => c[3])),
];

const Relleno: React.FC<{ f: Forma }> = ({ f }) =>
  f.trazo ? (
    <path d={f.d} fill="none" stroke={f.trazo.color} strokeWidth={f.trazo.ancho} strokeLinejoin="round" strokeLinecap="round" />
  ) : (
    <path d={f.d} fill={f.color} fillRule={f.regla as "nonzero" | "evenodd"} />
  );

/** Una forma que se dibuja: la mascara es un trazo que recorre su contorno. */
const Trazo: React.FC<{ f: Forma; p: number; ancho: number }> = ({ f, p, ancho }) => {
  if (p <= 0) return null;
  if (p >= 1) return <Relleno f={f} />;
  const id = `tz${f.i}`;
  return (
    <g>
      <mask id={id} maskUnits="userSpaceOnUse" x={0} y={0} width={567} height={567}>
        <path
          d={f.d}
          fill="none"
          stroke="#fff"
          strokeWidth={ancho}
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={1}
          strokeDasharray="1 1"
          strokeDashoffset={1 - p}
        />
      </mask>
      <path d={f.d} fill={f.color} fillRule={f.regla as "nonzero" | "evenodd"} mask={`url(#${id})`} />
    </g>
  );
};

const Fondo: React.FC<{ t: number; anilloLibre: boolean; negro: boolean }> = ({ t, anilloLibre, negro }) => {
  // No es un color liso: dos manchas de luz que apenas se mueven, vineta y grano.
  // Blanco para el logo sin circulo; negro (pedido de JD, 2026-12-04) para el del circulo.
  const a = 0.5 + 0.5 * Math.sin(t * 0.7);
  const anillo = interpolate(t, [T_LOGO.abuela, T_LOGO.abuela + 1.1], [0, 1], cl);
  const manchas = negro
    ? `radial-gradient(circle at ${30 + 6 * a}% ${28 + 4 * a}%, rgba(240,142,18,0.10), rgba(240,142,18,0) 45%),
        radial-gradient(circle at ${72 - 5 * a}% ${74 - 3 * a}%, rgba(128,86,157,0.09), rgba(128,86,157,0) 42%),
        radial-gradient(ellipse 90% 70% at 50% 47%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.6) 100%)`
    : `radial-gradient(circle at ${30 + 6 * a}% ${28 + 4 * a}%, rgba(240,142,18,0.075), rgba(240,142,18,0) 42%),
        radial-gradient(circle at ${72 - 5 * a}% ${74 - 3 * a}%, rgba(128,86,157,0.06), rgba(128,86,157,0) 40%),
        radial-gradient(ellipse 90% 70% at 50% 47%, rgba(255,255,255,0) 60%, rgba(230,214,196,0.28) 100%)`;
  // En negro va negro puro, sin manchas ni grano: asi el circulo del logo se funde con el fondo.
  if (negro) return <AbsoluteFill style={{ backgroundColor: "#000000" }} />;
  return (
    <AbsoluteFill style={{ backgroundColor: "#ffffff" }}>
      <AbsoluteFill style={{ background: manchas }} />
      {anilloLibre && anillo > 0 && anillo < 1 ? (
        <AbsoluteFill>
          <svg width="100%" height="100%" viewBox="0 0 1080 1920">
            <circle
              cx={540}
              cy={820}
              r={120 + 820 * Easing.out(Easing.cubic)(anillo)}
              fill="none"
              stroke="#f08e12"
              strokeWidth={6 * (1 - anillo) + 1}
              opacity={0.22 * (1 - anillo)}
            />
          </svg>
        </AbsoluteFill>
      ) : null}
      <AbsoluteFill style={{ opacity: negro ? 0.06 : 0.05, mixBlendMode: negro ? "screen" : "multiply" }}>
        <svg width="100%" height="100%">
          <filter id="papel">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={1} seed={Math.floor(t * 12) % 8} stitchTiles="stitch" />
            <feColorMatrix type="saturate" values="0" />
          </filter>
          <rect width="100%" height="100%" filter="url(#papel)" />
        </svg>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const TradicionAbuela: React.FC<{ version?: VersionLogo }> = ({ version = "blanco" }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const T = tiempos(version);
  const { formas: FORMAS, anclas, caja: CAJA } = DATOS[version];
  const conCirculo = version === "circulo";
  // La ilustracion de la pagina 3 esta a 0,8435 de la de la pagina 2: radios y trazos con ella.
  const E = conCirculo ? 0.8435 : 1;
  const sp = (desde: number, config = { damping: 13, stiffness: 140, mass: 0.7 }) =>
    spring({ frame: Math.max(0, frame - Math.round(desde * fps)), fps, config });

  const CX = (CAJA[0] + CAJA[2]) / 2;
  const CY = (CAJA[1] + CAJA[3]) / 2;
  const [qx, qy] = anclas.cuello;
  const CORAZON = anclas.corazon;
  const FLOR = anclas.flor;

  // Encaje en el cuadro, un poco arriba del centro.
  const k = (width * (conCirculo ? 0.86 : 0.8)) / (CAJA[2] - CAJA[0]);
  const respiro = interpolate(t, [T.letras, T.total], [1, 1.03], { ...cl, easing: SUAVE });
  const ox = width / 2 - CX * k;
  const oy = height * 0.465 - CY * k;

  // 0. El circulo negro
  const ci = sp(T.circulo, { damping: 15, stiffness: 120, mass: 0.8 });
  const anillo = interpolate(t, [T.circulo + 0.18, T.circulo + 1.2], [0, 1], cl);

  // 1. La abuela
  const ab = sp(T.abuela, { damping: 14, stiffness: 120, mass: 0.8 });
  const abR = interpolate(t, [T.abuela, T.abuela + T.abuelaDur], [0, 270 * E], { ...cl, easing: ENTRA });
  const abS = 0.84 + 0.16 * ab;
  const abY = 34 * E * (1 - ab);

  // 6. Brillo sobre las letras
  const br = interpolate(t, [T.brillo, T.brillo + T.brilloDur], [-0.35, 1.35], { ...cl, easing: SUAVE });

  const ventana = (w: number[], i: number) => w[0] + (w[1] - w[0]) * azar(i);
  const trazo = (desde: number) => interpolate(t, [desde, desde + T.trazoDur], [0, 1], { ...cl, easing: Easing.out(Easing.quad) });

  // Pivote de cada letra: la caja de la letra negra (el borde blanco se mueve con ella).
  const cajaLetra: Record<number, number[]> = {};
  for (const f of FORMAS) if (f.grupo === "letra") cajaLetra[f.letra ?? 0] = f.caja;

  const movLetra = (n: number, linea: number) => {
    const desde = T.letras + n * T.pasoLetra + (linea === 1 ? T.pausaLinea : 0);
    if (t < desde) return null;
    const s = sp(desde, { damping: 11, stiffness: 165, mass: 0.6 });
    const c = cajaLetra[n];
    const x = (c[0] + c[2]) / 2;
    const y = c[3];
    // Cada letra llega de un lado distinto: escala, posicion y giro cambian a la vez.
    const lado = n % 2 === 0 ? -1 : 1;
    const dx = lado * (10 + 14 * azar(n + 40)) * E * (1 - s);
    const dy = (linea === 0 ? -1 : 1) * (36 + 20 * azar(n + 7)) * E * (1 - s);
    const rot = lado * 16 * (1 - s);
    const esc = 0.15 + 0.85 * s;
    const op = interpolate(t, [desde, desde + 0.07], [0, 1], cl);
    const borra = Math.max(0, 1 - s) * 2.2;
    return {
      opacity: op,
      style: { filter: borra > 0.05 ? `blur(${borra}px)` : undefined },
      transform: `translate(${x + dx} ${y + dy}) rotate(${rot}) scale(${esc}) translate(${-x} ${-y})`,
    };
  };

  const pinta = (f: Forma): React.ReactNode => {
    const base = BASE_COLOR[f.grupo];
    if (!base) return pinta0(f);
    return (
      <g key={f.i}>
        <path d={f.d} fill={base} stroke={base} strokeWidth={1.4} strokeLinejoin="round" fillRule={f.regla as "nonzero" | "evenodd"} />
        {pinta0(f)}
      </g>
    );
  };

  const pinta0 = (f: Forma): React.ReactNode => {
    const g = f.grupo;
    const lleno = <Relleno f={f} />;

    if (g in TRAZOS) {
      const w = T[TRAZOS[g]] as number[];
      return <Trazo key={f.i} f={f} p={trazo(ventana(w, f.i))} ancho={(g === "pliegue" ? 9 : 7) * E} />;
    }
    if (g === "mejilla") {
      const s = sp(T.mejillas + 0.06 * azar(f.i), { damping: 10, stiffness: 160, mass: 0.6 });
      const [x, y] = centro(f.caja);
      return (
        <g key={f.i} transform={`translate(${x} ${y}) scale(${s}) translate(${-x} ${-y})`} opacity={Math.min(1, s * 1.5)}>
          {lleno}
        </g>
      );
    }
    if (g === "corazon") {
      const s = sp(T.corazon, { damping: 8, stiffness: 190, mass: 0.6 });
      const [x, y] = CORAZON;
      return (
        <g key={f.i} transform={`translate(${x} ${y}) rotate(${-24 * (1 - s)}) scale(${s}) translate(${-x} ${-y})`}>
          {lleno}
        </g>
      );
    }
    if (ABUELA.has(g)) return <g key={f.i}>{lleno}</g>;

    if (g === "tallo") {
      // Crecen de abajo hacia arriba.
      const p = interpolate(t, [T.tallos, T.tallos + 0.5], [0, 1], { ...cl, easing: Easing.out(Easing.cubic) });
      if (p <= 0) return null;
      const [x0, y0, x1, y1] = f.caja;
      const id = `tallo${f.i}`;
      return (
        <g key={f.i}>
          <clipPath id={id}>
            <rect x={x0 - 4} y={y1 - (y1 - y0 + 4) * p} width={x1 - x0 + 8} height={(y1 - y0 + 4) * p + 2} />
          </clipPath>
          <g clipPath={`url(#${id})`}>{lleno}</g>
        </g>
      );
    }
    if (g === "hoja-izq" || g === "hoja-der") {
      const base = g === "hoja-izq" ? anclas.base_izq : anclas.base_der;
      const [cx, cy] = centro(f.caja);
      const dist = Math.hypot(cx - base[0], cy - base[1]) / (110 * E); // 0 en la base, ~1 en la punta
      if (f.rama) {
        const w = T.ramas;
        return <Trazo key={f.i} f={f} p={trazo(w[0] + (w[1] - w[0]) * Math.min(1, dist))} ancho={7 * E} />;
      }
      const desde = T.hojas[0] + (T.hojas[1] - T.hojas[0]) * Math.min(1, dist) + 0.04 * azar(f.i);
      const s = sp(desde, { damping: 9, stiffness: 170, mass: 0.5 });
      // Pivote: el lado de la hoja que mira a la rama.
      const px = cx + (base[0] - cx) * 0.35;
      const py = cy + (base[1] - cy) * 0.35;
      return (
        <g key={f.i} transform={`translate(${px} ${py}) scale(${s}) translate(${-px} ${-py})`} opacity={Math.min(1, s * 2)}>
          {lleno}
        </g>
      );
    }
    if (g === "tulipan") {
      const s = sp(T.tulipan, { damping: 9, stiffness: 150, mass: 0.6 });
      const x = (f.caja[0] + f.caja[2]) / 2;
      const y = f.caja[3];
      return (
        <g key={f.i} transform={`translate(${x} ${y}) rotate(${-18 * (1 - s)}) scale(${s}) translate(${-x} ${-y})`}>
          {lleno}
        </g>
      );
    }
    if (g === "flor") {
      const primera = FORMAS.find((x) => x.grupo === "flor")?.i;
      const s = sp(T.flor + (f.i === primera ? 0 : 0.05 + 0.04 * azar(f.i)), { damping: 10, stiffness: 140, mass: 0.6 });
      const [x, y] = FLOR;
      return (
        <g key={f.i} transform={`translate(${x} ${y}) rotate(${-110 * (1 - s)}) scale(${s}) translate(${-x} ${-y})`}>
          {lleno}
        </g>
      );
    }
    return <g key={f.i}>{lleno}</g>;
  };

  const circulo = FORMAS.filter((f) => f.grupo === "circulo");
  const abuela = FORMAS.filter((f) => ABUELA.has(f.grupo));
  const detras = FORMAS.filter((f) => !ABUELA.has(f.grupo) && !PROPIOS.has(f.grupo));
  const bordes = FORMAS.filter((f) => f.grupo === "borde");
  const letras = FORMAS.filter((f) => f.grupo === "letra");
  const icono = FORMAS.filter((f) => f.grupo === "insta-icono");
  const arroba = FORMAS.filter((f) => f.grupo === "insta-texto");

  const letraConMov = (f: Forma) => {
    const m = movLetra(f.letra ?? 0, f.linea ?? 0);
    if (!m) return null;
    return (
      <g key={f.i} opacity={m.opacity} style={m.style} transform={m.transform}>
        <Relleno f={f} />
      </g>
    );
  };

  // 5. Instagram: el icono salta y el @ se escribe sobre el arco.
  const cajaIcono = icono.length ? unir(icono.map((f) => f.caja)) : [0, 0, 0, 0];
  const [ix, iy] = centro(cajaIcono);
  const si = sp(T.insta, { damping: 9, stiffness: 180, mass: 0.5 });

  const R = (CAJA[2] - CAJA[0]) / 2;

  return (
    <AbsoluteFill>
      <Fondo t={t} anilloLibre={!conCirculo} negro={conCirculo} />
      <AbsoluteFill>
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
          <defs>
            <clipPath id="abre-abuela">
              <circle cx={qx} cy={qy} r={abR} />
            </clipPath>
            <linearGradient id="brillo" gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={567} y2={160}
              gradientTransform={`translate(${(br - 0.5) * 520} 0)`}>
              <stop offset="0.36" stopColor="#fff" stopOpacity={0} />
              <stop offset="0.5" stopColor="#fff" stopOpacity={0.55} />
              <stop offset="0.64" stopColor="#fff" stopOpacity={0} />
            </linearGradient>
          </defs>
          <g transform={`translate(${ox} ${oy}) scale(${k})`}>
            <g transform={`translate(${CX} ${CY}) scale(${respiro}) translate(${-CX} ${-CY})`}>
              {conCirculo && anillo > 0 && anillo < 1 ? (
                <circle cx={CX} cy={CY} r={R * (1 + 0.16 * Easing.out(Easing.cubic)(anillo))} fill="none"
                  stroke="#f08e12" strokeWidth={5 * (1 - anillo) + 0.6} opacity={0.5 * (1 - anillo)} />
              ) : null}
              {circulo.map((f) => (
                <g key={f.i} transform={`translate(${CX} ${CY}) scale(${ci}) translate(${-CX} ${-CY})`}>
                  <Relleno f={f} />
                </g>
              ))}
              {detras.map(pinta)}
              {abR > 0 ? (
                <g transform={`translate(0 ${abY}) translate(${qx} ${qy + 60 * E}) scale(${abS}) translate(${-qx} ${-qy - 60 * E})`}>
                  <g clipPath="url(#abre-abuela)">{abuela.map(pinta)}</g>
                </g>
              ) : null}
              {bordes.map(letraConMov)}
              {letras.map(letraConMov)}
              {br > -0.35 && br < 1.35
                ? letras.map((f) => <path key={`b${f.i}`} d={f.d} fill="url(#brillo)" fillRule={f.regla as "nonzero" | "evenodd"} />)
                : null}
              {icono.length && t >= T.insta ? (
                <g transform={`translate(${ix} ${iy}) rotate(${-30 * (1 - si)}) scale(${si}) translate(${-ix} ${-iy})`}>
                  {icono.map((f) => <Relleno key={f.i} f={f} />)}
                </g>
              ) : null}
              {arroba.map((f) => {
                const desde = T.insta + 0.14 + (f.orden ?? 0) * T.pasoInsta;
                if (t < desde) return null;
                const s = sp(desde, { damping: 12, stiffness: 200, mass: 0.5 });
                const [x, y] = centro(f.caja);
                // Sale un poco desde el centro del circulo hacia su lugar en el arco.
                const dx = (CX - x) * 0.08 * (1 - s);
                const dy = (CY - y) * 0.08 * (1 - s);
                return (
                  <g key={f.i} opacity={interpolate(t, [desde, desde + 0.08], [0, 1], cl)}
                    transform={`translate(${x + dx} ${y + dy}) scale(${0.3 + 0.7 * s}) translate(${-x} ${-y})`}>
                    <Relleno f={f} />
                  </g>
                );
              })}
            </g>
          </g>
        </svg>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const framesTradicion = (fps: number) => Math.round(T_LOGO.total * fps);
