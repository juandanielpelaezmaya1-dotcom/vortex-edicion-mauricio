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
  ENTRA,
  FUEGO,
  FondoPoster,
  GRADO,
  Grano,
  Look,
  NARANJA,
  Nombre,
  Plano,
  Rafaga,
  clamp,
  sacudida,
  useFuentes,
  type Dir,
  type Transicion,
} from "./TeamLeonFightNight";
import { SubtitulosEditorial, type Pagina, type Pieza } from "./SubtitulosEditorial";

/**
 * Cara a cara del Team Leon Fight Night (team-leon-cara-a-cara): la rueda de prensa y los
 * cara a cara del 11 de diciembre. Todo sale del manifest del proyecto (va como --props).
 * Mismo lenguaje que la cartelera y la pelea estelar (TeamLeonFightNight.tsx).
 *
 * La pieza es una lista de segmentos en orden:
 *   habla    alguien habla a camara (su voz en sincronia, subtitulos, rotulo opcional,
 *            tomas de apoyo encima mientras sigue su voz)
 *   montaje  tomas al pulso de la cancion (cara a cara, ambiente)
 *   titulo   CARA A CARA sobre el fondo del poster, en el drop
 *   cierre   un cara a cara en camara lenta con logo, fecha, lugar y patrocinadores
 *
 * Los archivos son proxies 1080x1920 del material (cache/proxy/<n>.mp4) con el mismo tiempo
 * que el original: `in_s`/`out_s` son segundos del archivo de camara.
 */

type Sub = { texto: string; t: number[]; y?: number };
type Apoyo = { archivo: string; in_s: number; en_s: number; dur_s: number; velocidad?: number; zoom?: number };
type Rotulo = { nombre: string; apellido: string; ante: string; hasta_s: number; y?: number };
type Habla = {
  tipo: "habla"; archivo: string; in_s: number; out_s: number;
  zoom?: number; origen?: string; blanco_negro?: boolean;
  /** Voz de otro archivo (p. ej. el gancho con eco); su segundo 0 es `voz_desde_s` del original. */
  voz?: string; voz_desde_s?: number; voz_volumen?: number;
  subtitulos?: Sub[]; subtitulos_y?: number; rotulo?: Rotulo; apoyos?: Apoyo[];
  transicion?: Transicion; desde?: Dir; _dice?: string;
};
type TomaPulso = { archivo: string; in_s: number; out_s?: number; pulsos: number; zoom?: number; origen?: string;
  volumen?: number; transicion?: Transicion; desde?: Dir; espejo?: boolean; _que?: string;
  /** La musica baja a este nivel mientras dura la toma (para oir los gritos de la gente). */
  musica_a?: number };
type Montaje = { tipo: "montaje"; tomas: TomaPulso[] };
type Titulo = { tipo: "titulo"; ante: string; linea1: string; linea2: string; dur_s: number };
type Cierre = { tipo: "cierre"; archivo: string; in_s: number; velocidad: number; dur_s: number; zoom?: number; origen?: string;
  ante: string; lugar: string; patrocinadores_s?: number };
type Segmento = Habla | Montaje | Titulo | Cierre;

export type CaraACaraProps = {
  fps?: number;
  musica: { archivo: string; desde_s: number; volumen?: number; volumen_bajo_voz?: number;
    /** Segundo de la cancion que suena desde el cierre (el otro drop). */
    salto_desde_s?: number };
  pulso_s: number;
  graficos: { logo: string; fecha: string; leon: string; fondo: string; patrocinadores?: string };
  efectos: string;
  segmentos: Segmento[];
  sin_musica?: boolean;
};

// ---------------------------------------------------------------------------------------
// Linea de tiempo
// ---------------------------------------------------------------------------------------

type Tramo = { desde: number; dur: number };
type Planeado =
  | (Tramo & { s: Habla })
  | (Tramo & { s: Montaje; tomas: (Tramo & { x: TomaPulso; velocidad: number })[] })
  | (Tramo & { s: Titulo })
  | (Tramo & { s: Cierre });

