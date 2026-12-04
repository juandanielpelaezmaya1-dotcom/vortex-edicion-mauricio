import React from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  Freeze,
  OffthreadVideo,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { TradicionAbuela, T_LOGO, VersionLogo } from "./TradicionAbuela";

/**
 * Empanadas Majo (Tradicion de mi Abuela): la pieza llega ya montada (un MP4 con la musica).
 * Aqui se le suma, sin mover ni un cuadro de la linea de tiempo (la musica no se corre):
 *   1. Una transicion en cada corte. No solapan: antes del corte la toma que sale se anima y
 *      la que entra espera congelada en su primer cuadro, y al reves despues.
 *   2. Resplandor: fugas de luz calida en pantalla (screen) en los tramos que lo piden, y un
 *      bloom suave en las luces altas.
 *   3. Cierre: la ultima toma se abre a blanco y entra el logo animado (TradicionAbuela).
 * El audio (musica original + efectos) lo arma empanadas-majo-logo/audio/mezcla.py.
 * Todo el tiempo sale del manifest del proyecto (--props).
 */

type Tipo = "zoom" | "barrido" | "vertical" | "giro" | "destello" | "desenfoque";
type Corte = { cuadro: number; tipo: Tipo; dir?: 1 | -1 };
type Resplandor = { desde_s: number; hasta_s: number; intensidad: number; lado?: "izq" | "der" };

export type EmpanadasMajoProps = {
  video: string;
  fps: number;
  fuente_cuadros: number;
  audio?: string;
  cortes: Corte[];
  resplandores: Resplandor[];
  bloom: number;
  /** blanco_s: lo que dura el paso al logo. color: a que se funde la ultima toma (defecto blanco). */
  cierre: { blanco_s: number; color?: string };
  /** Version del logo del cierre: "circulo" (circulo negro, la que pidio JD) o "blanco". */
  logo?: VersionLogo;
};

export const framesEmpanadasMajo = (p: EmpanadasMajoProps) =>
  p.fuente_cuadros + Math.round(T_LOGO.total * p.fps);

// Cuadros antes y despues del corte que ocupa cada transicion (a 59,94 fps).
const VENTANA: Record<Tipo, [number, number]> = {
  zoom: [6, 10],
  barrido: [7, 7],
  vertical: [7, 7],
  giro: [6, 10],
  destello: [5, 16],
  desenfoque: [5, 9],
};

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const eIn = Easing.in(Easing.cubic);
const eOut = Easing.out(Easing.cubic);
const eIO = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

const Cuadro: React.FC<{ src: string; n: number; style?: React.CSSProperties }> = ({ src, n, style }) => (
  <AbsoluteFill style={style}>
    <Freeze frame={n}>
      <OffthreadVideo src={staticFile(src)} muted style={{ width: "100%", height: "100%" }} />
    </Freeze>
  </AbsoluteFill>
);

/** El video con la transicion del corte que este activo. */
const Video: React.FC<{ p: EmpanadasMajoProps }> = ({ p }) => {
  const f = useCurrentFrame();
  const { width: W, height: H, fps } = useVideoConfig();
  const ult = p.fuente_cuadros - 1;
  const n = Math.min(f, ult);
  const c = p.cortes.find((k) => {
    const [a, b] = VENTANA[k.tipo];
    return f >= k.cuadro - a && f < k.cuadro + b;
  });

  // Cierre: la ultima toma se acerca, se desenfoca y se abre a blanco.
  const bl = Math.round(p.cierre.blanco_s * fps);
  if (f >= ult - bl) {
    const u = interpolate(f, [ult - bl, ult], [0, 1], cl);
    const luz = (p.cierre.color ?? "#fff") === "#000" ? 1 - 0.5 * eIn(u) : 1 + 0.5 * eIn(u);
    return <Cuadro src={p.video} n={n} style={{ transform: `scale(${1 + 0.06 * eIn(u)})`, filter: `blur(${10 * eIn(u)}px) brightness(${luz})` }} />;
  }
  if (!c) return <Cuadro src={p.video} n={n} />;

  const [a, b] = VENTANA[c.tipo];
  const sale = f < c.cuadro;
  const u = sale ? (f - (c.cuadro - a)) / a : (f - c.cuadro) / b; // 0 -> 1 dentro de cada mitad

  if (c.tipo === "barrido" || c.tipo === "vertical") {
    // Barrido: las dos tomas en una tira que corre, con desenfoque de movimiento en un solo eje.
    const total = a + b;
    const v = (f - (c.cuadro - a)) / total;
    const prog = eIO(v);
    const paso = 0.5 / total;
    const vel = eIO(Math.min(1, v + paso)) - eIO(Math.max(0, v - paso));
    const horiz = c.tipo === "barrido";
    const L = horiz ? W : H;
    const sigma = Math.min(80, vel * L * 0.9);
    const s = c.dir ?? 1;
    const eje = horiz ? "X" : "Y";
    const id = `bar${c.cuadro}`;
    return (
      <AbsoluteFill style={{ overflow: "hidden" }}>
        <svg width={0} height={0} style={{ position: "absolute" }}>
          <filter id={id} x="-5%" y="-5%" width="110%" height="110%">
            <feGaussianBlur stdDeviation={horiz ? `${sigma} 0` : `0 ${sigma}`} edgeMode="duplicate" />
          </filter>
        </svg>
        <AbsoluteFill style={{ transform: `scale(${1 + 0.06 * Math.sin(Math.PI * v)})`, filter: `url(#${id})` }}>
          <Cuadro src={p.video} n={Math.min(f, c.cuadro - 1)} style={{ transform: `translate${eje}(${-s * prog * L}px)` }} />
          <Cuadro src={p.video} n={Math.max(f, c.cuadro)} style={{ transform: `translate${eje}(${s * (1 - prog) * L}px)` }} />
        </AbsoluteFill>
      </AbsoluteFill>
    );
  }

  // Del resto: la toma que sale crece hacia el golpe y la que entra baja desde el.
  const fuerza = sale ? eIn(u) : 1 - eOut(u);
  let transform = "";
  let filtro = "";
  if (c.tipo === "zoom") {
    transform = `scale(${1 + 0.24 * fuerza})`;
    filtro = `blur(${14 * fuerza}px) brightness(${1 + 0.12 * fuerza})`;
  } else if (c.tipo === "giro") {
    // En 9:16 un giro de 7 grados pide escala >= 1,21 para que no asomen las esquinas.
    const g = (c.dir ?? 1) * 7 * fuerza * (sale ? 1 : -1);
    transform = `rotate(${g}deg) scale(${1 + 0.3 * fuerza})`;
    filtro = `blur(${12 * fuerza}px)`;
  } else if (c.tipo === "desenfoque") {
    transform = `scale(${1 + 0.08 * fuerza})`; // lo justo para que el borde desenfocado no entre
    filtro = `blur(${18 * fuerza}px)`;
  } else if (c.tipo === "destello") {
    filtro = `brightness(${1 + 0.35 * fuerza})`;
  }
  return <Cuadro src={p.video} n={n} style={{ transform, filter: filtro || undefined }} />;
};

