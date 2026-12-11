import React from "react";
import { AbsoluteFill, Easing, useCurrentFrame, useVideoConfig } from "remotion";
import vectores from "./vortex-logo-vectores.json";

/**
 * Motion de vortex-intro-02, borrador 4 (2026-12-04). Lenguaje de la referencia de JD
 * (material/Referencia subtitulos vortex.mp4): tarjetas de vidrio navy con filo azul cielo,
 * el isotipo de Vortex, checks y textos en Montserrat; lo chico en Inter.
 * Cada tarjeta es lo que JP dice en ese momento; todos los tiempos vienen de `motion` del
 * manifest (tiempo final), asi una correccion es cambiar un numero.
 *   carrera         "solo contesta primero"
 *   chats           "cada mensaje que contestas tarde ... negocio de la otra cuadra"
 *   calendario      "ya se viene diciembre"
 *   notificaciones  "mas clientes y mas mensajes en tu celular"
 *   agente          "En Vortex ... agente de IA ... WhatsApp"
 *   chat_cierre     "Escribele a nuestro agente y te contestara"
 * Ademas: golpes de zoom en palabras clave y transicion (zoom + desenfoque + destello) en los
 * cortes, con camaraIntro().
 */

export type MotionProps = {
  golpes: number[];
  cortes: number[];
  carrera: { desde_s: number; gana_s: number; hasta_s: number; x: number; y: number };
  chats: {
    desde_s: number;
    filas_s: number[];
    tarde_s: number;
    se_van_s: number[];
    local_s: number;
    sello_s: number;
    hasta_s: number;
    filas: { numero: string; texto: string }[];
    sello: string;
  };
  calendario?: { desde_s: number; llena_s: number[]; hasta_s: number; x: number; y: number };
  notificaciones: { en_s: number[]; textos: string[]; hasta_s: number; x: number; y: number };
  agente: { vortex_s: number; agente_s: number; whatsapp_s: number; hasta_s: number; y: number };
  /** Borrador 5: palabras gigantes como el "+500" de la referencia (delante de Daniel). */
  grandes?: { texto: string; sub?: string; desde_s: number; hasta_s: number; y: number }[];
  /** Chats que orbitan la cabeza (los iconos alrededor del "+500" de la referencia). */
  orbita?: { desde_s: number; hasta_s: number; x: number; y: number; radio: number };
  /** Palabra gigante DETRAS de Daniel (el "200" de la referencia), con el recorte encima. */
  detras?: {
    recorte_desde_s: number;
    recorte_hasta_s: number;
    video: string;
    texto?: string;
    sub?: string;
    desde_s?: number;
    hasta_s?: number;
    y?: number;
    gris?: number;
  };
  chat_cierre: {
    desde_s: number;
    escribe_s: number;
    responde_s: number;
    hasta_s: number;
    y: number;
    mensaje: string;
    respuesta: string;
  };
};

const NAVY = "#060835";
const ROYAL = "#305aa3";
const SKY = "#7cb9f2";
const FOG = "#d4d5d5";
const VERDE = "#25d366"; // solo en lo que es WhatsApp
const ROJO = "#ff4d5e";
const AMBAR = "#f5a524";
const MON = '"Montserrat", "Helvetica Neue", Arial, sans-serif';
const INT = '"Inter", "Helvetica Neue", Arial, sans-serif';
const REBOTE = Easing.bezier(0.34, 1.56, 0.64, 1);
const ENTRA = Easing.bezier(0.2, 0.7, 0.2, 1);
const c01 = (x: number) => Math.max(0, Math.min(1, x));

/** Entrada con rebote y salida rapida: e (0..1 al entrar), s (0..1 al salir). */
const vida = (t: number, a: number, b: number, ent = 0.38, sal = 0.25) => ({
  e: REBOTE(c01((t - a) / ent)),
  o: c01((t - a) / 0.12),
  s: Easing.in(Easing.quad)(c01((t - (b - sal)) / sal)),
});

const vidrio = (u: number, r = 28): React.CSSProperties => ({
  background: "linear-gradient(180deg, rgba(22,38,104,0.74), rgba(8,14,52,0.74))",
  border: `${2 * u}px solid rgba(124,185,242,0.55)`,
  borderRadius: r * u,
  boxShadow: `0 0 ${30 * u}px rgba(48,90,163,0.55), 0 ${12 * u}px ${34 * u}px rgba(4,6,24,0.35), inset 0 ${1.5 * u}px 0 rgba(255,255,255,0.18)`,
  backdropFilter: `blur(${16 * u}px) saturate(1.3)`,
  boxSizing: "border-box",
  color: "#ffffff",
});

const ISO = vectores.isotipo as { caja: number[]; centro: number[]; aspas: { d: string }[] };
const IsoMini: React.FC<{ s: number; fill?: string; giro?: number }> = ({ s, fill = "#ffffff", giro = 0 }) => {
  const [x0, y0, w] = ISO.caja;
  return (
    <svg width={s} height={s} viewBox={`${x0} ${y0} ${w} ${w}`} style={{ display: "block", transform: `rotate(${giro}deg)`, overflow: "visible" }}>
      {ISO.aspas.map((a, i) => (
        <path key={i} d={a.d} fill={fill} />
      ))}
    </svg>
  );
};

