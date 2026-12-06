import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { useFuentes } from "./SubtitulosEditorial";

/**
 * Motion graphics del Video 05 de Accion Juridica (video-05-accion-juridica): tramites notariales
 * antes del 31 de diciembre. Mismo lenguaje que el Video 04 (AJTipsMotion.tsx): tarjeta navy con
 * textura que deriva, antetitulo con raya, texto que se revela por mascara, Montserrat.
 * Diferencia: aqui la tarjeta va ABAJO y angosta (640 px, centro al 68 % del alto), en la zona de
 * los subtitulos, porque en las cinco tomas las cabezas llegan al 16-25 % del alto. Mientras hay
 * tarjeta no hay subtitulo (T1): la tarjeta dice lo que se oye.
 *
 * Cada evento es una composicion transparente `AJ05-<id>` -> material/mg/<id>.webm (VP9 con alfa).
 *  - calendario (6,22 s)  "hacerlo antes del 31 de diciembre puede ahorrarte tiempo y dinero"
 *  - ajustes    (12,38 s) "llegan los ajustes en impuestos, gastos notariales y tarifas legales"
 *  - linea      (25,45 s) "un tramite que no inicia ahora puede retrasarse hasta febrero o marzo de 2027"
 *  - checklist  (32,60 s) "revisamos tu documentacion, te guiamos paso a paso y agilizamos tus tramites notariales"
 *  - atiempo    (43,10 s) "aun estas a tiempo antes del 31 de diciembre"
 * Los tiempos internos salen de subtitulos/captions.json (relativos a en_s).
 */

const AZUL = "#397EBF";
const LILA = "#BBC3E1";
const CIELO = "#7FB6E6";
const MONT = '"Montserrat", sans-serif';

type Id = "calendario" | "ajustes" | "linea" | "checklist" | "atiempo";
type Evento = { id: Id; en_s: number; dur: number; alto: number };

export const EVENTOS_AJ05: Evento[] = [
  { id: "calendario", en_s: 6.22, dur: 4.2, alto: 250 },
  { id: "ajustes", en_s: 12.38, dur: 4.88, alto: 250 },
  { id: "linea", en_s: 25.45, dur: 5.55, alto: 330 },
  { id: "checklist", en_s: 32.6, dur: 5.95, alto: 360 },
  { id: "atiempo", en_s: 43.1, dur: 3.3, alto: 250 },
];

export const framesAJ05 = (id: string, fps: number) =>
  Math.round((EVENTOS_AJ05.find((e) => e.id === id)?.dur ?? 1) * fps);

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const tramo = (t: number, a: number, b: number, ease = Easing.out(Easing.cubic)) =>
  interpolate(t, [a, b], [0, 1], { ...clamp, easing: ease });

const CARD_W = 640;
const CARD_Y = 0.68; // centro, en fraccion del alto

