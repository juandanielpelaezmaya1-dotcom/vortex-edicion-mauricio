import React from "react";
import { AbsoluteFill, Audio, Freeze, Img, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { FPS, Reel, ReelProps, duracionTotal } from "./Reel";
import { useFuentes } from "./SubtitulosEditorial";
import { Antetitulo, Desenfoque, ENTRA, FondoPoster, Grano, NARANJA, Rafaga, clamp, sacudida } from "./TeamLeonFightNight";

/**
 * Sketch de Team Leon («El domingo te lo cuentan», video 04 del Fight Night): el montaje de
 * Mauricio va por Reel (tomas, subtitulos, gancho, golpe), con transiciones animadas
 * encima (`espalda`, `golpe`, `negro`), y despues entra una tarjeta de cierre con la linea grafica de
 * las piezas anteriores: fondo del poster, logo del Fight Night, la frase en Fjalla One
 * (la condensada de las carteleras), rotulos espaciados en Montserrat y los patrocinadores.
 *
 * La cancion del evento NO va en `musica` (sonaria todo el video y el guion pide dialogo
 * sin musica): entra en `cine.musica.en_s` bajo la voz y sube en la tarjeta, con el drop
 * de la cancion en el primer cuadro de la tarjeta.
 */
export type Sketch = {
  cierre_s: number;
  graficos: { logo: string; fondo: string; leon: string };
  musica: { archivo: string; en_s: number; drop_s: number; volumen_bajo_voz?: number; volumen?: number;
    /** [desde, hasta] en la linea de tiempo: la musica se calla ahi (el negro "como si se acabara"). */
    silencio?: [number, number];
    /** Tramos de la cancion (para una cancion mas corta que el video o que vuelve a entrar):
     *  `en_s`-`hasta_s` en la linea de tiempo, `desde_s` en la cancion. Con tramos, `drop_s` no
     *  se usa. Cada empalme lleva un cruce de 40 ms. Un tramo puede ser de otra cancion
     *  (`archivo`) y llevar `ganancia` para igualarla con la principal. */
    tramos?: { en_s: number; hasta_s: number; desde_s: number; archivo?: string; ganancia?: number }[] };
  /** Efecto en el corte a la tarjeta (ruta del proyecto) y su volumen. */
  golpe?: { archivo: string; volumen?: number };
  frase: string[]; // lineas de la frase final, en Fjalla One mayusculas; la ultima grande en naranja
  fecha: string;
  lugar: string;
  boletas: string[];
  /** Franja de patrocinadores (PNG) al pie de la tarjeta, `ancho` en px. */
  patrocinadores?: { archivo: string; ancho?: number };
  /** Transiciones animadas sobre cortes del montaje (segundo de la linea de tiempo):
   *  `espalda` = una silueta oscura cruza el cuadro, como si la camara pasara por detras de
   *  alguien; `golpe` = zoom con desenfoque, rayos y destello; `negro` = la imagen se funde a
   *  negro en `en_s`, queda negra `duracion_s` (un clip negro en el montaje) y vuelve. */
  transiciones?: { en_s: number; tipo: "espalda" | "golpe" | "negro"; duracion_s?: number }[];
};

export type SketchProps = ReelProps & { cine?: Sketch };

export const framesSketch = (p: SketchProps) => {
  const fps = p.fps ?? FPS;
  return duracionTotal(p.clips ?? [], fps) + Math.round((p.cine?.cierre_s ?? 0) * fps);
};

const Tarjeta: React.FC<{ c: Sketch }> = ({ c }) => {
  const f = useCurrentFrame();
  const { fps, width } = useVideoConfig();
  const s = f / fps;
  const sac = sacudida(Math.round(s * 30), "tarjeta", 22, 12);
  const logoK = interpolate(s, [0, 0.28], [0, 1], { ...clamp, easing: ENTRA });
  const aparece = (desde: number, dura = 0.3) => interpolate(s, [desde, desde + dura], [0, 1], { ...clamp, easing: ENTRA });
  const fecha = aparece(1.25);
  const lugar = aparece(1.4);
  const bol = aparece(1.7, 0.4);
  const pat = aparece(2.0, 0.4);
  const fin = interpolate(s, [c.cierre_s - 0.35, c.cierre_s], [1, 0], clamp);
  return (
    <AbsoluteFill style={{ backgroundColor: "#0a0605" }}>
      <AbsoluteFill style={{ transform: `translate(${sac.x}px, ${sac.y}px) rotate(${sac.r}deg)`, opacity: fin }}>
        <FondoPoster g={c.graficos as never} semilla="sketch" />
        <Img src={staticFile(c.graficos.logo)} style={{
          position: "absolute", width: 640, left: (width - 640) / 2, top: 150,
          opacity: logoK, transform: `scale(${1.35 - 0.35 * logoK})`,
          filter: "drop-shadow(0 10px 30px rgba(0,0,0,0.7))",
        }} />
        <div style={{ position: "absolute", top: 600, width: "100%", textAlign: "center", fontFamily: "Fjalla One", textTransform: "uppercase" }}>
          {c.frase.map((l, i) => {
            const ultima = i === c.frase.length - 1;
            const k = aparece(0.3 + i * 0.22, 0.25);
            return (
              <div key={i} style={{
                fontSize: ultima ? 150 : 96, lineHeight: ultima ? 1.0 : 1.04, color: ultima ? NARANJA : "white",
                letterSpacing: "0.01em", opacity: k, transform: `translateY(${(1 - k) * 40}px) scale(${ultima ? 1.25 - 0.25 * k : 1})`,
                textShadow: "0 6px 26px rgba(0,0,0,0.85)",
              }}>{l}</div>
            );
          })}
        </div>
        <div style={{ position: "absolute", top: 995, width: "100%", opacity: fecha, transform: `translateY(${(1 - fecha) * 20}px)` }}>
          <Antetitulo texto={c.fecha} p={fecha} tam={32} />
        </div>
        <div style={{
          position: "absolute", top: 1045, width: "100%", textAlign: "center", opacity: lugar,
          transform: `translateY(${(1 - lugar) * 20}px)`,
          fontFamily: "Montserrat", fontWeight: 800, fontSize: 60, color: "white", letterSpacing: "0.02em",
          textTransform: "uppercase", textShadow: "0 4px 20px rgba(0,0,0,0.8)",
        }}>{c.lugar}</div>
        <div style={{
          position: "absolute", top: 1150, width: "100%", textAlign: "center", opacity: bol,
          fontFamily: "Inter", fontWeight: 500, fontSize: 42, lineHeight: 1.28, color: "#f1e6dc",
          textShadow: "0 3px 14px rgba(0,0,0,0.85)",
        }}>
          {c.boletas.map((l, i) => <div key={i}>{l}</div>)}
          <div style={{ height: 4, width: 120 * bol, background: NARANJA, margin: "22px auto 0" }} />
        </div>
        {c.patrocinadores ? (
          <Img src={staticFile(c.patrocinadores.archivo)} style={{
            position: "absolute", width: c.patrocinadores.ancho ?? 960, left: (width - (c.patrocinadores.ancho ?? 960)) / 2,
            top: 1385, opacity: pat, transform: `translateY(${(1 - pat) * 24}px)`,
          }} />
        ) : null}
        <Grano />
      </AbsoluteFill>
      <AbsoluteFill style={{ backgroundColor: "#fff", opacity: interpolate(s, [0, 0.03, 0.22], [0.55, 0.45, 0], clamp) }} />
    </AbsoluteFill>
  );
};

/** Silueta de espalda que cruza el cuadro de derecha a izquierda; tapa todo en el corte. */
const Espalda: React.FC<{ d: number; v: number }> = ({ d, v }) => {
  const { width: W, height: H } = useVideoConfig();
  const p = interpolate(d, [-v, v], [0, 1], clamp);
  const cx = interpolate(p, [0, 1], [W * 1.75, -W * 0.75]);
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div style={{
        position: "absolute", left: cx - W * 0.95, top: -H * 0.3, width: W * 1.9, height: H * 1.6,
        borderRadius: "48% 52% 40% 44%",
        background: "radial-gradient(ellipse 60% 55% at 45% 40%, #4b4535 0%, #2c281f 45%, #14120e 80%)",
        filter: "blur(26px)",
      }} />
    </AbsoluteFill>
  );
};