const Check: React.FC<{ s: number; fondo?: string; dibujo?: number }> = ({ s, fondo = SKY, dibujo = 1 }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" style={{ display: "block", flex: "none" }}>
    <circle cx={12} cy={12} r={11} fill={fondo} />
    <path d="M6.8 12.4l3.4 3.3 7-7.4" fill="none" stroke="#fff" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round"
      pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - dibujo} />
  </svg>
);

const IconoWhatsApp: React.FC<{ s: number }> = ({ s }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" style={{ display: "block" }}>
    <path d="M12 2.6a9.3 9.3 0 0 0-8 14.1L2.7 21.4l4.8-1.3A9.3 9.3 0 1 0 12 2.6z" fill="none" stroke="#fff" strokeWidth={1.7} strokeLinejoin="round" />
    <path d="M8.9 7.6c.2-.4.4-.4.7-.4h.5c.2 0 .4 0 .6.5l.7 1.7c.1.2.1.4 0 .6l-.4.6c-.1.2-.2.3 0 .6.4.7 1 1.4 1.6 1.9.7.6 1.3.8 1.6 1 .2.1.4.1.5-.1l.7-.8c.2-.2.3-.2.6-.1l1.6.8c.2.1.4.2.4.4.1.2.1.9-.2 1.6-.3.7-1.5 1.3-2.1 1.3-.6.1-1.2.3-4-.8-3.3-1.4-5.3-4.8-5.4-5-.2-.2-1.2-1.6-1.2-3.1 0-1.4.8-2.1 1-2.4z" fill="#fff" />
  </svg>
);

const Avatar: React.FC<{ s: number }> = ({ s }) => (
  <svg width={s} height={s} viewBox="0 0 40 40" style={{ display: "block", flex: "none" }}>
    <circle cx={20} cy={20} r={20} fill="#3a4766" />
    <circle cx={20} cy={16} r={7} fill="#9aa6c2" />
    <path d="M7 34c2.5-6 7.5-8.5 13-8.5S30.5 28 33 34a19.6 19.6 0 0 1-26 0z" fill="#9aa6c2" />
  </svg>
);

const Puntos: React.FC<{ t: number; s: number; color?: string }> = ({ t, s, color = "#ffffff" }) => (
  <div style={{ display: "flex", gap: s * 0.6, alignItems: "center", height: s * 2 }}>
    {[0, 1, 2].map((i) => (
      <div
        key={i}
        style={{
          width: s,
          height: s,
          borderRadius: "50%",
          background: color,
          opacity: 0.35 + 0.65 * Math.max(0, Math.sin(t * 9 - i * 0.9)),
          transform: `translateY(${-Math.max(0, Math.sin(t * 9 - i * 0.9)) * s * 0.4}px)`,
        }}
      />
    ))}
  </div>
);

// ------------------------------------------------------------------ camara
/** Golpes de zoom con sacudida en las palabras clave y transicion en los cortes. */
export const camaraIntro = (m: MotionProps | undefined, t: number, W: number) => {
  const u = W / 1080;
  let escala = 1;
  let x = 0;
  let y = 0;
  let blur = 0;
  let destello = 0;
  if (!m) return { escala, x, y, blur, destello };
  for (const g of m.golpes) {
    const d = t - g;
    if (d < 0 || d > 0.7) continue;
    const k = d < 0.07 ? d / 0.07 : Math.exp(-(d - 0.07) * 6.5);
    escala += 0.05 * k;
    const sac = Math.exp(-d * 10);
    x += Math.sin(d * 75) * 9 * u * sac;
    y += Math.cos(d * 61) * 6 * u * sac;
  }
  for (const c of m.cortes) {
    const d = t - c;
    if (d < -0.13 || d > 0.22) continue;
    const k = d < 0 ? Math.pow((d + 0.13) / 0.13, 2) : Math.pow(1 - d / 0.22, 2);
    escala += 0.09 * k;
    blur += 16 * u * k;
    destello = Math.max(destello, 0.42 * Math.max(0, 1 - Math.abs(d) / 0.1)); // M4: bajo
  }
  return { escala, x, y, blur, destello };
};