export const planCaraACara = (p: CaraACaraProps) => {
  const fps = p.fps ?? 23.976;
  const F = (s: number) => Math.round(s * fps);
  let t = 0;
  let pulsos = 0; // pulsos acumulados dentro de un montaje: el corte cae en el pulso, sin arrastrar redondeos
  const segs: Planeado[] = (p.segmentos ?? []).map((s) => {
    const desde = t;
    if (s.tipo === "montaje") {
      pulsos = 0;
      const tomas = s.tomas.map((x) => {
        const a = desde + F(pulsos * p.pulso_s);
        pulsos += x.pulsos;
        const b = desde + F(pulsos * p.pulso_s);
        const dur = b - a;
        const velocidad = x.out_s != null ? (x.out_s - x.in_s) / (dur / fps) : 1;
        return { desde: a, dur, x, velocidad };
      });
      t = tomas.length ? tomas[tomas.length - 1].desde + tomas[tomas.length - 1].dur : t;
      return { s, desde, dur: t - desde, tomas };
    }
    const dur = s.tipo === "habla" ? F(s.out_s - s.in_s) : F(s.dur_s);
    t += dur;
    return { s, desde, dur } as Planeado;
  });
  return { fps, F, segs, total: Math.max(1, t) };
};

export const framesCaraACara = (p: CaraACaraProps) => planCaraACara(p).total;

// ---------------------------------------------------------------------------------------
// Planos
// ---------------------------------------------------------------------------------------

const Toma: React.FC<{ src: string; in_s: number; velocidad?: number; zoom?: number; origen?: string; mueve?: "in" | "out" | "fijo";
  dur: number; espejo?: boolean; volumen?: number }> = ({ src, in_s, velocidad = 1, zoom = 1, origen, mueve = "fijo", dur, espejo, volumen = 0 }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const k = mueve === "in" ? interpolate(f, [0, dur], [1.0, 1.08]) : mueve === "out" ? interpolate(f, [0, dur], [1.08, 1.0]) : 1;
  return (
    <AbsoluteFill style={{ transform: `scale(${zoom * k}) ${espejo ? "scaleX(-1)" : ""}`, transformOrigin: origen ?? "50% 35%" }}>
      <OffthreadVideo src={staticFile(src)} trimBefore={Math.round(in_s * fps)} playbackRate={velocidad}
        muted={volumen === 0} volume={volumen} style={{ width: "100%", height: "100%", objectFit: "cover", filter: GRADO }} />
    </AbsoluteFill>
  );
};

const RotuloHabla: React.FC<{ r: Rotulo; dur: number }> = ({ r, dur }) => {
  const f = useCurrentFrame();
  return <Nombre nombre={r.nombre} apellido={r.apellido} ante={r.ante} f={f} dur={dur} y={r.y ?? 70} tam={140} />;
};

const PlanoHabla: React.FC<{ h: Habla; dur: number; i: number }> = ({ h, dur, i }) => {
  const { fps } = useVideoConfig();
  const rot = h.rotulo ? Math.round((h.rotulo.hasta_s - h.in_s) * fps) : 0;
  return (
    <AbsoluteFill style={h.blanco_negro ? { filter: "grayscale(1) contrast(1.2) brightness(1.04)" } : undefined}>
      <Toma src={h.archivo} in_s={h.in_s} zoom={h.zoom} origen={h.origen} mueve={i % 2 === 0 ? "in" : "out"} dur={dur} />
      {(h.apoyos ?? []).map((c, k) => (
        <Sequence key={k} from={Math.round((c.en_s - h.in_s) * fps)} durationInFrames={Math.round(c.dur_s * fps)}>
          <Toma src={c.archivo} in_s={c.in_s} velocidad={c.velocidad} zoom={c.zoom} mueve={k % 2 === 0 ? "out" : "in"} dur={Math.round(c.dur_s * fps)} />
        </Sequence>
      ))}
      <Look />
      <AbsoluteFill style={{ background: "linear-gradient(180deg, transparent 48%, rgba(0,0,0,0.45) 76%, rgba(0,0,0,0.2) 100%)" }} />
      {rot > 0 ? (
        <Sequence durationInFrames={rot} layout="none">
          <RotuloHabla r={h.rotulo!} dur={rot} />
        </Sequence>
      ) : null}
      <Grano />
    </AbsoluteFill>
  );
};