/** Destello calido de las transiciones "destello": sube de golpe y baja despacio (M4: ~0,55). */
const Destellos: React.FC<{ p: EmpanadasMajoProps }> = ({ p }) => {
  const f = useCurrentFrame();
  const c = p.cortes.find((k) => k.tipo === "destello" && f >= k.cuadro - VENTANA.destello[0] && f < k.cuadro + VENTANA.destello[1]);
  if (!c) return null;
  const [a, b] = VENTANA.destello;
  const op = f < c.cuadro ? eIn((f - (c.cuadro - a)) / a) : 1 - eOut((f - c.cuadro) / b);
  return (
    <AbsoluteFill
      style={{
        mixBlendMode: "screen",
        opacity: 0.56 * op,
        background:
          "radial-gradient(ellipse 85% 60% at 50% 45%, rgba(255,246,228,1) 0%, rgba(255,196,120,0.85) 38%, rgba(255,140,40,0.35) 70%, rgba(255,120,20,0) 100%)",
      }}
    />
  );
};

/** Fugas de luz calidas que derivan despacio por el cuadro. */
const Fugas: React.FC<{ p: EmpanadasMajoProps }> = ({ p }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = f / fps;
  return (
    <>
      {p.resplandores.map((r, i) => {
        if (t < r.desde_s || t > r.hasta_s) return null;
        const env = interpolate(t, [r.desde_s, r.desde_s + 0.6, r.hasta_s - 0.6, r.hasta_s], [0, 1, 1, 0], cl);
        const u = t - r.desde_s;
        const izq = (r.lado ?? (i % 2 ? "der" : "izq")) === "izq";
        const x1 = (izq ? 4 : 96) + (izq ? 1 : -1) * 10 * Math.sin(u * 0.55 + i);
        const y1 = 22 + 16 * Math.sin(u * 0.4 + i * 1.7);
        const x2 = (izq ? 85 : 15) + 8 * Math.cos(u * 0.35 + i);
        const y2 = 78 + 10 * Math.cos(u * 0.5 + i);
        const pulso = 0.85 + 0.15 * Math.sin(u * 2.1 + i);
        return (
          <AbsoluteFill
            key={i}
            style={{
              mixBlendMode: "screen",
              opacity: r.intensidad * env * pulso,
              background: `radial-gradient(ellipse 55% 38% at ${x1}% ${y1}%, rgba(255,170,70,0.95), rgba(255,110,20,0.45) 45%, rgba(255,90,0,0) 75%),
                radial-gradient(ellipse 40% 30% at ${x2}% ${y2}%, rgba(255,214,150,0.6), rgba(255,150,60,0) 70%)`,
            }}
          />
        );
      })}
    </>
  );
};

export const EmpanadasMajo: React.FC<EmpanadasMajoProps> = (p) => {
  const f = useCurrentFrame();
  const fin = p.fuente_cuadros;
  return (
    <AbsoluteFill style={{ backgroundColor: "#fff" }}>
      {f < fin ? (
        <>
          <AbsoluteFill style={{ backgroundColor: "#000" }} />
          <Video p={p} />
          {/* Bloom: la misma imagen desenfocada y solo en sus luces altas, en pantalla. */}
          {p.bloom > 0 ? (
            <AbsoluteFill style={{ mixBlendMode: "screen", opacity: p.bloom, filter: "blur(26px) brightness(0.85) contrast(1.9)" }}>
              <Video p={p} />
            </AbsoluteFill>
          ) : null}
          <Fugas p={p} />
          <Destellos p={p} />
          <Blanco p={p} />
        </>
      ) : null}
      <Sequence from={fin}>
        <TradicionAbuela version={p.logo ?? "blanco"} />
      </Sequence>
      {p.audio ? <Audio src={staticFile(p.audio)} /> : null}
    </AbsoluteFill>
  );
};

/** El blanco (o el negro, con cierre.color) que cierra el video y le entrega el cuadro al logo. */
const Blanco: React.FC<{ p: EmpanadasMajoProps }> = ({ p }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const bl = Math.round(p.cierre.blanco_s * fps);
  const ult = p.fuente_cuadros - 1;
  if (f < ult - bl) return null;
  const u = interpolate(f, [ult - bl, ult], [0, 1], cl);
  return <AbsoluteFill style={{ backgroundColor: p.cierre.color ?? "#fff", opacity: Easing.in(Easing.quad)(u) }} />;
};
