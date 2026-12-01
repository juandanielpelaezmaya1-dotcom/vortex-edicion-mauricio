import React, { useEffect, useState } from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  Freeze,
  OffthreadVideo,
  cancelRender,
  continueRender,
  delayRender,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
// Helvetica Now Text Bold (subtitulos) y Open Sans (lo secundario): pedido de JD para este
// video (2026-11-30). Open Sans es OFL (fuentes/OFL-opensans.txt). Helvetica Now es comercial:
// la copia de este PC es de uso personal y no viaja por git (.gitignore).
import helvetica from "./fuentes/helvetica-now-text-bold.ttf";
import opensans from "./fuentes/opensans.ttf";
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
type Frase = { texto: string; desde_s: number; hasta_s: number; y: number };

export type VortexIntroProps = {
  video: string;
  fps: number;
  fuente_cuadros: number;
  total_s: number;
  audio?: string;
  look: { desde_s: number; tinte: number; vineta: number; grano: number };
  chats_gancho: {
    celular: Punto[];
    x: number;
    slots_y: number[];
    viaje_s: number;
    salen_s: number;
    mensajes: { texto: string; en_s: number }[];
  };
  paneo: { corte: number; desde: number; hasta: number; direccion: "derecha" | "izquierda" };
  subtitulos: { frases: Frase[] };
  cierre: {
    toma_desde_s: number;
    pantalla_desde_s: number;
    despega_s: number;
    cortina_s: number;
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
const LENTO = Easing.bezier(0.16, 1, 0.3, 1);
const SUAVE = Easing.bezier(0.65, 0, 0.35, 1);
const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

type Aspa = { d: string };
type Letra = { letra: string; d: string; caja: number[] };
const ISO = vectores.isotipo as { caja: number[]; centro: number[]; aspas: Aspa[] };
const WM = vectores.wordmark as { ancho: number; alto: number; letras: Letra[] };
const LETRAS = WM.letras.filter((l) => l.letra !== "O");
const O_CENTRO = [414, 145.5];
const O_DIAM = 290;
const HEL = '"Helvetica Now Text", "Helvetica Neue", Arial, sans-serif';
const OPS = '"Open Sans", sans-serif';

// ------------------------------------------------------------------ fuentes y pista
const useCargas = (pista: string) => {
  const [espera] = useState(() => delayRender("Fuentes y pista de la tablet"));
  const [tablet, setTablet] = useState<{ desde_cuadro: number; esquinas: number[][] } | null>(null);
  useEffect(() => {
    const fuentes = [
      new FontFace("Helvetica Now Text", `url(${helvetica}) format("truetype")`, { weight: "700" }),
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
  return (
    <>
      {enLook ? <AbsoluteFill style={{ backgroundColor: "#0b1a48", mixBlendMode: "soft-light", opacity: L.tinte }} /> : null}
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 80% 64% at 50% 45%, rgba(4,6,24,0) 56%, rgba(4,6,24,${enLook ? L.vineta : 0.3}) 100%)`,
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

const ChatsGancho: React.FC<{ p: VortexIntroProps }> = ({ p }) => {
  const f = useCurrentFrame();
  const { fps, width: W, height: H } = useVideoConfig();
  const t = f / fps;
  const c = p.chats_gancho;
  const fin = c.salen_s + 0.8;
  if (t < c.mensajes[0].en_s - 0.05 || t > fin) return null;
  const u = W / 1080;
  const nS = c.slots_y.length;
  // Llegada de cada mensaje a su lugar (0..1, lenta como camara lenta)
  const llegada = c.mensajes.map((m) => interpolate(t, [m.en_s, m.en_s + c.viaje_s], [0, 1], { ...cl, easing: LENTO }));
  const empuje = (i: number) =>
    c.mensajes.slice(i + 1).reduce((s, m) => s + interpolate(t, [m.en_s, m.en_s + 0.45], [0, 1], { ...cl, easing: SUAVE }), 0);
  const salida = interpolate(t, [c.salen_s, fin], [0, 1], { ...cl, easing: Easing.in(Easing.quad) });
  const paso = c.slots_y[1] - c.slots_y[0];

  return (
    <AbsoluteFill style={{ pointerEvents: "none", perspective: 1400 * u }}>
      {/* Brillo del celular cada vez que sale un chat */}
      {c.mensajes.map((m, i) => {
        const d = t - m.en_s;
        if (d < 0 || d > 0.9) return null;
        const tel = enCurva(c.celular, t);
        const a = Math.exp(-d * 4) * (1 - Math.exp(-d * 30));
        return (
          <div
            key={`b${i}`}
            style={{
              position: "absolute",
              left: (tel.x / 100) * W - 0.11 * W,
              top: (tel.y / 100) * H - 0.11 * W,
              width: 0.22 * W,
              height: 0.22 * W,
              borderRadius: "50%",
              background: "radial-gradient(closest-side, rgba(215,236,255,0.55), rgba(160,212,255,0) 100%)",
              mixBlendMode: "screen",
              opacity: a,
            }}
          />
        );
      })}
      {c.mensajes.map((m, i) => {
        const d = t - m.en_s;
        if (d < 0) return null;
        const v = llegada[i];
        const k = empuje(i);
        // destino: el ultimo que llego va al lugar de abajo; los anteriores suben uno por uno
        const yDest = c.slots_y[nS - 1] - k * paso - salida * 6;
        const tel = enCurva(c.celular, m.en_s + Math.min(d, 0.15));
        const x = tel.x + (c.x - tel.x) * v;
        const y = tel.y + (yDest - tel.y) * v - d * 0.35;
        const escala = 0.12 + 0.88 * v;
        const fueraArriba = interpolate(k, [nS - 1, nS - 0.35], [1, 0], cl);
        const op = interpolate(d, [0, 0.3], [0, 1], cl) * fueraArriba * (1 - salida);
        const desen = (1 - v) * 9 + salida * 10 + (1 - fueraArriba) * 6;
        const giroX = (1 - v) * 38;
        const giroZ = (1 - v) * (x < 50 ? 8 : -8);
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: (x / 100) * W,
              top: (y / 100) * H,
              width: 0.54 * W,
              transform: `translate(-50%, -50%) rotateX(${giroX}deg) rotateZ(${giroZ}deg) scale(${escala})`,
              opacity: op,
              filter: desen > 0.05 ? `blur(${desen * u}px)` : undefined,
              boxSizing: "border-box",
              display: "flex",
              alignItems: "center",
              gap: 20 * u,
              padding: `${18 * u}px ${24 * u}px`,
              borderRadius: 34 * u,
              background: "linear-gradient(180deg, rgba(38,42,58,0.46), rgba(22,25,38,0.40))",
              border: `${1.4 * u}px solid rgba(255,255,255,0.30)`,
              boxShadow: `0 ${14 * u}px ${40 * u}px rgba(6,8,30,0.22), inset 0 ${1.2 * u}px 0 rgba(255,255,255,0.22)`,
              backdropFilter: `blur(${22 * u}px) saturate(1.5)`,
              color: "#ffffff",
            }}
          >
            <IconoChat s={66 * u} />
            <div style={{ display: "flex", flexDirection: "column", gap: 3 * u, minWidth: 0, flex: 1 }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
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
              <div
                style={{
                  fontFamily: OPS,
                  fontWeight: 600,
                  fontSize: 29 * u,
                  lineHeight: 1.2,
                  letterSpacing: -0.2 * u,
                  whiteSpace: "nowrap",
                }}
              >
                {m.texto}
              </div>
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ 4. subtitulos
const Subtitulos: React.FC<{ p: VortexIntroProps }> = ({ p }) => {
  const f = useCurrentFrame();
  const { fps, width: W, height: H } = useVideoConfig();
  const t = f / fps;
  const fr = p.subtitulos.frases.find((x) => t >= x.desde_s && t < x.hasta_s);
  if (!fr) return null;
  const u = W / 1080;
  const d = t - fr.desde_s;
  const pop = interpolate(d, [0, 0.1], [0.84, 1], { ...cl, easing: ENTRA });
  const op = interpolate(d, [0, 0.05], [0, 1], cl);
  const largo = fr.texto.length;
  const fs = (largo > 11 ? 74 : 84) * u;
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
        fontFamily: HEL,
        fontWeight: 700,
        fontSize: fs,
        letterSpacing: -1.2 * u,
        lineHeight: 1,
        color: "#ffffff",
        textShadow: `0 ${3 * u}px ${16 * u}px rgba(0,0,0,0.38), 0 ${1 * u}px ${3 * u}px rgba(0,0,0,0.25)`,
      }}
    >
      {fr.texto}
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

const Cierre: React.FC<{ p: VortexIntroProps; tablet: { desde_cuadro: number; esquinas: number[][] } | null; capa: "pantalla" | "encima" }> = ({
  p,
  tablet,
  capa,
}) => {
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

  // --- La pantalla: un circulo navy abre desde el centro y el isotipo se arma girando ---
  const tp = t - c.pantalla_desde_s;
  const abre = interpolate(tp, [0, 0.7], [0, 1], { ...cl, easing: SUAVE });
  const dibujo = interpolate(tp, [0.35, 1.5], [0, 1], { ...cl, easing: ENTRA });
  const lleno = interpolate(tp, [1.2, 1.8], [0, 1], cl);
  const giroPant = interpolate(tp, [0.35, 1.8], [220, 0], { ...cl, easing: Easing.out(Easing.cubic) }) - tp * 6;
  const latido = 1 + 0.025 * Math.sin(tp * 3.2) * interpolate(tp, [1.8, 2.2], [0, 1], cl);
  const pantallaViva = t < c.cortina_s + 0.3;

  // --- Despegue: el isotipo sale de la pantalla hacia el centro del cuadro ---
  const dsp = interpolate(t, [c.despega_s, c.cortina_s + 0.15], [0, 1], { ...cl, easing: Easing.bezier(0.5, 0, 0.2, 1) });
  const isoPant = SW * 0.5; // tamano del isotipo dentro de la pantalla (px de la pantalla)
  const isoEnPant = isoPant * (anchoPant / SW);
  // Cortina: isotipo grande en el centro y luego viaja a ser la O del wordmark
  const wmAncho = 0.74 * W;
  const k = wmAncho / WM.ancho;
  const wmX = W / 2 - wmAncho / 2;
  const wmY = H * 0.47 - (WM.alto * k) / 2;
  const grande = 0.44 * W;
  const tc = t - c.cortina_s;
  const viaje = interpolate(tc, [0.55, 1.35], [0, 1], { ...cl, easing: SUAVE });
  const destX = wmX + O_CENTRO[0] * k;
  const destY = wmY + O_CENTRO[1] * k;
  const cX = W / 2 + (destX - W / 2) * viaje;
  const cY = H * 0.47 + (destY - H * 0.47) * viaje;
  const isoD = grande + (O_DIAM * k - grande) * viaje;
  const volX = centro.x + (cX - centro.x) * dsp;
  const volY = centro.y + (cY - centro.y) * dsp;
  const volD = isoEnPant + (isoD - isoEnPant) * dsp;
  const giroVuelo = giroPant - dsp * 300 - viaje * 360;
  const velVuelo = Math.sin(Math.PI * dsp);

  // Cortina azul: circulo que abre desde la tablet
  const radio = interpolate(t, [c.despega_s + 0.25, c.cortina_s], [0, Math.hypot(W, H) * 1.05], {
    ...cl,
    easing: Easing.bezier(0.6, 0, 0.25, 1),
  });
  const cortinaVis = radio > 0;

  // Letras y tagline
  const letra = (j: number) => interpolate(tc, [1.15 + j * 0.08, 1.7 + j * 0.08], [0, 1], { ...cl, easing: ENTRA });
  const tag = interpolate(tc, [1.9, 2.5], [0, 1], { ...cl, easing: ENTRA });
  const raya = interpolate(tc, [1.75, 2.25], [0, 1], { ...cl, easing: ENTRA });
  const brillo = interpolate(tc, [2.0, 2.9], [-0.3, 1.3], cl);
  const empuje = 1 + 0.035 * interpolate(tc, [0, p.total_s - c.cortina_s], [0, 1], cl);
  const deriva = (per: number, fase: number) => Math.sin((t / per) * 2 * Math.PI + fase);

  return (
    <>
      {/* La pantalla de la tablet */}
      {capa === "pantalla" && pantallaViva ? (
        <AbsoluteFill style={{ pointerEvents: "none" }}>
          {/* luz de la pantalla sobre la escena */}
          <div
            style={{
              position: "absolute",
              left: centro.x - anchoPant * 1.1,
              top: centro.y - anchoPant * 1.1,
              width: anchoPant * 2.2,
              height: anchoPant * 2.2,
              borderRadius: "50%",
              background: `radial-gradient(closest-side, rgba(124,185,242,${0.32 * abre}), rgba(48,90,163,0) 100%)`,
              mixBlendMode: "screen",
              opacity: 1 - dsp * 0.3,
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
                opacity: 0.25,
                filter: "blur(70px)",
              }}
            />
            {/* anillo que respira */}
            <div
              style={{
                position: "absolute",
                left: SW / 2 - isoPant * 0.62,
                top: SH * 0.47 - isoPant * 0.62,
                width: isoPant * 1.24,
                height: isoPant * 1.24,
                borderRadius: "50%",
                border: `2px solid rgba(124,185,242,${0.5 * lleno * (1 - dsp)})`,
                transform: `scale(${1 + 0.06 * Math.sin(tp * 2.4)})`,
              }}
            />
            {/* el isotipo vive aqui hasta que despega */}
            {dsp <= 0 ? (
              <div
                style={{
                  position: "absolute",
                  left: SW / 2 - isoPant / 2,
                  top: SH * 0.47 - isoPant / 2,
                  transform: `rotate(${giroPant}deg) scale(${latido})`,
                  filter: `drop-shadow(0 0 18px rgba(124,185,242,${0.6 * lleno}))`,
                }}
              >
                <Isotipo size={isoPant} trazo={10} dibujo={dibujo} lleno={lleno} />
              </div>
            ) : null}
          </div>
        </AbsoluteFill>
      ) : null}

      {/* Cortina azul: abre en circulo desde la tablet, fondo por capas (C2) */}
      {capa === "encima" && cortinaVis ? (
        <AbsoluteFill style={{ clipPath: `circle(${radio}px at ${centro.x}px ${centro.y}px)` }}>
          <AbsoluteFill style={{ transform: `scale(${empuje})` }}>
            <AbsoluteFill style={{ background: `radial-gradient(ellipse 95% 70% at 50% 46%, #14307a 0%, #0b1a52 42%, ${NAVY} 100%)` }} />
            <div
              style={{
                position: "absolute",
                left: (0.22 + 0.06 * deriva(9, 0)) * W - 0.45 * W,
                top: (0.3 + 0.03 * deriva(11, 1)) * H - 0.45 * W,
                width: 0.9 * W,
                height: 0.9 * W,
                borderRadius: "50%",
                background: ROYAL,
                opacity: 0.45,
                filter: `blur(${120 * u}px)`,
              }}
            />
            <div
              style={{
                position: "absolute",
                left: (0.8 + 0.05 * deriva(12, 2)) * W - 0.4 * W,
                top: (0.68 + 0.03 * deriva(10, 0.5)) * H - 0.4 * W,
                width: 0.8 * W,
                height: 0.8 * W,
                borderRadius: "50%",
                background: SKY,
                opacity: 0.16,
                filter: `blur(${120 * u}px)`,
              }}
            />
            {/* cuadricula con mascara y el vortice gigante en contorno, girando lento */}
            <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
              <defs>
                <pattern id="grilla-c" width={W / 16} height={W / 16} patternUnits="userSpaceOnUse" y={(t * 8 * u) % (W / 16)}>
                  <path d={`M ${W / 16} 0 L 0 0 L 0 ${W / 16}`} fill="none" stroke={SKY} strokeWidth={1} strokeOpacity={0.14} />
                </pattern>
                <radialGradient id="mg-c" cx="50%" cy="47%" r="50%">
                  <stop offset="0%" stopColor="#fff" stopOpacity={1} />
                  <stop offset="100%" stopColor="#fff" stopOpacity={0} />
                </radialGradient>
                <mask id="m-c">
                  <rect width={W} height={H} fill="url(#mg-c)" />
                </mask>
              </defs>
              <rect width={W} height={H} fill="url(#grilla-c)" mask="url(#m-c)" />
            </svg>
            <div
              style={{
                position: "absolute",
                left: W / 2 - 0.85 * W,
                top: H * 0.47 - 0.85 * W,
                transform: `rotate(${-t * 6}deg)`,
                opacity: 0.07,
              }}
            >
              <svg width={1.7 * W} height={1.7 * W} viewBox={`${ISO.caja[0]} ${ISO.caja[1]} ${ISO.caja[2]} ${ISO.caja[2]}`}>
                {ISO.aspas.map((a, j) => (
                  <path key={j} d={a.d} fill="none" stroke={SKY} strokeWidth={4} />
                ))}
              </svg>
            </div>
            {/* Wordmark sin la O + raya + tagline */}
            <svg width={W} height={H} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
              <defs>
                <linearGradient id="brillo-c" x1="0" x2="1" y1="0" y2="0">
                  <stop offset="0" stopColor="#fff" stopOpacity={0} />
                  <stop offset="0.5" stopColor={SKY} stopOpacity={0.9} />
                  <stop offset="1" stopColor="#fff" stopOpacity={0} />
                </linearGradient>
                <clipPath id="marca-c">
                  <g transform={`translate(${wmX} ${wmY}) scale(${k})`}>
                    {LETRAS.map((l) => (
                      <path key={l.letra} d={l.d} fillRule="evenodd" />
                    ))}
                  </g>
                </clipPath>
              </defs>
              <g transform={`translate(${wmX} ${wmY}) scale(${k})`}>
                {LETRAS.map((l, j) => {
                  const e = letra(j);
                  const cx = l.caja[0] + l.caja[2] / 2;
                  const lado = cx < O_CENTRO[0] ? -1 : 1;
                  return (
                    <g key={l.letra} opacity={e} transform={`translate(${(1 - e) * lado * 60} ${(1 - e) * 30})`}>
                      <path d={l.d} fillRule="evenodd" fill="#ffffff" />
                    </g>
                  );
                })}
              </g>
              {brillo > -0.3 && brillo < 1.3 ? (
                <g clipPath="url(#marca-c)">
                  <rect
                    x={wmX + (brillo - 0.15) * wmAncho}
                    y={wmY - 100}
                    width={wmAncho * 0.28}
                    height={WM.alto * k + 200}
                    fill="url(#brillo-c)"
                    transform={`skewX(-18)`}
                    style={{ transformOrigin: `${W / 2}px ${H / 2}px` }}
                  />
                </g>
              ) : null}
              <line
                x1={W / 2 - wmAncho * 0.14 * raya}
                x2={W / 2 + wmAncho * 0.14 * raya}
                y1={wmY + WM.alto * k + 0.07 * wmAncho}
                y2={wmY + WM.alto * k + 0.07 * wmAncho}
                stroke={SKY}
                strokeWidth={3 * u}
                strokeOpacity={0.85}
              />
            </svg>
            <div
              style={{
                position: "absolute",
                left: 0,
                width: W,
                top: wmY + WM.alto * k + 0.105 * wmAncho,
                textAlign: "center",
                fontFamily: OPS,
                fontWeight: 500,
                fontSize: 0.052 * wmAncho,
                letterSpacing: 0.6 * u,
                color: FOG,
                opacity: tag,
                transform: `translateY(${(1 - tag) * 14 * u}px)`,
              }}
            >
              {c.tagline}
            </div>
            <Grano op={0.05} id="grano-cortina" />
          </AbsoluteFill>
          {/* filo de luz de la cortina mientras abre */}
          {t < c.cortina_s ? (
            <AbsoluteFill
              style={{
                background: `radial-gradient(circle ${radio}px at ${centro.x}px ${centro.y}px, rgba(124,185,242,0) 88%, rgba(160,212,255,0.55) 99%, rgba(124,185,242,0) 100%)`,
              }}
            />
          ) : null}
        </AbsoluteFill>
      ) : null}

      {/* El isotipo en vuelo (y ya en la cortina) */}
      {capa === "encima" && dsp > 0 ? (
        <div
          style={{
            position: "absolute",
            left: volX - volD / 2,
            top: volY - volD / 2,
            transform: `rotate(${giroVuelo}deg) scale(${empuje})`,
            transformOrigin: "50% 50%",
            filter: `drop-shadow(0 0 ${(14 + 30 * velVuelo) * u}px rgba(124,185,242,${0.35 + 0.4 * velVuelo}))${velVuelo > 0.05 ? ` blur(${velVuelo * 5 * u}px)` : ""}`,
          }}
        >
          <Isotipo size={volD} />
        </div>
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

  return (
    <AbsoluteFill style={{ backgroundColor: "black" }}>
      <AbsoluteFill
        style={{
          transform: dsp > 0 ? `scale(${1 + 0.22 * dsp})` : undefined,
          transformOrigin: `${ox}px ${oy}px`,
          filter: dsp > 0 ? `blur(${dsp * 16 * (W / 1080)}px)` : undefined,
        }}
      >
        <Video p={p} />
        <Look p={p} />
        <Cierre p={p} tablet={tablet} capa="pantalla" />
      </AbsoluteFill>
      <Cierre p={p} tablet={tablet} capa="encima" />
      <ChatsGancho p={p} />
      <Subtitulos p={p} />
      {p.audio ? <Audio src={staticFile(p.audio)} /> : null}
    </AbsoluteFill>
  );
};
