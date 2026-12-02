import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { useFuentes } from "./SubtitulosEditorial";

/**
 * Motion del recap del Dia de la Escucha a la Gestante (madres-lactantes-recap), Secretaria de
 * Salud de Pasto. Tres composiciones con fondo transparente, renderizadas a WebM con alfa y
 * puestas como overlay (ver montaje.py):
 *  - `titulo`     (0,15 s, sobre los bebes, sin voz): antetitulo, "Dia de la escucha / a la
 *                  gestante" que sube por mascara, un latido rojo que se dibuja y termina en un
 *                  corazon, y burbujas pastel que flotan (el fondo nunca quieto, M1).
 *  - `credencial` (4,45 s, Angelica en camara): rotulo blanco con barra marina, abajo.
 *  - `cierre`     (75,4 s, la foto de grupo): el titulo vuelve, "Mas de 150 gestantes
 *                  convocadas" (lo dice ella) y la firma de la Secretaria.
 * Identidad (de los posts de la Secretaria): marino #1D3A78, azul #2A51A3, rojo #C8102E,
 * Montserrat. Falta el logo oficial: pedirselo a JD.
 */

const MARINO = "#1D3A78";
const AZUL = "#2A51A3";
const ROJO = "#C8102E";
const MONT = '"Montserrat", sans-serif';

type Id = "titulo" | "credencial" | "cierre";
export const EVENTOS_GESTANTE: { id: Id; dur: number }[] = [
  { id: "titulo", dur: 3.7 },
  { id: "credencial", dur: 4.5 },
  { id: "cierre", dur: 4.6 },
];
export const framesGestante = (id: string, fps: number) =>
  Math.round((EVENTOS_GESTANTE.find((e) => e.id === id)?.dur ?? 1) * fps);

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const tramo = (t: number, a: number, b: number, ease = Easing.out(Easing.cubic)) =>
  interpolate(t, [a, b], [0, 1], { ...clamp, easing: ease });

// --- piezas -------------------------------------------------------------------------------------
const Corazon: React.FC<{ size: number; color?: string; style?: React.CSSProperties }> = ({ size, color = ROJO, style }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" style={style}>
    <path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 2.9 4.5 6.6 4.5c2.2 0 3.6 1.2 4.4 2.5.8-1.3 2.2-2.5 4.4-2.5 3.7 0 5.7 3.9 4.2 7.3C19.5 16.4 12 21 12 21z" fill={color} />
  </svg>
);

/** Linea de latido que se dibuja de izquierda a derecha y desemboca en un corazon que late. */
const Latido: React.FC<{ t: number; w: number; desde: number }> = ({ t, w, desde }) => {
  const p = tramo(t, desde, desde + 0.7, Easing.inOut(Easing.cubic));
  const late = t > desde + 0.7 ? 1 + 0.12 * Math.max(0, Math.sin((t - desde - 0.7) * Math.PI * 4)) ** 3 : tramo(t, desde + 0.55, desde + 0.75);
  const h = 60;
  const d = `M0 ${h / 2} L${w * 0.32} ${h / 2} L${w * 0.38} ${h * 0.15} L${w * 0.45} ${h * 0.9} L${w * 0.51} ${h * 0.05} L${w * 0.57} ${h / 2} L${w * 0.86} ${h / 2}`;
  return (
    <div style={{ position: "relative", width: w, height: h }}>
      <svg width={w} height={h} style={{ position: "absolute", overflow: "visible" }}>
        <path d={d} fill="none" stroke="white" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round"
          pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p}
          style={{ filter: "drop-shadow(0 2px 6px rgba(0,0,0,0.45))" }} />
      </svg>
      <Corazon size={58} style={{ position: "absolute", left: w * 0.86 - 4, top: 1, transform: `scale(${late})`, filter: "drop-shadow(0 3px 8px rgba(0,0,0,0.4))" }} />
    </div>
  );
};