// ------------------------------------------------------------------ carrera
const Carrera: React.FC<{ c: MotionProps["carrera"]; t: number; W: number; H: number }> = ({ c, t, W, H }) => {
  if (t < c.desde_s || t > c.hasta_s) return null;
  const u = W / 1080;
  const V = vida(t, c.desde_s, c.hasta_s);
  const f1 = Easing.bezier(0.5, 0, 0.2, 1)(c01((t - c.desde_s - 0.15) / (c.gana_s - c.desde_s - 0.15)));
  const f2 = 0.3 * Easing.out(Easing.quad)(c01((t - c.desde_s - 0.15) / (c.hasta_s - c.desde_s)));
  const gano = c01((t - c.gana_s) / 0.25);
  const carril = (nombre: string, fill: number, ganador: boolean) => (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 * u }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", height: 34 * u }}>
        <span style={{ fontFamily: INT, fontWeight: 600, fontSize: 25 * u, color: ganador ? "#fff" : "rgba(255,255,255,0.72)" }}>{nombre}</span>
        {ganador ? (
          <span style={{ display: "flex", alignItems: "center", gap: 8 * u, opacity: gano, transform: `scale(${0.6 + 0.4 * REBOTE(gano)})` }}>
            <span style={{ fontFamily: MON, fontWeight: 800, fontSize: 23 * u, color: SKY }}>Respondió</span>
            <Check s={32 * u} dibujo={gano} />
          </span>
        ) : (
          <Puntos t={t} s={9 * u} color="rgba(255,255,255,0.75)" />
        )}
      </div>
      <div style={{ height: 16 * u, borderRadius: 8 * u, background: "rgba(255,255,255,0.12)", overflow: "hidden" }}>
        <div
          style={{
            width: `${fill * 100}%`,
            height: "100%",
            borderRadius: 8 * u,
            background: ganador ? `linear-gradient(90deg, ${ROYAL}, ${SKY})` : "rgba(212,213,213,0.5)",
            boxShadow: ganador ? `0 0 ${14 * u}px ${SKY}` : undefined,
          }}
        />
      </div>
    </div>
  );
  return (
    <div
      style={{
        position: "absolute",
        left: (c.x / 100) * W,
        top: (c.y / 100) * H,
        width: 0.44 * W,
        padding: `${24 * u}px ${28 * u}px`,
        display: "flex",
        flexDirection: "column",
        gap: 20 * u,
        transform: `translate(-50%, -50%) scale(${0.8 + 0.2 * V.e}) translateY(${-V.s * 30 * u}px)`,
        opacity: V.o * (1 - V.s),
        filter: V.s > 0 ? `blur(${V.s * 10 * u}px)` : undefined,
        ...vidrio(u),
      }}
    >
      {carril("Tu competencia", f1, true)}
      {carril("Tú", f2, false)}
    </div>
  );
};

// ------------------------------------------------------------------ chats sin responder
const Tienda: React.FC<{ s: number }> = ({ s }) => (
  <svg width={s} height={s} viewBox="0 0 48 48" style={{ display: "block" }}>
    <path d="M8 20h32v20H8z" fill="none" stroke="#fff" strokeWidth={2.6} strokeLinejoin="round" />
    <path d="M6 12l4-6h28l4 6v4a5 5 0 0 1-9 0 5 5 0 0 1-9 0 5 5 0 0 1-9 0 5 5 0 0 1-9 0z" fill={SKY} stroke="#fff" strokeWidth={2.2} strokeLinejoin="round" />
    <path d="M20 40V30h8v10" fill="none" stroke="#fff" strokeWidth={2.6} strokeLinejoin="round" />
  </svg>
);

