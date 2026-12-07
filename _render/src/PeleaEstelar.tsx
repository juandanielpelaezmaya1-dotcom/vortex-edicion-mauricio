import React from "react";
import {
  AbsoluteFill,
  Audio,
  Img,
  OffthreadVideo,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import {
  Antetitulo,
  Chispas,
  Desenfoque,
  ENTRA,
  FUEGO,
  FondoPoster,
  GRADO,
  Grano,
  H,
  Look,
  NARANJA,
  Nombre,
  Plano,
  Rafaga,
  W,
  clamp,
  sacudida,
  useFuentes,
  type Dir,
  type Toma,
  type Transicion,
} from "./TeamLeonFightNight";
import { SubtitulosEditorial, type Pagina, type Pieza } from "./SubtitulosEditorial";

/**
 * Pelea estelar del Team Leon Fight Night (team-leon-pelea-estelar-12-dic): Galviz vs El Gallo.
 * Todo sale del manifest del proyecto (va como --props). Mismo lenguaje que el video de la
 * cartelera (TeamLeonFightNight.tsx), del que reutiliza look, transiciones, rotulos y fondo.
 *
 *   apertura     tomas de apoyo de Galviz, cortadas al pulso
 *   titulo       PELEA ESTELAR en el drop
 *   galviz       se presenta (rotulo con su nombre, despues subtitulos)
 *   gallo_apoyo  tomas del Gallo al pulso; la ultima lleva su rotulo
 *   gallo        habla (subtitulos)
 *   cara a cara  los dos recortados sobre el fondo del poster: Galviz en espejo a la
 *                izquierda, el Gallo a la derecha, en el segundo drop. Cierra con fecha y lugar.
 */

type TomaPulso = { in_s: number; out_s: number; pulsos: number; transicion?: Transicion; desde?: Dir;
  rotulo?: { nombre: string; apellido: string; equipo: string } };
type Sub = { texto: string; t: number[] };
type Habla = {
  in_s: number; out_s: number; transicion?: Transicion; desde?: Dir;
  nombre?: string; apellido?: string; equipo?: string; rotulo_hasta_s?: number;
  subtitulos_y?: number; subtitulos?: Sub[];
  /** Ganancia de su voz (1 = como sale de limpiar-voz). */
  voz_volumen?: number;
};
type Peleador = { in_s: number; nombre: string };

export type PeleaEstelarProps = {
  fps?: number;
  musica: { archivo: string; desde_s: number; salto_desde_s?: number; volumen?: number; volumen_bajo_voz?: number };
  pulso_s: number;
  video: string;
  voz: string;
  voz_desde_s: number;
  graficos: { logo: string; fecha: string; leon: string; fondo: string; cartel_estelar: string };
  efectos: string;
  apertura: TomaPulso[];
  titulo_s: number;
  galviz: Habla;
  gallo_apoyo: TomaPulso[];
  gallo: Habla;
  cara_a_cara: { duracion_s: number; velocidad: number; galviz: Peleador; gallo: Peleador; modalidad: string; lugar: string };
  /** Franja de patrocinadores (sacada del poster) bajo fecha y lugar, desde `desde_s` del video. */
  patrocinadores?: { archivo: string; desde_s: number; ancho?: number };
  /** Sin musica: la mezcla para poner la cancion desde la biblioteca de Instagram (S3). */
  sin_musica?: boolean;
};

// ---------------------------------------------------------------------------------------
// Linea de tiempo
// ---------------------------------------------------------------------------------------

export const planPeleaEstelar = (p: PeleaEstelarProps) => {
  const fps = p.fps ?? 30;
  const F = (s: number) => Math.round(s * fps);
  // Tomas al pulso: el corte cae en el pulso acumulado, sin arrastrar redondeos.
  const alPulso = (tomas: TomaPulso[], desde: number) => {
    let pulsos = 0;
    return tomas.map((x) => {
      const a = desde + F(pulsos * p.pulso_s);
      pulsos += x.pulsos;
      const b = desde + F(pulsos * p.pulso_s);
      const velocidad = (x.out_s - x.in_s) / ((b - a) / fps);
      return { desde: a, dur: b - a, x: { ...x, velocidad } as Toma & TomaPulso };
    });
  };
  const apertura = alPulso(p.apertura, 0);
  let t = apertura.length ? apertura[apertura.length - 1].desde + apertura[apertura.length - 1].dur : 0;
  const titulo = { desde: t, dur: F(p.titulo_s) };
  t += titulo.dur;
  const galviz = { desde: t, dur: F(p.galviz.out_s - p.galviz.in_s) };
  t += galviz.dur;
  const galloApoyo = alPulso(p.gallo_apoyo, t);
  t = galloApoyo[galloApoyo.length - 1].desde + galloApoyo[galloApoyo.length - 1].dur;
  const gallo = { desde: t, dur: F(p.gallo.out_s - p.gallo.in_s) };
  t += gallo.dur;
  const cara = { desde: t, dur: F(p.cara_a_cara.duracion_s) };
  t += cara.dur;
  return { fps, F, apertura, titulo, galviz, galloApoyo, gallo, cara, total: t };
};

export const framesPeleaEstelar = (p: PeleaEstelarProps) => planPeleaEstelar(p).total;

// ---------------------------------------------------------------------------------------
// Planos
// ---------------------------------------------------------------------------------------

/** Quien habla: su toma con zoom lento, y su rotulo mientras dice su nombre. */
const PlanoHabla: React.FC<{ src: string; h: Habla; dur: number; empuja: boolean }> = ({ src, h, dur, empuja }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const z = empuja ? interpolate(f, [0, dur], [1.02, 1.1]) : interpolate(f, [0, dur], [1.1, 1.03]);
  const rotulo = h.apellido && h.rotulo_hasta_s ? Math.round((h.rotulo_hasta_s - h.in_s) * fps) : 0;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ transform: `scale(${z})`, transformOrigin: "50% 26%" }}>
        <OffthreadVideo src={staticFile(src)} trimBefore={Math.round(h.in_s * fps)} muted style={{ width: "100%", height: "100%", filter: GRADO }} />
      </AbsoluteFill>
      <Look />
      <AbsoluteFill style={{ background: "linear-gradient(180deg, transparent 50%, rgba(0,0,0,0.5) 76%, rgba(0,0,0,0.2) 100%)" }} />
      {rotulo ? (
        <Sequence durationInFrames={rotulo} layout="none">
          <RotuloLocal nombre={h.nombre ?? ""} apellido={h.apellido ?? ""} ante={h.equipo ?? ""} dur={rotulo} />
        </Sequence>
      ) : null}
      <Grano />
    </AbsoluteFill>
  );
};

