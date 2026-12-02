import React, { useEffect, useState } from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  Sequence,
  cancelRender,
  continueRender,
  delayRender,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { FPS, Reel, ReelProps, duracionTotal } from "./Reel";
// Montserrat e Inter: las tipografias de Vortex (docs/marcas.md). OFL, ver fuentes/OFL-*.txt.
import montserrat from "./fuentes/montserrat.ttf";
import inter from "./fuentes/inter.ttf";

/**
 * Pieza cinematografica: negro con una frase en dos golpes, las tomas con look de noche
 * (tinte frio en sombras, vineta, grano) y la cortinilla de marca de Vortex al final
 * (design system §7.9: el isotipo da una vuelta antihoraria y frena convertido en la O).
 *
 * El montaje (clips, cortes, zooms, volumen de cada toma) es el mismo de Reel. Las `pistas`
 * aqui corren sobre la linea de tiempo COMPLETA (intro incluida), no sobre la de los clips.
 */
export type Cine = {
  /** Segundos de negro con la frase antes de la primera toma. */
  intro_s: number;
  /** Cada golpe de la frase: texto y segundo (dentro del intro) en que entra. */
  frase?: { texto: string; en_s: number }[];
  /** Segundos de la cortinilla de marca al final. */
  cierre_s: number;
  /** Wordmark blanco (ruta del proyecto) y la columna de la O en px del archivo. */
  wordmark: { archivo: string; ancho_px: number; alto_px: number; o: [number, number] };
  tagline?: string;
  look?: { tinte?: number; vineta?: number; grano?: number };
};

export type CineProps = ReelProps & { cine?: Cine };

const NAVY = "#060835";
const ROYAL = "#305aa3";
const SKY = "#7cb9f2";
const FOG = "#d4d5d5";
// --e-enter del design system: cubic-bezier(.2,.7,.2,1)
const ENTRA = Easing.bezier(0.2, 0.7, 0.2, 1);

export const framesCine = (p: CineProps) => {
  const fps = p.fps ?? FPS;
  const c = p.cine;
  return (
    Math.round((c?.intro_s ?? 0) * fps) + duracionTotal(p.clips ?? [], fps) + Math.round((c?.cierre_s ?? 0) * fps)
  );
};

const useFuentesCine = () => {
  const [espera] = useState(() => delayRender("Fuentes de Vortex"));
  useEffect(() => {
    const fuentes = [
      new FontFace("Montserrat", `url(${montserrat}) format("truetype")`, { weight: "100 900" }),
      new FontFace("Inter", `url(${inter}) format("truetype")`, { weight: "100 900" }),
    ];
    Promise.all(fuentes.map((f) => f.load()))
      .then((cargadas) => {
        cargadas.forEach((f) => document.fonts.add(f));
        continueRender(espera);
      })
      .catch((e: unknown) => cancelRender(e));
  }, [espera]);
};

/** Entrada de marca: opacidad + subida corta en 9 cuadros (--t-base .3s). */
const entrada = (frame: number, desde: number, fps: number) => {
  const p = interpolate(frame, [desde, desde + 0.3 * fps], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: ENTRA,
  });
  return { opacity: p, transform: `translateY(${(1 - p) * 12}px)` };
};

