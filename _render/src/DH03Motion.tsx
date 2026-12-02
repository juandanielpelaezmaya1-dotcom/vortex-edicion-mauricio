import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { useFuentes } from "./SubtitulosEditorial";

/**
 * Motion graphics de Dejaste Huella 03 (plan de prevision), borrador 3.
 * Cada evento es una composicion corta con fondo transparente (`DH03-<id>`), renderizada a
 * WebM con alfa y puesta en el reel como overlay en su `en_s` (linea de tiempo final).
 *
 * Pedido de Mauricio (2026-11-22): botones solo en dos secciones y que no sean solo iconos,
 * con animaciones distintas entre si.
 *  - `beneficios`: "ahorrar en veterinarias, peluquerias, guarderias y todo lo que necesite".
 *    Un rotulo y cuatro tarjetas, cada una entra distinto (barrido con desenfoque, giro 3D,
 *    mascara que se abre, caida con rebote) y salen escalonadas. Mientras estan, los
 *    subtitulos de esas palabras van ocultos (una capa de texto a la vez, T1).
 *  - `whatsapp`: el llamado final. Dos botones de WhatsApp con los numeros, un brillo que los
 *    recorre y una mano que toca el primero.
 *  - `precio`: chispas y un anillo alrededor de los $14.900 (sin texto).
 * Tiempos en s relativos al evento. Una correccion es cambiar un numero de EVENTOS_DH03.
 */

const ORO = "#CFAA58";
const ORO_LUZ = "#F3DC9C";
const VERDE = "#157365";
const VERDE_OSC = "#0B4A41";
const WPP = "#25D366";
const WPP_OSC = "#128C4B";
const POPPINS = '"Poppins", sans-serif';

type Icono = "vet" | "tijeras" | "casa" | "huella";
type Entrada = "barrido" | "giro" | "mascara" | "caida";
type Tarjeta = { icono: Icono; texto: string; y: number; t: number; entrada: Entrada; sale: number };

type Evento =
  | { id: "beneficios"; en_s: number; dur: number; rotulo: { texto: string; y: number; t: number }; tarjetas: Tarjeta[] }
  | { id: "whatsapp"; en_s: number; dur: number; rotulo: { texto: string; y: number; t: number }; botones: { numero: string; y: number; t: number }[]; brillo: number; toque: number }
  | { id: "precio"; en_s: number; dur: number; x: number; y: number };

export const EVENTOS_DH03: Evento[] = [
  {
    id: "beneficios", en_s: 24.3, dur: 4.7,
    rotulo: { texto: "AHORRA EN", y: 43.5, t: 0.12 },
    tarjetas: [
      { icono: "vet", texto: "Veterinarias", y: 50, t: 0.55, entrada: "barrido", sale: 4.0 },
      { icono: "tijeras", texto: "Peluquerías", y: 57, t: 1.2, entrada: "giro", sale: 4.1 },
      { icono: "casa", texto: "Guarderías", y: 64, t: 2.15, entrada: "mascara", sale: 4.2 },
      { icono: "huella", texto: "Todo lo que necesite", y: 71, t: 2.95, entrada: "caida", sale: 4.3 },
    ],
  },
  { id: "precio", en_s: 52.94, dur: 1.9, x: 50, y: 66 },
  {
    id: "whatsapp", en_s: 59.95, dur: 3.95,
    rotulo: { texto: "ESCRÍBENOS AL WHATSAPP", y: 44, t: 0.1 },
    botones: [{ numero: "318 414 1020", y: 51, t: 0.35 }, { numero: "302 674 6545", y: 58.5, t: 0.75 }],
    brillo: 1.35, toque: 2.15,
  },
];

// Borrador 7: el video va a 1,5x. Los tiempos de EVENTOS_DH03 siguen en segundos del video a
// velocidad normal; la animacion corre VEL_DH03 veces mas rapido y el WebM dura dur / VEL_DH03.
export const VEL_DH03 = 1.15; // igual a VEL en dejaste-huella-03/audio/arma.mjs

export const framesDH03 = (id: string, fps: number) =>
  Math.round(((EVENTOS_DH03.find((e) => e.id === id)?.dur ?? 1) * fps) / VEL_DH03);

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const tramo = (t: number, a: number, b: number, ease = Easing.out(Easing.cubic)) => interpolate(t, [a, b], [0, 1], { ...clamp, easing: ease });

