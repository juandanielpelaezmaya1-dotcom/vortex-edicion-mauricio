import React from "react";
import { AbsoluteFill, Audio, Freeze, Img, OffthreadVideo, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Antetitulo, Chispas, ENTRA, FUEGO, GRADO, Grano, Look, Nombre, clamp, sacudida, useFuentes } from "./TeamLeonFightNight";

/**
 * Recap del Team Leon Fight Night del 12 de diciembre (team-leon-fight-night-recap): tomas al
 * pulso de una musica original de 140 BPM, con rampas de velocidad, camara lenta interpolada,
 * golpes (destello + sacudida) en los impactos, un quiebre en blanco y negro, el logo en el
 * gancho y la tarjeta de cierre (logo, fecha, lugar, patrocinadores).
 *
 * El montaje vive en `team-leon-fight-night-recap/montaje.json` (--props). Las tomas son los
 * proxys 1080x1920 de `proxys.py` (cache/tomas/<id>_<in>_<out>[_l<k>].mp4): el cuadro 0 es `in_s`
 * y una toma `lenta` ya viene estirada (dura (out_s - in_s) / lenta).
 *
 * Render (desde _render/):
 *   node node_modules/@remotion/cli/remotion-cli.js render src/index.ts TeamLeonRecap9x16 \
 *     ../team-leon-fight-night-recap/cache/borrador.mp4 --public-dir=../team-leon-fight-night-recap \
 *     --props=../team-leon-fight-night-recap/montaje.json
 */
export type TomaRecap = {
  id: string;
  in_s: number;
  out_s: number;
  pulsos: number;
  /** `frena`: entra rapido y termina a velocidad `fin`; `acelera`: al reves; `ninguna`: pareja. */
  rampa: "frena" | "acelera" | "ninguna";
  fin: number;
  zoom?: "in" | "out";
  /** Camara lenta interpolada en el proxy (0,35-0,6). */
  lenta?: number;
  /** Destello, sacudida y empujon de zoom al entrar: el impacto. */
  golpe?: boolean;
  bn?: boolean;
  logo?: boolean;
  cierre?: boolean;
  /** Rotulo del protagonista, como en la cartelera: antetitulo, nombre chico y apellido grande. */
  rotulo?: { ante: string; nombre: string; apellido: string };
  nota?: string;
};

export type RecapProps = {
  fps: number;
  bpm: number;
  musica?: string;
  graficos: { logo: string; fecha: string; patrocinadores?: string };
  lugar?: string;
  tomas: TomaRecap[];
};

const num = (x: number) => String(x);
export const proxyRecap = (t: TomaRecap) =>
  `cache/tomas/${t.id}_${num(t.in_s)}_${num(t.out_s)}${t.lenta ? `_l${num(t.lenta)}` : ""}.mp4`;

export const cortesRecap = (p: RecapProps, fps: number) => {
  const r: number[] = [0];
  let pulsos = 0;
  for (const t of p.tomas) {
    pulsos += t.pulsos;
    r.push(Math.round(pulsos * (60 / p.bpm) * fps));
  }
  return r;
};

export const framesRecap = (p: RecapProps, fps: number) => {
  const c = cortesRecap(p, fps);
  return Math.max(1, c[c.length - 1]);
};

/** Perfil de velocidad: v(u) = vB + (vA - vB)·(1-u)² (frena) o ·u² (acelera), con media k. */
const perfil = (t: TomaRecap, durOut: number) => {
  const D = (t.out_s - t.in_s) / (t.lenta ?? 1);
  const k = D / durOut;
  const vB = t.rampa === "ninguna" ? k : Math.min(t.fin, k);
  const vA = vB + 3 * (k - vB);
  const pos = (u: number) => {
    const x = Math.max(0, Math.min(1, u));
    return t.rampa === "frena"
      ? durOut * (vB * x + ((vA - vB) * (1 - Math.pow(1 - x, 3))) / 3)
      : durOut * (vB * x + ((vA - vB) * Math.pow(x, 3)) / 3);
  };
  const vel = (u: number) => (t.rampa === "frena" ? vB + (vA - vB) * Math.pow(1 - u, 2) : t.rampa === "acelera" ? vB + (vA - vB) * u * u : k);
  return { pos, vel, D };
};

const Capa: React.FC<{ src: string; n: number; op: number }> = ({ src, n, op }) => (
  <AbsoluteFill style={{ opacity: op }}>
    <Freeze frame={n}>
      <OffthreadVideo src={src} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
    </Freeze>
  </AbsoluteFill>
);

