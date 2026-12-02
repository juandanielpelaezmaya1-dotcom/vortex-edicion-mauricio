import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { useFuentes } from "./SubtitulosEditorial";

/**
 * Motion graphics del Video 04 de tips de Accion Juridica (video-04-tips-abogados).
 * Cada evento es una composicion corta con fondo transparente (`AJ04-<id>`), renderizada a
 * WebM con alfa y puesta en el reel como overlay en su `en_s` (linea de tiempo final).
 *
 *  - `bienes` (7,18-10,93 s, toma del Dr. Cepeda): "los bienes recibidos en herencias o
 *    donaciones ... no se dividen ... son 100 % tuyos". Un disco (los bienes) que una linea
 *    intenta partir: las mitades se separan y vuelven a unirse (NO SE DIVIDEN); despues el
 *    anillo se llena con la cifra que rueda de 0 a 100 % y entra TUYOS.
 *  - `patrimonio` (22,98-25,13 s, la abogada firmando, sin voz): "protejas tu patrimonio y el
 *    de tu familia". Un escudo se dibuja, adentro una casa y la familia; TU PATRIMONIO /
 *    y el de tu familia.
 * Las dos van en una tarjeta navy arriba (8,7-21 % del alto), por encima de las cabezas y lejos
 * de la vineta del nombre. Identidad: paleta del manual de AJ y Montserrat.
 */

const AZUL = "#397EBF";
const LILA = "#BBC3E1";
const MONT = '"Montserrat", sans-serif';

type Evento = { id: "bienes" | "patrimonio"; en_s: number; dur: number };

export const EVENTOS_AJ04: Evento[] = [
  { id: "bienes", en_s: 7.18, dur: 3.75 },
  { id: "patrimonio", en_s: 22.98, dur: 2.15 },
];

export const framesAJ04 = (id: string, fps: number) =>
  Math.round((EVENTOS_AJ04.find((e) => e.id === id)?.dur ?? 1) * fps);

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const tramo = (t: number, a: number, b: number, ease = Easing.out(Easing.cubic)) =>
  interpolate(t, [a, b], [0, 1], { ...clamp, easing: ease });

// --- la tarjeta: entra abriendose desde el centro, fondo que se mueve, sale con desenfoque ----
const CARD_W = 880;
const CARD_H = 232;
const CARD_Y = 0.146; // centro, en fraccion del alto

const Tarjeta: React.FC<{ t: number; dur: number; children: React.ReactNode }> = ({ t, dur, children }) => {
  const { width: W, height: H } = useVideoConfig();
  const abre = tramo(t, 0, 0.38, Easing.inOut(Easing.cubic));
  const sale = tramo(t, dur - 0.22, dur, Easing.in(Easing.cubic));
  const deriva = t * 38; // la textura nunca esta quieta (M1)
  const brillo = interpolate(t, [0.25, 1.05], [-0.4, 1.4], clamp);
  return (
    <div style={{
      position: "absolute", left: (W - CARD_W) / 2, top: H * CARD_Y - CARD_H / 2, width: CARD_W, height: CARD_H,
      clipPath: `inset(0 ${(1 - abre) * 50}% 0 ${(1 - abre) * 50}% round 34px)`,
      opacity: 1 - sale, filter: sale > 0.01 ? `blur(${sale * 14}px)` : undefined,
      transform: `scale(${0.94 + 0.06 * abre - 0.05 * sale}) translateY(${-sale * 30}px)`,
    }}>
      <div style={{
        position: "absolute", inset: 0, borderRadius: 34, overflow: "hidden",
        background: "linear-gradient(135deg, rgba(19,25,55,0.93) 0%, rgba(2,45,88,0.90) 100%)", // noche #131937 -> marino #022D58
        boxShadow: "0 18px 40px rgba(0,0,0,0.35)",
      }}>
        {/* rayas diagonales finas que derivan */}
        <div style={{
          position: "absolute", inset: -60, opacity: 0.09,
          backgroundImage: `repeating-linear-gradient(120deg, ${LILA} 0 1.5px, transparent 1.5px 26px)`,
          transform: `translateX(${deriva % 30}px)`,
        }} />
        {/* mancha de luz azul que respira */}
        <div style={{
          position: "absolute", width: 520, height: 520, borderRadius: "50%", left: 40 + Math.sin(t * 1.7) * 40, top: -210,
          background: `radial-gradient(circle, rgba(57,126,191,0.55), rgba(57,126,191,0) 65%)`,
        }} />
        {/* barrido de brillo al entrar */}
        <div style={{
          position: "absolute", top: -40, bottom: -40, width: 160, left: `${brillo * 100}%`,
          background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.16), rgba(255,255,255,0))",
          transform: "skewX(-18deg)",
        }} />
      </div>
      <div style={{ position: "absolute", inset: 0, borderRadius: 34, border: `2px solid rgba(57,126,191,${0.45 + 0.35 * abre})` }} />
      {children}
    </div>
  );
};

