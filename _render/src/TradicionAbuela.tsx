import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import vec from "./tradicion-abuela-vectores.json";

/**
 * Logo animado de Tradicion de mi Abuela (cliente de Empanadas Majo), sobre fondo blanco.
 * Los vectores salen del PDF del cliente (empanadas-majo-logo/herramientas/pdf-a-formas.py),
 * forma por forma y con su color: no se redibujo nada.
 *
 *   1. La abuela se abre en un circulo desde el cuello y se asienta con resorte.
 *   2. Las lineas se dibujan (contorno del pelo, rizos, cejas, ojos, boca, pliegues) con su
 *      grosor original, que no es uniforme: el trazo es una mascara sobre la forma rellena.
 *   3. Mejillas y corazon saltan; tallos crecen, hojas brotan desde la rama, flores abren.
 *   4. Las letras entran una por una cambiando de escala, posicion y giro.
 *   5. Un brillo cruza las letras y el logo respira hasta el final.
 *
 * Todo el tiempo vive en T (segundos desde que arranca la tarjeta).
 */

export const T_LOGO = {
  abuela: 0.1, // se abre el circulo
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
  brillo: 3.0,
  brilloDur: 0.8,
  total: 6.0,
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
};

const FORMAS = (vec as { formas: Forma[] }).formas;
const LETRAS = FORMAS.filter((f) => f.grupo === "letra");
const ABUELA = new Set(["camisa", "pelo", "piel", "mejilla", "corazon", "rostro", "rizo", "contorno", "pliegue"]);
const TRAZOS: Record<string, keyof typeof T_LOGO> = {
  contorno: "contorno",
  rizo: "rizos",
  rostro: "rostro",
  pliegue: "pliegues",
};

// Caja visible del logo en el PDF (ArtBox, ya con y hacia abajo) y su centro.
const CAJA = [98.1, 64.5, 468.8, 502.4];
const CX = (CAJA[0] + CAJA[2]) / 2;
const CY = (CAJA[1] + CAJA[3]) / 2;
const CUELLO = [312, 262]; // de aqui se abre la abuela
const CORAZON = [324.7, 314.5];
const FLOR = [402.9, 288.6];
const BASE_IZQ = [200, 392];
const BASE_DER = [384, 392];

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ENTRA = Easing.bezier(0.16, 1, 0.3, 1);
const SUAVE = Easing.bezier(0.65, 0, 0.35, 1);

/** Pseudoazar fijo por indice: el escalonado es organico pero igual en cada render. */
const azar = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

// Las formas base traen huecos donde van las lineas: mientras la linea no se dibuja, el hueco se
// tapa con el color de la base (si no, se ve el blanco del fondo).
const BASE_COLOR: Record<string, string> = {
  rizo: "#352415",
  contorno: "#352415",
  rostro: "#fbcd97",
  mejilla: "#fbcd97",
  pliegue: "#f08e12",
  corazon: "#f08e12",
};

const centro = (c: number[]) => [(c[0] + c[2]) / 2, (c[1] + c[3]) / 2];