const Tarjeta: React.FC<{ t: number; dur: number; alto: number; children: React.ReactNode }> = ({ t, dur, alto, children }) => {
  const { width: W, height: H } = useVideoConfig();
  const abre = tramo(t, 0, 0.38, Easing.inOut(Easing.cubic));
  const sale = tramo(t, dur - 0.22, dur, Easing.in(Easing.cubic));
  const deriva = t * 38;
  const brillo = interpolate(t, [0.25, 1.05], [-0.4, 1.4], clamp);
  return (
    <div style={{
      position: "absolute", left: (W - CARD_W) / 2, top: H * CARD_Y - alto / 2, width: CARD_W, height: alto,
      clipPath: `inset(${(1 - abre) * 50}% 0 ${(1 - abre) * 50}% 0 round 30px)`,
      opacity: 1 - sale, filter: sale > 0.01 ? `blur(${sale * 14}px)` : undefined,
      transform: `scale(${0.94 + 0.06 * abre - 0.05 * sale}) translateY(${sale * 30}px)`,
    }}>
      <div style={{
        position: "absolute", inset: 0, borderRadius: 30, overflow: "hidden",
        background: "linear-gradient(135deg, rgba(19,25,55,0.92) 0%, rgba(2,45,88,0.88) 100%)",
        boxShadow: "0 18px 40px rgba(0,0,0,0.35)",
      }}>
        <div style={{
          position: "absolute", inset: -60, opacity: 0.08,
          backgroundImage: `repeating-linear-gradient(120deg, ${LILA} 0 1.5px, transparent 1.5px 26px)`,
          transform: `translateX(${deriva % 30}px)`,
        }} />
        <div style={{
          position: "absolute", width: 460, height: 460, borderRadius: "50%", left: 260 + Math.sin(t * 1.7) * 50, top: -230 + Math.cos(t * 1.3) * 20,
          background: "radial-gradient(circle, rgba(57,126,191,0.5), rgba(57,126,191,0) 65%)",
        }} />
        <div style={{
          position: "absolute", top: -40, bottom: -40, width: 140, left: `${brillo * 100}%`,
          background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.14), rgba(255,255,255,0))",
          transform: "skewX(-18deg)",
        }} />
      </div>
      <div style={{ position: "absolute", inset: 0, borderRadius: 30, border: `2px solid rgba(57,126,191,${0.45 + 0.35 * abre})` }} />
      {children}
    </div>
  );
};

const Antetitulo: React.FC<{ texto: string; t: number; desde: number; hasta?: number }> = ({ texto, t, desde, hasta }) => {
  const p = tramo(t, desde, desde + 0.45);
  const q = hasta !== undefined ? tramo(t, hasta, hasta + 0.2) : 0;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, opacity: p * (1 - q), transform: `translateX(${(1 - p) * -24}px)` }}>
      <div style={{ width: 30 * p, height: 3, background: AZUL, borderRadius: 2 }} />
      <div style={{ fontFamily: MONT, fontWeight: 600, fontSize: 22, letterSpacing: 4.5, color: LILA, whiteSpace: "nowrap" }}>{texto}</div>
    </div>
  );
};

const Mascara: React.FC<{ t: number; desde: number; hasta?: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ t, desde, hasta, children, style }) => {
  const p = tramo(t, desde, desde + 0.4, Easing.out(Easing.poly(4)));
  const q = hasta !== undefined ? tramo(t, hasta, hasta + 0.25, Easing.in(Easing.cubic)) : 0;
  if (p <= 0 || q >= 1) return null;
  return (
    <div style={{ overflow: "hidden", ...style }}>
      <div style={{ transform: `translateY(${(1 - p) * 105 - q * 105}%)`, filter: q > 0 ? `blur(${q * 6}px)` : undefined }}>{children}</div>
    </div>
  );
};

const titulo = (size: number, color = "#fff", peso = 800): React.CSSProperties => ({
  fontFamily: MONT, fontWeight: peso, fontSize: size, color, lineHeight: 1.08, whiteSpace: "nowrap", letterSpacing: 0.3,
});

type P = { t: number; frame: number; fps: number; dur: number; alto: number };