const TituloCara: React.FC<{ s: Titulo; g: CaraACaraProps["graficos"] }> = ({ s, g }) => {
  const f = useCurrentFrame();
  const a = interpolate(f, [0, 5], [0, 1], { ...clamp, easing: ENTRA });
  const b = interpolate(f, [3, 9], [0, 1], { ...clamp, easing: ENTRA });
  const sac = sacudida(f - 4, "caraT", 26, 12);
  return (
    <AbsoluteFill style={{ transform: `translate(${sac.x}px, ${sac.y}px)` }}>
      <FondoPoster g={{ ...g, cartel_principal: "", cartelera: "", cartel_estelar: "" } as never} semilla="caraT" />
      <div style={{ position: "absolute", left: 0, right: 0, top: "43%", transform: "translateY(-50%)", textAlign: "center" }}>
        <Antetitulo texto={s.ante} p={interpolate(f, [6, 16], [0, 1], clamp)} tam={30} />
        <div style={{ fontFamily: "Fjalla One", fontSize: 290, lineHeight: 0.95, color: "#fff", marginTop: 20, opacity: a,
          transform: `scale(${1 + (1 - a) * 0.8})`, textShadow: "0 0.05em 0.2em rgba(0,0,0,0.8)" }}>{s.linea1}</div>
        <div style={{ fontFamily: "Fjalla One", fontSize: 290, lineHeight: 0.95, color: NARANJA, opacity: b,
          transform: `scale(${1 + (1 - b) * 0.8})`, textShadow: "0 0.05em 0.2em rgba(0,0,0,0.8)" }}>{s.linea2}</div>
      </div>
      <Grano />
    </AbsoluteFill>
  );
};

