import React, { useEffect, useState } from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  Freeze,
  OffthreadVideo,
  Sequence,
  cancelRender,
  continueRender,
  delayRender,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
// Borrador 4: Montserrat (subtitulos y titulos, la de la referencia y la de marca de Vortex) e
// Inter (texto chico de las tarjetas). Ambas OFL. Open Sans queda para el tagline del cierre.
// (Helvetica Now salio: su licencia era de uso personal.)
import montserrat from "./fuentes/montserrat.ttf";
import inter from "./fuentes/inter.ttf";
import opensans from "./fuentes/opensans.ttf";
import { MotionIntro, PalabraDetras, camaraIntro, grandeActivo, type MotionProps } from "./VortexIntroMotion";
import vectores from "./vortex-logo-vectores.json";

/**
 * Vortex intro 02, borrador 2. La base (cache/base.mp4) ya viene cortada y con color desde
 * vortex-intro-02/color/armar.py; aqui se le suma:
 *   1. Gancho: ventanas de chat de vidrio (estilo notificacion de iPhone) que salen del celular
 *      del que contesta, en camara lenta, y se apilan arriba.
 *   2. Look frio desde la segunda toma (tinte navy en sombras, vineta y grano, como el
 *      cinematico de busqueda).
 *   3. Paneo rapido hacia la derecha entre la toma del 13 y la del 19.
 *   4. Subtitulos palabra por palabra en Helvetica Now (referencia de JD).
 *   5. Cierre: la pantalla de la tablet (seguida cuadro a cuadro, motion/tablet.json) se vuelve
 *      la marca; el isotipo despega de la pantalla, abre la cortina azul y arma el wordmark.
 * Todo el tiempo sale del manifest del proyecto, que llega como props.
 */

type Punto = { t: number; x: number; y: number };
type Frase = { texto: string; desde_s: number; hasta_s: number; y: number; clave?: boolean };

export type VortexIntroProps = {
  video: string;
  fps: number;
  fuente_cuadros: number;
  total_s: number;
  audio?: string;
  look: {
    desde_s: number;
    tinte: number;
    vineta: number;
    grano: number;
    gancho_hasta_s?: number;
    gancho_tinte?: number;
    gancho_vineta?: number;
  };
  chats_gancho: {
    celular: Punto[];
    viaje_s: number;
    salen_s: number;
    mensajes: { texto: string; en_s: number; x: number; y: number; escala: number }[];
  };
  paneo: { corte: number; desde: number; hasta: number; direccion: "derecha" | "izquierda" };
  subtitulos: { frases: Frase[] };
  motion: MotionProps;
  cierre: {
    toma_desde_s: number;
    pantalla_desde_s: number;
    despega_s: number;
    cortina_s: number;
    llega_s: number;
    tagline: string;
    pista: string;
  };
};

export const framesVortexIntro = (p: VortexIntroProps) => Math.round(p.total_s * p.fps);

const NAVY = "#060835";
const ROYAL = "#305aa3";
const SKY = "#7cb9f2";
const FOG = "#d4d5d5";
const ENTRA = Easing.bezier(0.2, 0.7, 0.2, 1);
const SUAVE = Easing.bezier(0.65, 0, 0.35, 1);
const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

type Aspa = { d: string };
type Letra = { letra: string; d: string; caja: number[] };
const ISO = vectores.isotipo as { caja: number[]; centro: number[]; aspas: Aspa[] };
const WM = vectores.wordmark as { ancho: number; alto: number; letras: Letra[] };
const LETRAS = WM.letras.filter((l) => l.letra !== "O");
const O_CENTRO = [414, 145.5];
const O_DIAM = 290;
const MON = '"Montserrat", "Helvetica Neue", Arial, sans-serif';
const OPS = '"Open Sans", sans-serif';

// ------------------------------------------------------------------ fuentes y pista
const useCargas = (pista: string) => {
  const [espera] = useState(() => delayRender("Fuentes y pista de la tablet"));
  const [tablet, setTablet] = useState<{ desde_cuadro: number; esquinas: number[][] } | null>(null);
  useEffect(() => {
    const fuentes = [
      new FontFace("Montserrat", `url(${montserrat}) format("truetype")`, { weight: "100 900" }),
      new FontFace("Inter", `url(${inter}) format("truetype")`, { weight: "100 900" }),
      new FontFace("Open Sans", `url(${opensans}) format("truetype")`, { weight: "300 800" }),
    ];
    Promise.all([
      ...fuentes.map((f) => f.load().then((c) => document.fonts.add(c))),
      fetch(staticFile(pista))
        .then((r) => r.json())
        .then((j) => setTablet(j as { desde_cuadro: number; esquinas: number[][] })),
    ])
      .then(() => continueRender(espera))
      .catch((e: unknown) => cancelRender(e));
  }, [espera, pista]);
  return tablet;
};

const enCurva = (pts: Punto[], t: number) => ({
  x: interpolate(t, pts.map((p) => p.t), pts.map((p) => p.x), cl),
  y: interpolate(t, pts.map((p) => p.t), pts.map((p) => p.y), cl),
});

// ------------------------------------------------------------------ video
const Cuadro: React.FC<{ src: string; n: number; style?: React.CSSProperties }> = ({ src, n, style }) => (
  <AbsoluteFill style={style}>
    <Freeze frame={n}>
      <OffthreadVideo src={staticFile(src)} muted style={{ width: "100%", height: "100%" }} />
    </Freeze>
  </AbsoluteFill>
);