/** Burbujas pastel que suben despacio: dan vida sin tapar a nadie. */
const Burbujas: React.FC<{ t: number; opacidad: number; zona: [number, number] }> = ({ t, opacidad, zona }) => {
  const { width: W, height: H } = useVideoConfig();
  const colores = ["#FFD6E5", "#CFE3FF", "#FFF0C9", "#FFFFFF", "#F9C5D5"];
  return (
    <>
      {Array.from({ length: 9 }).map((_, i) => {
        const x = ((i * 0.618) % 1) * W;
        const r = 26 + ((i * 37) % 30);
        const vel = 40 + ((i * 53) % 60);
        const y0 = zona[0] * H + ((i * 0.37) % 1) * (zona[1] - zona[0]) * H;
        const y = y0 - t * vel;
        const vaiven = Math.sin(t * 1.6 + i) * 14;
        const aparece = tramo(t, 0.1 + (i % 5) * 0.08, 0.6 + (i % 5) * 0.08);
        return (
          <div key={i} style={{
            position: "absolute", left: x + vaiven - r, top: y - r, width: r * 2, height: r * 2, borderRadius: "50%",
            background: `radial-gradient(circle at 35% 30%, white 0%, ${colores[i % colores.length]} 45%, transparent 75%)`,
            opacity: opacidad * aparece * 0.4, filter: "blur(3px)",
          }} />
        );
      })}
    </>
  );
};

/** Texto que sube detras de una mascara. */
const Revela: React.FC<{ t: number; desde: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ t, desde, children, style }) => {
  const p = tramo(t, desde, desde + 0.5, Easing.out(Easing.back(1.3)));
  return (
    <div style={{ overflow: "hidden", paddingBottom: 6 }}>
      <div style={{ transform: `translateY(${(1 - p) * 110}%)`, ...style }}>{children}</div>
    </div>
  );
};

const Antetitulo: React.FC<{ t: number; desde: number; texto: string; color?: string }> = ({ t, desde, texto, color = "white" }) => {
  const raya = tramo(t, desde, desde + 0.5);
  const op = tramo(t, desde + 0.1, desde + 0.4);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 18, opacity: op }}>
      <div style={{ width: 70 * raya, height: 4, background: ROJO, borderRadius: 2 }} />
      <div style={{ fontFamily: MONT, fontWeight: 700, fontSize: 34, letterSpacing: "0.2em", color, textShadow: "0 2px 8px rgba(0,0,0,0.55)" }}>{texto}</div>
      <div style={{ width: 70 * raya, height: 4, background: ROJO, borderRadius: 2 }} />
    </div>
  );
};

const SOMBRA = "0 3px 14px rgba(0,0,0,0.5), 0 1px 3px rgba(0,0,0,0.6)";

const Titulo: React.FC<{ t: number; desde: number; tam?: number }> = ({ t, desde, tam = 1 }) => (
  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", fontFamily: MONT, color: "white", textShadow: SOMBRA, lineHeight: 1.02 }}>
    <Revela t={t} desde={desde}><div style={{ fontWeight: 600, fontSize: 76 * tam, fontStyle: "italic" }}>Día de la escucha</div></Revela>
    <Revela t={t} desde={desde + 0.12}><div style={{ fontWeight: 800, fontSize: 132 * tam, letterSpacing: "-0.02em" }}>a la gestante</div></Revela>
  </div>
);

// --- composiciones --------------------------------------------------------------------------------
const TituloComp: React.FC<{ t: number; dur: number }> = ({ t, dur }) => {
  const { height: H } = useVideoConfig();
  const sale = tramo(t, dur - 0.3, dur, Easing.in(Easing.cubic));
  return (
    <AbsoluteFill>
      {/* degradado oscuro arriba para que el blanco se lea sobre fondos claros (T6) */}
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(10,22,60,0.55) 0%, rgba(10,22,60,0.25) 28%, rgba(10,22,60,0) 42%)", opacity: tramo(t, 0, 0.4) * (1 - sale) }} />
      <Burbujas t={t} opacidad={1 - sale} zona={[0.06, 0.36]} />
      <div style={{
        position: "absolute", top: H * 0.1, left: 0, right: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 18,
        opacity: 1 - sale, filter: sale > 0.01 ? `blur(${sale * 12}px)` : undefined, transform: `translateY(${-sale * 30}px)`,
      }}>
        <Antetitulo t={t} desde={0} texto="SECRETARÍA DE SALUD" />
        <Titulo t={t} desde={0.15} />
        <Latido t={t} w={520} desde={0.55} />
      </div>
    </AbsoluteFill>
  );
};