const Chats: React.FC<{ c: MotionProps["chats"]; t: number; W: number; H: number }> = ({ c, t, W, H }) => {
  if (t < c.desde_s - 0.05 || t > c.hasta_s) return null;
  const u = W / 1080;
  const V = vida(t, c.desde_s, c.hasta_s, 0.4);
  const x0 = 0.055 * W;
  const y0 = 0.13 * H;
  const ancho = 0.3 * W;
  const cab = 78 * u;
  const alto = 96 * u;
  const tarde = c01((t - c.tarde_s) / 0.2);
  const tiembla = t > c.tarde_s && t < c.tarde_s + 0.45 ? Math.sin((t - c.tarde_s) * 70) * 6 * u * (1 - (t - c.tarde_s) / 0.45) : 0;
  const L = { x: 0.83 * W, y: 0.235 * H };
  const VIAJE = Easing.bezier(0.45, 0, 0.25, 1);
  const vuelo = (i: number, tt: number) => {
    const v = VIAJE(c01((tt - c.se_van_s[i]) / 0.6));
    const a = { x: x0 + ancho / 2, y: y0 + cab + i * alto + alto / 2 };
    const k = { x: 0.5 * W, y: 0.01 * H }; // por encima de la cabeza
    const b2 = (p: number, q: number, r: number) => (1 - v) * (1 - v) * p + 2 * v * (1 - v) * q + v * v * r;
    return { v, x: b2(a.x, k.x, L.x), y: b2(a.y, k.y, L.y) };
  };
  const Fila: React.FC<{ i: number }> = ({ i }) => {
    const f = c.filas[i];
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 14 * u, width: ancho - 36 * u, height: alto }}>
        <Avatar s={54 * u} />
        <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 4 * u }}>
          <div style={{ fontFamily: INT, fontWeight: 700, fontSize: 21 * u, whiteSpace: "nowrap" }}>{f.numero}</div>
          <div style={{ fontFamily: INT, fontWeight: 500, fontSize: 18 * u, color: "rgba(255,255,255,0.68)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {f.texto}
          </div>
        </div>
        <div style={{ width: 28 * u, height: 28 * u, borderRadius: "50%", background: VERDE, color: "#06301a", fontFamily: INT, fontWeight: 800, fontSize: 16 * u, display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}>
          1
        </div>
      </div>
    );
  };
  // la tienda de la otra cuadra
  const lv = vida(t, c.local_s, c.hasta_s);
  const llegadas = c.se_van_s.reduce((acc, s) => {
    const d = t - (s + 0.6);
    return acc + (d >= 0 ? Math.exp(-d * 7) : 0);
  }, 0);
  const sello = c01((t - c.sello_s) / 0.16);
  const fuera = { opacity: 1 - V.s, filter: V.s > 0 ? `blur(${V.s * 10 * u}px)` : undefined };
  return (
    <AbsoluteFill style={fuera}>
      <div
        style={{
          position: "absolute",
          left: x0,
          top: y0,
          width: ancho,
          height: cab + c.filas.length * alto + 18 * u,
          padding: `0 ${18 * u}px`,
          opacity: V.o,
          transform: `translateX(${(1 - V.e) * -60 * u + tiembla}px)`,
          ...vidrio(u, 26),
        }}
      >
        <div style={{ height: cab, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span style={{ fontFamily: MON, fontWeight: 800, fontSize: 32 * u }}>Chats</span>
          <span
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6 * u,
              padding: `${6 * u}px ${12 * u}px`,
              borderRadius: 30 * u,
              background: tarde > 0.5 ? ROJO : AMBAR,
              color: tarde > 0.5 ? "#fff" : "#2b1a00",
              fontFamily: INT,
              fontWeight: 800,
              fontSize: 16 * u,
              transform: `scale(${1 + 0.25 * Math.sin(Math.PI * tarde)})`,
            }}
          >
            {tarde > 0.5 ? (
              <svg width={18 * u} height={18 * u} viewBox="0 0 24 24">
                <circle cx={12} cy={12} r={9.5} fill="none" stroke="#fff" strokeWidth={2.6} />
                <path d="M12 7v5.5l3.5 2" fill="none" stroke="#fff" strokeWidth={2.6} strokeLinecap="round" />
              </svg>
            ) : null}
            Sin responder
          </span>
        </div>
        {c.filas.map((_, i) => {
          const a = c01((t - c.filas_s[i]) / 0.3);
          if (a <= 0 || t >= c.se_van_s[i]) return <div key={i} style={{ height: alto }} />;
          return (
            <div key={i} style={{ opacity: a, transform: `translateY(${(1 - ENTRA(a)) * -24 * u}px) scale(${0.9 + 0.1 * REBOTE(a)})`, borderTop: i ? `${1 * u}px solid rgba(255,255,255,0.08)` : undefined }}>
              <Fila i={i} />
            </div>
          );
        })}
        {/* sello */}
        {sello > 0 ? (
          <div
            style={{
              position: "absolute",
              left: "50%",
              top: "55%",
              transform: `translate(-50%, -50%) rotate(-11deg) scale(${2.3 - 1.3 * Easing.in(Easing.quad)(sello)})`,
              opacity: sello,
              border: `${5 * u}px solid ${ROJO}`,
              borderRadius: 12 * u,
              padding: `${8 * u}px ${16 * u}px`,
              background: "rgba(255,77,94,0.10)",
              color: ROJO,
              fontFamily: MON,
              fontWeight: 900,
              fontSize: 40 * u,
              lineHeight: 1.02,
              textAlign: "center",
              letterSpacing: 1 * u,
              whiteSpace: "nowrap",
              textShadow: `0 0 ${12 * u}px rgba(255,77,94,0.5)`,
            }}
          >
            {c.sello.split(" / ").map((l) => (
              <div key={l}>{l}</div>
            ))}
          </div>
        ) : null}
      </div>
      {/* la tienda que se queda con los clientes */}
      {t >= c.local_s ? (
        <div
          style={{
            position: "absolute",
            left: L.x - 70 * u,
            top: L.y - 70 * u,
            width: 140 * u,
            height: 140 * u,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            opacity: lv.o,
            transform: `scale(${(0.4 + 0.6 * lv.e) * (1 + 0.14 * llegadas)})`,
            ...vidrio(u, 70),
            boxShadow: `0 0 ${(30 + 50 * llegadas) * u}px rgba(124,185,242,${0.5 + 0.4 * Math.min(1, llegadas)})`,
          }}
        >
          <Tienda s={84 * u} />
        </div>
      ) : null}
      {/* las filas que se van */}
      {c.filas.map((_, i) => {
        if (t < c.se_van_s[i]) return null;
        return [3, 2, 1, 0].map((k) => {
          const P = vuelo(i, t - k * 0.04);
          if (P.v >= 1) return null;
          return (
            <div
              key={`${i}-${k}`}
              style={{
                position: "absolute",
                left: P.x,
                top: P.y,
                transform: `translate(-50%, -50%) scale(${1 - 0.7 * P.v})`,
                opacity: (k === 0 ? 1 : 0.25 / k) * (1 - c01((P.v - 0.82) / 0.18)),
                filter: k ? `blur(${k * 3 * u}px)` : undefined,
                padding: `0 ${18 * u}px`,
                ...vidrio(u, 22),
              }}
            >
              <Fila i={i} />
            </div>
          );
        });
      })}
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ diciembre
const Calendario: React.FC<{ c: NonNullable<MotionProps["calendario"]>; t: number; W: number; H: number }> = ({ c, t, W, H }) => {
  if (t < c.desde_s || t > c.hasta_s) return null;
  const u = W / 1080;
  const V = vida(t, c.desde_s, c.hasta_s, 0.5);
  const S = 210 * u;
  const prog = c01((t - c.llena_s[0]) / (c.llena_s[1] - c.llena_s[0]));
  const flota = Math.sin(t * 2.2) * 5 * u;
  return (
    <div
      style={{
        position: "absolute",
        left: (c.x / 100) * W - S / 2,
        top: (c.y / 100) * H - S / 2 + flota,
        width: S,
        height: S,
        perspective: 900 * u,
        opacity: V.o * (1 - V.s),
        filter: V.s > 0 ? `blur(${V.s * 10 * u}px)` : undefined,
      }}
    >
      <div
        style={{
          width: "100%",
          height: "100%",
          transformOrigin: "50% 0%",
          transform: `rotateX(${(1 - V.e) * -90}deg) rotateZ(-6deg)`,
          borderRadius: 30 * u,
          overflow: "hidden",
          background: "rgba(240,245,255,0.96)",
          boxShadow: `0 0 ${34 * u}px rgba(124,185,242,0.65), 0 ${14 * u}px ${30 * u}px rgba(4,6,24,0.35)`,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div style={{ height: 66 * u, background: `linear-gradient(180deg, ${ROYAL}, #22468a)`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: MON, fontWeight: 900, fontSize: 38 * u, color: "#fff", letterSpacing: 4 * u }}>
          DIC
        </div>
        <div style={{ flex: 1, display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 7 * u, padding: `${14 * u}px ${16 * u}px` }}>
          {Array.from({ length: 35 }, (_, k) => {
            const lleno = c01((prog * 35 - k) / 1.5);
            return (
              <div key={k} style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
                <div
                  style={{
                    width: 15 * u,
                    height: 15 * u,
                    borderRadius: "50%",
                    background: lleno > 0 ? (k % 5 === 2 ? SKY : ROYAL) : "rgba(48,90,163,0.16)",
                    transform: `scale(${lleno > 0 ? 0.6 + 0.4 * REBOTE(lleno) + 0.15 * Math.sin(Math.PI * lleno) : 1})`,
                  }}
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ mas mensajes
const IconoChat: React.FC<{ s: number }> = ({ s }) => (
  <div style={{ width: s, height: s, borderRadius: s * 0.27, background: VERDE, display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}>
    <IconoWhatsApp s={s * 0.66} />
  </div>
);

const Notificaciones: React.FC<{ c: MotionProps["notificaciones"]; t: number; W: number; H: number }> = ({ c, t, W, H }) => {
  if (t < c.en_s[0] || t > c.hasta_s) return null;
  const u = W / 1080;
  const salir = Easing.in(Easing.quad)(c01((t - (c.hasta_s - 0.25)) / 0.25));
  const PASO = 112 * u;
  return (
    <>
      {c.en_s.map((en, i) => {
        if (t < en) return null;
        const a = c01((t - en) / 0.32);
        // cuantas mas nuevas llegaron despues: empujan hacia abajo
        const idx = c.en_s.slice(i + 1).reduce((acc, e) => acc + ENTRA(c01((t - e) / 0.28)), 0);
        const op = a * c01(3 - idx) * (1 - salir);
        if (op <= 0) return null;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: (c.x / 100) * W,
              top: (c.y / 100) * H + idx * PASO,
              width: 0.44 * W,
              transform: `translate(-50%, 0) translateY(${(1 - ENTRA(a)) * -40 * u - salir * 30 * u}px) scale(${(0.85 + 0.15 * REBOTE(a)) * (1 - 0.04 * idx)})`,
              opacity: op,
              filter: salir > 0 ? `blur(${salir * 10 * u}px)` : undefined,
              display: "flex",
              alignItems: "center",
              gap: 16 * u,
              padding: `${14 * u}px ${18 * u}px`,
              ...vidrio(u, 26),
            }}
          >
            <IconoChat s={56 * u} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontFamily: INT, fontWeight: 600, fontSize: 18 * u, color: "rgba(255,255,255,0.65)" }}>
                <span>WhatsApp · Mensaje nuevo</span>
                <span>ahora</span>
              </div>
              <div style={{ fontFamily: INT, fontWeight: 600, fontSize: 24 * u, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {c.textos[i % c.textos.length]}
              </div>
            </div>
          </div>
        );
      })}
    </>
  );
};

// ------------------------------------------------------------------ agente de IA
const Agente: React.FC<{ c: MotionProps["agente"]; t: number; W: number; H: number }> = ({ c, t, W, H }) => {
  if (t < c.vortex_s || t > c.hasta_s) return null;
  const u = W / 1080;
  const V = vida(t, c.vortex_s, c.hasta_s, 0.4);
  const D = 100 * u;
  const abre = Easing.bezier(0.6, 0, 0.2, 1)(c01((t - c.agente_s) / 0.45));
  const ANCHO = 500 * u;
  const ancho = D + (ANCHO - D) * abre;
  const wa = c01((t - c.whatsapp_s) / 0.35);
  const giro = -360 * (1 - Easing.out(Easing.cubic)(c01((t - c.vortex_s) / 0.9))) - t * 25;
  const pulso = (t0: number) => {
    const d = t - t0;
    return d >= 0 && d < 0.9 ? d / 0.9 : -1;
  };
  const anillos = [pulso(c.vortex_s), pulso(c.agente_s + 0.3)].filter((x) => x >= 0);
  const anillosWa = [pulso(c.whatsapp_s), pulso(c.whatsapp_s + 0.45)].filter((x) => x >= 0);
  const cx = W / 2;
  const cy = (c.y / 100) * H;
  return (
    <AbsoluteFill style={{ opacity: V.o * (1 - V.s), filter: V.s > 0 ? `blur(${V.s * 10 * u}px)` : undefined }}>
      <div
        style={{
          position: "absolute",
          left: cx - ancho / 2,
          top: cy - D / 2,
          width: ancho,
          height: D,
          transform: `scale(${0.3 + 0.7 * V.e}) translateY(${-V.s * 20 * u}px)`,
          display: "flex",
          alignItems: "center",
          overflow: "hidden",
          ...vidrio(u, 50),
        }}
      >
        <div style={{ width: D - 4 * u, height: D - 4 * u, display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}>
          <div style={{ filter: `drop-shadow(0 0 ${10 * u}px ${SKY})` }}>
            <IsoMini s={62 * u} giro={giro} />
          </div>
        </div>
        <div
          style={{
            fontFamily: MON,
            fontWeight: 800,
            fontSize: 42 * u,
            whiteSpace: "nowrap",
            letterSpacing: -0.5 * u,
            opacity: abre,
            transform: `translateX(${(1 - abre) * -30 * u}px)`,
            WebkitMaskImage: `linear-gradient(90deg, #000 ${abre * 120 - 20}%, transparent ${abre * 120}%)`,
          }}
        >
          Agente de IA
        </div>
      </div>
      {anillos.map((ph, j) => (
        <div
          key={j}
          style={{
            position: "absolute",
            left: cx - ancho / 2 + D / 2 - D / 2,
            top: cy - D / 2,
            width: D,
            height: D,
            borderRadius: "50%",
            border: `${3 * u}px solid ${SKY}`,
            opacity: (1 - ph) * 0.8,
            transform: `scale(${1 + ph * 1.2})`,
          }}
        />
      ))}
      {wa > 0 ? (
        <>
          {anillosWa.map((ph, j) => (
            <div
              key={`w${j}`}
              style={{
                position: "absolute",
                left: cx + ancho / 2 - 30 * u - 40 * u,
                top: cy - 40 * u,
                width: 80 * u,
                height: 80 * u,
                borderRadius: "50%",
                border: `${3 * u}px solid ${VERDE}`,
                opacity: (1 - ph) * 0.8,
                transform: `scale(${1 + ph * 1.1})`,
              }}
            />
          ))}
          <div
            style={{
              position: "absolute",
              left: cx + ancho / 2 - 30 * u - 40 * u,
              top: cy - 40 * u,
              width: 80 * u,
              height: 80 * u,
              borderRadius: "50%",
              background: VERDE,
              border: `${3 * u}px solid #fff`,
              boxShadow: `0 0 ${24 * u}px rgba(37,211,102,0.7)`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              transform: `scale(${REBOTE(wa)}) rotate(${(1 - wa) * -40}deg)`,
            }}
          >
            <IconoWhatsApp s={48 * u} />
          </div>
        </>
      ) : null}
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ chat del cierre
const ChatCierre: React.FC<{ c: MotionProps["chat_cierre"]; t: number; W: number; H: number }> = ({ c, t, W, H }) => {
  if (t < c.desde_s || t > c.hasta_s) return null;
  const u = W / 1080;
  const V = vida(t, c.desde_s, c.hasta_s, 0.4);
  const yo = c01((t - c.desde_s - 0.2) / 0.28);
  const escribe = t >= c.escribe_s && t < c.responde_s;
  const resp = c01((t - c.responde_s) / 0.3);
  const burbuja = (a: number, derecha: boolean, hijos: React.ReactNode) => (
    <div style={{ display: "flex", justifyContent: derecha ? "flex-end" : "flex-start" }}>
      <div
        style={{
          maxWidth: "82%",
          padding: `${10 * u}px ${16 * u}px`,
          borderRadius: 18 * u,
          borderTopRightRadius: derecha ? 4 * u : 18 * u,
          borderTopLeftRadius: derecha ? 18 * u : 4 * u,
          background: derecha ? "#005c4b" : "#202c33",
          fontFamily: INT,
          fontWeight: 500,
          fontSize: 23 * u,
          lineHeight: 1.25,
          color: "#e9edef",
          opacity: a,
          transformOrigin: derecha ? "100% 0%" : "0% 0%",
          transform: `scale(${0.6 + 0.4 * REBOTE(a)})`,
        }}
      >
        {hijos}
      </div>
    </div>
  );
  return (
    <div
      style={{
        position: "absolute",
        left: W / 2 - 0.37 * W,
        top: (c.y / 100) * H,
        width: 0.74 * W,
        opacity: V.o * (1 - V.s),
        transform: `translateY(${(1 - V.e) * -40 * u - V.s * 40 * u}px) scale(${0.9 + 0.1 * V.e})`,
        filter: V.s > 0 ? `blur(${V.s * 10 * u}px)` : undefined,
        overflow: "hidden",
        ...vidrio(u, 26),
        background: "rgba(11,20,26,0.86)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 14 * u, padding: `${12 * u}px ${18 * u}px`, background: `linear-gradient(90deg, rgba(48,90,163,0.55), rgba(6,8,53,0.4))` }}>
        <div style={{ width: 54 * u, height: 54 * u, borderRadius: "50%", background: `radial-gradient(circle at 40% 35%, ${ROYAL}, ${NAVY})`, display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}>
          <IsoMini s={36 * u} giro={-t * 30} />
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 2 * u }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 * u, fontFamily: MON, fontWeight: 800, fontSize: 26 * u }}>
            Vortex <Check s={22 * u} />
          </div>
          <div style={{ fontFamily: INT, fontWeight: 500, fontSize: 18 * u, color: escribe ? VERDE : FOG }}>{escribe ? "escribiendo…" : "Agente de IA · en línea"}</div>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 * u, padding: `${14 * u}px ${18 * u}px ${16 * u}px` }}>
        {yo > 0 ? burbuja(yo, true, c.mensaje) : null}
        {escribe ? burbuja(c01((t - c.escribe_s) / 0.25), false, <Puntos t={t} s={9 * u} color="#aebac1" />) : null}
        {resp > 0 ? burbuja(resp, false, c.respuesta) : null}
      </div>
    </div>
  );
};


// ------------------------------------------------------------------ borrador 5: gigantes
/** Momento gigante activo (los subtitulos se callan mientras tanto: T1). */
export const grandeActivo = (m: MotionProps | undefined, t: number) =>
  !!m &&
  (!!m.grandes?.some((g) => t >= g.desde_s && t < g.hasta_s) ||
    (!!m.detras?.texto && t >= (m.detras.desde_s ?? 0) && t < (m.detras.hasta_s ?? 0)));

/**
 * Como el "+500" de la referencia: la palabra sube desde abajo revelada por mascara, blanca con
 * halo, Montserrat ExtraBold enorme; debajo una linea chica que entra despues.
 */
const Grandes: React.FC<{ m: MotionProps; t: number; W: number; H: number }> = ({ m, t, W, H }) => {
  const g = m.grandes?.find((x) => t >= x.desde_s && t < x.hasta_s);
  if (!g) return null;
  const u = W / 1080;
  const d = t - g.desde_s;
  const sale = Easing.in(Easing.quad)(c01((t - (g.hasta_s - 0.12)) / 0.12));
  const largo = g.texto.length;
  const fs = Math.min(230, 980 / (Math.max(4, largo) * 0.6)) * u; // entra en el ~90 % del ancho
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        width: W,
        top: (g.y / 100) * H,
        transform: "translateY(-50%)",
        textAlign: "center",
        opacity: 1 - sale,
        filter: sale > 0 ? `blur(${sale * 12 * u}px)` : undefined,
      }}
    >
      <div style={{ overflow: "hidden", padding: `${10 * u}px 0 ${4 * u}px` }}>
        <div
          style={{
            fontFamily: MON,
            fontWeight: 800,
            fontSize: fs,
            lineHeight: 0.95,
            letterSpacing: -0.045 * fs,
            color: "rgba(255,255,255,0.94)",
            whiteSpace: "nowrap",
            transform: `translateY(${(1 - ENTRA(c01(d / 0.32))) * 100}%) scale(${1 + 0.04 * (1 - c01(d / 0.6))})`,
            textShadow: `0 0 ${40 * u}px rgba(124,185,242,0.55), 0 ${6 * u}px ${30 * u}px rgba(4,6,24,0.45)`,
          }}
        >
          {g.texto}
        </div>
      </div>
      {g.sub ? (
        <div
          style={{
            marginTop: -6 * u,
            fontFamily: MON,
            fontWeight: 700,
            fontSize: 50 * u,
            letterSpacing: -1 * u,
            color: "#ffffff",
            opacity: c01((d - 0.18) / 0.2),
            transform: `translateY(${(1 - ENTRA(c01((d - 0.18) / 0.3))) * 24 * u}px)`,
            textShadow: `0 ${2 * u}px ${16 * u}px rgba(4,6,24,0.5)`,
          }}
        >
          {g.sub}
        </div>
      ) : null}
    </div>
  );
};

/** Anillos finos que se abren alrededor de la cabeza y burbujas de chat que giran en ellos. */
const Orbita: React.FC<{ m: MotionProps; t: number; W: number; H: number }> = ({ m, t, W, H }) => {
  const o = m.orbita;
  if (!o || t < o.desde_s || t > o.hasta_s) return null;
  const u = W / 1080;
  const d = t - o.desde_s;
  const sale = Easing.in(Easing.quad)(c01((t - (o.hasta_s - 0.25)) / 0.25));
  const abre = ENTRA(c01(d / 0.7));
  const cx = (o.x / 100) * W;
  const cy = (o.y / 100) * H;
  const R = o.radio * u * (0.6 + 0.4 * abre);
  const N = 9;
  return (
    <div style={{ position: "absolute", inset: 0, opacity: (1 - sale) * c01(d / 0.2) }}>
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        {[1, 1.32].map((k, i) => (
          <ellipse key={i} cx={cx} cy={cy} rx={R * k} ry={R * k * 0.92} fill="none" stroke={SKY} strokeOpacity={0.55 - i * 0.2} strokeWidth={2.2 * u}
            strokeDasharray={i ? `${6 * u} ${10 * u}` : undefined} transform={`rotate(${t * (i ? -14 : 10)} ${cx} ${cy})`} />
        ))}
      </svg>
      {Array.from({ length: N }, (_, i) => {
        const anillo = i % 3 === 0 ? 1.32 : 1;
        const a = (i / N) * Math.PI * 2 + t * (anillo > 1 ? -0.5 : 0.7);
        const en = c01((d - i * 0.07) / 0.3);
        const x = cx + Math.cos(a) * R * anillo;
        const y = cy + Math.sin(a) * R * anillo * 0.92;
        const S = (i % 2 ? 40 : 52) * u * REBOTE(en);
        const blanco = i % 3 === 1;
        return (
          <div key={i} style={{ position: "absolute", left: x - S / 2, top: y - S / 2, width: S, height: S * 0.82, opacity: en,
            borderRadius: S * 0.22, background: blanco ? "#ffffff" : "rgba(22,38,104,0.9)", border: blanco ? undefined : `${1.5 * u}px solid ${SKY}`,
            boxShadow: `0 0 ${16 * u}px rgba(124,185,242,0.6)` }}>
            <div style={{ position: "absolute", left: S * 0.18, bottom: -S * 0.14, width: S * 0.24, height: S * 0.24, background: blanco ? "#ffffff" : "rgba(22,38,104,0.9)", transform: "rotate(45deg)" }} />
            {[0.28, 0.5].map((yy, k) => (
              <div key={k} style={{ position: "absolute", left: S * 0.2, top: S * 0.82 * yy, width: S * (k ? 0.4 : 0.6), height: Math.max(2, S * 0.07), borderRadius: 4, background: blanco ? "#305aa3" : SKY }} />
            ))}
          </div>
        );
      })}
    </div>
  );
};

/**
 * El "200" de la referencia: palabra gigante en navy DETRAS de Daniel. Va dentro de la capa
 * de camara (debajo del Look); el recorte de Daniel (cache/recorte.webm) va encima de ella.
 */
export const PalabraDetras: React.FC<{ m?: MotionProps }> = ({ m }) => {
  const f = useCurrentFrame();
  const { fps, width: W, height: H } = useVideoConfig();
  const d0 = m?.detras;
  if (!d0 || !d0.texto) return null;
  const t = f / fps;
  const a = d0.desde_s ?? 0;
  const b = d0.hasta_s ?? 0;
  if (t < a || t >= b) return null;
  const u = W / 1080;
  const d = t - a;
  const sale = Easing.in(Easing.quad)(c01((t - (b - 0.18)) / 0.18));
  const letras = d0.texto.split("");
  const fs = Math.min(300, 1000 / (letras.length * 0.62)) * u; // entra en el ~93 % del ancho
  return (
    <div style={{ position: "absolute", left: 0, width: W, top: ((d0.y ?? 30) / 100) * H, transform: "translateY(-50%)", textAlign: "center",
      opacity: 1 - sale, filter: sale > 0 ? `blur(${sale * 14 * u}px)` : undefined }}>
      {d0.sub ? (
        <div style={{ fontFamily: INT, fontWeight: 600, fontSize: 40 * u, color: NAVY, letterSpacing: 6 * u, textTransform: "uppercase",
          opacity: c01((d - 0.25) / 0.25), marginBottom: -4 * u }}>
          {d0.sub}
        </div>
      ) : null}
      <div style={{ display: "inline-flex", overflow: "hidden", padding: `0 ${10 * u}px` }}>
        {letras.map((l, i) => (
          <span key={i} style={{ display: "inline-block", fontFamily: MON, fontWeight: 900, fontSize: fs, lineHeight: 1.02, letterSpacing: -0.05 * fs,
            color: NAVY, transform: `translateY(${(1 - ENTRA(c01((d - i * 0.035) / 0.4))) * 105}%)` }}>
            {l}
          </span>
        ))}
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ todo
export const MotionIntro: React.FC<{ m?: MotionProps }> = ({ m }) => {
  const f = useCurrentFrame();
  const { fps, width: W, height: H } = useVideoConfig();
  if (!m) return null;
  const t = f / fps;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <Carrera c={m.carrera} t={t} W={W} H={H} />
      <Chats c={m.chats} t={t} W={W} H={H} />
      {m.calendario ? <Calendario c={m.calendario} t={t} W={W} H={H} /> : null}
      <Orbita m={m} t={t} W={W} H={H} />
      <Grandes m={m} t={t} W={W} H={H} />
      <Notificaciones c={m.notificaciones} t={t} W={W} H={H} />
      <Agente c={m.agente} t={t} W={W} H={H} />
      <ChatCierre c={m.chat_cierre} t={t} W={W} H={H} />
    </AbsoluteFill>
  );
};