const Video: React.FC<{ p: VortexIntroProps }> = ({ p }) => {
  const f = useCurrentFrame();
  const { width: W } = useVideoConfig();
  const ult = p.fuente_cuadros - 1;
  const pa = p.paneo;
  // Paneo hacia donde senala JP: las dos tomas en una tira que corre de lado, con desenfoque
  // de movimiento solo horizontal proporcional a la velocidad.
  if (f >= pa.desde && f <= pa.hasta) {
    const u = (f - pa.desde) / (pa.hasta - pa.desde);
    const e = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
    const prog = e(u);
    const paso = 0.5 / (pa.hasta - pa.desde);
    const vel = (e(Math.min(1, u + paso)) - e(Math.max(0, u - paso))) * W;
    const sigma = Math.min(70, vel * 0.85) * (W / 1080);
    const signo = pa.direccion === "derecha" ? -1 : 1;
    const escala = 1 + 0.05 * Math.sin(Math.PI * u);
    return (
      <AbsoluteFill style={{ overflow: "hidden" }}>
        <svg width={0} height={0} style={{ position: "absolute" }}>
          <filter id="paneo-vx" x="-5%" y="0" width="110%" height="100%">
            <feGaussianBlur stdDeviation={`${sigma} 0`} edgeMode="duplicate" />
          </filter>
        </svg>
        <AbsoluteFill style={{ transform: `scale(${escala})`, filter: "url(#paneo-vx)" }}>
          <Cuadro src={p.video} n={Math.min(f, pa.corte - 1)} style={{ transform: `translateX(${signo * prog * W}px)` }} />
          <Cuadro src={p.video} n={Math.max(f, pa.corte)} style={{ transform: `translateX(${-signo * (1 - prog) * W}px)` }} />
        </AbsoluteFill>
      </AbsoluteFill>
    );
  }
  return <Cuadro src={p.video} n={Math.min(f, ult)} />;
};

/** Grano fino que cambia cada cuadro. */
const Grano: React.FC<{ op: number; id: string }> = ({ op, id }) => {
  const f = useCurrentFrame();
  if (op <= 0) return null;
  return (
    <AbsoluteFill style={{ opacity: op, mixBlendMode: "overlay" }}>
      <svg width="100%" height="100%">
        <filter id={id}>
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={1} seed={f % 24} stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#${id})`} />
      </svg>
    </AbsoluteFill>
  );
};