const CierreCara: React.FC<{ s: Cierre; g: CaraACaraProps["graficos"]; dur: number }> = ({ s, g, dur }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const logo = interpolate(f, [8, 16], [0, 1], { ...clamp, easing: ENTRA });
  const fecha = interpolate(f, [22, 30], [0, 1], { ...clamp, easing: ENTRA });
  const lugar = interpolate(f, [32, 42], [0, 1], clamp);
  const fPat = s.patrocinadores_s != null ? f - Math.round(s.patrocinadores_s * fps) : -1;
  const pat = g.patrocinadores ? interpolate(fPat, [0, 10], [0, 1], { ...clamp, easing: ENTRA }) : 0;
  const brillo = interpolate(f, [22, 52], [-40, 140], clamp);
  const sac = sacudida(f - 22, "cierreF", 16, 9);
  return (
    <AbsoluteFill style={{ transform: `translate(${sac.x}px, ${sac.y}px)` }}>
      <Toma src={s.archivo} in_s={s.in_s} velocidad={s.velocidad} zoom={s.zoom} origen={s.origen} mueve="in" dur={dur} />
      <Look />
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(10,6,5,0.75) 0%, transparent 26%, transparent 52%, rgba(10,6,5,0.8) 76%, rgba(10,6,5,0.92) 100%)" }} />
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 80% 22% at 50% 100%, ${FUEGO}88 0%, transparent 70%)`, mixBlendMode: "screen" }} />
      <Chispas semilla="cierre" n={24} />
      {/* Logo arriba, en la zona segura */}
      <div style={{ position: "absolute", left: 0, right: 0, top: "13%", display: "flex", justifyContent: "center", opacity: logo,
        transform: `translateY(-50%) scale(${1 + (1 - logo) * 0.4})` }}>
        <Img src={staticFile(g.logo)} style={{ width: 420, filter: "drop-shadow(0 10px 24px rgba(0,0,0,0.85))" }} />
      </div>
      {/* Fecha y lugar abajo, centrados */}
      <div style={{ position: "absolute", left: 0, right: 0, top: "66%", transform: `translateY(calc(-50% + ${(1 - fecha) * 50 - pat * 30}px))`,
        display: "flex", flexDirection: "column", alignItems: "center", opacity: fecha }}>
        {s.ante ? <Antetitulo texto={s.ante} p={fecha} tam={28} /> : null}
        <div style={{ position: "relative", width: 440, marginTop: s.ante ? 16 : 0 }}>
          <Img src={staticFile(g.fecha)} style={{ width: "100%", filter: "drop-shadow(0 10px 24px rgba(0,0,0,0.85))" }} />
          <div style={{ position: "absolute", inset: 0, mixBlendMode: "overlay",
            background: `linear-gradient(105deg, transparent ${brillo - 12}%, rgba(255,255,255,0.9) ${brillo}%, transparent ${brillo + 12}%)`,
            WebkitMaskImage: `url(${staticFile(g.fecha)})`, WebkitMaskSize: "100% 100%" }} />
        </div>
        <div style={{ marginTop: 18 }}><Antetitulo texto={s.lugar} p={lugar} tam={28} /></div>
      </div>
      {g.patrocinadores ? (
        <div style={{ position: "absolute", left: 0, right: 0, top: "78%", display: "flex", justifyContent: "center",
          transform: `translateY(calc(-50% + ${(1 - pat) * 30}px))`, opacity: pat, mixBlendMode: "screen" }}>
          <Img src={staticFile(g.patrocinadores)} style={{ width: 940 }} />
        </div>
      ) : null}
      <Grano />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------
// Subtitulos
// ---------------------------------------------------------------------------------------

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
    return { desde: ms(sub.t[0]) - 60, hasta: Math.min(hasta, fin), lineas, y: sub.y ?? h.subtitulos_y };
  });
};

// ---------------------------------------------------------------------------------------
// La pieza
// ---------------------------------------------------------------------------------------

export const TeamLeonCaraACara: React.FC<CaraACaraProps> = (p) => {
  useFuentes();
  const plan = planCaraACara(p);
  const { F, fps } = plan;
  const fx = (n: string) => staticFile(`${p.efectos}/${n}.wav`);

  // Cortes con transicion (entre segmentos y donde una toma lo pide)
  const cortes: [number, Transicion, Dir][] = [];
  plan.segs.forEach((x, i) => {
    if (i === 0) return;
    if (x.s.tipo === "titulo" || x.s.tipo === "cierre") cortes.push([x.desde, "golpe", "der"]);
    else if (x.s.tipo === "habla" && x.s.transicion) cortes.push([x.desde, x.s.transicion, x.s.desde ?? "der"]);
    if ("tomas" in x) x.tomas.forEach((r) => { if (r.x.transicion) cortes.push([r.desde, r.x.transicion, r.x.desde ?? "der"]); });
  });
  const tipoEn = (c: number) => {
    const x = cortes.find((k) => k[0] === c);
    return x ? { tipo: x[1], dir: x[2] } : undefined;
  };

  // Voces: cada habla suena desde su propio archivo, en sincronia con su toma
  const voces = plan.segs.flatMap((x) => {
    if (x.s.tipo !== "habla") return [];
    const h = x.s;
    const base = h.voz ? h.voz_desde_s ?? 0 : 0;
    return [{ archivo: h.voz ?? h.archivo, desde: x.desde, src_in: h.in_s - base, src_out: h.out_s - base, vol: h.voz_volumen ?? 1 }];
  });
  const enVoz = (fr: number) => voces.some((v) => fr >= v.desde - 3 && fr <= v.desde + F(v.src_out - v.src_in) + 3);
  // Tomas del montaje cuyo sonido tiene que oirse: la musica baja mientras duran
  const gritos = plan.segs.flatMap((x) => ("tomas" in x ? x.tomas.filter((r) => r.x.musica_a != null).map((r) => ({ a: r.desde, b: r.desde + r.dur, v: r.x.musica_a as number })) : []));
  const cierre = plan.segs.find((x) => x.s.tipo === "cierre");
  const salto = p.musica.salto_desde_s != null && cierre ? cierre.desde : null;
  const volMusica = (fr: number) => {
    const alto = p.musica.volumen ?? 0.5;
    const bajo = p.musica.volumen_bajo_voz ?? 0.18;
    let n = 0;
    for (let d = -4; d <= 4; d++) n += enVoz(fr + d) ? 1 : 0;
    let v = alto + (bajo - alto) * (n / 9);
    for (const g of gritos) {
      const k = interpolate(fr, [g.a - 4, g.a + 2, g.b - 3, g.b + 3], [0, 1, 1, 0], clamp);
      v = v + (Math.min(v, g.v) - v) * k;
    }
    return v * interpolate(fr, [plan.total - F(1.6), plan.total - 1], [1, 0], clamp);
  };

  const paginas = plan.segs.flatMap((x) => (x.s.tipo === "habla" ? paginasHabla(x.s, x.desde, x.dur, fps) : []));
  let nHabla = 0;

  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      {plan.segs.map((x, i) => {
        const s = x.s;
        if (s.tipo === "montaje" && "tomas" in x) {
          return x.tomas.map((r, k) => (
            <Sequence key={`m${i}-${k}`} from={r.desde} durationInFrames={r.dur}>
              <Plano dur={r.dur} id={`m${i}-${k}`} entra={tipoEn(r.desde)} sale={tipoEn(r.desde + r.dur)}>
                <Toma src={r.x.archivo} in_s={r.x.in_s} velocidad={r.velocidad} zoom={r.x.zoom} origen={r.x.origen}
                  mueve={k % 3 === 0 ? "in" : k % 3 === 1 ? "fijo" : "out"} dur={r.dur} espejo={r.x.espejo} volumen={r.x.volumen ?? 0} />
                <Look />
                <Grano />
              </Plano>
            </Sequence>
          ));
        }
        if (s.tipo === "titulo") {
          return (
            <Sequence key={`s${i}`} from={x.desde} durationInFrames={x.dur}>
              <Plano dur={x.dur} id={`t${i}`} entra={tipoEn(x.desde)} sale={tipoEn(x.desde + x.dur)}>
                <TituloCara s={s} g={p.graficos} />
              </Plano>
            </Sequence>
          );
        }
        if (s.tipo === "cierre") {
          return (
            <Sequence key={`s${i}`} from={x.desde} durationInFrames={x.dur}>
              <Plano dur={x.dur} id={`c${i}`} entra={tipoEn(x.desde)}>
                <CierreCara s={s} g={p.graficos} dur={x.dur} />
              </Plano>
            </Sequence>
          );
        }
        const h = s as Habla;
        const n = nHabla++;
        return (
          <Sequence key={`s${i}`} from={x.desde} durationInFrames={x.dur}>
            <Plano dur={x.dur} id={`h${i}`} entra={tipoEn(x.desde)} sale={tipoEn(x.desde + x.dur)}>
              <PlanoHabla h={h} dur={x.dur} i={n} />
            </Plano>
          </Sequence>
        );
      })}

      <SubtitulosEditorial paginas={paginas} marca="team-leon-centrado" cursivaOro sombra pos={{ y: 62 }} />

      {cortes.map(([c, tipo, dir], i) => (
        <Sequence key={`raf${i}`} from={Math.max(0, c - 5)} durationInFrames={10}>
          <Rafaga tipo={tipo} dir={dir} semilla={`raf${i}`} />
        </Sequence>
      ))}

      {/* ---- sonido ---- */}
      {p.sin_musica ? null : salto == null ? (
        <Audio src={staticFile(p.musica.archivo)} trimBefore={Math.round(p.musica.desde_s * fps)} volume={(fr) => volMusica(fr)} />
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
        <Sequence key={`v${i}`} from={v.desde} durationInFrames={F(v.src_out - v.src_in) + 1}>
          <Audio src={staticFile(v.archivo)} trimBefore={Math.round(v.src_in * fps)} trimAfter={Math.round(v.src_out * fps)}
            volume={(fr) => interpolate(fr, [0, 2, F(v.src_out - v.src_in) - 3, F(v.src_out - v.src_in)], [0, 1, 1, 0], clamp) * v.vol} />
        </Sequence>
      ))}
      {/* Efectos de pelea, bajos (S2) */}
      {cortes.map(([c, tipo], i) => (
        <React.Fragment key={`sfx${i}`}>
          <Sequence from={Math.max(0, c - 8)} durationInFrames={F(0.6)}>
            <Audio src={fx(tipo === "barrido" ? "barrido" : "barrido-corto")} volume={0.26} />
          </Sequence>
          {tipo === "golpe" ? (
            <Sequence from={c} durationInFrames={F(1.4)}>
              <Audio src={fx("impacto")} volume={0.34} />
            </Sequence>
          ) : null}
        </React.Fragment>
      ))}
      {plan.segs.filter((x) => x.s.tipo === "titulo").map((x, i) => (
        <Sequence key={`boom${i}`} from={x.desde + 3} durationInFrames={F(2.5)}>
          <Audio src={fx("boom")} volume={0.4} />
        </Sequence>
      ))}
      {cierre ? (
        <>
          <Sequence from={cierre.desde + 2} durationInFrames={F(3)}>
            <Audio src={fx("campana")} volume={0.32} />
          </Sequence>
          <Sequence from={cierre.desde + 22} durationInFrames={F(0.4)}>
            <Audio src={fx("golpe")} volume={0.34} />
          </Sequence>
        </>
      ) : null}
    </AbsoluteFill>
  );
};
