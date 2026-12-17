import React, { useEffect, useState } from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  cancelRender,
  continueRender,
  delayRender,
  interpolate,
  random,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

/**
 * Motion graphics de Salud Can, video 02 (testimonios intercalados). Cada pieza se renderiza
 * aparte con alfa y entra como overlay. Los tiempos NO viven aqui: los calcula
 * salud-can-video-02/montaje/armar.py desde las palabras de whisper y llegan por props
 * (`dur` y `marcas`, en segundos desde el inicio de la pieza). Cambiar el montaje es volver a
 * correr armar.py y renderizar las piezas con sus props de montaje/motion.json.
 * Render: --props=<archivo.json> --public-dir=../salud-can-video-02
 *
 * Misma linea grafica que SaludCanMotion (video 01): insignias con aro ambar, tarjetas
 * blancas, dibujos de linea de la marca, azul #0068F0, marino #0B3B6B, ambar #F5A20A.
 */

export type PiezaSC2 = "astral" | "credencial" | "diez" | "fichas" | "corazon" | "confianza";
export type SaludCan02Props = {
  pieza: PiezaSC2;
  dur: number;
  marcas: number[];
  nombre?: string;
  sub?: string;
  dibujo?: string;
  titulo?: string;
  items?: string[];
  /** posicion del centro en fraccion del cuadro (diez) */
  x?: number;
  y?: number;
};
export const framesSC2 = (p: SaludCan02Props, fps: number) => Math.max(1, Math.round(p.dur * fps));

const AZUL = "#0068F0";
const MARINO = "#0B3B6B";
const AMBAR = "#F5A20A";
const FUENTE = '"Causten Round", sans-serif';
const ENTRA = Easing.bezier(0.16, 1, 0.3, 1);
const SUAVE = Easing.bezier(0.45, 0, 0.25, 1);
const SOMBRA = "0 18px 44px rgba(6,36,74,0.38)";

const useCausten = () => {
  const [espera] = useState(() => delayRender("Causten Round"));
  useEffect(() => {
    const f = [
      new FontFace("Causten Round", `url(${staticFile("material/fuentes/caustenround-medium.otf")}) format("opentype")`, { weight: "500" }),
      new FontFace("Causten Round", `url(${staticFile("material/fuentes/caustenround-bold.otf")}) format("opentype")`, { weight: "700" }),
    ];
    Promise.all(f.map((x) => x.load()))
      .then(() => { f.forEach((x) => document.fonts.add(x)); continueRender(espera); })
      .catch((e: unknown) => cancelRender(e));
  }, [espera]);
};

