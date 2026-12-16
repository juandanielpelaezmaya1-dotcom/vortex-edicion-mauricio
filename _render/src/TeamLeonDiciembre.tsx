import React from "react";
import { AbsoluteFill, Img, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { FPS, Reel, ReelProps, duracionTotal } from "./Reel";
import { useFuentes } from "./SubtitulosEditorial";
import { ENTRA, Grano, NARANJA, clamp, sacudida } from "./TeamLeonFightNight";

/**
 * Team Leon 05 («En diciembre no se para»): el montaje va por Reel (tomas, voz y musica en
 * `pistas`) y encima van las capas de la historia:
 *  - `chat`: la pantalla del celular del joven en el mueble (grupo de entrenos): el profe invita
 *    y el pone excusas de diciembre. Sale del celular, crece y vuelve a el al final;
 *  - `reloj`: cronometro de gimnasio que corre rapido durante el entreno y pita en 05:00, justo
 *    cuando entra la toma en que se cansa;
 *  - `finish`: letrero de pelea sobre el joven tirado en el piso;
 *  - `cta`: la ultima toma en camara lenta se oscurece y entran el logo y la frase grande.
 */
export type Mensaje = { de: "profe" | "yo" | "fecha"; texto: string; en_s: number; hora?: string };
export type Diciembre = {
  chat: { desde_s?: number; hasta_s: number; grupo: string; nombre: string; avatar?: string; origen?: { x: number; y: number }; mensajes: Mensaje[] };
  reloj?: { desde_s: number; cinco_s: number; hasta_s: number; rotulo: string; /** borde de arriba en px */ y?: number };
  finish?: { desde_s: number; hasta_s: number; texto: string[] };
  cta: { en_s: number; frase: string[]; logo: string };
};
export type DiciembreProps = ReelProps & { cine?: Diciembre };

export const framesDiciembre = (p: DiciembreProps) => duracionTotal(p.clips ?? [], p.fps ?? FPS);

const VERDE = "#1f5f4a"; // burbuja propia, el verde oscuro del modo noche
const GRIS = "#202c33"; // burbuja del otro
const FONDO_CHAT = "rgba(11,20,26,0.9)";
// La pantalla: del 5,5 % al 77 % del ancho (a la derecha, abajo, estan los botones: T2) y
// hasta el 76 % del alto.
const CX = 60;
const CW = 772;
const CY = 850;
const CH = 610;

const Burbuja: React.FC<{ m: Mensaje; nombre: string; k: number }> = ({ m, nombre, k }) => {
  if (m.de === "fecha") {
    return (
      <div style={{ display: "flex", justifyContent: "center", margin: "8px 0 16px", opacity: k, transform: `scale(${0.8 + 0.2 * k})` }}>
        <div style={{
          background: "#182229", color: "#c9d3d8", fontFamily: "Inter", fontWeight: 600, fontSize: 27,
          padding: "8px 22px", borderRadius: 14, letterSpacing: "0.05em", textTransform: "uppercase",
        }}>{m.texto}</div>
      </div>
    );
  }
  const yo = m.de === "yo";
  return (
    <div style={{
      display: "flex", justifyContent: yo ? "flex-end" : "flex-start", marginBottom: 14,
      opacity: k, transform: `translateY(${(1 - k) * 50}px) scale(${0.84 + 0.16 * k})`,
      transformOrigin: yo ? "100% 100%" : "0% 100%",
    }}>
      <div style={{
        maxWidth: 600, background: yo ? VERDE : GRIS, color: "#eef3f4", fontFamily: "Inter",
        fontSize: 41, lineHeight: 1.25, padding: "14px 22px 12px", position: "relative",
        borderRadius: yo ? "26px 26px 6px 26px" : "26px 26px 26px 6px",
      }}>
        {!yo ? <div style={{ color: NARANJA, fontWeight: 700, fontSize: 29, marginBottom: 4 }}>{nombre}</div> : null}
        <span>{m.texto}</span>
        <span style={{ display: "inline-block", width: yo ? 134 : 98 }} />
        <span style={{
          position: "absolute", right: 18, bottom: 10, fontSize: 23, color: "rgba(230,240,240,0.6)", whiteSpace: "nowrap",
        }}>{m.hora ?? "6:12 p. m."}{yo ? <span style={{ color: "#53bdeb", marginLeft: 6 }}>✓✓</span> : null}</span>
      </div>
    </div>
  );
};

/** La pantalla del chat: sale del celular (`origen`), crece, se llena y vuelve al celular. */
const Chat: React.FC<{ c: Diciembre["chat"] }> = ({ c }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = f / fps;
  const abre = interpolate(s, [0, 0.4], [0, 1], { ...clamp, easing: ENTRA });
  const cierra = interpolate(s, [c.hasta_s - 0.4, c.hasta_s], [0, 1], clamp);
  const k = abre * (1 - cierra);
  const o = c.origen ?? { x: 330, y: 330 };
  // Interpola posicion y escala entre el celular y la pantalla completa
  const cx = CX + CW / 2;
  const cy = CY + CH / 2;
  const tx = (o.x - cx) * (1 - k);
  const ty = (o.y - cy) * (1 - k);
  const esc = 0.12 + 0.88 * k;
  const visibles = c.mensajes.filter((m) => s >= m.en_s);
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <AbsoluteFill style={{ opacity: k, background: "linear-gradient(180deg, transparent 22%, rgba(5,8,10,0.5) 45%, rgba(5,8,10,0.7) 100%)" }} />
      <div style={{
        position: "absolute", left: CX, top: CY, width: CW, height: CH, borderRadius: 40, overflow: "hidden",
        background: FONDO_CHAT, boxShadow: "0 30px 80px rgba(0,0,0,0.6)", border: "2px solid rgba(255,255,255,0.08)",
        transform: `translate(${tx}px, ${ty}px) scale(${esc})`, opacity: Math.min(1, k * 3),
        display: "flex", flexDirection: "column",
      }}>
        {/* Encabezado del grupo */}
        <div style={{ display: "flex", alignItems: "center", gap: 20, padding: "22px 28px", background: "#1f2c34", flexShrink: 0 }}>
          <div style={{ color: "#aebac1", fontSize: 40, fontFamily: "Inter", marginRight: -4 }}>‹</div>
          <div style={{ width: 74, height: 74, borderRadius: 74, overflow: "hidden", background: "#111", flexShrink: 0 }}>
            {c.avatar ? <Img src={staticFile(c.avatar)} style={{ width: "100%", height: "100%", objectFit: "cover", transform: "scale(1.25) translateY(6%)" }} /> : null}
          </div>
          <div style={{ fontFamily: "Inter", color: "#e9edef" }}>
            <div style={{ fontSize: 36, fontWeight: 700 }}>{c.grupo}</div>
            <div style={{ fontSize: 25, color: "#8696a0" }}>{c.nombre}, tú</div>
          </div>
        </div>
        {/* Mensajes: se apilan desde abajo; los viejos suben y se van por arriba */}
        <div style={{
          flex: 1, overflow: "hidden", display: "flex", flexDirection: "column", justifyContent: "flex-end",
          padding: "0 24px 22px", WebkitMaskImage: "linear-gradient(180deg, transparent 0px, black 90px)",
        }}>
          {visibles.map((m, i) => {
            const km = interpolate(s, [m.en_s, m.en_s + 0.22], [0, 1], { ...clamp, easing: ENTRA });
            return <Burbuja key={i} m={m} nombre={c.nombre} k={km} />;
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------
// Cronometro de 7 segmentos
// ---------------------------------------------------------------------------------------
const SEG: Record<string, string> = {
  "0": "abcdef", "1": "bc", "2": "abged", "3": "abgcd", "4": "fgbc", "5": "afgcd", "6": "afgedc", "7": "abc", "8": "abcdefg", "9": "abcfgd",
};
const Digito: React.FC<{ d: string; x: number; color: string; apagado: string }> = ({ d, x, color, apagado }) => {
  const w = 62, h = 112, t = 12;
  const segs: Record<string, [number, number, number, number]> = {
    a: [t, 0, w - 2 * t, t], g: [t, h / 2 - t / 2, w - 2 * t, t], d: [t, h - t, w - 2 * t, t],
    f: [0, t, t, h / 2 - 1.5 * t], b: [w - t, t, t, h / 2 - 1.5 * t],
    e: [0, h / 2 + t / 2, t, h / 2 - 1.5 * t], c: [w - t, h / 2 + t / 2, t, h / 2 - 1.5 * t],
  };
  const on = SEG[d] ?? "";
  return (
    <g transform={`translate(${x},0) skewX(-6)`}>
      {Object.entries(segs).map(([k, [sx, sy, sw, sh]]) => (
        <rect key={k} x={sx} y={sy} width={sw} height={sh} rx={t / 2} fill={on.includes(k) ? color : apagado} />
      ))}
    </g>
  );
};

const Reloj: React.FC<{ r: NonNullable<Diciembre["reloj"]> }> = ({ r }) => {
  const f = useCurrentFrame();
  const { fps, width } = useVideoConfig();
  const s = f / fps; // desde r.desde_s
  const corre = r.cinco_s - r.desde_s;
  const p = Math.min(1, s / corre);
  // Empieza casi a tiempo real y se acelera: el entreno "pasa volando" hasta los 5 minutos.
  const seg = Math.min(300, Math.floor(300 * Math.pow(p, 1.6) + Math.min(s, 1)));
  const txt = `${String(Math.floor(seg / 60)).padStart(2, "0")}${String(seg % 60).padStart(2, "0")}`;
  const llego = s >= corre;
  const parpadeo = llego ? (Math.floor((s - corre) * 6) % 2 === 0 ? 1 : 0.35) : 1;
  const entra = interpolate(s, [0, 0.35], [0, 1], { ...clamp, easing: ENTRA });
  const sale = interpolate(s, [r.hasta_s - r.desde_s - 0.3, r.hasta_s - r.desde_s], [1, 0], clamp);
  const golpe = llego ? interpolate(s - corre, [0, 0.25], [1.18, 1], clamp) : 1;
  const sac = llego ? sacudida(Math.round((s - corre) * 30), "reloj", 14, 8) : { x: 0, y: 0, r: 0 };
  const color = llego ? "#ff2b1c" : "#ff4a2a";
  const W = 4 * 62 + 3 * 22 + 30;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div style={{
        position: "absolute", top: r.y ?? 200, width: 560, left: (width - 560) / 2, opacity: entra * sale,
        transform: `translate(${sac.x}px, ${sac.y + (1 - entra) * -40}px) scale(${golpe})`,
        background: "rgba(8,8,8,0.86)", borderRadius: 26, padding: "18px 0 24px", textAlign: "center",
        border: `3px solid ${llego ? "#ff2b1c" : "rgba(255,255,255,0.12)"}`, boxShadow: llego ? "0 0 50px rgba(255,40,20,0.55)" : "0 16px 40px rgba(0,0,0,0.5)",
      }}>
        <div style={{ fontFamily: "Montserrat", fontWeight: 800, fontSize: 27, letterSpacing: "0.2em", color: "#e9e2da", textTransform: "uppercase", marginBottom: 14 }}>{r.rotulo}</div>
        <svg width={W} height={112} style={{ opacity: parpadeo, filter: `drop-shadow(0 0 12px ${color})`, overflow: "visible" }}>
          <Digito d={txt[0]} x={0} color={color} apagado="rgba(255,60,40,0.08)" />
          <Digito d={txt[1]} x={84} color={color} apagado="rgba(255,60,40,0.08)" />
          <circle cx={84 + 62 + 22} cy={36} r={7} fill={color} />
          <circle cx={84 + 62 + 19} cy={78} r={7} fill={color} />
          <Digito d={txt[2]} x={84 + 62 + 46} color={color} apagado="rgba(255,60,40,0.08)" />
          <Digito d={txt[3]} x={84 + 62 + 46 + 84} color={color} apagado="rgba(255,60,40,0.08)" />
        </svg>
      </div>
    </AbsoluteFill>
  );
};

/** Letrero de juego de pelea: entra de golpe, sacude y queda temblando. */
const Finish: React.FC<{ t: NonNullable<Diciembre["finish"]>; dura: number }> = ({ t, dura }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = f / fps;
  const velo = interpolate(f, [0, Math.round(fps * 0.15), dura - Math.round(fps * 0.2), dura], [0, 1, 1, 0], clamp);
  const k = interpolate(s, [0.15, 0.27], [0, 1], clamp);
  const sac = sacudida(Math.round((s - 0.27) * 30), "finish", 30, 12);
  const tiembla = s > 0.6 ? Math.sin(s * 70) * 2 : 0;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <AbsoluteFill style={{ opacity: velo, backdropFilter: "saturate(0.35) contrast(1.25) brightness(0.8)" }} />
      <AbsoluteFill style={{ opacity: velo, background: "radial-gradient(ellipse 75% 60% at 50% 50%, transparent 30%, rgba(120,0,0,0.65) 100%)" }} />
      <div style={{
        position: "absolute", top: 330, width: "100%", textAlign: "center", opacity: k * velo,
        transform: `translate(${sac.x + tiembla}px, ${sac.y}px) scale(${2.6 - 1.6 * k})`,
      }}>
        {t.texto.map((l, i) => (
          <div key={i} style={{
            fontFamily: "Fjalla One", fontSize: 250, lineHeight: 0.98, textTransform: "uppercase", letterSpacing: "0.02em",
            backgroundImage: "linear-gradient(180deg, #fff2a8 0%, #ffcc33 30%, #ff6a12 58%, #c40d0d 85%, #6e0000 100%)",
            WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent",
            WebkitTextStroke: "6px #1a0000",
            filter: "drop-shadow(0 0 22px rgba(255,60,0,0.65)) drop-shadow(0 10px 0 #2a0000)",
          }}>{l}</div>
        ))}
      </div>
      <AbsoluteFill style={{ backgroundColor: "#ff3a1a", mixBlendMode: "screen", opacity: interpolate(s, [0.27, 0.3, 0.5], [0, 0.45, 0], clamp) }} />
    </AbsoluteFill>
  );
};

/** Llamado a la accion: velo + desenfoque sobre la toma, logo y la frase grande. */
const Cta: React.FC<{ c: Diciembre["cta"]; dura: number }> = ({ c, dura }) => {
  const f = useCurrentFrame();
  const { fps, width } = useVideoConfig();
  const s = f / fps;
  const velo = interpolate(s, [0, 0.35], [0, 1], { ...clamp, easing: ENTRA });
  const logoK = interpolate(s, [0.05, 0.4], [0, 1], { ...clamp, easing: ENTRA });
  const sac = sacudida(Math.round(s * 30) - 9, "cta-dic", 16, 10);
  const fin = interpolate(f, [dura - Math.round(fps * 0.3), dura], [1, 0], clamp);
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <AbsoluteFill style={{ opacity: velo, backdropFilter: `blur(${14 * velo}px)`, background: "rgba(8,5,4,0.62)" }} />
      <AbsoluteFill style={{ opacity: velo * 0.8, background: `radial-gradient(ellipse 90% 40% at 50% 108%, ${NARANJA}99 0%, transparent 70%)` }} />
      <AbsoluteFill style={{ transform: `translate(${sac.x}px, ${sac.y}px) rotate(${sac.r}deg)`, opacity: fin }}>
        <Img src={staticFile(c.logo)} style={{
          position: "absolute", width: 600, left: (width - 600) / 2, top: 300,
          opacity: logoK, transform: `scale(${1.3 - 0.3 * logoK})`, mixBlendMode: "lighten",
          WebkitMaskImage: "radial-gradient(ellipse 70% 68% at 50% 50%, black 72%, transparent 100%)",
        }} />
        <div style={{ position: "absolute", top: 990, width: "100%", textAlign: "center", fontFamily: "Fjalla One", textTransform: "uppercase" }}>
          {c.frase.map((l, i) => {
            const ultima = i === c.frase.length - 1;
            const k = interpolate(s, [0.3 + i * 0.2, 0.55 + i * 0.2], [0, 1], { ...clamp, easing: ENTRA });
            return (
              <div key={i} style={{
                fontSize: ultima ? 190 : 118, lineHeight: ultima ? 1.0 : 1.08, color: ultima ? NARANJA : "white",
                letterSpacing: "0.01em", opacity: k,
                transform: `translateY(${(1 - k) * 40}px) scale(${ultima ? 1.3 - 0.3 * k : 1})`,
                textShadow: "0 6px 24px rgba(0,0,0,0.7)",
              }}>{l}</div>
            );
          })}
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ backgroundColor: "#fff", opacity: interpolate(s, [0.28, 0.31, 0.5], [0, 0.35, 0], clamp) }} />
      <Grano />
    </AbsoluteFill>
  );
};