const RotuloLocal: React.FC<{ nombre: string; apellido: string; ante: string; dur: number }> = ({ nombre, apellido, ante, dur }) => {
  const f = useCurrentFrame();
  return <Nombre nombre={nombre} apellido={apellido} ante={ante} f={f} dur={dur} y={68} tam={150} />;
};

/** Toma de apoyo tal cual se grabo: sin zoom, sin color, sin grano (pedido de Mauricio). */
const TomaLimpia: React.FC<{ src: string; x: Toma }> = ({ src, x }) => {
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <OffthreadVideo src={staticFile(src)} trimBefore={Math.round(x.in_s * fps)} playbackRate={x.velocidad ?? 1} muted
        style={{ width: "100%", height: "100%", objectFit: "cover" }} />
    </AbsoluteFill>
  );
};

/** Toma de apoyo con su rotulo encima (la presentacion del Gallo). */
const ApoyoConRotulo: React.FC<{ src: string; x: Toma & TomaPulso; dur: number }> = ({ src, x, dur }) => (
  <AbsoluteFill>
    <TomaLimpia src={src} x={x} />
    {x.rotulo ? (
      <>
        <AbsoluteFill style={{ background: "linear-gradient(180deg, transparent 50%, rgba(0,0,0,0.55) 78%, rgba(0,0,0,0.2) 100%)" }} />
        <RotuloLocal nombre={x.rotulo.nombre} apellido={x.rotulo.apellido} ante={x.rotulo.equipo} dur={dur} />
      </>
    ) : null}
  </AbsoluteFill>
);