type Reloj = { t: number; fps: number; dur: number };
const useReloj = (dur: number): Reloj => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return { t: frame / fps, fps, dur };
};
const rango = (t: number, a: number, b: number, ease = ENTRA) =>
  interpolate(t, [a, b], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
const resorte = (r: Reloj, en: number, damping = 11, stiffness = 140, mass = 0.8) =>
  spring({ frame: Math.round((r.t - en) * r.fps), fps: r.fps, config: { damping, stiffness, mass } });
/** Salida comun: todo se encoge y se va en los ultimos `d` segundos de la pieza. */
const salida = (r: Reloj, d = 0.25) => 1 - rango(r.t, r.dur - d, r.dur - 0.02, SUAVE);

// ---------- formas ----------
const Corazon: React.FC<{ size: number; color: string; style?: React.CSSProperties }> = ({ size, color, style }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" style={style}>
    <path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.6 2.7 4.5 6.6 4.5c2.2 0 3.9 1.3 5.4 3.2 1.5-1.9 3.2-3.2 5.4-3.2 3.9 0 5.7 4.1 4.2 7.3C19.5 16.4 12 21 12 21z" fill={color} />
  </svg>
);
const Estrella: React.FC<{ size: number; color: string; style?: React.CSSProperties }> = ({ size, color, style }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" style={style}>
    <path d="M12 0c.6 6.2 5.8 11.4 12 12-6.2.6-11.4 5.8-12 12-.6-6.2-5.8-11.4-12-12C6.2 11.4 11.4 6.2 12 0z" fill={color} />
  </svg>
);
const Huella: React.FC<{ size: number; color: string }> = ({ size, color }) => (
  <svg width={size} height={size} viewBox="0 0 100 100">
    <ellipse cx="50" cy="66" rx="22" ry="19" fill={color} />
    <ellipse cx="24" cy="44" rx="9.5" ry="12.5" transform="rotate(-18 24 44)" fill={color} />
    <ellipse cx="40" cy="28" rx="9.5" ry="13" transform="rotate(-6 40 28)" fill={color} />
    <ellipse cx="60" cy="28" rx="9.5" ry="13" transform="rotate(6 60 28)" fill={color} />
    <ellipse cx="76" cy="44" rx="9.5" ry="12.5" transform="rotate(18 76 44)" fill={color} />
  </svg>
);
const Dibujo: React.FC<{ f: string; w: number; blanco?: boolean }> = ({ f, w, blanco }) => (
  <Img src={staticFile(`material/capas/dibujos/${f}.png`)}
    style={{ width: w, height: w, objectFit: "contain", filter: blanco ? "brightness(0) invert(1)" : undefined }} />
);

/** Insignia redonda: disco con resorte, aro ambar que se dibuja y lo que vaya adentro. */
const Insignia: React.FC<{ r: Reloj; en: number; x: number; y: number; d: number; fondo?: string; children: React.ReactNode; escala?: number }> = ({
  r, en, x, y, d, fondo = "#FFFFFF", children, escala = 1,
}) => {
  const e = resorte(r, en, 10, 150, 0.7);
  const aro = rango(r.t, en + 0.05, en + 0.55);
  const flota = Math.sin((r.t - en) * 2.4) * 5;
  const R = d / 2 + 9;
  const largo = 2 * Math.PI * R;
  return (
    <div style={{ position: "absolute", left: x - d / 2, top: y - d / 2 + flota, width: d, height: d, transform: `scale(${e * escala})`, opacity: r.t >= en ? 1 : 0 }}>
      <div style={{ position: "absolute", inset: 0, borderRadius: "50%", background: fondo, boxShadow: SOMBRA, overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center" }}>
        {children}
      </div>
      <svg width={d + 30} height={d + 30} style={{ position: "absolute", left: -15, top: -15, transform: "rotate(-90deg)" }}>
        <circle cx={(d + 30) / 2} cy={(d + 30) / 2} r={R} fill="none" stroke={AMBAR} strokeWidth={7} strokeLinecap="round"
          strokeDasharray={largo} strokeDashoffset={largo * (1 - aro)} />
      </svg>
    </div>
  );
};

/** Corazones chicos que suben desde un punto. */
const Corazones: React.FC<{ r: Reloj; en: number; x: number; y: number; n: number; semilla: string }> = ({ r, en, x, y, n, semilla }) => (
  <>
    {Array.from({ length: n }, (_, i) => {
      const e0 = en + i * 0.16;
      const dt = r.t - e0;
      if (dt < 0) return null;
      const px = x + (random(`${semilla}x${i}`) - 0.5) * 260 + Math.sin(dt * 3 + i) * 18;
      const py = y - 40 - dt * (190 + random(`${semilla}v${i}`) * 90);
      const tam = 30 + random(`${semilla}t${i}`) * 28;
      return (
        <Corazon key={i} size={tam} color={i % 2 ? AMBAR : "#FFFFFF"}
          style={{ position: "absolute", left: px - tam / 2, top: py, transform: `scale(${resorte(r, e0, 9, 170, 0.6)})`, opacity: 1 - rango(dt, 0.9, 1.5), filter: "drop-shadow(0 4px 8px rgba(6,36,74,0.35))" }} />
      );
    })}
  </>
);

// ---------- piezas ----------

/** Gancho del tatuaje: «mis tres perritos» = tres huellas; «plano astral» = suben y se vuelven estrellas. */
const Astral: React.FC<SaludCan02Props> = ({ dur, marcas }) => {
  const r = useReloj(dur);
  const { width, height } = useVideoConfig();
  const [tres, , plano, astral] = marcas;
  const fuera = salida(r, 0.35);
  const sube = rango(r.t, plano, dur, Easing.bezier(0.5, 0, 0.6, 1));
  const POS: [number, number][] = [[0.26, 0.2], [0.5, 0.15], [0.74, 0.2]];
  return (
    <AbsoluteFill style={{ opacity: fuera }}>
      {POS.map(([px, py], i) => {
        const en = tres + i * 0.17;
        const vuelve = rango(r.t, astral - 0.1 + i * 0.08, astral + 0.35 + i * 0.08, SUAVE); // huella -> estrella
        const x = width * px;
        const y = height * py - sube * (170 + i * 40);
        return (
          <React.Fragment key={i}>
            <div style={{ opacity: 1 - vuelve }}>
              <Insignia r={r} en={en} x={x} y={y} d={150} escala={1 - vuelve * 0.5}>
                <Huella size={92} color={AZUL} />
              </Insignia>
            </div>
            <Estrella size={110} color={i === 1 ? AMBAR : "#FFFFFF"}
              style={{
                position: "absolute", left: x - 55, top: y - 55,
                transform: `scale(${vuelve * (0.85 + 0.15 * Math.sin(r.t * 7 + i))}) rotate(${vuelve * 90}deg)`,
                filter: "drop-shadow(0 0 18px rgba(255,255,255,0.85))",
              }} />
          </React.Fragment>
        );
      })}
      {/* polvo de estrellas que sube desde el brazo en «plano astral» */}
      {Array.from({ length: 16 }, (_, i) => {
        const en = plano + random(`ae${i}`) * 0.9;
        const dt = r.t - en;
        if (dt < 0) return null;
        const x = width * (0.2 + random(`ax${i}`) * 0.6) + Math.sin(dt * 2 + i) * 20;
        const y = height * (0.5 - random(`ay${i}`) * 0.12) - dt * (260 + random(`av${i}`) * 200);
        const tam = 18 + random(`at${i}`) * 26;
        const brillo = 0.55 + 0.45 * Math.sin(dt * 9 + i);
        return (
          <Estrella key={i} size={tam} color={i % 3 ? "#FFFFFF" : AMBAR}
            style={{ position: "absolute", left: x, top: y, opacity: Math.min(1, dt * 4) * brillo, filter: "drop-shadow(0 0 10px rgba(255,255,255,0.9))" }} />
        );
      })}
    </AbsoluteFill>
  );
};

/** Credencial: tarjeta blanca con el dibujo de la marca, el nombre y con quien viene. */
const Credencial: React.FC<SaludCan02Props> = ({ dur, marcas, nombre = "", sub = "", dibujo = "21" }) => {
  useCausten();
  const r = useReloj(dur);
  const { width, height } = useVideoConfig();
  const fuera = salida(r);
  const e = resorte(r, marcas[0], 13, 150, 0.8);
  const enNombre = marcas[1] ?? marcas[0] + 0.3;
  const enSub = marcas[2] ?? enNombre + 0.45;
  const n = rango(r.t, enNombre - 0.1, enNombre + 0.35);
  const s = rango(r.t, enSub - 0.1, enSub + 0.35);
  const raya = rango(r.t, enSub, enSub + 0.5);
  const W = 700, H = 210, Y = height * 0.6;
  return (
    <AbsoluteFill style={{ opacity: Math.min(1, e * 2) * fuera }}>
      <div style={{
        position: "absolute", left: (width - W) / 2, top: Y - H / 2, width: W, height: H, borderRadius: 105,
        background: "#FFFFFF", boxShadow: SOMBRA, transform: `translateY(${(1 - e) * 120}px) scale(${0.88 + e * 0.12})`,
        display: "flex", alignItems: "center", fontFamily: FUENTE, overflow: "hidden",
      }}>
        <div style={{ width: H - 30, height: H - 30, margin: 15, borderRadius: "50%", background: AZUL, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Dibujo f={dibujo} w={128} blanco />
        </div>
        <div style={{ paddingLeft: 22 }}>
          <div style={{ fontWeight: 700, fontSize: 58, color: MARINO, lineHeight: 1.05, opacity: n, transform: `translateX(${(1 - n) * 30}px)`, whiteSpace: "nowrap" }}>{nombre}</div>
          <div style={{ fontWeight: 500, fontSize: 42, color: AZUL, marginTop: 6, opacity: s, transform: `translateX(${(1 - s) * 30}px)`, whiteSpace: "nowrap" }}>{sub}</div>
          <div style={{ height: 7, width: 150 * raya, background: AMBAR, borderRadius: 4, marginTop: 10 }} />
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** «más de 10 años»: el numero rueda de 0 a 10 adentro de una insignia y salen chispas. */
const Diez: React.FC<SaludCan02Props> = ({ dur, marcas, x = 0.5, y = 0.47 }) => {
  useCausten();
  const r = useReloj(dur);
  const { width, height } = useVideoConfig();
  const [en, diez, anios] = marcas;
  const fuera = salida(r, 0.22);
  const cuenta = Math.round(interpolate(r.t, [en + 0.15, diez + 0.1], [0, 10], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.bezier(0.3, 0, 0.2, 1) }));
  const golpe = resorte(r, diez + 0.1, 7, 220, 0.5);
  const a = rango(r.t, anios - 0.12, anios + 0.25);
  const X = width * x, Y = height * y, D = 270;
  return (
    <AbsoluteFill style={{ opacity: fuera, transform: `scale(${0.9 + fuera * 0.1})`, transformOrigin: `${X}px ${Y}px` }}>
      <Insignia r={r} en={en} x={X} y={Y} d={D}>
        <div style={{ fontFamily: FUENTE, textAlign: "center", color: MARINO, marginTop: -6 }}>
          <div style={{ fontWeight: 700, fontSize: 112, color: AZUL, lineHeight: 1, transform: `scale(${r.t > diez ? 1 + (1 - golpe) * 0.25 : 1})` }}>
            <span style={{ fontSize: 70, verticalAlign: "top", color: AMBAR }}>+</span>{cuenta}
          </div>
          <div style={{ fontWeight: 500, fontSize: 46, opacity: a, transform: `translateY(${(1 - a) * 14}px)` }}>años</div>
        </div>
      </Insignia>
      {Array.from({ length: 10 }, (_, i) => {
        const dt = r.t - (diez + 0.1);
        if (dt < 0) return null;
        const ang = (i / 10) * Math.PI * 2 + 0.3;
        const dist = D / 2 + 30 + rango(dt, 0, 0.6) * 110;
        const tam = 26 + (i % 3) * 8;
        return (
          <Estrella key={i} size={tam} color={i % 2 ? AMBAR : "#FFFFFF"}
            style={{ position: "absolute", left: X + Math.cos(ang) * dist - tam / 2, top: Y + Math.sin(ang) * dist - tam / 2, opacity: 1 - rango(dt, 0.35, 0.75), filter: "drop-shadow(0 2px 6px rgba(6,36,74,0.4))" }} />
        );
      })}
    </AbsoluteFill>
  );
};

/** Fichas de diagnostico: un rotulo opcional y una pastilla por cada cosa que se nombra. */
const Fichas: React.FC<SaludCan02Props> = ({ dur, marcas, titulo, items = [] }) => {
  useCausten();
  const r = useReloj(dur);
  const { width, height } = useVideoConfig();
  const fuera = salida(r);
  const enItems = titulo ? marcas.slice(1) : marcas;
  const Y0 = height * (titulo ? 0.47 : 0.5);
  const tt = titulo ? rango(r.t, marcas[0], marcas[0] + 0.4) : 0;
  const raya = titulo ? rango(r.t, marcas[0] + 0.1, marcas[0] + 0.6) : 0;
  return (
    <AbsoluteFill style={{ opacity: fuera, fontFamily: FUENTE }}>
      {titulo && (
        <div style={{ position: "absolute", top: Y0 - 120, width, display: "flex", alignItems: "center", justifyContent: "center", gap: 22, opacity: tt, transform: `translateY(${(1 - tt) * 20}px)` }}>
          <div style={{ height: 5, width: 70 * raya, background: AMBAR, borderRadius: 3 }} />
          <div style={{ color: "#FFFFFF", fontWeight: 700, fontSize: 44, letterSpacing: 6, textTransform: "uppercase", textShadow: "0 3px 12px rgba(6,36,74,0.7)" }}>{titulo}</div>
          <div style={{ height: 5, width: 70 * raya, background: AMBAR, borderRadius: 3 }} />
        </div>
      )}
      {items.map((txt, i) => {
        const en = enItems[i] ?? enItems[enItems.length - 1] + 0.4 * i;
        const e = resorte(r, en - 0.08, 12, 170, 0.7);
        const check = rango(r.t, en + 0.15, en + 0.5);
        return (
          <div key={i} style={{ position: "absolute", top: Y0 + i * 150 - 56, width, display: "flex", justifyContent: "center", opacity: Math.min(1, e * 2) }}>
            <div style={{
              display: "flex", alignItems: "center", gap: 22, height: 112, padding: "0 46px 0 14px", borderRadius: 56,
              background: "#FFFFFF", boxShadow: SOMBRA, transform: `translateY(${(1 - e) * 70}px) scale(${0.85 + e * 0.15}) rotate(${(1 - e) * (i % 2 ? 4 : -4)}deg)`,
            }}>
              <div style={{ width: 84, height: 84, borderRadius: "50%", background: AZUL, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <svg width={52} height={52} viewBox="0 0 24 24">
                  <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#FFFFFF" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round"
                    strokeDasharray={22} strokeDashoffset={22 * (1 - check)} />
                </svg>
              </div>
              <div style={{ fontWeight: 700, fontSize: 54, color: MARINO, whiteSpace: "nowrap" }}>{txt}</div>
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

/** «lo dio todo»: un corazon de linea que se dibuja, se llena y suelta corazones. */
const CorazonBruno: React.FC<SaludCan02Props> = ({ dur, marcas }) => {
  const r = useReloj(dur);
  const { width, height } = useVideoConfig();
  const [en, todo] = marcas;
  const fuera = salida(r, 0.3);
  const traza = rango(r.t, en, todo + 0.1, Easing.bezier(0.5, 0, 0.3, 1));
  const lleno = rango(r.t, todo, todo + 0.35);
  const late = 1 + 0.06 * Math.sin(Math.max(0, r.t - todo) * 9) * lleno;
  const X = width * 0.8, Y = height * 0.15, S = 200;
  const D = "M12 21s-7.5-4.6-9.6-9.2C.9 8.6 2.7 4.5 6.6 4.5c2.2 0 3.9 1.3 5.4 3.2 1.5-1.9 3.2-3.2 5.4-3.2 3.9 0 5.7 4.1 4.2 7.3C19.5 16.4 12 21 12 21z";
  return (
    <AbsoluteFill style={{ opacity: fuera }}>
      <Corazones r={r} en={todo + 0.1} x={X} y={Y} n={6} semilla="bruno" />
      <svg width={S} height={S} viewBox="-1 -1 26 26" style={{ position: "absolute", left: X - S / 2, top: Y - S / 2, transform: `scale(${late})`, filter: "drop-shadow(0 6px 14px rgba(6,36,74,0.45))", overflow: "visible" }}>
        <path d={D} fill={AMBAR} fillOpacity={lleno} stroke="#FFFFFF" strokeWidth={1.6} strokeLinejoin="round" pathLength={100}
          strokeDasharray={100} strokeDashoffset={100 * (1 - traza)} />
      </svg>
    </AbsoluteFill>
  );
};

/** «total confianza»: insignia de las manos en corazon de la marca (dibujo 07) arriba a la izquierda. */
const Confianza: React.FC<SaludCan02Props> = ({ dur, marcas }) => {
  const r = useReloj(dur);
  const { width, height } = useVideoConfig();
  const fuera = salida(r);
  const X = width * 0.2, Y = height * 0.16;
  return (
    <AbsoluteFill style={{ opacity: fuera }}>
      <Corazones r={r} en={marcas[1]} x={X} y={Y} n={5} semilla="conf" />
      <Insignia r={r} en={marcas[0]} x={X} y={Y} d={190}>
        <Dibujo f="07" w={125} />
      </Insignia>
    </AbsoluteFill>
  );
};

const PIEZA: Record<PiezaSC2, React.FC<SaludCan02Props>> = {
  astral: Astral, credencial: Credencial, diez: Diez, fichas: Fichas, corazon: CorazonBruno, confianza: Confianza,
};

export const SaludCan02Motion: React.FC<SaludCan02Props> = (p) => {
  const C = PIEZA[p.pieza];
  return (
    <AbsoluteFill>
      <C {...p} />
    </AbsoluteFill>
  );
};