/** El montaje con las transiciones animadas: mueve y desenfoca la imagen alrededor del corte. */
const ConTransiciones: React.FC<{ trans: Sketch["transiciones"]; children: React.ReactNode }> = ({ trans, children }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  let transform = "";
  let bx = 0;
  let by = 0;
  let extra = "";
  for (const t of trans ?? []) {
    const c = Math.round(t.en_s * fps);
    const d = f - c;
    if (t.tipo === "negro") continue; // el negro es una capa encima, no mueve la imagen
    if (t.tipo === "golpe") {
      const v = Math.round(fps * 0.16);
      if (Math.abs(d) > v) continue;
      const k = 1 - Math.abs(d) / v;
      const sac = sacudida(d + v, "golpe-cesar", 30, v * 2);
      transform = `translate(${sac.x}px, ${sac.y}px) scale(${d < 0 ? 1 + k * 0.55 : 1 + k * 0.35})`;
      bx = k * 22; by = k * 22;
      extra = ` brightness(${1 + k * 0.45}) contrast(${1 + k * 0.2})`;
    } else {
      const v = Math.round(fps * 0.2);
      if (Math.abs(d) > v) continue;
      const k = 1 - Math.abs(d) / v;
      transform = `translateX(${(d < 0 ? -1 : 1) * k * -6}%)`;
      bx = k * 50; by = 0;
    }
  }
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <Desenfoque id="tls-trans" x={bx} y={by} />
      <AbsoluteFill style={{ transform: transform || undefined, filter: bx || by ? `url(#tls-trans)${extra}` : undefined }}>{children}</AbsoluteFill>
    </AbsoluteFill>
  );
};