/** PELEA ESTELAR sobre el fondo del poster (sin el cartel detras: dejaba leer otra pelea). */
const TituloEstelar: React.FC<{ g: PeleaEstelarProps["graficos"] }> = ({ g }) => {
  const f = useCurrentFrame();
  const a = interpolate(f, [0, 5], [0, 1], { ...clamp, easing: ENTRA });
  const sac = sacudida(f - 5, "estelar", 24, 12);
  return (
    <AbsoluteFill style={{ transform: `translate(${sac.x}px, ${sac.y}px)` }}>
      <FondoPoster g={{ ...g, cartel_principal: "", cartelera: "" }} semilla="estT" />
      <div style={{ position: "absolute", left: 0, right: 0, top: "42%", transform: `translateY(-50%) scale(${1 + (1 - a) * 0.8})`, textAlign: "center", opacity: a }}>
        <Antetitulo texto="Team León Fight Night" p={interpolate(f, [6, 16], [0, 1], clamp)} tam={30} />
        <div style={{ fontFamily: "Fjalla One", fontSize: 300, lineHeight: 0.95, color: "#fff", marginTop: 20, textShadow: "0 0.05em 0.2em rgba(0,0,0,0.8)" }}>PELEA</div>
        <div style={{ fontFamily: "Fjalla One", fontSize: 260, lineHeight: 0.95, color: NARANJA, textShadow: "0 0.05em 0.2em rgba(0,0,0,0.8)" }}>ESTELAR</div>
      </div>

      <Grano />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------
// Cara a cara
// ---------------------------------------------------------------------------------------

// Como en el cara a cara del video de la cartelera: cada toma en un panel inclinado con borde
// naranja sobre el fondo oscuro del poster. Aqui son dos paneles enfrentados: Galviz en espejo
// a la izquierda (mira a la derecha) y el Gallo a la derecha (mira a la izquierda).
// `pts` en % del cuadro; `cara` es el punto de la toma (px del material) que cae en `en` (px
// del cuadro final), a escala `s`.
const PANELES = {
  galviz: { pts: [[3, 22.5], [49, 21], [47.5, 62], [4, 63.5]], cara: [616, 384], en: [300, 610], s: 0.78, espejo: true, lado: -1 },
  gallo: { pts: [[51, 21], [97, 22.5], [96, 63.5], [52.5, 62]], cara: [670, 557], en: [820, 610], s: 0.78, espejo: false, lado: 1 },
};

const PanelPeleador: React.FC<{ src: string; in_s: number; velocidad: number; panel: typeof PANELES.galviz; entra: number; id: string }> = ({
  src, in_s, velocidad, panel, entra, id,
}) => {
  const { fps } = useVideoConfig();
  const poly = panel.pts.map(([x, y]) => `${x}% ${y}%`).join(", ");
  const puntos = panel.pts.map(([x, y]) => `${(x / 100) * W},${(y / 100) * H}`).join(" ");
  const { s } = panel;
  const x0 = panel.espejo ? panel.en[0] + s * panel.cara[0] : panel.en[0] - s * panel.cara[0];
  const y0 = panel.en[1] - s * panel.cara[1];
  const dx = panel.lado * entra * 560;
  return (
    <AbsoluteFill style={{ transform: `translateX(${dx}px)`, filter: entra > 0.01 ? `url(#${id})` : undefined }}>
      <Desenfoque id={id} x={entra * 60} y={entra * 3} />
      <div style={{ position: "absolute", inset: 0, clipPath: `polygon(${poly})` }}>
        <div style={{
          position: "absolute", left: 0, top: 0, width: W, height: H, transformOrigin: "0 0",
          transform: `translate(${x0}px, ${y0}px) scale(${panel.espejo ? -s : s}, ${s})`,
        }}>
          <OffthreadVideo src={staticFile(src)} trimBefore={Math.round(in_s * fps)} playbackRate={velocidad} muted
            style={{ width: "100%", height: "100%", filter: GRADO }} />
        </div>
        <AbsoluteFill style={{ background: "linear-gradient(180deg, transparent 60%, rgba(10,6,5,0.55) 100%)" }} />
      </div>
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        <polygon points={puntos} fill="none" stroke={NARANJA} strokeWidth={7} style={{ filter: `drop-shadow(0 0 18px ${FUEGO})` }} />
      </svg>
    </AbsoluteFill>
  );
};

const CaraACara: React.FC<{ p: PeleaEstelarProps; dur: number; desde: number }> = ({ p, dur, desde }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pat = p.patrocinadores;
  const fPat = pat ? f - (Math.round(pat.desde_s * fps) - desde) : -1;
  const patIn = pat ? interpolate(fPat, [0, 10], [0, 1], { ...clamp, easing: ENTRA }) : 0;
  const c = p.cara_a_cara;
  // Los paneles entran desde los lados con desenfoque de movimiento y se clavan frente a frente.
  const entra = interpolate(f, [0, 9], [1, 0], { ...clamp, easing: ENTRA });
  const empuje = interpolate(f, [0, dur], [1, 1.05]);
  const sac = sacudida(f - 9, "cara-clava", 22, 10);
  const sacVs = sacudida(f - 42, "cara-vs", 14, 8);
  // Nombres (arriba, sobre el fuego) y despues fecha y lugar (abajo).
  const nombres = interpolate(f, [40, 47], [0, 1], { ...clamp, easing: ENTRA });
  const modal = interpolate(f, [52, 62], [0, 1], clamp);
  const fecha = interpolate(f, [100, 108], [0, 1], { ...clamp, easing: ENTRA });
  const lugar = interpolate(f, [112, 124], [0, 1], clamp);
  const brillo = interpolate(f, [100, 130], [-40, 140], clamp);
  return (
    <AbsoluteFill style={{ transform: `translate(${sac.x + sacVs.x}px, ${sac.y + sacVs.y}px)` }}>
      <FondoPoster g={{ ...p.graficos, cartel_principal: "", cartelera: "" }} semilla="cara" />
      <AbsoluteFill style={{ transform: `scale(${empuje})`, transformOrigin: "50% 42%" }}>
        <PanelPeleador src={p.video} in_s={c.galviz.in_s} velocidad={c.velocidad} panel={PANELES.galviz} entra={entra} id="panel-galviz" />
        <PanelPeleador src={p.video} in_s={c.gallo.in_s} velocidad={c.velocidad} panel={PANELES.gallo} entra={entra} id="panel-gallo" />
      </AbsoluteFill>
      {/* Pie oscuro con fuego: ahi va la fecha */}
      <AbsoluteFill style={{ background: "linear-gradient(180deg, transparent 66%, rgba(10,6,5,0.7) 84%, rgba(10,6,5,0.9) 100%)" }} />
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 80% 22% at 50% 100%, ${FUEGO}88 0%, transparent 70%)`, mixBlendMode: "screen" }} />
      <Chispas semilla="cara2" n={26} />

      {/* GALVIZ VS EL GALLO, como en el poster, sobre las cabezas */}
      <div style={{
        position: "absolute", left: 0, right: 0, top: "13.5%", transform: "translateY(-50%)",
        display: "flex", flexDirection: "column", alignItems: "center", opacity: nombres,
      }}>
        <Antetitulo texto="Pelea estelar" p={nombres} tam={30} />
        <div style={{
          display: "flex", alignItems: "baseline", gap: 26, marginTop: 10,
          fontFamily: "Fjalla One", fontSize: 118, lineHeight: 1.05, textTransform: "uppercase",
          transform: `scale(${1 + (1 - nombres) * 0.5})`,
          textShadow: "0 0.04em 0.14em rgba(0,0,0,0.9)",
        }}>
          <span style={{ color: "#fff" }}>{c.galviz.nombre}</span>
          <span style={{ color: NARANJA, fontSize: 78, fontStyle: "italic" }}>vs</span>
          <span style={{ color: "#fff" }}>{c.gallo.nombre}</span>
        </div>
        <div style={{
          fontFamily: "Montserrat", fontWeight: 600, fontSize: 30, letterSpacing: "0.3em", paddingLeft: "0.3em",
          color: "#fff", textTransform: "uppercase", marginTop: 8, opacity: modal,
          textShadow: "0 2px 14px rgba(0,0,0,0.9)",
        }}>{c.modalidad}</div>
      </div>

      {/* Fecha y lugar, abajo y centrados (zona segura, T2) */}
      <div style={{
        position: "absolute", left: 0, right: 0, top: "71.5%", transform: `translateY(calc(-50% + ${(1 - fecha) * 50 - patIn * 40}px))`,
        display: "flex", flexDirection: "column", alignItems: "center", opacity: fecha,
      }}>
        <div style={{ position: "relative", width: 440 }}>
          <Img src={staticFile(p.graficos.fecha)} style={{ width: "100%", filter: "drop-shadow(0 10px 24px rgba(0,0,0,0.85))" }} />
          <div style={{
            position: "absolute", inset: 0, mixBlendMode: "overlay",
            background: `linear-gradient(105deg, transparent ${brillo - 12}%, rgba(255,255,255,0.9) ${brillo}%, transparent ${brillo + 12}%)`,
            WebkitMaskImage: `url(${staticFile(p.graficos.fecha)})`, WebkitMaskSize: "100% 100%",
          }} />
        </div>
        <div style={{ marginTop: 18 }}>
          <Antetitulo texto={c.lugar} p={lugar} tam={28} />
        </div>
      </div>

      {/* Patrocinadores, bajo el lugar (franja del poster; el negro se va con screen) */}
      {pat ? (
        <div style={{
          position: "absolute", left: 0, right: 0, top: "81.5%", display: "flex", justifyContent: "center",
          transform: `translateY(calc(-50% + ${(1 - patIn) * 30}px))`, opacity: patIn, mixBlendMode: "screen",
        }}>
          <Img src={staticFile(pat.archivo)} style={{ width: pat.ancho ?? 860 }} />
        </div>
      ) : null}
      <Grano />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------
// Subtitulos
// ---------------------------------------------------------------------------------------

/** Paginas de una toma que habla. `t` son segundos del material; la toma entra en `desde`. */
const paginasHabla = (h: Habla, desde: number, dur: number, fps: number): Pagina[] => {
  const ms = (t: number) => (desde / fps + (t - h.in_s)) * 1000;
  const fin = ((desde + dur - 2) / fps) * 1000;
  const subs = h.subtitulos ?? [];
  return subs.map((sub, k) => {
    const lineas: Pieza[][] = [];
    let n = 0;
    let serif = false;
    for (const linea of sub.texto.split(" / ")) {
      const piezas: Pieza[] = [];
      for (const tok of linea.split(" ").filter(Boolean)) {
        const abre = tok.startsWith("*");
        if (abre) serif = true;
        if (n >= sub.t.length) throw new Error(`Subtitulo "${sub.texto}": mas palabras que tiempos`);
        piezas.push({ texto: tok.replace(/\*/g, ""), tipo: serif ? "serif" : "sans", ms: ms(sub.t[n++]) });
        if (tok.endsWith("*") && (tok.length > 1 || !abre)) serif = false;
      }
      lineas.push(piezas);
    }
    if (n !== sub.t.length) throw new Error(`Subtitulo "${sub.texto}": ${n} palabras y ${sub.t.length} tiempos`);
    const sig = subs[k + 1];
    const hasta = sig ? ms(sig.t[0]) - 30 : Math.min(ms(h.out_s) + 300, fin);
    return { desde: ms(sub.t[0]) - 60, hasta, lineas, y: h.subtitulos_y };
  });
};

// ---------------------------------------------------------------------------------------
// La pieza
// ---------------------------------------------------------------------------------------

export const PeleaEstelar: React.FC<PeleaEstelarProps> = (p) => {
  useFuentes();
  const plan = planPeleaEstelar(p);
  const { F, fps } = plan;
  const fx = (n: string) => staticFile(`${p.efectos}/${n}.wav`);

  // Cortes con transicion: [cuadro del corte, tipo, direccion]
  const cortes: [number, Transicion, Dir][] = [];
  // Las tomas de apoyo van en corte seco: no entran en `cortes` (sin transicion, rafaga ni efecto).
  cortes.push([plan.titulo.desde, "golpe", "der"]);
  cortes.push([plan.galviz.desde, p.galviz.transicion ?? "golpe", p.galviz.desde ?? "der"]);
  cortes.push([plan.cara.desde, "golpe", "der"]);
  const tipoEn = (cuadro: number) => {
    const c = cortes.find((x) => x[0] === cuadro);
    return c ? { tipo: c[1], dir: c[2] } : undefined;
  };

  // Voces: cada una es su propio tramo de voces-mezcla.wav, en sincronia con su toma.
  const voces = [
    { desde: plan.galviz.desde, h: p.galviz },
    { desde: plan.gallo.desde, h: p.gallo },
  ].map((v) => ({ desde: v.desde, src_in: v.h.in_s - p.voz_desde_s, src_out: v.h.out_s - p.voz_desde_s, vol: v.h.voz_volumen ?? 1 }));
  const enVoz = (fr: number) => voces.some((v) => fr >= v.desde - 4 && fr <= v.desde + F(v.src_out - v.src_in) + 4);
  const salto = p.musica.salto_desde_s != null ? plan.cara.desde : null;
  const volMusica = (fr: number) => {
    const alto = p.musica.volumen ?? 0.5;
    const bajo = p.musica.volumen_bajo_voz ?? 0.2;
    let n = 0;
    for (let d = -3; d <= 3; d++) n += enVoz(fr + d) ? 1 : 0;
    const v = alto + (bajo - alto) * (n / 7);
    const fin = interpolate(fr, [plan.total - F(1.4), plan.total - 1], [1, 0], clamp);
    return v * fin;
  };

  const paginas = [
    ...paginasHabla(p.galviz, plan.galviz.desde, plan.galviz.dur, fps),
    ...paginasHabla(p.gallo, plan.gallo.desde, plan.gallo.dur, fps),
  ];

  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      {/* ---- imagen ---- */}
      {plan.apertura.map((r, i) => (
        <Sequence key={`a${i}`} from={r.desde} durationInFrames={r.dur}>
          <TomaLimpia src={p.video} x={r.x} />
        </Sequence>
      ))}
      <Sequence from={plan.titulo.desde} durationInFrames={plan.titulo.dur}>
        <Plano dur={plan.titulo.dur} id="titulo" entra={tipoEn(plan.titulo.desde)} sale={tipoEn(plan.galviz.desde)}>
          <TituloEstelar g={p.graficos} />
        </Plano>
      </Sequence>
      <Sequence from={plan.galviz.desde} durationInFrames={plan.galviz.dur}>
        <Plano dur={plan.galviz.dur} id="galviz" entra={tipoEn(plan.galviz.desde)}>
          <PlanoHabla src={p.video} h={p.galviz} dur={plan.galviz.dur} empuja />
        </Plano>
      </Sequence>
      {plan.galloApoyo.map((r, i) => (
        <Sequence key={`g${i}`} from={r.desde} durationInFrames={r.dur}>
          <ApoyoConRotulo src={p.video} x={r.x} dur={r.dur} />
        </Sequence>
      ))}
      <Sequence from={plan.gallo.desde} durationInFrames={plan.gallo.dur}>
        <Plano dur={plan.gallo.dur} id="gallo" sale={tipoEn(plan.cara.desde)}>
          <PlanoHabla src={p.video} h={p.gallo} dur={plan.gallo.dur} empuja={false} />
        </Plano>
      </Sequence>
      <Sequence from={plan.cara.desde} durationInFrames={plan.cara.dur}>
        <Plano dur={plan.cara.dur} id="cara" entra={tipoEn(plan.cara.desde)}>
          <CaraACara p={p} dur={plan.cara.dur} desde={plan.cara.desde} />
        </Plano>
      </Sequence>

      <SubtitulosEditorial paginas={paginas} marca="team-leon" cursivaOro sombra pos={{ y: 56 }} />

      {cortes.map(([c, tipo, dir], i) => (
        <Sequence key={`raf${i}`} from={c - 5} durationInFrames={10}>
          <Rafaga tipo={tipo} dir={dir} semilla={`raf${i}`} />
        </Sequence>
      ))}

      {/* ---- sonido ---- */}
      {p.sin_musica ? null : salto == null ? (
        <Audio src={staticFile(p.musica.archivo)} trimBefore={Math.round(p.musica.desde_s * fps)} volume={volMusica} />
      ) : (
        <>
          <Sequence durationInFrames={salto + 1}>
            <Audio src={staticFile(p.musica.archivo)} trimBefore={Math.round(p.musica.desde_s * fps)}
              volume={(fr) => volMusica(fr) * interpolate(fr, [salto - 2, salto], [1, 0], clamp)} />
          </Sequence>
          <Sequence from={salto} durationInFrames={plan.total - salto}>
            <Audio src={staticFile(p.musica.archivo)} trimBefore={Math.round((p.musica.salto_desde_s ?? 0) * fps)}
              volume={(fr) => volMusica(fr + salto) * interpolate(fr, [0, 2], [0, 1], clamp)} />
          </Sequence>
        </>
      )}
      {voces.map((v, i) => (
        <Sequence key={`v${i}`} from={v.desde} durationInFrames={F(v.src_out - v.src_in) + 2}>
          <Audio src={staticFile(p.voz)} trimBefore={Math.round(v.src_in * fps)} trimAfter={Math.round(v.src_out * fps)}
            volume={(fr) => interpolate(fr, [0, 1, F(v.src_out - v.src_in) - 2, F(v.src_out - v.src_in)], [0, 1, 1, 0], clamp) * v.vol} />
        </Sequence>
      ))}
      {/* Efectos de pelea (S2: bajos, ~0,3-0,45) */}
      {cortes.map(([c, tipo], i) => (
        <React.Fragment key={`sfx${i}`}>
          <Sequence from={Math.max(0, c - 8)} durationInFrames={F(0.6)}>
            <Audio src={fx(tipo === "barrido" ? "barrido" : "barrido-corto")} volume={0.28} />
          </Sequence>
          {tipo === "golpe" ? (
            <Sequence from={c} durationInFrames={F(1.4)}>
              <Audio src={fx("impacto")} volume={0.36} />
            </Sequence>
          ) : null}
        </React.Fragment>
      ))}
      <Sequence from={plan.titulo.desde + 4} durationInFrames={F(2.5)}>
        <Audio src={fx("boom")} volume={0.42} />
      </Sequence>
      <Sequence from={plan.cara.desde + 2} durationInFrames={F(3)}>
        <Audio src={fx("campana")} volume={0.34} />
      </Sequence>
      <Sequence from={plan.cara.desde + 9} durationInFrames={F(0.4)}>
        <Audio src={fx("golpe")} volume={0.4} />
      </Sequence>
      <Sequence from={plan.cara.desde + 40} durationInFrames={F(2.5)}>
        <Audio src={fx("boom")} volume={0.38} />
      </Sequence>
      <Sequence from={plan.cara.desde + 100} durationInFrames={F(0.4)}>
        <Audio src={fx("golpe")} volume={0.3} />
      </Sequence>
    </AbsoluteFill>
  );
};