const TRAZOS: Record<Icono, string[]> = {
  vet: ["M10 3.5h4v6.5h6.5v4H14v6.5h-4V14H3.5v-4H10z"],
  tijeras: ["M6 6.5m-2.8 0a2.8 2.8 0 1 0 5.6 0a2.8 2.8 0 1 0-5.6 0", "M6 17.5m-2.8 0a2.8 2.8 0 1 0 5.6 0a2.8 2.8 0 1 0-5.6 0", "M8.2 8.2 20.5 19.5", "M8.2 15.8 20.5 4.5"],
  casa: ["M3 11.2 12 3.5l9 7.7", "M5.5 9.5V20.5h13V9.5", "M10 20.5v-5.5h4v5.5"],
  huella: [],
};

const IconoTrazado: React.FC<{ icono: Icono; p: number; size: number }> = ({ icono, p, size }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} style={{ overflow: "visible" }}>
    {icono === "huella" ? (
      <g fill={ORO_LUZ} style={{ opacity: p, transformOrigin: "12px 12px", transform: `scale(${0.4 + 0.6 * p})` }}>
        <ellipse cx="12" cy="16" rx="5" ry="4.1" />
        <ellipse cx="5.8" cy="10.4" rx="2" ry="2.6" transform="rotate(-20 5.8 10.4)" />
        <ellipse cx="9.7" cy="6.4" rx="2" ry="2.7" transform="rotate(-6 9.7 6.4)" />
        <ellipse cx="14.3" cy="6.4" rx="2" ry="2.7" transform="rotate(6 14.3 6.4)" />
        <ellipse cx="18.2" cy="10.4" rx="2" ry="2.6" transform="rotate(20 18.2 10.4)" />
      </g>
    ) : (
      TRAZOS[icono].map((d, k) => (
        <path key={k} d={d} pathLength={1} fill="none" stroke={ORO_LUZ} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
          strokeDasharray={1} strokeDashoffset={1 - interpolate(p, [k * 0.15, Math.min(1, 0.55 + k * 0.15)], [0, 1], clamp)} />
      ))
    )}
  </svg>
);