/** Una forma que se dibuja: la mascara es un trazo que recorre su contorno. */
const Trazo: React.FC<{ f: Forma; p: number; ancho: number }> = ({ f, p, ancho }) => {
  if (p <= 0) return null;
  if (p >= 1) return <path d={f.d} fill={f.color} fillRule={f.regla as "nonzero" | "evenodd"} />;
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

const Fondo: React.FC<{ t: number }> = ({ t }) => {
  // Blanco, con dos manchas calidas que apenas se mueven y grano de papel: no es un color liso.
  const a = 0.5 + 0.5 * Math.sin(t * 0.7);
  const anillo = interpolate(t, [T_LOGO.abuela, T_LOGO.abuela + 1.1], [0, 1], cl);
  return (
    <AbsoluteFill style={{ backgroundColor: "#ffffff" }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at ${30 + 6 * a}% ${28 + 4 * a}%, rgba(240,142,18,0.075), rgba(240,142,18,0) 42%),
            radial-gradient(circle at ${72 - 5 * a}% ${74 - 3 * a}%, rgba(128,86,157,0.06), rgba(128,86,157,0) 40%),
            radial-gradient(ellipse 90% 70% at 50% 47%, rgba(255,255,255,0) 60%, rgba(230,214,196,0.28) 100%)`,
        }}
      />
      {anillo > 0 && anillo < 1 ? (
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
      <AbsoluteFill style={{ opacity: 0.05, mixBlendMode: "multiply" }}>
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

export const TradicionAbuela: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const T = T_LOGO;
  const sp = (desde: number, config = { damping: 13, stiffness: 140, mass: 0.7 }) =>
    spring({ frame: Math.max(0, frame - Math.round(desde * fps)), fps, config });

  // Encaje en el cuadro: el logo ocupa ~80 % del ancho, un poco arriba del centro.
  const k = (width * 0.8) / (CAJA[2] - CAJA[0]);
  const respiro = interpolate(t, [T.letras, T.total], [1, 1.03], { ...cl, easing: SUAVE });
  const ox = width / 2 - CX * k;
  const oy = height * 0.465 - CY * k;

  // 1. La abuela
  const ab = sp(T.abuela, { damping: 14, stiffness: 120, mass: 0.8 });
  const abR = interpolate(t, [T.abuela, T.abuela + T.abuelaDur], [0, 270], { ...cl, easing: ENTRA });
  const abS = 0.84 + 0.16 * ab;
  const abY = 34 * (1 - ab);

  // 4. Brillo sobre las letras
  const br = interpolate(t, [T.brillo, T.brillo + T.brilloDur], [-0.35, 1.35], { ...cl, easing: SUAVE });

  const ventana = (w: number[], i: number) => w[0] + (w[1] - w[0]) * azar(i);
  const trazo = (desde: number) => interpolate(t, [desde, desde + T.trazoDur], [0, 1], { ...cl, easing: Easing.out(Easing.quad) });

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
    const regla = f.regla as "nonzero" | "evenodd";
    const lleno = <path d={f.d} fill={f.color} fillRule={regla} />;

    if (g in TRAZOS) {
      const w = T[TRAZOS[g]] as number[];
      return <Trazo key={f.i} f={f} p={trazo(ventana(w, f.i))} ancho={g === "pliegue" ? 9 : 7} />;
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
      const rot = -24 * (1 - s);
      return (
        <g key={f.i} transform={`translate(${x} ${y}) rotate(${rot}) scale(${s}) translate(${-x} ${-y})`}>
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
      const base = g === "hoja-izq" ? BASE_IZQ : BASE_DER;
      const [cx, cy] = centro(f.caja);
      const dist = Math.hypot(cx - base[0], cy - base[1]) / 110; // 0 en la base, ~1 en la punta
      const rama = f.color === "#af7bb2"; // rama y venas: se dibujan; las hojas brotan
      if (rama) {
        const w = T.ramas;
        return <Trazo key={f.i} f={f} p={trazo(w[0] + (w[1] - w[0]) * Math.min(1, dist))} ancho={7} />;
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
      const s = sp(T.flor + (f.i === 34 ? 0 : 0.05 + 0.04 * azar(f.i)), { damping: 10, stiffness: 140, mass: 0.6 });
      const [x, y] = FLOR;
      return (
        <g key={f.i} transform={`translate(${x} ${y}) rotate(${-110 * (1 - s)}) scale(${s}) translate(${-x} ${-y})`}>
          {lleno}
        </g>
      );
    }
    if (g === "letra") {
      const n = f.letra ?? 0;
      const desde = T.letras + n * T.pasoLetra + (f.linea === 1 ? T.pausaLinea : 0);
      if (t < desde) return null;
      const s = sp(desde, { damping: 11, stiffness: 165, mass: 0.6 });
      const x = (f.caja[0] + f.caja[2]) / 2;
      const y = f.caja[3];
      // Cada letra llega de un lado distinto: escala, posicion y giro cambian a la vez.
      const lado = n % 2 === 0 ? -1 : 1;
      const dx = lado * (10 + 14 * azar(n + 40)) * (1 - s);
      const dy = (f.linea === 0 ? -1 : 1) * (36 + 20 * azar(n + 7)) * (1 - s);
      const rot = lado * 16 * (1 - s);
      const esc = 0.15 + 0.85 * s;
      const op = interpolate(t, [desde, desde + 0.07], [0, 1], cl);
      const borra = Math.max(0, 1 - s) * 2.2;
      return (
        <g
          key={f.i}
          opacity={op}
          style={{ filter: borra > 0.05 ? `blur(${borra}px)` : undefined }}
          transform={`translate(${x + dx} ${y + dy}) rotate(${rot}) scale(${esc}) translate(${-x} ${-y})`}
        >
          {lleno}
        </g>
      );
    }
    return <g key={f.i}>{lleno}</g>;
  };

  const abuela = FORMAS.filter((f) => ABUELA.has(f.grupo));
  const resto = FORMAS.filter((f) => !ABUELA.has(f.grupo));
  const delante = resto.filter((f) => f.i > 74); // las letras van delante de la camisa
  const detras = resto.filter((f) => f.i <= 74);
  const [qx, qy] = CUELLO;

  return (
    <AbsoluteFill>
      <Fondo t={t} />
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
              {detras.map(pinta)}
              {abR > 0 ? (
                <g transform={`translate(0 ${abY}) translate(${qx} ${qy + 60}) scale(${abS}) translate(${-qx} ${-qy - 60})`}>
                  <g clipPath="url(#abre-abuela)">{abuela.map(pinta)}</g>
                </g>
              ) : null}
              {delante.map(pinta)}
              {br > -0.35 && br < 1.35
                ? LETRAS.map((f) => <path key={`b${f.i}`} d={f.d} fill="url(#brillo)" fillRule={f.regla as "nonzero" | "evenodd"} />)
                : null}
            </g>
          </g>
        </svg>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const framesTradicion = (fps: number) => Math.round(T_LOGO.total * fps);
