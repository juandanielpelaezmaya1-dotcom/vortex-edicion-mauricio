import React from "react";
import { AbsoluteFill, Easing, Freeze, interpolate, OffthreadVideo, random, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

/**
 * Gancho de deportes extremos para Khronox Video 01 Navidad (pedido de Mauricio, 2026-12-23):
 * pantalla dividida en 3, luego en 2, transiciones rapidas de deporte extremo con barridos y
 * efectos de velocidad. Tomas de "VIDEOS KHRONOX" cortadas (y pasadas de HDR a SDR) con
 * khronox-video-01-navidad/motion/gancho.sh -> material/gancho/*.mp4 (1080x1920, 30 fps).
 *
 *  0,00-1,92  tres franjas (moto entre el polvo -> tractomula | kart derrapando | downhill)
 *             entran por barrido alternado y salen juntas en un latigazo a la izquierda
 *  1,80-3,40  dos mitades (largada de motocross | maraton -> largada con confeti), salen con
 *             un golpe de zoom y destello
 *  3,36-4,42  la LLEGADA a pantalla completa, con congelado de foto finish; sale con un latigazo
 *             hacia arriba y el video de AE entra desde abajo (Cuerpo, en KhronoxNavidad)
 * El sonido (ambiente de cada toma + woosh/impacto) va en audio/mezcla.sh con estos tiempos.
 */

const W = 1080;
const H = 1920;
const AZUL = "#0C0CF5";
const AZUL_LUZ = "#5A64FF";
const ENTRA = 0.2; // duracion de un barrido de entrada
const SALE = 0.17;

const ip = (t: number, a: [number, number], b: [number, number], e: (x: number) => number = Easing.linear) =>
  interpolate(t, a, b, { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: e });

type Dir = "izq" | "der" | "arriba" | "abajo" | "zoom";
type Toma = {
  src: string;
  y: number; // franja: arriba
  h: number; // franja: alto
  centro: number; // donde esta la accion en la toma (0-1 del alto)
  desde: number;
  hasta: number;
  entra: Dir;
  sale: Dir;
  trim: number; // segundo de la toma donde arranca
  rate: number;
  congela?: [number, number]; // tramo del gancho con el cuadro congelado (foto finish)
};

const TOMAS: Toma[] = [
  // tres franjas de 640
  { src: "moto-polvo", y: 0, h: 640, centro: 0.6, desde: 0.0, hasta: 0.95, entra: "izq", sale: "der", trim: 0.1, rate: 1.0 },
  { src: "mula", y: 0, h: 640, centro: 0.7, desde: 0.95, hasta: 1.7, entra: "izq", sale: "izq", trim: 0.3, rate: 1.2 },
  { src: "kart", y: 640, h: 640, centro: 0.72, desde: 0.1, hasta: 1.73, entra: "der", sale: "izq", trim: 0.0, rate: 1.25 },
  { src: "downhill", y: 1280, h: 640, centro: 0.55, desde: 0.2, hasta: 1.76, entra: "izq", sale: "izq", trim: 0.2, rate: 1.4 },
  // dos mitades de 960
  { src: "moto-salida", y: 0, h: 960, centro: 0.45, desde: 1.7, hasta: 3.4, entra: "der", sale: "zoom", trim: 0.0, rate: 1.0 },
  { src: "maraton", y: 960, h: 960, centro: 0.7, desde: 1.76, hasta: 2.62, entra: "der", sale: "arriba", trim: 0.3, rate: 1.3 },
  { src: "confeti", y: 960, h: 960, centro: 0.55, desde: 2.62, hasta: 3.4, entra: "abajo", sale: "zoom", trim: 2.0, rate: 1.0 },
  // pantalla completa
  { src: "llegada", y: 0, h: 1920, centro: 0.5, desde: 3.36, hasta: 4.42, entra: "zoom", sale: "arriba", trim: 0.2, rate: 1.0, congela: [3.8, 3.98] },
];

const SEP = (d: Dir, w: number, h: number): [number, number] =>
  d === "izq" ? [-w, 0] : d === "der" ? [w, 0] : d === "arriba" ? [0, -h] : d === "abajo" ? [0, h] : [0, 0];

/** Desplazamiento (px) y escala de una toma en el instante t. */
const pose = (k: Toma, t: number) => {
  const e = ip(t, [k.desde, k.desde + ENTRA], [0, 1], Easing.out(Easing.exp));
  const s = ip(t, [k.hasta - SALE, k.hasta], [0, 1], Easing.in(Easing.exp));
  const [ex, ey] = SEP(k.entra, W, k.h);
  const [sx, sy] = SEP(k.sale, W, k.h);
  let x = ex * (1 - e) + sx * s;
  let y = ey * (1 - e) + sy * s;
  // golpe de zoom al entrar y empuje lento mientras esta
  let esc = 1.08 + 0.06 * ip(t, [k.desde, k.hasta], [0, 1]) + (k.entra === "zoom" ? 0.5 : 0.18) * (1 - e);
  if (k.sale === "zoom") esc *= 1 + 0.9 * s;
  if (k.entra === "zoom") x = y = 0;
  return { x, y, esc, s };
};

const Franja: React.FC<{ k: Toma; t: number; i: number }> = ({ k, t, i }) => {
  const { fps } = useVideoConfig();
  if (t < k.desde || t > k.hasta) return null;
  const p = pose(k, t);
  const q = pose(k, t - 1 / fps);
  // desenfoque de movimiento en la direccion del barrido (y del zoom)
  const bx = Math.min(90, Math.abs(p.x - q.x) * 0.45);
  const by = Math.min(90, Math.abs(p.y - q.y) * 0.45);
  const bz = Math.min(30, Math.abs(p.esc - q.esc) * 900);
  const id = `kxg${i}`;
  const top = Math.max(k.h - H, Math.min(0, k.h / 2 - k.centro * H));
  const congelado = k.congela && t >= k.congela[0] && t < k.congela[1];
  const fCong = k.congela ? Math.round((k.congela[0] - k.desde) * fps) : 0;
  const video = (
    <OffthreadVideo
      src={staticFile(`material/gancho/${k.src}.mp4`)}
      trimBefore={Math.round(k.trim * fps)}
      playbackRate={k.rate}
      muted
      style={{ position: "absolute", left: 0, top, width: W, height: H }}
    />
  );
  return (
    <div style={{ position: "absolute", left: 0, top: k.y, width: W, height: k.h, overflow: "hidden" }}>
      <svg width={0} height={0} style={{ position: "absolute" }}>
        <filter id={id} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation={`${bx + bz} ${by + bz * 0.6}`} />
        </filter>
      </svg>
      <div
        style={{
          position: "absolute",
          inset: 0,
          transform: `translate(${p.x}px, ${p.y}px) scale(${p.esc})`,
          transformOrigin: `50% ${k.h / 2}px`,
          filter: bx + by + bz > 0.6 ? `url(#${id})` : "none",
        }}
      >
        <Sequence from={Math.round(k.desde * fps)} layout="none">
          {k.congela ? <Freeze frame={fCong} active={!!congelado}>{video}</Freeze> : video}
        </Sequence>
        {/* contraste de deporte: un poco mas de punch y un velo azul en los bordes */}
        <div style={{ position: "absolute", inset: 0, boxShadow: `inset 0 0 120px rgba(12,12,245,0.35)` }} />
      </div>
    </div>
  );
};

/** Costura entre franjas: linea de luz azul con una regla de cronometraje que corre. */
const Costura: React.FC<{ y: number; t: number; a: number; b: number }> = ({ y, t, a, b }) => {
  if (t < a || t > b) return null;
  const d = ip(t, [a, a + 0.18], [0, 1], Easing.out(Easing.cubic));
  const o = ip(t, [b - 0.1, b], [1, 0]);
  const corre = ((t - a) * 2400) % 40;
  return (
    <div style={{ position: "absolute", left: 0, top: y - 7, width: W, height: 14, opacity: o }}>
      <div style={{ position: "absolute", left: 0, top: 4, width: W * d, height: 6, background: "#fff", boxShadow: `0 0 14px 4px ${AZUL_LUZ}, 0 0 40px 10px rgba(12,12,245,0.7)` }} />
      <svg width={W} height={14} style={{ position: "absolute", left: 0, top: 0, opacity: 0.85 * d }}>
        {Array.from({ length: 30 }).map((_, i) => (
          <rect key={i} x={i * 40 - corre} y={i % 5 === 0 ? 0 : 3} width={2} height={i % 5 === 0 ? 14 : 8} fill={AZUL} />
        ))}
      </svg>
    </div>
  );
};

// latigazos: [inicio, fin, direccion 1 = horizontal / 0 = vertical]
const LATIGOS: [number, number, number][] = [
  [0.0, 0.2, 1], [0.1, 0.3, 1], [0.2, 0.4, 1], [0.88, 1.12, 1], [1.66, 1.98, 1],
  [2.56, 2.8, 0], [3.22, 3.5, 2], [4.24, 4.42, 0],
];
const intensidad = (t: number, tipo: number) =>
  LATIGOS.filter((l) => l[2] === tipo).reduce((m, [a, b]) => Math.max(m, t > a && t < b ? Math.sin(((t - a) / (b - a)) * Math.PI) : 0), 0);

/** Lineas de velocidad: horizontales en los barridos, radiales en el golpe de zoom. */
const Velocidad: React.FC<{ t: number }> = ({ t }) => {
  const ih = intensidad(t, 1);
  const iv = intensidad(t, 0);
  const iz = intensidad(t, 2);
  return (
    <svg width={W} height={H} style={{ position: "absolute", inset: 0, mixBlendMode: "screen" }}>
      {ih > 0.01 &&
        Array.from({ length: 26 }).map((_, i) => {
          const y = random(`vy${i}`) * H;
          const L = 250 + random(`vl${i}`) * 700;
          const x = ((random(`vx${i}`) * (W + L) - t * 9000) % (W + L) + (W + L)) % (W + L) - L;
          return <rect key={i} x={x} y={y} width={L} height={2 + random(`vh${i}`) * 5} rx={3} fill={i % 3 ? "#ffffff" : AZUL_LUZ} opacity={ih * (0.35 + 0.5 * random(`vo${i}`))} />;
        })}
      {iv > 0.01 &&
        Array.from({ length: 22 }).map((_, i) => {
          const x = random(`wx${i}`) * W;
          const L = 300 + random(`wl${i}`) * 800;
          const y = ((random(`wy${i}`) * (H + L) - t * 12000) % (H + L) + (H + L)) % (H + L) - L;
          return <rect key={i} x={x} y={y} width={2 + random(`wh${i}`) * 5} height={L} rx={3} fill={i % 3 ? "#ffffff" : AZUL_LUZ} opacity={iv * (0.35 + 0.5 * random(`wo${i}`))} />;
        })}
      {iz > 0.01 &&
        Array.from({ length: 48 }).map((_, i) => {
          const ang = random(`za${i}`) * Math.PI * 2;
          const r0 = 200 + random(`zr${i}`) * 300 + iz * 300;
          const L = 300 + random(`zl${i}`) * 500;
          const cx = W / 2, cy = H / 2;
          return (
            <line key={i} x1={cx + Math.cos(ang) * r0} y1={cy + Math.sin(ang) * r0} x2={cx + Math.cos(ang) * (r0 + L)} y2={cy + Math.sin(ang) * (r0 + L)}
              stroke={i % 3 ? "#ffffff" : AZUL_LUZ} strokeWidth={2 + random(`zw${i}`) * 4} strokeLinecap="round" opacity={iz * (0.4 + 0.5 * random(`zo${i}`))} />
          );
        })}
    </svg>
  );
};

// aterrizajes: la camara se sacude
const GOLPES = [0.2, 0.3, 0.4, 1.12, 1.9, 1.96, 2.82, 3.5];
const sacudida = (t: number) =>
  GOLPES.reduce(
    (acc, g) => {
      const d = t - g;
      if (d < 0 || d > 0.22) return acc;
      const a = 16 * Math.exp(-d * 18);
      return [acc[0] + a * Math.sin(d * 95), acc[1] + a * 0.6 * Math.cos(d * 80)];
    },
    [0, 0],
  );

export const Gancho: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const [sx, sy] = sacudida(t);
  // destellos: golpe de zoom hacia la llegada y el foto finish (bajos, M4)
  const flash = Math.max(ip(t, [3.3, 3.38], [0, 0.6]) * ip(t, [3.38, 3.62], [1, 0]), t >= 3.8 && t < 4.05 ? 0.55 * Math.exp(-(t - 3.8) * 9) : 0);
  const fotoFinish = t >= 3.8 && t < 3.98;
  const barrido = ip(t, [3.8, 3.98], [0, 1], Easing.inOut(Easing.quad));
  return (
    <AbsoluteFill style={{ background: "#000", overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: `translate(${sx}px, ${sy}px) scale(1.02)` }}>
        {TOMAS.map((k, i) => <Franja key={i} k={k} t={t} i={i} />)}
        <Costura y={640} t={t} a={0.25} b={1.72} />
        <Costura y={1280} t={t} a={0.32} b={1.75} />
        <Costura y={960} t={t} a={1.86} b={3.28} />
      </AbsoluteFill>
      {/* foto finish: el cuadro se congela, se tiñe y una linea de llegada lo barre */}
      {fotoFinish && (
        <>
          <AbsoluteFill style={{ background: "rgba(12,12,245,0.22)", mixBlendMode: "color" }} />
          <AbsoluteFill style={{ backgroundImage: "repeating-linear-gradient(0deg, rgba(255,255,255,0.07) 0 2px, rgba(0,0,0,0) 2px 6px)" }} />
          <div style={{ position: "absolute", top: 0, bottom: 0, left: barrido * W - 3, width: 6, background: "#fff", boxShadow: `0 0 24px 8px ${AZUL_LUZ}, 0 0 70px 24px rgba(12,12,245,0.8)` }} />
          {["", ""].map((_, i) => (
            <div key={i} style={{ position: "absolute", [i ? "bottom" : "top"]: 0, left: 0, right: 0, height: 120, background: "rgba(0,0,0,0.55)" } as React.CSSProperties} />
          ))}
        </>
      )}
      <Velocidad t={t} />
      <AbsoluteFill style={{ background: "#fff", opacity: flash }} />
      {/* vineta: el ojo al centro */}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 90% 70% at 50% 50%, rgba(0,0,0,0) 60%, rgba(0,0,0,0.45) 100%)" }} />
    </AbsoluteFill>
  );
};