/** Look del cinematico de busqueda: tinte navy en sombras, vineta y grano. */
const Look: React.FC<{ p: VortexIntroProps }> = ({ p }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = f / fps;
  const L = p.look;
  const enLook = t >= L.desde_s;
  // Borrador 5: la primera toma va casi sin vineta ni tinte (estaba oscura)
  const gancho = L.gancho_hasta_s !== undefined && t < L.gancho_hasta_s;
  const tinte = gancho ? L.gancho_tinte ?? L.tinte : L.tinte;
  const vineta = gancho ? L.gancho_vineta ?? L.vineta : enLook ? L.vineta : 0.3;
  return (
    <>
      {enLook && tinte > 0 ? <AbsoluteFill style={{ backgroundColor: "#0b1a48", mixBlendMode: "soft-light", opacity: tinte }} /> : null}
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 80% 64% at 50% 45%, rgba(4,6,24,0) 56%, rgba(4,6,24,${vineta}) 100%)`,
        }}
      />
      <Grano op={enLook ? L.grano : 0.03} id="grano-look" />
    </>
  );
};

// ------------------------------------------------------------------ 1. chats del gancho
const IconoChat: React.FC<{ s: number }> = ({ s }) => (
  <div
    style={{
      width: s,
      height: s,
      borderRadius: s * 0.27,
      background: "linear-gradient(160deg, rgba(255,255,255,0.42), rgba(255,255,255,0.14))",
      border: `${s * 0.02}px solid rgba(255,255,255,0.45)`,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      flex: "none",
    }}
  >
    <svg width={s * 0.56} height={s * 0.56} viewBox="0 0 24 24">
      <path
        d="M12 3C6.9 3 3 6.6 3 11c0 2.3 1.1 4.4 2.9 5.8L5 21l4.3-2.2c.9.2 1.8.3 2.7.3 5.1 0 9-3.6 9-8.1S17.1 3 12 3z"
        fill="#ffffff"
      />
    </svg>
  </div>
);

/** Punto de una curva cuadratica (inicio, control, fin) en s. */
const bez = (a: number, c: number, b: number, s: number) => (1 - s) * (1 - s) * a + 2 * s * (1 - s) * c + s * s * b;

const TarjetaChat: React.FC<{ texto: string; u: number }> = ({ texto, u }) => (
  <div
    style={{
      boxSizing: "border-box",
      display: "flex",
      alignItems: "center",
      gap: 20 * u,
      padding: `${18 * u}px ${26 * u}px ${18 * u}px ${20 * u}px`,
      borderRadius: 34 * u,
      background: "linear-gradient(180deg, rgba(38,42,58,0.46), rgba(22,25,38,0.40))",
      border: `${1.4 * u}px solid rgba(255,255,255,0.30)`,
      boxShadow: `0 ${14 * u}px ${40 * u}px rgba(6,8,30,0.22), inset 0 ${1.2 * u}px 0 rgba(255,255,255,0.22)`,
      backdropFilter: `blur(${22 * u}px) saturate(1.5)`,
      color: "#ffffff",
      width: "max-content",
    }}
  >
    <IconoChat s={66 * u} />
    <div style={{ display: "flex", flexDirection: "column", gap: 3 * u }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: 30 * u,
          fontFamily: OPS,
          fontWeight: 600,
          fontSize: 22 * u,
          color: "rgba(255,255,255,0.68)",
          letterSpacing: 0.2 * u,
        }}
      >
        <span>Mensaje nuevo</span>
        <span>ahora</span>
      </div>
      <div style={{ fontFamily: OPS, fontWeight: 600, fontSize: 30 * u, lineHeight: 1.2, letterSpacing: -0.2 * u, whiteSpace: "nowrap" }}>
        {texto}
      </div>
    </div>
  </div>
);

/**
 * Las ventanas nacen planas sobre la pantalla del celular (chiquitas, acostadas como la
 * pantalla), se levantan y suben en camara lenta por una curva hasta su lugar en la pared,
 * cada una de su tamano. Dejan una estela tenue mientras viajan y despues flotan.
 */
const ChatsGancho: React.FC<{ p: VortexIntroProps }> = ({ p }) => {
  const f = useCurrentFrame();
  const { fps, width: W, height: H } = useVideoConfig();
  const t = f / fps;
  const c = p.chats_gancho;
  const fin = c.salen_s + 0.9;
  if (t < c.mensajes[0].en_s - 0.1 || t > fin) return null;
  const u = W / 1080;
  const VIAJE = Easing.bezier(0.3, 0.02, 0.12, 1);

  const pose = (m: (typeof c.mensajes)[number], i: number, tt: number) => {
    const d = tt - m.en_s;
    const v = VIAJE(Math.max(0, Math.min(1, d / c.viaje_s)));
    const tel = enCurva(c.celular, m.en_s + Math.min(Math.max(d, 0), 0.25));
    // sale de la pantalla hacia el lado libre (lejos de la cara, que esta arriba del celular)
    // y despues sube a su lugar
    const cx = m.x + (tel.x - m.x) * 0.15;
    const cy = tel.y + (m.y - tel.y) * 0.12;
    const x = bez(tel.x, cx, m.x, v);
    const flota = Math.sin((tt + i * 1.7) * 1.25) * 0.28 * v;
    const y = bez(tel.y, cy, m.y, v) + flota;
    const sale = interpolate(tt, [c.salen_s + i * 0.09, c.salen_s + i * 0.09 + 0.6], [0, 1], { ...cl, easing: Easing.in(Easing.quad) });
    return { d, v, x, y: y - sale * 5, sale };
  };

  return (
    <AbsoluteFill style={{ pointerEvents: "none", perspective: 1300 * u }}>
      {/* La pantalla del celular se enciende con cada mensaje */}
      {c.mensajes.map((m, i) => {
        const d = t - m.en_s;
        if (d < -0.1 || d > 1.1) return null;
        const tel = enCurva(c.celular, t);
        const a = Math.exp(-Math.max(d, 0) * 3.2) * interpolate(d, [-0.1, 0.05], [0, 1], cl);
        return (
          <div
            key={`b${i}`}
            style={{
              position: "absolute",
              left: (tel.x / 100) * W - 0.08 * W,
              top: (tel.y / 100) * H - 0.08 * W,
              width: 0.16 * W,
              height: 0.16 * W,
              borderRadius: "50%",
              background: "radial-gradient(closest-side, rgba(225,240,255,0.5), rgba(160,212,255,0.15) 45%, rgba(160,212,255,0) 100%)",
              mixBlendMode: "screen",
              opacity: a,
            }}
          />
        );
      })}
      {c.mensajes.map((m, i) => {
        const P = pose(m, i, t);
        if (P.d < 0) return null;
        const capas = P.v < 0.97 ? [3, 2, 1, 0] : [0];
        return (
          <React.Fragment key={i}>
            {capas.map((k) => {
              // k > 0: estela (la misma ventana un poco antes en su recorrido)
              const Q = k === 0 ? P : pose(m, i, t - k * 0.045);
              if (Q.d < 0) return null;
              const esc = m.escala * (0.05 + 0.95 * Math.pow(Q.v, 0.75));
              const tumbada = 74 * Math.pow(1 - Q.v, 1.6);
              const giroZ = (1 - Q.v) * -10 + Math.sin((t + i) * 0.9) * 0.7 * Q.v;
              const op = (k === 0 ? 1 : 0.22 / k) * interpolate(Q.d, [0, 0.18], [0, 1], cl) * (1 - Q.sale);
              const desen = (1 - Q.v) * 7 + Q.sale * 10 + k * 3;
              return (
                <div
                  key={k}
                  style={{
                    position: "absolute",
                    left: (Q.x / 100) * W,
                    top: (Q.y / 100) * H,
                    transform: `translate(-50%, -50%) rotateX(${tumbada}deg) rotateZ(${giroZ}deg) scale(${esc})`,
                    transformOrigin: "50% 100%",
                    opacity: op,
                    filter: desen > 0.05 ? `blur(${desen * u}px)` : undefined,
                  }}
                >
                  <TarjetaChat texto={m.texto} u={u} />
                </div>
              );
            })}
          </React.Fragment>
        );
      })}
    </AbsoluteFill>
  );
};


// ------------------------------------------------------------------ 4. subtitulos
/**
 * Palabra por palabra como la referencia de JD: Montserrat Bold blanca a la altura del pecho,
 * sombra suave solo en las letras. Las `clave` van un poco mas grandes y en ExtraBold.
 */
const Subtitulos: React.FC<{ p: VortexIntroProps }> = ({ p }) => {
  const f = useCurrentFrame();
  const { fps, width: W, height: H } = useVideoConfig();
  const t = f / fps;
  // Borrador 5: mientras hay una palabra gigante, el subtitulo se calla (una sola capa: T1)
  if (grandeActivo(p.motion, t)) return null;
  const fr = p.subtitulos.frases.find((x) => t >= x.desde_s && t < x.hasta_s);
  if (!fr) return null;
  const u = W / 1080;
  const d = t - fr.desde_s;
  // Como la referencia: minusculas y sin puntuacion (los nombres propios se quedan)
  const texto = fr.texto
    .replace(/[.,;:]/g, "")
    .split(" ")
    .map((w) => (/^(Vortex|WhatsApp)$/.test(w) ? w : w.toLowerCase()))
    .join(" ");
  const pop = interpolate(d, [0, 0.07], [0.94, 1], { ...cl, easing: ENTRA });
  const op = interpolate(d, [0, 0.035], [0, 1], cl);
  const fs = (texto.length > 10 ? 70 : 78) * u;
  return (
    <div
      style={{
        position: "absolute",
        left: 0.055 * W,
        width: 0.89 * W,
        top: (fr.y / 100) * H,
        transform: `translateY(-50%) scale(${pop})`,
        opacity: op,
        textAlign: "center",
        fontFamily: MON,
        fontWeight: 700,
        fontSize: fs,
        letterSpacing: -0.035 * fs,
        lineHeight: 1,
        color: "#ffffff",
        textShadow: `0 ${2 * u}px ${18 * u}px rgba(4,6,24,0.38), 0 ${1 * u}px ${3 * u}px rgba(4,6,24,0.28)`,
      }}
    >
      {texto}
    </div>
  );
};


// ------------------------------------------------------------------ 5. tablet y cortina
/** Homografia del rectangulo w x h a un cuadrilatero (sup-izq, sup-der, inf-der, inf-izq) como matrix3d. */
const matrix3d = (q: number[], w: number, h: number) => {
  const [x0, y0, x1, y1, x2, y2, x3, y3] = q;
  const sx = x0 - x1 + x2 - x3;
  const sy = y0 - y1 + y2 - y3;
  const dx1 = x1 - x2;
  const dx2 = x3 - x2;
  const dy1 = y1 - y2;
  const dy2 = y3 - y2;
  const den = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / den;
  const hh = (dx1 * sy - sx * dy1) / den;
  const a = x1 - x0 + g * x1;
  const b = x3 - x0 + hh * x3;
  const d = y1 - y0 + g * y1;
  const e = y3 - y0 + hh * y3;
  const m = [a / w, d / w, 0, g / w, b / h, e / h, 0, hh / h, 0, 0, 1, 0, x0, y0, 0, 1];
  return `matrix3d(${m.join(",")})`;
};

const Isotipo: React.FC<{ size: number; fill?: string; trazo?: number; dibujo?: number; lleno?: number }> = ({
  size,
  fill = "#ffffff",
  trazo = 0,
  dibujo = 1,
  lleno = 1,
}) => {
  const [x0, y0, w] = ISO.caja;
  return (
    <svg width={size} height={size} viewBox={`${x0} ${y0} ${w} ${w}`} style={{ overflow: "visible", display: "block" }}>
      {ISO.aspas.map((a, i) => (
        <g key={i}>
          <path d={a.d} fill={fill} fillOpacity={lleno} />
          {trazo > 0 ? (
            <path
              d={a.d}
              fill="none"
              stroke={SKY}
              strokeWidth={trazo}
              strokeLinejoin="round"
              pathLength={1}
              strokeDasharray="1 1"
              strokeDashoffset={1 - dibujo}
              opacity={1 - lleno * 0.8}
            />
          ) : null}
        </g>
      ))}
    </svg>
  );
};

const SW = 600;
const SH = 860;
type Pista = { desde_cuadro: number; esquinas: number[][] } | null;

/** 0..1 con velocidad y aceleracion cero en los extremos. */
const suavisimo = (x: number) => {
  const s = Math.max(0, Math.min(1, x));
  return s * s * s * (s * (6 * s - 15) + 10);
};

/** Particulas de luz (bokeh) que suben lento detras de la marca. Posiciones fijas por semilla. */
const BOKEH = Array.from({ length: 26 }, (_, i) => {
  const r = (k: number) => {
    const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  return { x: r(1), y: r(2), tam: 0.012 + 0.045 * r(3), vel: 0.012 + 0.03 * r(4), op: 0.08 + 0.22 * r(5), fase: r(6) * 6.28 };
});

const Cierre: React.FC<{ p: VortexIntroProps; tablet: Pista; capa: "pantalla" | "encima" }> = ({ p, tablet, capa }) => {
  const f = useCurrentFrame();
  const { fps, width: W, height: H } = useVideoConfig();
  const t = f / fps;
  const c = p.cierre;
  if (!tablet || t < c.pantalla_desde_s) return null;
  const u = W / 1080;
  const i = Math.max(0, Math.min(tablet.esquinas.length - 1, f - tablet.desde_cuadro));
  const q = tablet.esquinas[i];
  const centro = { x: (q[0] + q[2] + q[4] + q[6]) / 4, y: (q[1] + q[3] + q[5] + q[7]) / 4 };
  const anchoPant = Math.hypot(q[2] - q[0], q[3] - q[1]);
  const deriva = (per: number, fase: number) => Math.sin((t / per) * 2 * Math.PI + fase);

  // ---------------- tiempos
  const tp = t - c.pantalla_desde_s;
  const abre = interpolate(tp, [0, 0.8], [0, 1], { ...cl, easing: SUAVE });
  const dibujo = interpolate(tp, [0.35, 1.6], [0, 1], { ...cl, easing: ENTRA });
  const lleno = interpolate(tp, [1.2, 1.9], [0, 1], { ...cl, easing: SUAVE });
  // Giro antihorario continuo: frena mientras se arma, vuelve a girar dos vueltas en el vuelo
  // y se asienta suave como la O (sin frenazos).
  const u1 = (t - c.pantalla_desde_s) / (c.despega_s - c.pantalla_desde_s);
  const u2 = (t - c.despega_s) / (c.llega_s - c.despega_s);
  const giro = 540 * (1 - Easing.out(Easing.cubic)(Math.max(0, Math.min(1, u1)))) - 720 * suavisimo(u2);
  const s = Easing.bezier(0.42, 0, 0.2, 1)(Math.max(0, Math.min(1, u2))); // avance del vuelo
  const enVuelo = t >= c.despega_s;
  const relevo = interpolate(t, [c.despega_s, c.despega_s + 0.14], [0, 1], cl); // pantalla -> vuelo

  // ---------------- geometria de la marca en la cortina
  const wmAncho = 0.74 * W;
  const k = wmAncho / WM.ancho;
  const wmAlto = WM.alto * k;
  const wmX = W / 2 - wmAncho / 2;
  const wmY = H * 0.46 - wmAlto / 2;
  const D = { x: wmX + O_CENTRO[0] * k, y: wmY + O_CENTRO[1] * k };
  const C = { x: W / 2, y: H * 0.46 };
  const isoPant = SW * 0.5;
  const S0 = isoPant * (anchoPant / SW);
  const SM = 0.5 * W;
  const S1 = O_DIAM * k;
  // curva que pasa por el centro del cuadro a mitad del vuelo
  const ctrl = (a: number, m: number, b: number) => 2 * m - (a + b) / 2;
  const vuelo = (ss: number) => ({
    x: bez(centro.x, ctrl(centro.x, C.x, D.x), D.x, ss),
    y: bez(centro.y, ctrl(centro.y, C.y, D.y), D.y, ss),
    d: bez(S0, ctrl(S0, SM, S1), S1, ss),
  });
  // la camara de la cortina empuja desde el centro: el isotipo la sigue para encajar en la O
  const camara = 1 + 0.05 * interpolate(t, [c.cortina_s - 0.4, p.total_s], [0, 1], cl);
  const conCamara = (v: { x: number; y: number; d: number }) => ({
    x: W / 2 + (v.x - W / 2) * camara,
    y: H / 2 + (v.y - H / 2) * camara,
    d: v.d * camara,
  });
  const V = conCamara(vuelo(s));
  const vel = enVuelo && u2 < 1 ? Math.sin(Math.PI * s) : 0;

  // ---------------- cortina
  const R = interpolate(t, [c.despega_s + 0.2, c.cortina_s], [0, Math.hypot(W, H) * 1.1], {
    ...cl,
    easing: Easing.bezier(0.55, 0, 0.2, 1),
  });
  const tl = t - c.llega_s;
  const llegada = tl >= 0 ? Math.exp(-tl * 3.2) * (1 - Math.exp(-tl * 40)) : 0; // destello al encajar
  const letra = (j: number) => {
    const orden = [2, 1, 0, 3, 4][j] ?? j; // desde la O hacia afuera
    return Easing.bezier(0.16, 1, 0.3, 1)(interpolate(tl, [-0.15 + orden * 0.07, 0.75 + orden * 0.07], [0, 1], cl));
  };
  const raya = interpolate(tl, [0.6, 1.2], [0, 1], { ...cl, easing: SUAVE });
  const tag = interpolate(tl, [0.75, 1.5], [0, 1], { ...cl, easing: Easing.bezier(0.16, 1, 0.3, 1) });
  const brillo = interpolate(tl, [1.1, 2.2], [-0.35, 1.35], { ...cl, easing: SUAVE });
  const brilloIso = interpolate(tl, [1.0, 1.9], [0, 1], cl);
  const rayos = interpolate(t, [c.despega_s + 0.3, c.cortina_s + 0.3, c.llega_s + 1.2], [0, 1, 0.45], cl);

  // ================= capa dentro del video: la pantalla de la tablet
  if (capa === "pantalla") {
    if (t > c.cortina_s + 0.4) return null;
    const pulsos = [0, 1, 2].map((j) => ((tp * 0.9 + j / 3) % 1 + 1) % 1);
    const barrido = (a: number, b: number) => interpolate(tp, [a, b], [-0.6, 1.6], cl);
    return (
      <AbsoluteFill style={{ pointerEvents: "none" }}>
        {/* la luz de la pantalla cae sobre JP y la mesa */}
        <div
          style={{
            position: "absolute",
            left: centro.x - anchoPant * 1.4,
            top: centro.y - anchoPant * 1.6,
            width: anchoPant * 2.8,
            height: anchoPant * 2.6,
            borderRadius: "50%",
            background: `radial-gradient(closest-side, rgba(124,185,242,${0.34 * abre}), rgba(48,90,163,${0.1 * abre}) 55%, rgba(48,90,163,0) 100%)`,
            mixBlendMode: "screen",
            opacity: (0.85 + 0.15 * Math.sin(tp * 2.4)) * (1 + 0.6 * vel),
          }}
        />
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: SW,
            height: SH,
            transformOrigin: "0 0",
            transform: matrix3d(q, SW, SH),
            overflow: "hidden",
            borderRadius: 14,
            clipPath: `circle(${abre * 110}% at 50% 50%)`,
          }}
        >
          <div style={{ position: "absolute", inset: 0, background: `radial-gradient(ellipse 90% 70% at 50% 45%, ${ROYAL} 0%, #0d1c5c 45%, ${NAVY} 100%)` }} />
          <div
            style={{
              position: "absolute",
              left: SW * (0.15 + 0.08 * deriva(5, 0)),
              top: SH * (0.12 + 0.05 * deriva(6, 1)),
              width: SW * 0.7,
              height: SW * 0.7,
              borderRadius: "50%",
              background: SKY,
              opacity: 0.25 + 0.25 * vel,
              filter: "blur(70px)",
            }}
          />
          {/* ondas que salen del isotipo */}
          {pulsos.map((ph, j) => (
            <div
              key={j}
              style={{
                position: "absolute",
                left: SW / 2,
                top: SH * 0.47,
                width: isoPant * 1.2,
                height: isoPant * 1.2,
                marginLeft: -isoPant * 0.6,
                marginTop: -isoPant * 0.6,
                borderRadius: "50%",
                border: `3px solid ${SKY}`,
                opacity: (1 - ph) * 0.5 * lleno,
                transform: `scale(${0.7 + ph * 1.1})`,
              }}
            />
          ))}
          {/* el isotipo vive aqui hasta que despega */}
          {relevo < 1 ? (
            <div
              style={{
                position: "absolute",
                left: SW / 2 - isoPant / 2,
                top: SH * 0.47 - isoPant / 2,
                opacity: 1 - relevo,
                transform: `rotate(${giro}deg)`,
                filter: `drop-shadow(0 0 22px rgba(124,185,242,${0.7 * lleno}))`,
              }}
            >
              <Isotipo size={isoPant} trazo={10} dibujo={dibujo} lleno={lleno} />
            </div>
          ) : null}
          {/* el hueco que deja se llena de luz */}
          {enVuelo ? (
            <div
              style={{
                position: "absolute",
                left: SW / 2 - isoPant * 0.7,
                top: SH * 0.47 - isoPant * 0.7,
                width: isoPant * 1.4,
                height: isoPant * 1.4,
                borderRadius: "50%",
                background: "radial-gradient(closest-side, rgba(220,238,255,0.85), rgba(124,185,242,0.3) 50%, rgba(124,185,242,0) 100%)",
                opacity: interpolate(t - c.despega_s, [0, 0.15, 0.9], [0, 1, 0.5], cl),
              }}
            />
          ) : null}
          {/* reflejo del vidrio: dos barridos de luz y un brillo fijo arriba */}
          {[barrido(0.7, 1.6), barrido(2.0, 2.7)].map((b, j) => (
            <div
              key={`r${j}`}
              style={{
                position: "absolute",
                inset: 0,
                background: "linear-gradient(115deg, rgba(255,255,255,0) 42%, rgba(255,255,255,0.32) 50%, rgba(255,255,255,0) 58%)",
                transform: `translateX(${b * 100}%)`,
              }}
            />
          ))}
          <div style={{ position: "absolute", inset: 0, background: "linear-gradient(160deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0) 35%)" }} />
        </div>
      </AbsoluteFill>
    );
  }

  // ================= capa encima: cortina, rayos, vuelo y marca
  if (!enVuelo) return null;
  const mascara = `radial-gradient(circle ${R}px at ${centro.x}px ${centro.y}px, #000 ${Math.max(0, R - 140 * u)}px, transparent ${R}px)`;
  const isoX = V.x;
  const isoY = V.y;
  const estela = vel > 0.04 ? [5, 4, 3, 2, 1] : [];
  const destelloH = 0.75 * vel + 0.9 * llegada;

  return (
    <>
      <AbsoluteFill style={{ WebkitMaskImage: mascara, maskImage: mascara }}>
        <AbsoluteFill style={{ transform: `scale(${camara})` }}>
          <AbsoluteFill style={{ background: `radial-gradient(ellipse 95% 70% at 50% 46%, #17398a 0%, #0b1a52 45%, ${NAVY} 100%)` }} />
          <div
            style={{
              position: "absolute",
              left: (0.22 + 0.07 * deriva(9, 0)) * W - 0.45 * W,
              top: (0.3 + 0.04 * deriva(11, 1)) * H - 0.45 * W,
              width: 0.9 * W,
              height: 0.9 * W,
              borderRadius: "50%",
              background: ROYAL,
              opacity: 0.5,
              filter: `blur(${120 * u}px)`,
            }}
          />
          <div
            style={{
              position: "absolute",
              left: (0.8 + 0.06 * deriva(12, 2)) * W - 0.4 * W,
              top: (0.68 + 0.04 * deriva(10, 0.5)) * H - 0.4 * W,
              width: 0.8 * W,
              height: 0.8 * W,
              borderRadius: "50%",
              background: SKY,
              opacity: 0.18,
              filter: `blur(${120 * u}px)`,
            }}
          />
          {/* cuadricula con mascara */}
          <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
            <defs>
              <pattern id="grilla-c" width={W / 16} height={W / 16} patternUnits="userSpaceOnUse" y={(t * 10 * u) % (W / 16)}>
                <path d={`M ${W / 16} 0 L 0 0 L 0 ${W / 16}`} fill="none" stroke={SKY} strokeWidth={1} strokeOpacity={0.13} />
              </pattern>
              <radialGradient id="mg-c" cx="50%" cy="46%" r="50%">
                <stop offset="0%" stopColor="#fff" stopOpacity={1} />
                <stop offset="100%" stopColor="#fff" stopOpacity={0} />
              </radialGradient>
              <mask id="m-c">
                <rect width={W} height={H} fill="url(#mg-c)" />
              </mask>
            </defs>
            <rect width={W} height={H} fill="url(#grilla-c)" mask="url(#m-c)" />
          </svg>
          {/* vortice gigante en contorno, girando lento */}
          <div style={{ position: "absolute", left: W / 2 - 0.85 * W, top: H * 0.46 - 0.85 * W, transform: `rotate(${-t * 7}deg)`, opacity: 0.07 }}>
            <svg width={1.7 * W} height={1.7 * W} viewBox={`${ISO.caja[0]} ${ISO.caja[1]} ${ISO.caja[2]} ${ISO.caja[2]}`}>
              {ISO.aspas.map((a, j) => (
                <path key={j} d={a.d} fill="none" stroke={SKY} strokeWidth={4} />
              ))}
            </svg>
          </div>
          {/* bokeh */}
          {BOKEH.map((b, j) => {
            const y = (((b.y - t * b.vel) % 1) + 1) % 1;
            return (
              <div
                key={j}
                style={{
                  position: "absolute",
                  left: (b.x + 0.02 * Math.sin(t * 0.7 + b.fase)) * W,
                  top: y * H,
                  width: b.tam * W,
                  height: b.tam * W,
                  borderRadius: "50%",
                  background: j % 3 ? SKY : "#ffffff",
                  opacity: b.op * (0.6 + 0.4 * Math.sin(t * 1.3 + b.fase)),
                  filter: `blur(${b.tam * W * 0.25}px)`,
                }}
              />
            );
          })}
          {/* Wordmark sin la O, su reflejo en el piso, raya y tagline */}
          <svg width={W} height={H} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
            <defs>
              <linearGradient id="brillo-c" x1="0" x2="1" y1="0" y2="0">
                <stop offset="0" stopColor="#fff" stopOpacity={0} />
                <stop offset="0.45" stopColor={SKY} stopOpacity={0.6} />
                <stop offset="0.5" stopColor="#fff" stopOpacity={1} />
                <stop offset="0.55" stopColor={SKY} stopOpacity={0.6} />
                <stop offset="1" stopColor="#fff" stopOpacity={0} />
              </linearGradient>
              <clipPath id="marca-c">
                <g transform={`translate(${wmX} ${wmY}) scale(${k})`}>
                  {LETRAS.map((l) => (
                    <path key={l.letra} d={l.d} fillRule="evenodd" />
                  ))}
                </g>
              </clipPath>
              <linearGradient id="refl-g" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor="#fff" stopOpacity={0.5} />
                <stop offset="0.55" stopColor="#fff" stopOpacity={0} />
              </linearGradient>
              <mask id="refl-m">
                <rect x={0} y={wmY + wmAlto} width={W} height={wmAlto} fill="url(#refl-g)" />
              </mask>
            </defs>
            {/* reflejo: la marca invertida bajo la linea, muy tenue */}
            <g mask="url(#refl-m)" opacity={0.45}>
              <g transform={`translate(0 ${2 * (wmY + wmAlto) + 6 * u}) scale(1 -1)`}>
                <g transform={`translate(${wmX} ${wmY}) scale(${k})`}>
                  {LETRAS.map((l, j) => (
                    <path key={l.letra} d={l.d} fillRule="evenodd" fill="#ffffff" opacity={letra(j)} />
                  ))}
                </g>
                {tl >= 0 ? (
                  <g transform={`translate(${D.x} ${D.y}) scale(${S1 / ISO.caja[2]}) translate(${-ISO.centro[0]} ${-ISO.centro[1]})`}>
                    {ISO.aspas.map((a, j) => (
                      <path key={j} d={a.d} fill="#ffffff" />
                    ))}
                  </g>
                ) : null}
              </g>
            </g>
            <g transform={`translate(${wmX} ${wmY}) scale(${k})`}>
              {LETRAS.map((l, j) => {
                const e = letra(j);
                const lado = l.caja[0] + l.caja[2] / 2 < O_CENTRO[0] ? -1 : 1;
                return (
                  <g key={l.letra} opacity={Math.min(1, e * 1.4)} transform={`translate(${(1 - e) * lado * 70} 0)`}>
                    <path d={l.d} fillRule="evenodd" fill="#ffffff" />
                  </g>
                );
              })}
            </g>
            {brillo > -0.35 && brillo < 1.35 ? (
              <g clipPath="url(#marca-c)">
                <rect
                  x={wmX + (brillo - 0.15) * wmAncho}
                  y={wmY - 100}
                  width={wmAncho * 0.3}
                  height={wmAlto + 200}
                  fill="url(#brillo-c)"
                  transform="skewX(-18)"
                  style={{ transformOrigin: `${W / 2}px ${H / 2}px` }}
                />
              </g>
            ) : null}
            <line
              x1={W / 2 - wmAncho * 0.16 * raya}
              x2={W / 2 + wmAncho * 0.16 * raya}
              y1={wmY + wmAlto + 0.2 * wmAncho}
              y2={wmY + wmAlto + 0.2 * wmAncho}
              stroke={SKY}
              strokeWidth={3 * u}
              strokeOpacity={0.9}
              style={{ filter: `drop-shadow(0 0 ${6 * u}px ${SKY})` }}
            />
          </svg>
          <div
            style={{
              position: "absolute",
              left: 0,
              width: W,
              top: wmY + wmAlto + 0.235 * wmAncho,
              textAlign: "center",
              fontFamily: OPS,
              fontWeight: 500,
              fontSize: 0.052 * wmAncho,
              letterSpacing: (0.6 + 4 * (1 - tag)) * u,
              color: FOG,
              opacity: tag,
              filter: tag < 0.98 ? `blur(${(1 - tag) * 6 * u}px)` : undefined,
            }}
          >
            {c.tagline}
          </div>
          <Grano op={0.05} id="grano-cortina" />
        </AbsoluteFill>
      </AbsoluteFill>

      {/* filo de luz de la cortina mientras abre */}
      {t < c.cortina_s + 0.1 && R > 0 ? (
        <AbsoluteFill
          style={{
            background: `radial-gradient(circle ${R}px at ${centro.x}px ${centro.y}px, rgba(124,185,242,0) 80%, rgba(170,215,255,0.5) 96%, rgba(124,185,242,0) 100%)`,
            mixBlendMode: "screen",
          }}
        />
      ) : null}

      {/* rayos de luz detras del isotipo */}
      <AbsoluteFill
        style={{
          opacity: rayos,
          mixBlendMode: "screen",
          background: `repeating-conic-gradient(from ${-t * 14}deg at ${isoX}px ${isoY}px, rgba(124,185,242,0) 0deg, rgba(150,200,255,0.20) 3deg, rgba(124,185,242,0) 9deg, rgba(124,185,242,0) 15deg)`,
          WebkitMaskImage: `radial-gradient(circle ${0.75 * W}px at ${isoX}px ${isoY}px, #000 0%, transparent 100%)`,
          maskImage: `radial-gradient(circle ${0.75 * W}px at ${isoX}px ${isoY}px, #000 0%, transparent 100%)`,
        }}
      />
      {/* halo */}
      <div
        style={{
          position: "absolute",
          left: isoX - V.d * 1.3,
          top: isoY - V.d * 1.3,
          width: V.d * 2.6,
          height: V.d * 2.6,
          borderRadius: "50%",
          background: `radial-gradient(closest-side, rgba(170,215,255,${0.38 + 0.3 * vel + 0.4 * llegada}), rgba(48,90,163,0) 100%)`,
          mixBlendMode: "screen",
        }}
      />

      {/* estela del vuelo */}
      {estela.map((j) => {
        const Q = conCamara(vuelo(Easing.bezier(0.42, 0, 0.2, 1)(Math.max(0, Math.min(1, (t - j * 0.03 - c.despega_s) / (c.llega_s - c.despega_s))))));
        return (
          <div
            key={j}
            style={{
              position: "absolute",
              left: Q.x - Q.d / 2,
              top: Q.y - Q.d / 2,
              opacity: (0.3 * vel * (6 - j)) / 6,
              transform: `rotate(${giro + j * 9}deg)`,
              filter: `blur(${(2 + j * 1.5) * u}px)`,
              mixBlendMode: "screen",
            }}
          >
            <Isotipo size={Q.d} fill={SKY} />
          </div>
        );
      })}

      {/* el isotipo */}
      <div
        style={{
          position: "absolute",
          left: isoX - V.d / 2,
          top: isoY - V.d / 2,
          opacity: relevo,
          transform: `rotate(${giro}deg)`,
          filter: `drop-shadow(0 0 ${(16 + 34 * vel + 30 * llegada) * u}px rgba(150,205,255,${0.45 + 0.35 * vel + 0.4 * llegada}))`,
        }}
      >
        <Isotipo size={V.d} />
        {/* brillo que recorre las aspas al encajar */}
        {brilloIso > 0 && brilloIso < 1 ? (
          <div
            style={{
              position: "absolute",
              inset: 0,
              background: `conic-gradient(from ${-brilloIso * 360}deg, rgba(255,255,255,0) 0deg, rgba(255,255,255,0.9) 18deg, rgba(255,255,255,0) 40deg)`,
              WebkitMaskImage: "radial-gradient(closest-side, #000 98%, transparent 100%)",
              mixBlendMode: "overlay",
              borderRadius: "50%",
            }}
          />
        ) : null}
      </div>

      {/* destello anamorfico: linea horizontal de luz en el despegue y al encajar */}
      {destelloH > 0.02 ? (
        <>
          <div
            style={{
              position: "absolute",
              left: isoX - 0.9 * W,
              top: isoY - 3 * u,
              width: 1.8 * W,
              height: 6 * u,
              background: "linear-gradient(90deg, rgba(124,185,242,0) 0%, rgba(150,205,255,0.85) 42%, #ffffff 50%, rgba(150,205,255,0.85) 58%, rgba(124,185,242,0) 100%)",
              opacity: Math.min(1, destelloH),
              filter: `blur(${1.5 * u}px)`,
              mixBlendMode: "screen",
            }}
          />
          <div
            style={{
              position: "absolute",
              left: isoX - 0.7 * W,
              top: isoY - 40 * u,
              width: 1.4 * W,
              height: 80 * u,
              borderRadius: "50%",
              background: "radial-gradient(closest-side, rgba(124,185,242,0.45), rgba(124,185,242,0) 100%)",
              opacity: Math.min(1, destelloH),
              mixBlendMode: "screen",
            }}
          />
        </>
      ) : null}
    </>
  );
};