const Intro: React.FC<{ frase: Cine["frase"]; total: number }> = ({ frase, total }) => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();
  const salida = interpolate(frame, [total - 0.7 * fps, total - 0.1 * fps], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const u = width / 1080;
  return (
    <AbsoluteFill style={{ backgroundColor: "black", justifyContent: "center", alignItems: "center" }}>
      <div style={{ opacity: salida, width: 820 * u, textAlign: "center" }}>
        {(frase ?? []).map((g, i) => (
          <div
            key={i}
            style={{
              ...entrada(frame, g.en_s * fps, fps),
              fontFamily: '"Inter", sans-serif',
              fontWeight: i === 0 ? 400 : 600,
              fontSize: 50 * u,
              lineHeight: 1.3,
              color: i === 0 ? FOG : "#ffffff",
              marginTop: i === 0 ? 0 : 26 * u,
              // "\n" en el manifest parte la linea a mano: sin el, la ultima palabra queda sola.
              whiteSpace: "pre-line",
            }}
          >
            {g.texto}
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};

/** Look de noche encima de las tomas: tinte frio en sombras, vineta y grano fino. */
const Look: React.FC<{ look?: Cine["look"] }> = ({ look }) => {
  const frame = useCurrentFrame();
  const grano = look?.grano ?? 0.07;
  return (
    <>
      <AbsoluteFill style={{ backgroundColor: "#0b1a48", mixBlendMode: "soft-light", opacity: look?.tinte ?? 0.35 }} />
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 75% 60% at 50% 48%, rgba(0,0,0,0) 55%, rgba(0,0,0,${look?.vineta ?? 0.55}) 100%)`,
        }}
      />
      {grano > 0 ? (
        <AbsoluteFill style={{ opacity: grano, mixBlendMode: "overlay" }}>
          <svg width="100%" height="100%">
            <filter id="grano">
              <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={1} seed={frame % 24} stitchTiles="stitch" />
              <feColorMatrix type="saturate" values="0" />
            </filter>
            <rect width="100%" height="100%" filter="url(#grano)" />
          </svg>
        </AbsoluteFill>
      ) : null}
    </>
  );
};

/** Aurora de fondo del design system: manchas difusas en drift lento sobre navy-950. */
const Aurora: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const mancha = (x: number, y: number, r: number, color: string, op: number, per: number, fase: number) => (
    <div
      style={{
        position: "absolute",
        left: x * width + Math.sin((t / per) * 2 * Math.PI + fase) * 0.05 * width - r * width,
        top: y * height + Math.cos((t / per) * 2 * Math.PI + fase) * 0.03 * height - r * width,
        width: 2 * r * width,
        height: 2 * r * width,
        borderRadius: "50%",
        background: color,
        opacity: op,
        filter: `blur(${0.11 * width}px)`,
      }}
    />
  );
  return (
    <AbsoluteFill style={{ backgroundColor: NAVY, overflow: "hidden" }}>
      {mancha(0.25, 0.3, 0.42, ROYAL, 0.45, 22, 0)}
      {mancha(0.8, 0.62, 0.38, ROYAL, 0.35, 28, 1.3)}
      {mancha(0.45, 0.85, 0.3, SKY, 0.12, 25, 2.1)}
    </AbsoluteFill>
  );
};

/** Cortinilla §7.9: isotipo -360° en .9 s escalando .85→1; letras a los .7 s; reposo; tagline. */
const Cierre: React.FC<{ cine: Cine; total: number }> = ({ cine, total }) => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();
  const wm = cine.wordmark;
  const ancho = 0.7 * width; // ancho del wordmark en pantalla
  const k = ancho / wm.ancho_px;
  const alto = wm.alto_px * k;
  const [o0, o1] = wm.o;
  const src = staticFile(wm.archivo);

  const giro = interpolate(frame, [0, 0.9 * fps], [360, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const escalaO = interpolate(frame, [0, 0.9 * fps], [0.85, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const apareceO = interpolate(frame, [0, 4], [0, 1], { extrapolateRight: "clamp" });
  const letras = entrada(frame, 0.7 * fps, fps);
  const salida = interpolate(frame, [total - 0.35 * fps, total], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  // Un pedazo del wordmark recortado en columnas [a, b) del archivo.
  const pedazo = (a: number, b: number, style: React.CSSProperties) => (
    <div style={{ position: "absolute", left: a * k, top: 0, width: (b - a) * k, height: alto, overflow: "hidden", ...style }}>
      <Img src={src} style={{ position: "absolute", left: -a * k, top: 0, width: ancho, height: alto }} />
    </div>
  );

  return (
    <AbsoluteFill style={{ opacity: salida }}>
      <Aurora />
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
        <div style={{ position: "relative", width: ancho, height: alto, marginTop: -0.04 * width }}>
          {pedazo(0, o0 - 4, letras)}
          {pedazo(o1 + 4, wm.ancho_px, letras)}
          {pedazo(o0 - 2, o1 + 2, {
            opacity: apareceO,
            transform: `rotate(${giro}deg) scale(${escalaO})`,
            transformOrigin: "50% 49%",
          })}
        </div>
        {cine.tagline ? (
          <div
            style={{
              ...entrada(frame, 1.5 * fps, fps),
              marginTop: 0.075 * width,
              fontFamily: '"Inter", sans-serif',
              fontWeight: 500,
              fontSize: 0.036 * width,
              color: FOG,
            }}
          >
            {cine.tagline}
          </div>
        ) : null}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const Cinematico: React.FC<CineProps> = (props) => {
  useFuentesCine();
  const { fps } = useVideoConfig();
  const cine = props.cine;
  const intro = Math.round((cine?.intro_s ?? 0) * fps);
  const clips = duracionTotal(props.clips ?? [], fps);
  const cierre = Math.round((cine?.cierre_s ?? 0) * fps);

  return (
    <AbsoluteFill style={{ backgroundColor: "black" }}>
      {intro > 0 ? (
        <Sequence durationInFrames={intro}>
          <Intro frase={cine?.frase} total={intro} />
        </Sequence>
      ) : null}

      <Sequence from={intro} durationInFrames={clips}>
        <Reel {...props} pistas={[]} musica={undefined} />
        <Look look={cine?.look} />
      </Sequence>

      {cine && cierre > 0 ? (
        <Sequence from={intro + clips} durationInFrames={cierre}>
          <Cierre cine={cine} total={cierre} />
        </Sequence>
      ) : null}

      {(props.pistas ?? []).map((p, i) => (
        <Sequence key={`p${i}`} from={Math.round(p.en_s * fps)} durationInFrames={Math.max(1, Math.round(p.duracion_s * fps))}>
          <Audio src={staticFile(p.src)} volume={p.volumen ?? 1} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