// --- beneficios ------------------------------------------------------------------------------
const UnaTarjeta: React.FC<{ c: Tarjeta; t: number; frame: number; fps: number; lado: number }> = ({ c, t, frame, fps, lado }) => {
  const { width: W, height: H } = useVideoConfig();
  const lt = t - c.t;
  if (lt < 0) return null;
  const resorte = (d = 0, damping = 12) => spring({ frame: frame - Math.round((c.t + d) * fps), fps, config: { damping, mass: 0.8, stiffness: 160 } });
  const ancho = 560;
  const alto = 104;
  const cx = W / 2;
  const cy = (H * c.y) / 100;
  // entrada distinta por tarjeta
  let estilo: React.CSSProperties = {};
  if (c.entrada === "barrido") {
    const r = resorte();
    const blur = (1 - tramo(lt, 0, 0.35)) * 22;
    estilo = { transform: `translateX(${(1 - r) * -W * 0.8}px) skewX(${(1 - r) * 14}deg)`, filter: blur > 0.3 ? `blur(${blur}px)` : undefined };
  } else if (c.entrada === "giro") {
    const r = resorte(0, 10);
    estilo = { transform: `perspective(900px) rotateX(${(1 - r) * -95}deg) translateY(${(1 - r) * -40}px)`, transformOrigin: "50% 0%", opacity: tramo(lt, 0, 0.15) };
  } else if (c.entrada === "mascara") {
    const m = tramo(lt, 0, 0.5, Easing.inOut(Easing.cubic));
    const s = resorte(0, 14);
    estilo = { clipPath: `inset(0 ${(1 - m) * 50}% 0 ${(1 - m) * 50}% round 52px)`, transform: `scale(${0.85 + 0.15 * s})` };
  } else {
    const r = resorte(0, 8);
    estilo = { transform: `translateY(${(1 - r) * 260}px) scale(${0.9 + 0.1 * r})`, opacity: tramo(lt, 0, 0.12) };
  }
  // salida escalonada, hacia un lado y otro
  const fuera = tramo(t, c.sale, c.sale + 0.4, Easing.in(Easing.cubic));
  const salida: React.CSSProperties = fuera > 0 ? { translate: `${fuera * lado * W * 0.7}px 0`, opacity: 1 - fuera, filter: `blur(${fuera * 10}px)` } : {};
  const dibujo = tramo(lt, 0.2, 0.8, Easing.inOut(Easing.cubic));
  const golpe = interpolate(lt, [0.35, 0.5, 0.7], [1, 1.18, 1], clamp);
  const barre = tramo(lt, 0.45, 1.05, Easing.inOut(Easing.quad));
  return (
    <div style={{ position: "absolute", left: cx - ancho / 2, top: cy - alto / 2, width: ancho, height: alto, ...salida }}>
      <div style={{
        position: "absolute", inset: 0, borderRadius: 52, overflow: "hidden",
        background: "linear-gradient(180deg, rgba(255,255,255,0.97), rgba(247,242,231,0.95))",
        border: `2.5px solid ${ORO}`, boxShadow: "0 12px 30px rgba(0,0,0,0.30), 0 0 0 1px rgba(255,255,255,0.4) inset",
        display: "flex", alignItems: "center", ...estilo,
      }}>
        <div style={{
          width: 80, height: 80, marginLeft: 12, borderRadius: 40, flex: "none",
          background: `radial-gradient(circle at 35% 30%, #1E8A79, ${VERDE} 50%, ${VERDE_OSC})`,
          display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${golpe})`,
          boxShadow: `0 0 ${14 * dibujo}px rgba(207,170,88,0.6)`,
        }}>
          <IconoTrazado icono={c.icono} p={dibujo} size={46} />
        </div>
        <div style={{
          flex: 1, textAlign: "center", paddingRight: 30, fontFamily: POPPINS, fontWeight: 600, fontSize: c.texto.length > 14 ? 34 : 40,
          color: VERDE_OSC, letterSpacing: "-0.005em", whiteSpace: "nowrap",
          opacity: tramo(lt, 0.15, 0.45), transform: `translateX(${(1 - tramo(lt, 0.15, 0.5)) * 24}px)`,
        }}>{c.texto}</div>
        {/* brillo que cruza la tarjeta una vez */}
        <div style={{
          position: "absolute", top: 0, bottom: 0, width: 120, left: -160 + barre * (ancho + 220),
          background: "linear-gradient(100deg, transparent, rgba(243,220,156,0.55), transparent)", transform: "skewX(-20deg)",
          opacity: barre > 0 && barre < 1 ? 1 : 0,
        }} />
      </div>
    </div>
  );
};

const Rotulo: React.FC<{ texto: string; y: number; p: number; salida?: number; color?: string }> = ({ texto, y, p, salida = 0, color = ORO }) => {
  const { height: H } = useVideoConfig();
  const raya = tramo(p, 0.2, 1);
  return (
    <div style={{
      position: "absolute", left: 0, right: 0, top: (H * y) / 100 - 22, display: "flex", justifyContent: "center", alignItems: "center", gap: 20,
      opacity: tramo(p, 0, 0.4) * (1 - salida), transform: `translateY(${(1 - tramo(p, 0, 0.6)) * 18}px)`,
    }}>
      <div style={{ width: 80 * raya, height: 3, background: color, boxShadow: "0 1px 4px rgba(0,0,0,0.35)" }} />
      <div style={{
        fontFamily: POPPINS, fontWeight: 600, fontSize: 32, letterSpacing: "0.3em", paddingLeft: "0.3em", color,
        textShadow: "0 2px 8px rgba(0,0,0,0.55), 0 0 2px rgba(0,0,0,0.4)",
      }}>{texto}</div>
      <div style={{ width: 80 * raya, height: 3, background: color, boxShadow: "0 1px 4px rgba(0,0,0,0.35)" }} />
    </div>
  );
};

// --- whatsapp ---------------------------------------------------------------------------------
const LogoWpp: React.FC<{ size: number }> = ({ size }) => (
  <svg viewBox="0 0 24 24" width={size} height={size}>
    <path d="M12 2.6a9.4 9.4 0 0 0-8.1 14.2L2.6 21.4l4.7-1.2A9.4 9.4 0 1 0 12 2.6z" fill="none" stroke="#fff" strokeWidth={1.7} strokeLinejoin="round" />
    <path d="M8.9 7.4c.3-.3.8-.3 1 .1l.9 1.7c.2.3.1.7-.1 1l-.5.5a6.2 6.2 0 0 0 3.1 3.1l.5-.5c.3-.3.7-.3 1-.1l1.7.9c.4.2.4.7.1 1l-.7.7c-.6.6-1.6.8-2.4.4a10.2 10.2 0 0 1-5-5c-.4-.8-.2-1.8.4-2.4z" fill="#fff" />
  </svg>
);

const Mano: React.FC<{ size: number }> = ({ size }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} style={{ filter: "drop-shadow(0 4px 6px rgba(0,0,0,0.4))" }}>
    <path d="M9 2.8a1.5 1.5 0 0 1 3 0V11l.6-.1a1.5 1.5 0 0 1 2.9.4v.2l.4-.1a1.5 1.5 0 0 1 2.6 1v.5l.3-.1a1.5 1.5 0 0 1 2.2 1.3V18a5.5 5.5 0 0 1-5.5 5.5h-2.1a5 5 0 0 1-4-2l-3.7-5a1.6 1.6 0 0 1 2.4-2.1L9 15.4z"
      fill="#fff" stroke="#222" strokeWidth={1.1} strokeLinejoin="round" />
  </svg>
);

const Whatsapp: React.FC<{ e: Extract<Evento, { id: "whatsapp" }>; t: number; frame: number; fps: number }> = ({ e, t, frame, fps }) => {
  const { width: W, height: H } = useVideoConfig();
  const ancho = 600;
  const alto = 112;
  const fin = tramo(t, e.dur - 0.25, e.dur, Easing.in(Easing.quad)); // se funde con la entrada del logo
  const b0 = e.botones[0];
  const xToque = W / 2 + 150;
  const yToque = (H * b0.y) / 100 + 20;
  // mano: entra desde abajo a la derecha, toca y se queda
  const llega = tramo(t, e.toque - 0.55, e.toque - 0.05, Easing.out(Easing.cubic));
  const presiona = interpolate(t, [e.toque - 0.05, e.toque + 0.08, e.toque + 0.25], [1, 0.86, 1], clamp);
  const onda = tramo(t, e.toque + 0.05, e.toque + 0.75);
  return (
    <AbsoluteFill style={{ opacity: 1 - fin }}>
      <Rotulo texto={e.rotulo.texto} y={e.rotulo.y} p={t - e.rotulo.t} color="#FFFFFF" />
      {e.botones.map((b, k) => {
        const lt = t - b.t;
        if (lt < 0) return null;
        const r = spring({ frame: frame - Math.round(b.t * fps), fps, config: { damping: k ? 13 : 8, mass: 0.8, stiffness: 170 } });
        // el primero salta con rebote; el segundo sube por una mascara
        const entrada: React.CSSProperties = k === 0
          ? { transform: `scale(${r}) rotate(${(1 - r) * -6}deg)` }
          : { clipPath: `inset(${(1 - tramo(lt, 0, 0.45)) * 100}% 0 0 0 round 56px)`, transform: `translateY(${(1 - r) * 60}px)` };
        const tocado = k === 0 && t > e.toque - 0.05;
        const pulso = tocado ? 0.5 + 0.5 * Math.sin((t - e.toque) * 7) : 0;
        const barre = tramo(t, e.brillo + k * 0.15, e.brillo + 0.6 + k * 0.15, Easing.inOut(Easing.quad));
        return (
          <div key={k} style={{
            position: "absolute", left: W / 2 - ancho / 2, top: (H * b.y) / 100 - alto / 2, width: ancho, height: alto,
            transform: k === 0 ? `scale(${presiona})` : undefined,
          }}>
            <div style={{
              position: "absolute", inset: 0, borderRadius: 56, overflow: "hidden",
              background: `linear-gradient(180deg, ${WPP} 0%, ${WPP_OSC} 100%)`,
              boxShadow: `0 12px 28px rgba(0,0,0,0.35), 0 0 ${18 + 26 * pulso}px rgba(37,211,102,${0.25 + 0.45 * pulso}), inset 0 2px 0 rgba(255,255,255,0.35)`,
              display: "flex", alignItems: "center", gap: 18, paddingLeft: 30, ...entrada,
            }}>
              <LogoWpp size={60} />
              <div style={{ fontFamily: POPPINS, fontWeight: 600, fontSize: 50, color: "#fff", letterSpacing: "0.02em", textShadow: "0 2px 4px rgba(0,0,0,0.25)" }}>{b.numero}</div>
              <div style={{
                position: "absolute", top: 0, bottom: 0, width: 130, left: -170 + barre * (ancho + 240),
                background: "linear-gradient(100deg, transparent, rgba(255,255,255,0.6), transparent)", transform: "skewX(-20deg)",
                opacity: barre > 0 && barre < 1 ? 1 : 0,
              }} />
            </div>
          </div>
        );
      })}
      {/* onda del toque */}
      {onda > 0 && onda < 1 ? (
        <div style={{
          position: "absolute", left: xToque - 90, top: yToque - 110, width: 180, height: 180, borderRadius: "50%",
          border: "5px solid rgba(255,255,255,0.9)", transform: `scale(${0.2 + onda * 1.4})`, opacity: 1 - onda,
        }} />
      ) : null}
      {llega > 0 ? (
        <div style={{
          position: "absolute", left: xToque - 20 + (1 - llega) * 260, top: yToque - 20 + (1 - llega) * 340,
          transform: `scale(${presiona}) rotate(${-12 + (1 - llega) * 20}deg)`, transformOrigin: "30% 10%", opacity: llega,
        }}><Mano size={110} /></div>
      ) : null}
    </AbsoluteFill>
  );
};

// --- precio -----------------------------------------------------------------------------------
const azar = (k: number) => {
  const x = Math.sin(k * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

const Destellito: React.FC<{ s: number; size: number; color: string }> = ({ s, size, color }) => (
  <svg width={size} height={size} viewBox="-10 -10 20 20" style={{ transform: `scale(${s}) rotate(${s * 45}deg)`, overflow: "visible" }}>
    <path d="M0-10C.8-2 2-.8 10 0 2 .8.8 2 0 10-.8 2-2 .8-10 0-2-.8-.8-2 0-10z" fill={color} style={{ filter: `drop-shadow(0 0 4px ${ORO})` }} />
  </svg>
);

const Precio: React.FC<{ e: Extract<Evento, { id: "precio" }>; t: number }> = ({ e, t }) => {
  const { width: W, height: H } = useVideoConfig();
  const cx = (W * e.x) / 100;
  const cy = (H * e.y) / 100;
  const lt = t - 0.1;
  const anillo = tramo(lt, 0, 0.7);
  const salida = 1 - tramo(t, e.dur - 0.4, e.dur - 0.05);
  const ancho = 360;
  return (
    <>
      <div style={{
        position: "absolute", left: cx - ancho, top: cy - ancho * 0.42, width: ancho * 2, height: ancho * 0.84, borderRadius: "50%",
        border: `3px solid ${ORO}`, opacity: (1 - anillo) * 0.9, transform: `scale(${0.4 + 0.75 * anillo})`, boxShadow: "0 0 18px rgba(207,170,88,0.6)",
      }} />
      {Array.from({ length: 12 }, (_, k) => {
        const ang = (k / 12) * Math.PI * 2 + azar(k) * 0.4;
        const rad = 0.75 + azar(k + 20) * 0.4;
        const t0 = azar(k + 40) * 0.8;
        const p = interpolate(lt, [t0, t0 + 0.35, t0 + 0.9], [0, 1, 0], clamp);
        if (p <= 0) return null;
        const size = 26 + azar(k + 7) * 30;
        return (
          <div key={k} style={{ position: "absolute", left: cx + Math.cos(ang) * ancho * rad - size / 2, top: cy + Math.sin(ang) * ancho * 0.45 * rad - size / 2, opacity: salida }}>
            <Destellito s={p} size={size} color={k % 2 ? ORO_LUZ : "#FFFFFF"} />
          </div>
        );
      })}
    </>
  );
};

export const DH03Motion: React.FC<{ evento: string }> = ({ evento }) => {
  useFuentes();
  const frame = useCurrentFrame() * VEL_DH03; // cuadro "virtual" del video a velocidad normal
  const { fps } = useVideoConfig();
  const e = EVENTOS_DH03.find((x) => x.id === evento);
  if (!e) throw new Error("Evento desconocido: " + evento);
  const t = frame / fps;
  return (
    <AbsoluteFill style={{ backgroundColor: "transparent" }}>
      {e.id === "beneficios" ? (
        <>
          <Rotulo texto={e.rotulo.texto} y={e.rotulo.y} p={t - e.rotulo.t} salida={tramo(t, 3.95, 4.3)} color="#FFFFFF" />
          {e.tarjetas.map((c, k) => <UnaTarjeta key={k} c={c} t={t} frame={frame} fps={fps} lado={k % 2 ? 1 : -1} />)}
        </>
      ) : null}
      {e.id === "whatsapp" ? <Whatsapp e={e} t={t} frame={frame} fps={fps} /> : null}
      {e.id === "precio" ? <Precio e={e} t={t} /> : null}
    </AbsoluteFill>
  );
};