// --- calendario: el dia rueda hasta 31 y despues el reloj y la moneda ----------------------------
const Calendario: React.FC<P> = ({ t, frame, fps, dur, alto }) => {
  const dibuja = tramo(t, 0.15, 0.6, Easing.inOut(Easing.cubic));
  const rueda = tramo(t, 0.7, 1.75, Easing.out(Easing.cubic));
  const dia = Math.round(interpolate(rueda, [0, 1], [24, 31]));
  const golpe = spring({ frame: frame - Math.round(1.75 * fps), fps, config: { damping: 8, stiffness: 220, mass: 0.6 } });
  const SWAP = 3.15;
  const iconos = [3.3, 3.95].map((d) => spring({ frame: frame - Math.round(d * fps), fps, config: { damping: 10, stiffness: 200, mass: 0.6 } }));
  const cal = 1 - tramo(t, SWAP - 0.1, SWAP + 0.25);
  return (
    <Tarjeta t={t} dur={dur} alto={alto}>
      <div style={{ position: "absolute", left: 36, top: (alto - 150) / 2, width: 140, height: 150 }}>
        {/* hoja de calendario */}
        <div style={{ position: "absolute", inset: 0, opacity: cal, transform: `scale(${(0.85 + 0.15 * dibuja) * (1 + 0.08 * golpe * (1 - golpe))})` }}>
          <div style={{ position: "absolute", left: 0, right: 0, top: 14, bottom: 0, borderRadius: 16, background: "#fff", opacity: dibuja, overflow: "hidden" }}>
            <div style={{ height: 40, background: AZUL, display: "flex", alignItems: "center", justifyContent: "center", ...titulo(22), letterSpacing: 4 }}>DIC</div>
            <div style={{ ...titulo(66, "#131937"), textAlign: "center", marginTop: 4, fontVariantNumeric: "tabular-nums",
              transform: `translateY(${(1 - ((rueda * 7) % 1)) * 0}px)` }}>{dia}</div>
          </div>
          {[34, 94].map((x) => <div key={x} style={{ position: "absolute", left: x, top: 2, width: 12, height: 26, borderRadius: 6, background: LILA, opacity: dibuja }} />)}
        </div>
        {/* reloj y moneda: tiempo y dinero */}
        <svg width={140} height={150} viewBox="0 0 140 150" style={{ position: "absolute", inset: 0, overflow: "visible" }}>
          <g transform={`translate(42 60) scale(${iconos[0]})`} fill="none" stroke="#fff" strokeWidth={5} strokeLinecap="round">
            <circle r={34} stroke={CIELO} />
            <line x1={0} y1={0} x2={0} y2={-20} transform={`rotate(${t * 240})`} />
            <line x1={0} y1={0} x2={14} y2={0} transform={`rotate(${t * 20})`} />
          </g>
          <g transform={`translate(98 104) scale(${iconos[1]})`}>
            <circle r={30} fill={AZUL} stroke={LILA} strokeWidth={4} />
            <text x={0} y={12} textAnchor="middle" style={{ ...titulo(34), fill: "#fff" } as React.CSSProperties}>$</text>
          </g>
        </svg>
      </div>
      <div style={{ position: "absolute", left: 206, right: 24, top: 0, bottom: 0, display: "flex", flexDirection: "column", justifyContent: "center", gap: 6 }}>
        <div style={{ position: "relative", height: 30 }}>
          <div style={{ position: "absolute", inset: 0 }}><Antetitulo texto="ANTES DEL" t={t} desde={0.45} hasta={SWAP - 0.2} /></div>
          {t > SWAP - 0.05 && <div style={{ position: "absolute", inset: 0 }}><Antetitulo texto="PUEDE AHORRARTE" t={t} desde={SWAP} /></div>}
        </div>
        <div style={{ position: "relative", height: 128 }}>
          <Mascara t={t} desde={0.75} hasta={SWAP - 0.15} style={{ position: "absolute", left: 0, top: 0 }}><div style={titulo(54)}>31 DE</div></Mascara>
          <Mascara t={t} desde={1.0} hasta={SWAP - 0.1} style={{ position: "absolute", left: 0, top: 60 }}><div style={titulo(54, CIELO)}>DICIEMBRE</div></Mascara>
          <Mascara t={t} desde={3.3} style={{ position: "absolute", left: 0, top: 0 }}><div style={titulo(54)}>TIEMPO</div></Mascara>
          <Mascara t={t} desde={3.9} style={{ position: "absolute", left: 0, top: 60 }}><div style={titulo(54, CIELO)}>Y DINERO</div></Mascara>
        </div>
      </div>
    </Tarjeta>
  );
};