const Toma: React.FC<{ t: TomaRecap; f: number; dur: number; fps: number; i: number }> = ({ t, f, dur, fps, i }) => {
  const durOut = dur / fps;
  const { pos, vel, D } = perfil(t, durOut);
  const u = f / dur;
  const ult = Math.floor(D * fps) - 1;
  const v = vel(u);
  const src = staticFile(proxyRecap(t));
  // Obturador de 180°: a mas velocidad, mas cuadros mezclados (desenfoque de movimiento).
  const s0 = pos(u) * fps;
  const s1 = pos(u + 0.5 / dur) * fps;
  const n = Math.max(1, Math.min(6, Math.round(v * 0.9)));
  const capas: { n: number; op: number }[] = [];
  if (n === 1) {
    const a = Math.min(ult, Math.floor(s0));
    const fr = s0 - Math.floor(s0);
    capas.push({ n: a, op: 1 });
    if (fr > 0.15 && a + 1 <= ult) capas.push({ n: a + 1, op: fr });
  } else {
    for (let k = 0; k < n; k++) {
      const s = s0 + ((s1 - s0) * k) / (n - 1);
      capas.push({ n: Math.min(ult, Math.round(s)), op: 1 / (k + 1) });
    }
  }
  const z = t.zoom === "out" ? interpolate(u, [0, 1], [1.1, 1.03]) : interpolate(u, [0, 1], [1.03, 1.1]);
  const empujon = t.golpe ? interpolate(f, [0, 5], [0.09, 0], clamp) : 0;
  const sac = t.golpe ? sacudida(f, `g${i}`, 26, 7) : { x: 0, y: 0, r: 0 };
  const filtro = t.bn ? "grayscale(1) contrast(1.3) brightness(0.95)" : GRADO;
  return (
    <AbsoluteFill style={{ transform: `translate(${sac.x}px, ${sac.y}px) rotate(${sac.r}deg) scale(${z + empujon})`, filter: filtro }}>
      {capas.map((c, k) => (
        <Capa key={k} src={src} n={c.n} op={c.op} />
      ))}
    </AbsoluteFill>
  );
};