// ------------------------------------------------------------------ todo
export const VortexIntro: React.FC<VortexIntroProps> = (p) => {
  const tablet = useCargas(p.cierre.pista);
  const f = useCurrentFrame();
  const { fps, width: W } = useVideoConfig();
  const t = f / fps;
  const c = p.cierre;
  // Mientras el isotipo despega, la camara empuja hacia la tablet y se desenfoca
  const dsp = interpolate(t, [c.despega_s, c.cortina_s], [0, 1], { ...cl, easing: Easing.in(Easing.quad) });
  const q = tablet?.esquinas[Math.max(0, Math.min(tablet.esquinas.length - 1, f - tablet.desde_cuadro))];
  const ox = q ? (q[0] + q[2] + q[4] + q[6]) / 4 : W / 2;
  const oy = q ? (q[1] + q[3] + q[5] + q[7]) / 4 : 0;
  // golpes de zoom en las palabras clave y transicion en los cortes (borrador 4)
  const cam = camaraIntro(p.motion, t, W);
  // Borrador 5: la palabra detras de Daniel, con la imagen casi en blanco y negro (el "200" de la referencia)
  const det = p.motion?.detras;
  const enDetras = !!det?.texto && t >= (det.desde_s ?? 0) && t < (det.hasta_s ?? 0);
  const gris = det?.texto
    ? (det.gris ?? 0) *
      Math.min(
        interpolate(t, [(det.desde_s ?? 0) - 0.05, (det.desde_s ?? 0) + 0.1], [0, 1], cl),
        interpolate(t, [(det.hasta_s ?? 0) - 0.2, det.hasta_s ?? 0], [1, 0], cl),
      )
    : 0;
  const filtros = [cam.blur > 0.2 ? `blur(${cam.blur}px)` : "", gris > 0.01 ? `grayscale(${gris}) contrast(${1 + 0.12 * gris})` : ""].join(" ").trim();

  return (
    <AbsoluteFill style={{ backgroundColor: "black" }}>
      <AbsoluteFill
        style={{
          transform: dsp > 0 ? `scale(${1 + 0.22 * dsp})` : undefined,
          transformOrigin: `${ox}px ${oy}px`,
          filter: dsp > 0 ? `blur(${dsp * 16 * (W / 1080)}px)` : undefined,
        }}
      >
        <AbsoluteFill
          style={{
            transform: `translate(${cam.x}px, ${cam.y}px) scale(${cam.escala})`,
            transformOrigin: "50% 32%",
            filter: filtros || undefined,
          }}
        >
          <Video p={p} />
          {det && enDetras ? (
            <>
              <PalabraDetras m={p.motion} />
              <Sequence from={Math.round(det.recorte_desde_s * fps)} layout="none">
                <AbsoluteFill>
                  <OffthreadVideo src={staticFile(det.video)} transparent muted style={{ width: "100%", height: "100%" }} />
                </AbsoluteFill>
              </Sequence>
            </>
          ) : null}
          <Look p={p} />
          <Cierre p={p} tablet={tablet} capa="pantalla" />
        </AbsoluteFill>
        {cam.destello > 0.01 ? (
          <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 40%, #ffffff, #7cb9f2)", opacity: cam.destello, mixBlendMode: "screen" }} />
        ) : null}
      </AbsoluteFill>
      <Cierre p={p} tablet={tablet} capa="encima" />
      <ChatsGancho p={p} />
      <MotionIntro m={p.motion} />
      <Subtitulos p={p} />
      {p.audio ? <Audio src={staticFile(p.audio)} /> : null}
    </AbsoluteFill>
  );
};