const Antetitulo: React.FC<{ texto: string; t: number; desde: number }> = ({ texto, t, desde }) => {
  const p = tramo(t, desde, desde + 0.45);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, opacity: p, transform: `translateX(${(1 - p) * -24}px)` }}>
      <div style={{ width: 34 * p, height: 3, background: AZUL, borderRadius: 2 }} />
      <div style={{ fontFamily: MONT, fontWeight: 600, fontSize: 25, letterSpacing: 5, color: LILA, whiteSpace: "nowrap" }}>{texto}</div>
    </div>
  );
};

/** Texto que se revela por mascara de abajo hacia arriba y sale hacia arriba. */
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

// --- bienes --------------------------------------------------------------------------------------
const Bienes: React.FC<{ t: number; frame: number; fps: number; dur: number }> = ({ t, frame, fps, dur }) => {
  const R = 74;
  const dibujo = tramo(t, 0.15, 0.7, Easing.inOut(Easing.cubic));
  // la linea intenta partir el disco ("no se dividen")
  const corte = tramo(t, 0.62, 0.86, Easing.inOut(Easing.cubic));
  const abre = tramo(t, 0.72, 1.0, Easing.out(Easing.cubic));
  const cierra = spring({ frame: frame - Math.round(1.18 * fps), fps, config: { damping: 9, stiffness: 190, mass: 0.7 } });
  const sep = 20 * abre * (1 - cierra);
  const lineaOp = (1 - tramo(t, 1.18, 1.45)) * corte;
  const golpe = interpolate(t, [1.18, 1.3, 1.55], [0, 1, 0], clamp);
  // la cifra rueda y el anillo se llena ("son 100 % tuyos")
  const T_CIFRA = 2.2;
  const llena = tramo(t, T_CIFRA, T_CIFRA + 0.75, Easing.inOut(Easing.cubic));
  const cifra = Math.round(100 * llena);
  const pulso = interpolate(t, [T_CIFRA + 0.75, T_CIFRA + 0.9, T_CIFRA + 1.25], [0, 1, 0], clamp);
  const C = 2 * Math.PI * (R + 14);
  const S = 2 * R + 60;
  const mitad = (lado: -1 | 1) => (
    <path
      d={lado < 0 ? `M0 ${-R} A${R} ${R} 0 0 0 0 ${R} Z` : `M0 ${-R} A${R} ${R} 0 0 1 0 ${R} Z`}
      transform={`translate(${lado * sep} 0)`}
      fill={`rgba(57,126,191,${0.25 + 0.55 * llena})`} stroke={LILA} strokeWidth={3} pathLength={1}
      strokeDasharray={1} strokeDashoffset={1 - dibujo} style={{ fillOpacity: dibujo }}
    />
  );
  return (
    <Tarjeta t={t} dur={dur}>
      <div style={{ position: "absolute", left: 34, top: (CARD_H - S) / 2, width: S, height: S }}>
        <svg width={S} height={S} viewBox={`${-S / 2} ${-S / 2} ${S} ${S}`} style={{ overflow: "visible" }}>
          <circle r={R + 14} fill="none" stroke="rgba(187,195,225,0.18)" strokeWidth={6} />
          <circle r={R + 14} fill="none" stroke={AZUL} strokeWidth={7} strokeLinecap="round"
            strokeDasharray={C} strokeDashoffset={C * (1 - llena)} transform="rotate(-90)"
            style={{ filter: `drop-shadow(0 0 ${6 + 14 * pulso}px rgba(124,185,242,${0.5 + 0.5 * pulso}))` }} />
          <g transform={`scale(${1 + 0.06 * golpe + 0.05 * pulso})`}>
            {mitad(-1)}
            {mitad(1)}
            {/* casa (herencia) y regalo (donacion), apenas insinuados dentro del disco */}
            <g opacity={dibujo * (1 - llena * 0.0)} stroke="#fff" strokeWidth={3.2} fill="none" strokeLinecap="round" strokeLinejoin="round">
              <g transform={`translate(${-30 - sep} 4)`}>
                <path d="M-17 2 0 -14 17 2" /><path d="M-12 -2v18h24v-18" />
              </g>
              <g transform={`translate(${30 + sep} 4)`}>
                <rect x={-14} y={-6} width={28} height={22} rx={2} /><path d="M-16 -6h32M0 -6v22M0 -6c-6-10-14-8-10-2M0 -6c6-10 14-8 10-2" />
              </g>
            </g>
          </g>
          <line x1={0} y1={-R - 26} x2={0} y2={-R - 26 + (2 * R + 52) * corte} stroke="#fff" strokeWidth={3}
            strokeDasharray="10 8" opacity={lineaOp} />
        </svg>
      </div>
      <div style={{ position: "absolute", left: 34 + S + 26, right: 30, top: 0, bottom: 0, display: "flex", flexDirection: "column", justifyContent: "center", gap: 6 }}>
        <Antetitulo texto="HERENCIAS · DONACIONES" t={t} desde={0.2} />
        <div style={{ position: "relative", height: 112 }}>
          <Mascara t={t} desde={0.8} hasta={T_CIFRA - 0.12} style={{ position: "absolute", left: 0, top: 14 }}>
            <div style={{ fontFamily: MONT, fontWeight: 800, fontSize: 64, color: "#fff", letterSpacing: 0.5, lineHeight: 1.1, whiteSpace: "nowrap" }}>
              NO SE DIVIDEN
            </div>
          </Mascara>
          <Mascara t={t} desde={T_CIFRA} style={{ position: "absolute", left: 0, top: 0 }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 18, whiteSpace: "nowrap" }}>
              <div style={{
                fontFamily: MONT, fontWeight: 800, fontSize: 92, color: "#fff", lineHeight: 1.05, fontVariantNumeric: "tabular-nums",
                textShadow: `0 0 ${24 * pulso}px rgba(124,185,242,${pulso})`,
              }}>{cifra}%</div>
              <Mascara t={t} desde={T_CIFRA + 0.85}>
                <div style={{ fontFamily: MONT, fontWeight: 700, fontSize: 52, color: LILA, letterSpacing: 3 }}>TUYOS</div>
              </Mascara>
            </div>
          </Mascara>
        </div>
      </div>
    </Tarjeta>
  );
};