/** El impacto: destello blanco corto (M4: ~0,55) y un borde naranja que se apaga. */
const Destello: React.FC<{ f: number }> = ({ f }) => {
  const b = interpolate(f, [0, 1, 4], [0.55, 0.35, 0], clamp);
  const n = interpolate(f, [0, 6], [0.6, 0], clamp);
  if (b <= 0 && n <= 0) return null;
  return (
    <>
      <AbsoluteFill style={{ backgroundColor: "#fff", opacity: b, mixBlendMode: "screen" }} />
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 70% 60% at 50% 50%, transparent 40%, ${FUEGO} 120%)`, opacity: n, mixBlendMode: "screen" }} />
    </>
  );
};

const LogoGancho: React.FC<{ f: number; dur: number; logo: string }> = ({ f, dur, logo }) => {
  const a = interpolate(f, [1, 7], [0, 1], { ...clamp, easing: ENTRA });
  const sale = interpolate(f, [dur - 4, dur], [1, 0], clamp);
  const sac = sacudida(f - 1, "logoG", 22, 10);
  const brillo = interpolate(f, [6, 26], [-30, 130], clamp);
  return (
    <AbsoluteFill style={{ opacity: sale }}>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 70% 45% at 50% 42%, rgba(0,0,0,0.35) 0%, rgba(0,0,0,0.75) 100%)", opacity: a }} />
      <Chispas semilla="logoG" n={30} />
      <div style={{ position: "absolute", left: 0, right: 0, top: "42%", display: "flex", justifyContent: "center",
        transform: `translate(${sac.x}px, calc(-50% + ${sac.y}px)) scale(${1 + (1 - a) * 0.5})`, opacity: a }}>
        <div style={{ position: "relative", width: 860 }}>
          <Img src={staticFile(logo)} style={{ width: "100%", filter: "drop-shadow(0 14px 30px rgba(0,0,0,0.9))" }} />
          <div style={{ position: "absolute", inset: 0, mixBlendMode: "overlay",
            background: `linear-gradient(105deg, transparent ${brillo - 12}%, rgba(255,255,255,0.9) ${brillo}%, transparent ${brillo + 12}%)`,
            WebkitMaskImage: `url(${staticFile(logo)})`, WebkitMaskSize: "100% 100%" }} />
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Tarjeta: React.FC<{ f: number; g: RecapProps["graficos"]; lugar?: string; fps: number }> = ({ f, g, lugar, fps }) => {
  const logo = interpolate(f, [2, 10], [0, 1], { ...clamp, easing: ENTRA });
  const fecha = interpolate(f, [14, 22], [0, 1], { ...clamp, easing: ENTRA });
  const lug = interpolate(f, [24, 34], [0, 1], clamp);
  const pat = g.patrocinadores ? interpolate(f, [Math.round(2.4 * fps), Math.round(2.4 * fps) + 10], [0, 1], { ...clamp, easing: ENTRA }) : 0;
  const brillo = interpolate(f, [14, 44], [-40, 140], clamp);
  const sac = sacudida(f - 1, "cierreR", 18, 10);
  return (
    <AbsoluteFill style={{ transform: `translate(${sac.x}px, ${sac.y}px)` }}>
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(10,6,5,0.78) 0%, transparent 28%, transparent 50%, rgba(10,6,5,0.82) 74%, rgba(10,6,5,0.94) 100%)", opacity: logo }} />
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 80% 22% at 50% 100%, ${FUEGO}88 0%, transparent 70%)`, mixBlendMode: "screen", opacity: logo }} />
      <Chispas semilla="cierreR" n={24} />
      <div style={{ position: "absolute", left: 0, right: 0, top: "14%", display: "flex", justifyContent: "center", opacity: logo,
        transform: `translateY(-50%) scale(${1 + (1 - logo) * 0.4})` }}>
        <Img src={staticFile(g.logo)} style={{ width: 460, filter: "drop-shadow(0 10px 24px rgba(0,0,0,0.85))" }} />
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: "64%", transform: `translateY(calc(-50% + ${(1 - fecha) * 50 - pat * 30}px))`,
        display: "flex", flexDirection: "column", alignItems: "center", opacity: fecha }}>
        <div style={{ position: "relative", width: 440 }}>
          <Img src={staticFile(g.fecha)} style={{ width: "100%", filter: "drop-shadow(0 10px 24px rgba(0,0,0,0.85))" }} />
          <div style={{ position: "absolute", inset: 0, mixBlendMode: "overlay",
            background: `linear-gradient(105deg, transparent ${brillo - 12}%, rgba(255,255,255,0.9) ${brillo}%, transparent ${brillo + 12}%)`,
            WebkitMaskImage: `url(${staticFile(g.fecha)})`, WebkitMaskSize: "100% 100%" }} />
        </div>
        {lugar ? <div style={{ marginTop: 18 }}><Antetitulo texto={lugar} p={lug} tam={28} /></div> : null}
      </div>
      {g.patrocinadores ? (
        <div style={{ position: "absolute", left: 0, right: 0, top: "77%", display: "flex", justifyContent: "center",
          transform: `translateY(calc(-50% + ${(1 - pat) * 30}px))`, opacity: pat, mixBlendMode: "screen" }}>
          <Img src={staticFile(g.patrocinadores)} style={{ width: 940 }} />
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

export const TeamLeonRecap: React.FC<RecapProps> = (p) => {
  useFuentes();
  const f = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const c = cortesRecap(p, fps);
  let i = 0;
  while (i < p.tomas.length - 1 && f >= c[i + 1]) i++;
  const t = p.tomas[i];
  const fl = f - c[i];
  const dur = c[i + 1] - c[i];
  return (
    <AbsoluteFill style={{ backgroundColor: "black", overflow: "hidden" }}>
      {t ? <Toma t={t} f={fl} dur={dur} fps={fps} i={i} /> : null}
      <Look />
      {t?.golpe ? <Destello f={fl} /> : null}
      {t?.logo ? <LogoGancho f={fl} dur={dur} logo={p.graficos.logo} /> : null}
      {t?.rotulo ? (
        <>
          <AbsoluteFill style={{ background: "linear-gradient(180deg, transparent 50%, rgba(10,6,5,0.75) 80%, rgba(10,6,5,0.85) 100%)" }} />
          <Nombre nombre={t.rotulo.nombre} apellido={t.rotulo.apellido} ante={t.rotulo.ante} f={fl} dur={dur} y={71} tam={170} />
        </>
      ) : null}
      {t?.cierre ? <Tarjeta f={fl} g={p.graficos} lugar={p.lugar} fps={fps} /> : null}
      <Grano />
      {p.musica ? <Audio src={staticFile(p.musica)} volume={(x) => interpolate(x, [durationInFrames - 6, durationInFrames], [1, 0], clamp)} /> : null}
    </AbsoluteFill>
  );
};
