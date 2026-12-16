import React from "react";
import { AbsoluteFill, Img, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { FPS, Reel, ReelProps, duracionTotal } from "./Reel";
import { useFuentes } from "./SubtitulosEditorial";
import { ENTRA, Grano, NARANJA, clamp, sacudida } from "./TeamLeonFightNight";

/**
 * Team Leon 05 («En diciembre no se para»): el montaje de Mauricio va por Reel (tomas, voz y
 * musica en `pistas`) y encima van dos capas a la medida:
 *  - el chat del grupo de entrenos mientras el joven esta en el mueble: el profe invita y el
 *    responde con excusas de diciembre (burbujas que entran desde abajo y empujan a las viejas);
 *  - el llamado a la accion al final: la ultima toma en camara lenta se oscurece y se
 *    desenfoca, entra el logo del Team Leon y la frase grande.
 */
export type Mensaje = { de: "profe" | "yo" | "fecha"; texto: string; en_s: number; hora?: string };
export type Diciembre = {
  chat: { hasta_s: number; nombre: string; mensajes: Mensaje[] };
  cta: { en_s: number; frase: string[]; logo: string };
};
export type DiciembreProps = ReelProps & { cine?: Diciembre };

export const framesDiciembre = (p: DiciembreProps) => duracionTotal(p.clips ?? [], p.fps ?? FPS);

const VERDE = "#1f5f4a"; // burbuja propia, el verde oscuro del modo noche
const GRIS = "#1e2a30"; // burbuja del otro
const IZQ = 64; // margen izquierdo del chat
const DER = 830; // borde derecho: del 77 % del ancho hacia la derecha estan los botones (T2)
const PIE = 1450; // donde se apoya el ultimo mensaje (bajo el 78,6 % no va nada)

const Burbuja: React.FC<{ m: Mensaje; nombre: string; k: number }> = ({ m, nombre, k }) => {
  if (m.de === "fecha") {
    return (
      <div style={{ display: "flex", justifyContent: "center", margin: "6px 0 14px", opacity: k }}>
        <div style={{
          background: "rgba(24,34,40,0.92)", color: "#c9d3d8", fontFamily: "Inter", fontWeight: 600, fontSize: 26,
          padding: "8px 20px", borderRadius: 14, letterSpacing: "0.04em", textTransform: "uppercase",
        }}>{m.texto}</div>
      </div>
    );
  }
  const yo = m.de === "yo";
  return (
    <div style={{
      display: "flex", justifyContent: yo ? "flex-end" : "flex-start", marginBottom: 14,
      opacity: k, transform: `translateY(${(1 - k) * 46}px) scale(${0.86 + 0.14 * k})`,
      transformOrigin: yo ? "100% 100%" : "0% 100%",
    }}>
      <div style={{
        maxWidth: 640, background: yo ? VERDE : GRIS, color: "#eef3f4", fontFamily: "Inter",
        fontSize: 37, lineHeight: 1.28, padding: "14px 22px 12px", position: "relative",
        borderRadius: yo ? "26px 26px 6px 26px" : "26px 26px 26px 6px",
        boxShadow: "0 8px 26px rgba(0,0,0,0.45)",
      }}>
        {!yo ? <div style={{ color: NARANJA, fontWeight: 700, fontSize: 28, marginBottom: 4 }}>{nombre}</div> : null}
        <span>{m.texto}</span>
        <span style={{ display: "inline-block", width: yo ? 128 : 92 }} />
        <span style={{
          position: "absolute", right: 18, bottom: 10, fontSize: 22, color: "rgba(230,240,240,0.6)", whiteSpace: "nowrap",
        }}>{m.hora ?? "6:12 p. m."}{yo ? <span style={{ color: "#53bdeb", marginLeft: 6 }}>✓✓</span> : null}</span>
      </div>
    </div>
  );
};

/** El chat: los mensajes se apilan desde PIE hacia arriba; los viejos suben y se desvanecen. */
const Chat: React.FC<{ c: Diciembre["chat"] }> = ({ c }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = f / fps;
  const visibles = c.mensajes.filter((m) => s >= m.en_s);
  const sale = interpolate(s, [c.hasta_s - 0.25, c.hasta_s], [1, 0], clamp);
  const fondo = interpolate(s, [0, 0.3], [0, 1], clamp) * sale;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {/* Degradado oscuro abajo para que el chat se lea sin sombra detras del texto (T6) */}
      <AbsoluteFill style={{ opacity: fondo, background: "linear-gradient(180deg, transparent 30%, rgba(5,8,10,0.55) 55%, rgba(5,8,10,0.78) 100%)" }} />
      <div style={{
        position: "absolute", left: IZQ, width: DER - IZQ, bottom: 1920 - PIE, opacity: sale,
        // Mascara arriba: lo que sube por encima del 38 % se desvanece
        WebkitMaskImage: "linear-gradient(180deg, transparent 0px, black 140px)",
        height: PIE - 700, overflow: "hidden", display: "flex", flexDirection: "column", justifyContent: "flex-end",
      }}>
        {visibles.map((m, i) => {
          const k = interpolate(s, [m.en_s, m.en_s + 0.22], [0, 1], { ...clamp, easing: ENTRA });
          return <Burbuja key={i} m={m} nombre={c.nombre} k={k} />;
        })}
      </div>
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
  const chatHasta = c ? Math.round(c.chat.hasta_s * fps) : 0;
  const ctaDesde = c ? Math.round(c.cta.en_s * fps) : total;
  return (
    <AbsoluteFill style={{ backgroundColor: "black" }}>
      <Reel {...props} />
      {c ? (
        <>
          <Sequence durationInFrames={chatHasta}><Chat c={c.chat} /></Sequence>
          <Sequence from={ctaDesde} durationInFrames={total - ctaDesde}><Cta c={c.cta} dura={total - ctaDesde} /></Sequence>
        </>
      ) : null}
    </AbsoluteFill>
  );
};