// --- ajustes: tres barras que suben, una por cada cosa que sube de precio -------------------------
const AJUSTES = [
  { texto: "IMPUESTOS", t: 1.75 },
  { texto: "GASTOS NOTARIALES", t: 2.5 },
  { texto: "TARIFAS LEGALES", t: 3.62 },
];
const Ajustes: React.FC<P> = ({ t, frame, fps, dur, alto }) => {
  const eje = tramo(t, 0.15, 0.6, Easing.inOut(Easing.cubic));
  const barras = AJUSTES.map((a) => spring({ frame: frame - Math.round(a.t * fps), fps, config: { damping: 12, stiffness: 150, mass: 0.8 } }));
  const flecha = tramo(t, 3.9, 4.4, Easing.out(Easing.back(1.6)));
  const actual = AJUSTES.reduce((k, a, i) => (t >= a.t ? i : k), -1);
  return (
    <Tarjeta t={t} dur={dur} alto={alto}>
      <svg width={150} height={150} viewBox="0 0 150 150" style={{ position: "absolute", left: 30, top: (alto - 150) / 2, overflow: "visible" }}>
        <path d="M14 18 V132 H140" fill="none" stroke={LILA} strokeWidth={4} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - eje} />
        {barras.map((b, i) => {
          const h = (40 + 30 * i) * b;
          return <rect key={i} x={32 + i * 36} y={128 - h} width={26} height={h} rx={5} fill={i === actual ? CIELO : AZUL} />;
        })}
        <g opacity={flecha} transform={`translate(${30 + 90 * flecha} ${110 - 90 * flecha})`}>
          <path d="M-26 26 L0 0 M0 0 H-16 M0 0 V16" stroke="#fff" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </g>
      </svg>
      <div style={{ position: "absolute", left: 206, right: 20, top: 0, bottom: 0, display: "flex", flexDirection: "column", justifyContent: "center", gap: 10 }}>
        <Antetitulo texto="AJUSTES EN" t={t} desde={0.3} />
        <div style={{ position: "relative", height: 104 }}>
          {AJUSTES.map((a, i) => {
            const sig = AJUSTES[i + 1]?.t;
            const [l1, l2] = a.texto.includes(" ") ? a.texto.split(" ") : [a.texto, ""];
            return (
              <React.Fragment key={a.texto}>
                <Mascara t={t} desde={a.t - 0.05} hasta={sig !== undefined ? sig - 0.25 : undefined} style={{ position: "absolute", left: 0, top: 0 }}>
                  <div style={titulo(l2 ? 44 : 50)}>{l1}</div>
                </Mascara>
                {l2 && (
                  <Mascara t={t} desde={a.t + 0.08} hasta={sig !== undefined ? sig - 0.22 : undefined} style={{ position: "absolute", left: 0, top: 50 }}>
                    <div style={titulo(44, CIELO)}>{l2}</div>
                  </Mascara>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>
    </Tarjeta>
  );
};

// --- linea: DIC ENE FEB MAR, el punto del tramite se arrastra hasta febrero o marzo --------------
const MESES = ["DIC", "ENE", "FEB", "MAR"];
const Linea: React.FC<P> = ({ t, frame, fps, dur, alto }) => {
  const X0 = 60, X1 = CARD_W - 60, Y = 160;
  const paso = (X1 - X0) / 3;
  const dibuja = tramo(t, 0.35, 1.2, Easing.inOut(Easing.cubic));
  const nodos = MESES.map((_, i) => spring({ frame: frame - Math.round((0.45 + i * 0.2) * fps), fps, config: { damping: 11, stiffness: 200, mass: 0.6 } }));
  // el punto: aparece en DIC ("ahora"), se arrastra lento ("retrasarse") hasta FEB y luego MAR
  const aparece = spring({ frame: frame - Math.round(1.2 * fps), fps, config: { damping: 9, stiffness: 220, mass: 0.6 } });
  const pos = interpolate(t, [1.85, 3.3, 3.95, 4.3], [0, 2, 2, 3], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const px = X0 + paso * pos;
  const tarde = tramo(t, 3.3, 3.7);
  const anio = tramo(t, 4.45, 4.85, Easing.out(Easing.back(1.8)));
  return (
    <Tarjeta t={t} dur={dur} alto={alto}>
      <div style={{ position: "absolute", left: 40, top: 34 }}><Antetitulo texto="SI NO INICIA AHORA" t={t} desde={0.1} /></div>
      <svg width={CARD_W} height={alto} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        <line x1={X0} y1={Y} x2={X0 + (X1 - X0) * dibuja} y2={Y} stroke="rgba(187,195,225,0.35)" strokeWidth={6} strokeLinecap="round" />
        {/* estela: lo que se atrasa */}
        <line x1={X0} y1={Y} x2={px} y2={Y} stroke={CIELO} strokeWidth={6} strokeLinecap="round" opacity={aparece} />
        {MESES.map((m, i) => {
          const x = X0 + paso * i;
          const pasado = pos >= i - 0.05 && aparece > 0.5;
          const rojo = i >= 2 ? tarde : 0;
          return (
            <g key={m} transform={`translate(${x} ${Y}) scale(${nodos[i]})`}>
              <circle r={13} fill={pasado ? CIELO : "#131937"} stroke={LILA} strokeWidth={3} />
              <text y={-30} textAnchor="middle" style={{ fontFamily: MONT, fontWeight: 700, fontSize: 26, letterSpacing: 2, fill: rojo > 0.5 ? "#fff" : LILA } as React.CSSProperties}>{m}</text>
            </g>
          );
        })}
        <g transform={`translate(${px} ${Y}) scale(${aparece})`}>
          <circle r={26} fill="rgba(127,182,230,0.25)" transform={`scale(${1 + 0.25 * Math.sin(t * 8)})`} />
          <circle r={17} fill="#fff" />
          <path d="M-6 -7 h12 M-6 0 h12 M-6 7 h8" stroke="#131937" strokeWidth={3} strokeLinecap="round" />
        </g>
      </svg>
      <div style={{ position: "absolute", left: 40, right: 30, top: 205 }}>
        <Mascara t={t} desde={1.8}><div style={titulo(34, "#fff", 600)}>puede retrasarse hasta</div></Mascara>
      </div>
      <div style={{ position: "absolute", left: 40, right: 30, top: 252, display: "flex", alignItems: "center", gap: 14 }}>
        <Mascara t={t} desde={3.2}><div style={titulo(34, CIELO, 700)}>febrero o marzo</div></Mascara>
        <div style={{ opacity: anio, transform: `scale(${0.6 + 0.4 * anio})`, padding: "2px 14px", borderRadius: 12, background: AZUL, ...titulo(32) }}>2027</div>
      </div>
    </Tarjeta>
  );
};

// --- checklist: tres pasos que se marcan cuando se dicen ------------------------------------------
const PASOS = [
  { texto: "Revisamos tu documentación", entra: 0.05, marca: 1.25 },
  { texto: "Te guiamos paso a paso", entra: 1.82, marca: 2.95 },
  { texto: "Agilizamos tus trámites notariales", entra: 3.52, marca: 5.25 },
];
const Checklist: React.FC<P> = ({ t, frame, fps, dur, alto }) => (
  <Tarjeta t={t} dur={dur} alto={alto}>
    <div style={{ position: "absolute", left: 40, right: 30, top: 34, display: "flex", flexDirection: "column", gap: 20 }}>
      <Antetitulo texto="ACCIÓN JURÍDICA" t={t} desde={0.05} />
      {PASOS.map((p, i) => {
        const e = tramo(t, p.entra, p.entra + 0.4);
        const m = tramo(t, p.marca, p.marca + 0.3, Easing.out(Easing.cubic));
        const pop = spring({ frame: frame - Math.round(p.marca * fps), fps, config: { damping: 8, stiffness: 240, mass: 0.5 } });
        const activo = t >= p.entra && (PASOS[i + 1] ? t < PASOS[i + 1].entra : true);
        return (
          <div key={p.texto} style={{ display: "flex", alignItems: "center", gap: 18, opacity: e, transform: `translateX(${(1 - e) * 30}px)` }}>
            <svg width={50} height={50} viewBox="-25 -25 50 50" style={{ flex: "0 0 50px", overflow: "visible" }}>
              <circle r={21} fill={m > 0 ? `rgba(57,126,191,${m})` : "none"} stroke={m > 0 ? CIELO : LILA} strokeWidth={3}
                transform={`scale(${1 + 0.18 * pop * (1 - pop)})`} />
              <path d="M-9 1 L-2 8 L10 -7" fill="none" stroke="#fff" strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round"
                pathLength={1} strokeDasharray={1} strokeDashoffset={1 - m} />
            </svg>
            <div style={{ fontFamily: MONT, fontWeight: activo ? 700 : 600, fontSize: 30, lineHeight: 1.15, color: activo ? "#fff" : LILA, maxWidth: 470 }}>{p.texto}</div>
          </div>
        );
      })}
    </div>
  </Tarjeta>
);

// --- a tiempo: reloj de arena que gira y deja caer la arena ---------------------------------------
const ATiempo: React.FC<P> = ({ t, frame, fps, dur, alto }) => {
  const gira = spring({ frame: frame - Math.round(0.15 * fps), fps, config: { damping: 14, stiffness: 90, mass: 1 } });
  const arena = tramo(t, 0.6, dur, Easing.linear);
  return (
    <Tarjeta t={t} dur={dur} alto={alto}>
      <svg width={120} height={160} viewBox="-60 -80 120 160" style={{ position: "absolute", left: 50, top: (alto - 160) / 2, overflow: "visible" }}>
        <g transform={`rotate(${180 * gira})`}>
          <path d="M-36 -66 H36 M-36 66 H36" stroke={LILA} strokeWidth={6} strokeLinecap="round" />
          <path d="M-28 -62 C-28 -20 -6 -12 -6 0 C-6 12 -28 20 -28 62 H28 C28 20 6 12 6 0 C6 -12 28 -20 28 -62 Z" fill="rgba(57,126,191,0.18)" stroke="#fff" strokeWidth={4} strokeLinejoin="round" />
        </g>
        {/* arena: arriba baja, abajo sube (despues de girar) */}
        <g opacity={gira > 0.95 ? 1 : 0}>
          <clipPath id="arriba"><path d="M-24 -58 C-24 -20 -5 -12 -5 0 H5 C5 -12 24 -20 24 -58 Z" /></clipPath>
          <clipPath id="abajo"><path d="M-24 58 C-24 20 -5 12 -5 0 H5 C5 12 24 20 24 58 Z" /></clipPath>
          <rect x={-30} y={-58 + 50 * arena} width={60} height={60} fill={CIELO} clipPath="url(#arriba)" />
          <rect x={-30} y={58 - 46 * arena} width={60} height={60} fill={CIELO} clipPath="url(#abajo)" />
          <line x1={0} y1={0} x2={0} y2={56} stroke={CIELO} strokeWidth={3} strokeDasharray="4 6" strokeDashoffset={-t * 60} opacity={arena < 0.98 ? 1 : 0} />
        </g>
      </svg>
      <div style={{ position: "absolute", left: 200, right: 20, top: 0, bottom: 0, display: "flex", flexDirection: "column", justifyContent: "center", gap: 6 }}>
        <Antetitulo texto="AÚN ESTÁS" t={t} desde={0.15} />
        <Mascara t={t} desde={0.5}><div style={titulo(56)}>A TIEMPO</div></Mascara>
        <Mascara t={t} desde={1.45}><div style={titulo(29, CIELO, 600)}>antes del 31 de diciembre</div></Mascara>
      </div>
    </Tarjeta>
  );
};

const COMPONENTES: Record<Id, React.FC<P>> = { calendario: Calendario, ajustes: Ajustes, linea: Linea, checklist: Checklist, atiempo: ATiempo };

export const AJ05Motion: React.FC<{ evento: Id }> = ({ evento }) => {
  useFuentes();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const e = EVENTOS_AJ05.find((x) => x.id === evento)!;
  const C = COMPONENTES[evento];
  return (
    <AbsoluteFill style={{ backgroundColor: "transparent" }}>
      <C t={frame / fps} frame={frame} fps={fps} dur={e.dur} alto={e.alto} />
    </AbsoluteFill>
  );
};