const CapaTransiciones: React.FC<{ trans: Sketch["transiciones"] }> = ({ trans }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <>
      {(trans ?? []).map((t, i) => {
        const c = Math.round(t.en_s * fps);
        if (t.tipo === "negro") {
          const negro = Math.round((t.duracion_s ?? 0.6) * fps);
          const op = interpolate(f, [c - Math.round(fps * 0.4), c, c + negro, c + negro + Math.round(fps * 0.3)], [0, 1, 1, 0], clamp);
          return op > 0 ? <AbsoluteFill key={i} style={{ backgroundColor: "black", opacity: op }} /> : null;
        }
        if (t.tipo === "espalda") {
          const v = Math.round(fps * 0.2);
          return Math.abs(f - c) <= v ? <Espalda key={i} d={f - c} v={v} /> : null;
        }
        // La rafaga dura 10 cuadros con el corte en el 5: a 60 fps se estira al doble.
        const paso = Math.max(1, Math.round(fps / 30));
        return (
          <Sequence key={i} from={c - 5 * paso} durationInFrames={10 * paso}>
            <RafagaLenta paso={paso} />
          </Sequence>
        );
      })}
    </>
  );
};

const RafagaLenta: React.FC<{ paso: number }> = ({ paso }) => {
  const f = useCurrentFrame();
  return (
    <Freeze frame={Math.floor(f / paso)}>
      <Rafaga tipo="golpe" dir="der" semilla="cesar" />
    </Freeze>
  );
};

export const TeamLeonSketch: React.FC<SketchProps> = (props) => {
  useFuentes();
  const { fps } = useVideoConfig();
  const c = props.cine;
  const clips = duracionTotal(props.clips ?? [], fps);
  const cierre = Math.round((c?.cierre_s ?? 0) * fps);
  const total = clips + cierre;

  // Cancion: entra en `en_s` (donde el drop queda en el primer cuadro de la tarjeta), baja
  // bajo la voz y sube con la tarjeta; se apaga en el ultimo segundo.
  const mus = c?.musica;
  const musEntra = mus ? Math.round(mus.en_s * fps) : 0;
  const musTrim = mus ? Math.max(0, Math.round((mus.drop_s - (clips / fps - mus.en_s)) * fps)) : 0;
  const volMusica = (fr: number) => {
    if (!mus) return 0;
    const abs = fr + musEntra;
    const bajo = mus.volumen_bajo_voz ?? 0.15;
    const alto = mus.volumen ?? 0.55;
    const v = interpolate(abs, [musEntra, musEntra + 8, clips - 4, clips + 2], [0, bajo, bajo, alto], clamp);
    const sil = mus.silencio
      ? interpolate(abs, [Math.round((mus.silencio[0] - 0.4) * fps), Math.round(mus.silencio[0] * fps), Math.round(mus.silencio[1] * fps), Math.round((mus.silencio[1] + 0.25) * fps)], [1, 0, 0, 1], clamp)
      : 1;
    return v * sil * interpolate(abs, [total - Math.round(fps * 1.2), total - 1], [1, 0], clamp);
  };

  return (
    <AbsoluteFill style={{ backgroundColor: "black" }}>
      <Sequence durationInFrames={clips}>
        <ConTransiciones trans={c?.transiciones}>
          <Reel {...props} musica={undefined} />
        </ConTransiciones>
        <CapaTransiciones trans={c?.transiciones} />
      </Sequence>
      {c && cierre > 0 ? (
        <Sequence from={clips} durationInFrames={cierre}>
          <Tarjeta c={c} />
          {c.golpe ? <Audio src={staticFile(c.golpe.archivo)} volume={c.golpe.volumen ?? 0.4} /> : null}
        </Sequence>
      ) : null}
      {mus?.tramos ? mus.tramos.map((tr, i) => {
        const desde = Math.round(tr.en_s * fps);
        const dur = Math.min(total, Math.round(tr.hasta_s * fps)) - desde;
        const cruce = Math.max(1, Math.round(fps * 0.04));
        return (
          <Sequence key={`m${i}`} from={desde} durationInFrames={dur}>
            <Audio src={staticFile(tr.archivo ?? mus.archivo)} startFrom={Math.round(tr.desde_s * fps)}
              volume={(fr) => (tr.ganancia ?? 1) * volMusica(fr + desde - musEntra) * interpolate(fr, [0, cruce, dur - cruce, dur], [0, 1, 1, 0], clamp)} />
          </Sequence>
        );
      }) : mus ? (
        <Sequence from={musEntra} durationInFrames={total - musEntra}>
          <Audio src={staticFile(mus.archivo)} startFrom={musTrim} volume={volMusica} />
        </Sequence>
      ) : null}
    </AbsoluteFill>
  );
};
