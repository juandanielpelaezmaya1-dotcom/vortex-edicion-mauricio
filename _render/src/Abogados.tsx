import React, { useEffect, useState } from "react";
import {
  AbsoluteFill,
  Easing,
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
import { FPS, Reel, ReelProps, duracionTotal } from "./Reel";
// Montserrat: la de la vineta de nombre de la referencia del cliente. OFL, ver fuentes/OFL-montserrat.txt.
import montserrat from "./fuentes/montserrat.ttf";

/**
 * Entrevista con el look de la referencia "Referencia abogados" (Accion Juridica):
 *  - degradado navy abajo todo el video,
 *  - vineta de nombre: una linea blanca que crece del borde derecho hacia la izquierda con
 *    una estela navy delante, nombre (Montserrat Bold, lila) y cargo (Montserrat Regular,
 *    blanco) que se escriben letra a letra; sale fundiendo el texto y recogiendo la linea,
 *  - destellos de luz rosa/naranja en los cambios de toma,
 *  - la cortinilla final del cliente, tomada tal cual de su video de referencia.
 *
 * El montaje (clips, cortes, zooms, color, efectos) es el de Reel. El color corre solo sobre
 * las tomas: la cortinilla va despues, sin etalonaje encima.
 */
export type Vineta = { nombre: string; cargo: string; desde_s: number; hasta_s: number };
export type Luz = { en_s: number; duracion_s?: number; intensidad?: number; desde?: "izq" | "der" };
export type Cierre = { archivo: string; in_s: number; out_s: number; volumen?: number };
export type Abg = { vinetas?: Vineta[]; luces?: Luz[]; cierre?: Cierre; degradado?: number };
export type AbogadosProps = ReelProps & { cine?: Abg };

const LILA = "#BBC3E1";
const NAVY_BAJO = "22, 25, 42";

const durCierre = (c?: Cierre) => (c ? Math.max(0, c.out_s - c.in_s) : 0);

export const framesAbogados = (p: AbogadosProps) => {
  const fps = p.fps ?? FPS;
  return duracionTotal(p.clips ?? [], fps) + Math.round(durCierre(p.cine?.cierre) * fps);
};

const useMontserrat = () => {
  const [espera] = useState(() => delayRender("Montserrat"));
  useEffect(() => {
    new FontFace("Montserrat", `url(${montserrat}) format("truetype")`, { weight: "100 900" })
      .load()
      .then((f) => {
        document.fonts.add(f);
        continueRender(espera);
      })
      .catch((e: unknown) => cancelRender(e));
  }, [espera]);
};

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** Texto que se escribe letra a letra: cada letra entra con un fundido corto. Las letras que
 *  faltan ocupan su lugar (opacidad 0), asi el bloque no se mueve mientras se escribe. */
const Escrito: React.FC<{ texto: string; p: number }> = ({ texto, p }) => {
  const letras = [...texto];
  const n = letras.length;
  return (
    <>
      {letras.map((l, i) => {
        const o = Math.max(0, Math.min(1, p * (n + 2) - i));
        return (
          <span key={i} style={{ opacity: o }}>
            {l}
          </span>
        );
      })}
    </>
  );
};

const UnaVineta: React.FC<{ v: Vineta; total: number }> = ({ v, total }) => {
  useMontserrat();
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const s = frame / fps;
  const fin = total / fps;
  // Medidas de la referencia (1080x1920): linea a y=1497 desde x=278 hasta el borde derecho;
  // textos alineados a la derecha en x~900.
  const k = width / 1080;
  const izq = 278 * k;
  const yLinea = height * (1497 / 1920);
  const derTexto = 900 * k;

  // Entrada: la linea crece en 1,3 s (sale del borde derecho), la estela navy va delante.
  const crece = interpolate(s, [0, 1.3], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const estela = interpolate(s, [0, 0.9], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  // Salida: el texto se funde y la linea se recoge hacia su punta izquierda.
  const salTexto = interpolate(s, [fin - 1.25, fin - 0.85], [1, 0], clamp);
  const recoge = interpolate(s, [fin - 1.0, fin], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });

  const largo = width - izq;
  const xBlanca = width - largo * crece; // borde izquierdo de la linea blanca al entrar
  const xEstela = width - largo * estela;
  const xDerecha = width - (width - izq) * recoge; // borde derecho al salir
  const estelaVisible = interpolate(s, [0.9, 1.4], [1, 0], clamp);

  const escribe = interpolate(s, [1.05, 2.6], [0, 1], clamp);
  const grosor = Math.max(2, 4 * k);

  return (
    <AbsoluteFill>
      {/* estela navy */}
      <div
        style={{
          position: "absolute",
          left: xEstela,
          width: Math.max(0, Math.min(xBlanca, xDerecha) - xEstela),
          top: yLinea - grosor / 2,
          height: grosor,
          background: "rgba(24, 30, 66, 0.85)",
          opacity: estelaVisible,
        }}
      />
      {/* linea blanca */}
      <div
        style={{
          position: "absolute",
          left: Math.min(xBlanca, xDerecha),
          width: Math.max(0, xDerecha - Math.max(xBlanca, izq)),
          top: yLinea - grosor / 2,
          height: grosor,
          background: "#ECECF0",
          boxShadow: "0 1px 6px rgba(0,0,0,0.25)",
        }}
      />
      <div
        style={{
          position: "absolute",
          right: width - derTexto,
          bottom: height - yLinea + 14 * k,
          fontFamily: "Montserrat",
          fontWeight: 800,
          fontSize: 46 * k,
          color: LILA,
          whiteSpace: "nowrap",
          opacity: salTexto,
          textShadow: "0 1px 8px rgba(0,0,0,0.25)",
        }}
      >
        <Escrito texto={v.nombre} p={escribe} />
      </div>
      <div
        style={{
          position: "absolute",
          right: width - derTexto,
          top: yLinea + 14 * k,
          fontFamily: "Montserrat",
          fontWeight: 400,
          fontSize: 40 * k,
          color: "white",
          whiteSpace: "nowrap",
          opacity: salTexto,
          textShadow: "0 1px 8px rgba(0,0,0,0.3)",
        }}
      >
        <Escrito texto={v.cargo} p={escribe} />
      </div>
    </AbsoluteFill>
  );
};

/** Fuga de luz como la de la referencia: un lavado rosa/magenta con un nucleo naranja que
 *  cruza el cuadro en mezcla screen, sube rapido y se apaga despacio, centrado en el corte. */
const UnaLuz: React.FC<{ l: Luz; total: number }> = ({ l, total }) => {
  const frame = useCurrentFrame();
  const t = frame / Math.max(1, total);
  const op = interpolate(t, [0, 0.42, 1], [0, l.intensidad ?? 0.85, 0], {
    ...clamp,
    easing: Easing.inOut(Easing.sin),
  });
  const dir = l.desde === "izq" ? 1 : -1;
  const x = 50 - dir * 55 + dir * 110 * t; // cruza el cuadro
  const x2 = x + dir * 18;
  return (
    <AbsoluteFill
      style={{
        mixBlendMode: "screen",
        opacity: op,
        background: [
          `radial-gradient(ellipse 55% 70% at ${x2}% 38%, rgba(255,170,70,0.95), rgba(255,120,60,0.35) 45%, rgba(0,0,0,0) 75%)`,
          `radial-gradient(ellipse 80% 95% at ${x}% 55%, rgba(255,70,150,0.85), rgba(150,60,220,0.45) 50%, rgba(0,0,0,0) 85%)`,
        ].join(","),
      }}
    />
  );
};

const Degradado: React.FC<{ fuerza: number }> = ({ fuerza }) => (
  <AbsoluteFill
    style={{
      background: `linear-gradient(to bottom, rgba(${NAVY_BAJO},0) 58%, rgba(${NAVY_BAJO},${0.55 * fuerza}) 82%, rgba(${NAVY_BAJO},${0.92 * fuerza}) 100%)`,
    }}
  />
);

const Cortinilla: React.FC<{ c: Cierre }> = ({ c }) => {
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill style={{ backgroundColor: "#17192A" }}>
      <OffthreadVideo
        src={staticFile(c.archivo)}
        startFrom={Math.round(c.in_s * fps)}
        endAt={Math.round(c.out_s * fps)}
        volume={(f) => interpolate(f, [0, 0.3 * fps], [0, c.volumen ?? 1], clamp)}
        style={{ width: "100%", height: "100%", objectFit: "cover" }}
      />
    </AbsoluteFill>
  );
};

export const Abogados: React.FC<AbogadosProps> = (props) => {
  const { fps } = useVideoConfig();
  const c = props.cine ?? {};
  const framesClips = duracionTotal(props.clips ?? [], fps);
  return (
    <AbsoluteFill style={{ backgroundColor: "black" }}>
      <Sequence durationInFrames={framesClips}>
        <Reel {...props} />
        {c.degradado !== 0 ? <Degradado fuerza={c.degradado ?? 1} /> : null}
        {(c.vinetas ?? []).map((v, i) => {
          const total = Math.max(1, Math.round((v.hasta_s - v.desde_s) * fps));
          return (
            <Sequence key={`vi${i}`} from={Math.round(v.desde_s * fps)} durationInFrames={total}>
              <UnaVineta v={v} total={total} />
            </Sequence>
          );
        })}
      </Sequence>
      {c.cierre ? (
        <Sequence from={framesClips} durationInFrames={Math.round(durCierre(c.cierre) * fps)}>
          <Cortinilla c={c.cierre} />
        </Sequence>
      ) : null}
      {(c.luces ?? []).map((l, i) => {
        const total = Math.max(2, Math.round((l.duracion_s ?? 0.8) * fps));
        return (
          <Sequence key={`lz${i}`} from={Math.max(0, Math.round(l.en_s * fps - total * 0.42))} durationInFrames={total}>
            <UnaLuz l={l} total={total} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