const CredencialComp: React.FC<{ t: number; dur: number }> = ({ t, dur }) => {
  const { width: W, height: H } = useVideoConfig();
  const abre = tramo(t, 0, 0.45, Easing.out(Easing.cubic));
  const sale = tramo(t, dur - 0.3, dur, Easing.in(Easing.cubic));
  const barra = tramo(t, 0.05, 0.4);
  return (
    <AbsoluteFill>
      <div style={{
        position: "absolute", left: W * 0.06, top: H * 0.64, display: "flex",
        opacity: 1 - sale, transform: `translateX(${(1 - abre) * -60 - sale * 40}px)`,
        filter: sale > 0.01 ? `blur(${sale * 10}px)` : undefined,
      }}>
        <div style={{ width: 14, background: ROJO, borderRadius: "10px 0 0 10px", transform: `scaleY(${barra})`, transformOrigin: "top" }} />
        <div style={{
          background: "rgba(255,255,255,0.96)", padding: "26px 40px 26px 30px", borderRadius: "0 18px 18px 0",
          clipPath: `inset(0 ${(1 - abre) * 100}% 0 0)`, boxShadow: "0 14px 34px rgba(0,0,0,0.3)",
        }}>
          <Revela t={t} desde={0.2}><div style={{ fontFamily: MONT, fontWeight: 800, fontSize: 66, color: MARINO, letterSpacing: "-0.01em" }}>Angélica Sánchez</div></Revela>
          <Revela t={t} desde={0.32}><div style={{ fontFamily: MONT, fontWeight: 600, fontSize: 37, color: AZUL, marginTop: 4 }}>Referente de salud sexual y reproductiva</div></Revela>
          <Revela t={t} desde={0.42}><div style={{ fontFamily: MONT, fontWeight: 700, fontSize: 31, color: ROJO, marginTop: 6, letterSpacing: "0.12em" }}>SECRETARÍA DE SALUD DE PASTO</div></Revela>
        </div>
      </div>
    </AbsoluteFill>
  );
};

const CierreComp: React.FC<{ t: number; dur: number }> = ({ t }) => {
  const { height: H } = useVideoConfig();
  const fondo = tramo(t, 0, 0.6);
  const cifra = Math.round(interpolate(t, [1.0, 2.0], [0, 150], { ...clamp, easing: Easing.out(Easing.cubic) }));
  const opCifra = tramo(t, 0.9, 1.2);
  const firma = tramo(t, 1.9, 2.4);
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(10,22,60,0.72) 0%, rgba(10,22,60,0.45) 34%, rgba(10,22,60,0) 52%)", opacity: fondo }} />
      <Burbujas t={t + 1} opacidad={fondo} zona={[0.05, 0.4]} />
      <div style={{ position: "absolute", top: H * 0.09, left: 0, right: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
        <Antetitulo t={t} desde={0} texto="UNIVERSIDAD AUTÓNOMA" />
        <Titulo t={t} desde={0.15} tam={0.92} />
        <div style={{ opacity: opCifra, display: "flex", alignItems: "center", gap: 16, marginTop: 6, fontFamily: MONT, color: "white", textShadow: SOMBRA }}>
          <Corazon size={44} />
          <div style={{ fontWeight: 600, fontSize: 46 }}>Más de <span style={{ fontWeight: 800, fontSize: 60 }}>{cifra}</span> gestantes convocadas</div>
        </div>
        <div style={{
          opacity: firma, transform: `translateY(${(1 - firma) * 16}px)`, marginTop: 10, background: "rgba(255,255,255,0.95)",
          borderRadius: 40, padding: "12px 34px", fontFamily: MONT, fontWeight: 800, fontSize: 32, color: MARINO, letterSpacing: "0.14em",
          boxShadow: "0 10px 26px rgba(0,0,0,0.3)", borderBottom: `5px solid ${ROJO}`,
        }}>
          SECRETARÍA DE SALUD DE PASTO
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const GestanteMotion: React.FC<{ evento: Id }> = ({ evento }) => {
  useFuentes();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const dur = EVENTOS_GESTANTE.find((e) => e.id === evento)!.dur;
  if (evento === "titulo") return <TituloComp t={t} dur={dur} />;
  if (evento === "credencial") return <CredencialComp t={t} dur={dur} />;
  return <CierreComp t={t} dur={dur} />;
};