// --- patrimonio ----------------------------------------------------------------------------------
const Patrimonio: React.FC<{ t: number; frame: number; fps: number; dur: number }> = ({ t, frame, fps, dur }) => {
  const S = 172;
  const escudo = tramo(t, 0.05, 0.55, Easing.inOut(Easing.cubic));
  const relleno = tramo(t, 0.4, 0.8);
  const casa = tramo(t, 0.3, 0.75, Easing.inOut(Easing.cubic));
  const fam = [0.72, 0.82, 0.92].map((d) => spring({ frame: frame - Math.round(d * fps), fps, config: { damping: 10, stiffness: 200, mass: 0.6 } }));
  const pulso = interpolate(t, [1.0, 1.15, 1.6], [0, 1, 0], clamp);
  return (
    <Tarjeta t={t} dur={dur}>
      <div style={{ position: "absolute", left: 40, top: (CARD_H - S) / 2, width: S, height: S }}>
        <svg width={S} height={S} viewBox="-60 -66 120 126" style={{ overflow: "visible" }}>
          {/* ondas de proteccion */}
          <path d="M0 -58 L46 -42 V-6 C46 26 26 46 0 56 C-26 46 -46 26 -46 -6 V-42 Z" fill="none" stroke={AZUL}
            strokeWidth={2} opacity={pulso * 0.8} transform={`scale(${1 + 0.18 * (1 - pulso) * (pulso > 0 ? 1 : 0)})`} />
          <path d="M0 -58 L46 -42 V-6 C46 26 26 46 0 56 C-26 46 -46 26 -46 -6 V-42 Z"
            fill={`rgba(57,126,191,${0.55 * relleno})`} stroke={LILA} strokeWidth={3.2} strokeLinejoin="round"
            pathLength={1} strokeDasharray={1} strokeDashoffset={1 - escudo}
            style={{ filter: `drop-shadow(0 0 ${4 + 14 * pulso}px rgba(124,185,242,${0.4 + 0.5 * pulso}))` }} />
          <g fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
            <path d="M-22 -10 0 -30 22 -10" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - casa} />
            <path d="M-16 -15 V8 H16 V-15" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - tramo(t, 0.45, 0.85)} />
          </g>
          {/* familia: dos adultos y un nino */}
          {[[-9, 0, 1], [9, 0, 1], [0, 6, 0.72]].map(([x, y, s], k) => (
            <g key={k} transform={`translate(${x} ${y + 26}) scale(${s * fam[k]})`} fill="#fff">
              <circle cx={0} cy={-9} r={4.2} />
              <path d="M-6.5 6 C-6.5 -1 -4 -3.5 0 -3.5 C4 -3.5 6.5 -1 6.5 6 Z" />
            </g>
          ))}
        </svg>
      </div>
      <div style={{ position: "absolute", left: 40 + S + 26, right: 30, top: 0, bottom: 0, display: "flex", flexDirection: "column", justifyContent: "center", gap: 4 }}>
        <Antetitulo texto="PROTEGE" t={t} desde={0.12} />
        <Mascara t={t} desde={0.32}>
          <div style={{ fontFamily: MONT, fontWeight: 800, fontSize: 60, color: "#fff", lineHeight: 1.12, whiteSpace: "nowrap" }}>TU PATRIMONIO</div>
        </Mascara>
        <Mascara t={t} desde={0.62}>
          <div style={{ fontFamily: MONT, fontWeight: 500, fontSize: 38, color: LILA, lineHeight: 1.2, whiteSpace: "nowrap" }}>y el de tu familia</div>
        </Mascara>
      </div>
    </Tarjeta>
  );
};

export const AJ04Motion: React.FC<{ evento: Evento["id"] }> = ({ evento }) => {
  useFuentes();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const e = EVENTOS_AJ04.find((x) => x.id === evento)!;
  return (
    <AbsoluteFill style={{ backgroundColor: "transparent" }}>
      {evento === "bienes" ? <Bienes t={t} frame={frame} fps={fps} dur={e.dur} /> : <Patrimonio t={t} frame={frame} fps={fps} dur={e.dur} />}
    </AbsoluteFill>
  );
};