export const TeamLeonDiciembre: React.FC<DiciembreProps> = (props) => {
  useFuentes();
  const { fps } = useVideoConfig();
  const c = props.cine;
  const total = duracionTotal(props.clips ?? [], fps);
  const fr = (x: number) => Math.round(x * fps);
  if (!c) return <Reel {...props} />;
  const chatDesde = fr(c.chat.desde_s ?? 0);
  const ctaDesde = fr(c.cta.en_s);
  return (
    <AbsoluteFill style={{ backgroundColor: "black" }}>
      <Reel {...props} />
      <Sequence from={chatDesde} durationInFrames={fr(c.chat.hasta_s) - chatDesde}><Chat c={{ ...c.chat, hasta_s: c.chat.hasta_s - (c.chat.desde_s ?? 0) }} /></Sequence>
      {c.reloj ? (
        <Sequence from={fr(c.reloj.desde_s)} durationInFrames={fr(c.reloj.hasta_s) - fr(c.reloj.desde_s)}><Reloj r={c.reloj} /></Sequence>
      ) : null}
      {c.finish ? (
        <Sequence from={fr(c.finish.desde_s)} durationInFrames={fr(c.finish.hasta_s) - fr(c.finish.desde_s)}>
          <Finish t={c.finish} dura={fr(c.finish.hasta_s) - fr(c.finish.desde_s)} />
        </Sequence>
      ) : null}
      <Sequence from={ctaDesde} durationInFrames={total - ctaDesde}><Cta c={c.cta} dura={total - ctaDesde} /></Sequence>
    </AbsoluteFill>
  );
};
