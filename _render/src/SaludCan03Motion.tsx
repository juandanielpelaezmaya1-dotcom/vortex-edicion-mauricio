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
 * Motion graphics de Salud Can, video 03 (saludo de navidad del equipo). Un solo plano de
 * 37 s montado en AE: los tiempos de la tabla PIEZAS_SC3 son los del video (s), sacados de
 * whisper medium (salud-can-video-03/subtitulos/captions.json). Cada pieza se renderiza aparte
 * con alfa y entra como overlay en su `desde`.
 * Render: --props='{"pieza":"..."}' --public-dir=<carpeta con material/fuentes y material/capas>
 *
 * Misma linea grafica que el 01 y el 02: insignias blancas con aro ambar, dibujos de linea de
 * la marca, tarjetas blancas, corazones, azul #0068F0, marino #0B3B6B, ambar #F5A20A.
 */

export const PIEZAS_SC3 = {
  gracias: [1.15, 3.5], // tarjeta azul con el logo completo en «SaludCan», corazones en «gracias»
  anios: [3.62, 6.55], // «Durante 24 años»: cuenta de 0 a 24
  historias: [6.75, 11.15], // album de fotos historias / abrazos / silencios -> sticker de corazon
  huellas: [11.4, 13.6], // «Acompañar la vida de tus mascotas»: rastro de huellas
  cuidados: [17.3, 21.75], // «buenas manos» + fichas cariño / respeto / vocacion
  navidad: [22.95, 29.7], // destello en la estrella del arbol, familia y mascota
  corazones: [29.95, 32.4], // «De corazon a corazon»: dos corazones que se juntan
  fiesta: [35.45, 37.2], // confeti de la marca en el «¡Woo!» del equipo
} as const;
export type PiezaSC3 = keyof typeof PIEZAS_SC3;
export type SaludCan03Props = { pieza: PiezaSC3 };
export const framesSC3 = (p: SaludCan03Props, fps: number) =>
  Math.round((PIEZAS_SC3[p.pieza][1] - PIEZAS_SC3[p.pieza][0]) * fps);

export const AZUL = "#0068F0";
export const MARINO = "#0B3B6B";
export const AMBAR = "#F5A20A";
export const CELESTE = "#7FC0FF";
export const FUENTE = '"Causten Round", sans-serif';
export const ENTRA = Easing.bezier(0.16, 1, 0.3, 1);
export const SUAVE = Easing.bezier(0.45, 0, 0.25, 1);
export const SOMBRA = "0 18px 44px rgba(6,36,74,0.38)";
export const SOMBRA_TXT = "0 4px 22px rgba(6,36,74,0.7), 0 2px 6px rgba(6,36,74,0.55)";

export const useCausten = () => {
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

/** Reloj en segundos DEL VIDEO: r.t = desde + frame / fps. */
export type Reloj = { t: number; fps: number; fin: number };
const useReloj = (pieza: PiezaSC3): Reloj => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const [desde, fin] = PIEZAS_SC3[pieza];
  return { t: desde + frame / fps, fps, fin };
};
export const rango = (t: number, a: number, b: number, ease = ENTRA) =>
  interpolate(t, [a, b], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
export const resorte = (r: Reloj, en: number, damping = 11, stiffness = 140, mass = 0.8) =>
  spring({ frame: Math.round((r.t - en) * r.fps), fps: r.fps, config: { damping, stiffness, mass } });
export const salida = (r: Reloj, d = 0.25) => 1 - rango(r.t, r.fin - d, r.fin - 0.02, SUAVE);

// ---------- formas ----------
const D_CORAZON = "M12 21s-7.5-4.6-9.6-9.2C.9 8.6 2.7 4.5 6.6 4.5c2.2 0 3.9 1.3 5.4 3.2 1.5-1.9 3.2-3.2 5.4-3.2 3.9 0 5.7 4.1 4.2 7.3C19.5 16.4 12 21 12 21z";
export const Corazon: React.FC<{ size: number; color: string; style?: React.CSSProperties }> = ({ size, color, style }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" style={style}>
    <path d={D_CORAZON} fill={color} />
  </svg>
);
export const Estrella: React.FC<{ size: number; color: string; style?: React.CSSProperties }> = ({ size, color, style }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" style={style}>
    <path d="M12 0c.6 6.2 5.8 11.4 12 12-6.2.6-11.4 5.8-12 12-.6-6.2-5.8-11.4-12-12C6.2 11.4 11.4 6.2 12 0z" fill={color} />
  </svg>
);
export const Huella: React.FC<{ size: number; color: string; style?: React.CSSProperties }> = ({ size, color, style }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={style}>
    <ellipse cx="50" cy="66" rx="22" ry="19" fill={color} />
    <ellipse cx="24" cy="44" rx="9.5" ry="12.5" transform="rotate(-18 24 44)" fill={color} />
    <ellipse cx="40" cy="28" rx="9.5" ry="13" transform="rotate(-6 40 28)" fill={color} />
    <ellipse cx="60" cy="28" rx="9.5" ry="13" transform="rotate(6 60 28)" fill={color} />
    <ellipse cx="76" cy="44" rx="9.5" ry="12.5" transform="rotate(18 76 44)" fill={color} />
  </svg>
);
export const Dibujo: React.FC<{ f: string; w: number }> = ({ f, w }) => (
  <Img src={staticFile(`material/capas/dibujos/${f}.png`)} style={{ width: w, height: w, objectFit: "contain" }} />
);
/** Logo completo (las cuatro capas del lienzo 3556x3184; el logo ocupa x 163-3396, y 17-3165).
 *  Cada capa entra por su lado: simbolo de arriba baja, el de abajo sube, el nombre aparece. */
export const Logo: React.FC<{ r: Reloj; en: number; w: number; color?: string }> = ({ r, en, w, color }) => {
  const esc = w / 3233;
  // Las capas son blancas; con `color` se pintan con la capa como mascara (logo azul sobre blanco).
  const capa = (n: string, k: number, dy: number) => {
    const src = staticFile(`material/capas/${n}.png`);
    const st: React.CSSProperties = {
      position: "absolute", left: -163 * esc, top: -17 * esc, width: 3556 * esc, height: 3184 * esc,
      opacity: k, transform: `translateY(${(1 - k) * dy}px)`, filter: k < 1 ? `blur(${(1 - k) * 6}px)` : undefined,
    };
    return color
      ? <div style={{ ...st, background: color, WebkitMaskImage: `url(${src})`, WebkitMaskSize: "100% 100%", maskImage: `url(${src})`, maskSize: "100% 100%" }} />
      : <Img src={src} style={st} />;
  };
  return (
    <div style={{ position: "relative", width: w, height: 3148 * esc }}>
      {capa("simbolo-arriba", rango(r.t, en + 0.1, en + 0.45), -40)}
      {capa("simbolo-abajo", rango(r.t, en + 0.18, en + 0.53), 40)}
      {capa("wordmark", rango(r.t, en + 0.4, en + 0.75), 24)}
      {capa("casa-veterinaria", rango(r.t, en + 0.55, en + 0.9), 16)}
    </div>
  );
};

/** Insignia redonda: disco con resorte, aro ambar que se dibuja y lo que vaya adentro. */
export const Insignia: React.FC<{ r: Reloj; en: number; x: number; y: number; d: number; azul?: boolean; escala?: number; children: React.ReactNode }> = ({
  r, en, x, y, d, azul, escala = 1, children,
}) => {
  const e = resorte(r, en, 10, 150, 0.7);
  const aro = rango(r.t, en + 0.05, en + 0.55);
  const flota = Math.sin((r.t - en) * 2.4) * 5;
  const R = d / 2 + 9;
  const largo = 2 * Math.PI * R;
  return (
    <div style={{ position: "absolute", left: x - d / 2, top: y - d / 2 + flota, width: d, height: d, transform: `scale(${e * escala})`, opacity: r.t >= en ? 1 : 0 }}>
      <div style={{ position: "absolute", inset: 0, borderRadius: "50%", background: azul ? AZUL : "#FFFFFF", boxShadow: SOMBRA, overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center" }}>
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
export const Corazones: React.FC<{ r: Reloj; en: number; x: number; y: number; n: number; semilla: string; abanico?: number }> = ({ r, en, x, y, n, semilla, abanico = 260 }) => (
  <>
    {Array.from({ length: n }, (_, i) => {
      const e0 = en + i * 0.12;
      const dt = r.t - e0;
      if (dt < 0) return null;
      const px = x + (random(`${semilla}x${i}`) - 0.5) * abanico + Math.sin(dt * 3 + i) * 18;
      const py = y - 40 - dt * (190 + random(`${semilla}v${i}`) * 90);
      const tam = 30 + random(`${semilla}t${i}`) * 28;
      return (
        <Corazon key={i} size={tam} color={i % 2 ? AMBAR : "#FFFFFF"}
          style={{ position: "absolute", left: px - tam / 2, top: py, transform: `scale(${resorte(r, e0, 9, 170, 0.6)})`, opacity: 1 - rango(dt, 0.9, 1.5), filter: "drop-shadow(0 4px 8px rgba(6,36,74,0.35))" }} />
      );
    })}
  </>
);

/** Chispas en anillo (estrellas de cuatro puntas) que salen de un punto. */
export const Chispas: React.FC<{ r: Reloj; en: number; x: number; y: number; n: number; radio: number; tam?: number }> = ({ r, en, x, y, n, radio, tam = 30 }) => (
  <>
    {Array.from({ length: n }, (_, i) => {
      const dt = r.t - en;
      if (dt < 0) return null;
      const ang = (i / n) * Math.PI * 2 + 0.3;
      const dist = radio + rango(dt, 0, 0.6) * radio * 0.9;
      const s = tam + (i % 3) * 8;
      return (
        <Estrella key={i} size={s} color={i % 2 ? AMBAR : "#FFFFFF"}
          style={{ position: "absolute", left: x + Math.cos(ang) * dist - s / 2, top: y + Math.sin(ang) * dist - s / 2, opacity: 1 - rango(dt, 0.35, 0.8), filter: "drop-shadow(0 2px 6px rgba(6,36,74,0.4))" }} />
      );
    })}
  </>
);

/** Confeti con fisica simple (el del video 01): sale de `origen` con un abanico de velocidades. */
export const Confeti: React.FC<{ r: Reloj; en: number; n: number; origen: { x: number; y: number }; angulo: number; abanico: number; vel: [number, number]; semilla: string }> = ({
  r, en, n, origen, angulo, abanico, vel, semilla,
}) => {
  const dt = r.t - en;
  if (dt < 0) return null;
  const COLORES = [AZUL, AMBAR, "#FFFFFF", MARINO, CELESTE, AMBAR];
  return (
    <>
      {Array.from({ length: n }, (_, i) => {
        const rnd = (k: string) => random(`${semilla}-${k}-${i}`);
        const a = ((angulo + (rnd("a") - 0.5) * abanico) * Math.PI) / 180;
        const v = vel[0] + rnd("v") * (vel[1] - vel[0]);
        const arrastre = Math.min(dt, 0.6) + Math.max(0, dt - 0.6) * 0.35;
        const x = origen.x + Math.cos(a) * v * arrastre + Math.sin(dt * 4 + i) * 22 * Math.min(1, dt);
        const y = origen.y - Math.sin(a) * v * arrastre + 0.5 * 1500 * Math.max(0, dt - 0.35) ** 2 * 0.35;
        const tam = (14 + rnd("t") * 16) * 0.8;
        const forma = rnd("f");
        const giro = dt * (200 + rnd("g") * 500) * (rnd("s") > 0.5 ? 1 : -1);
        const aleteo = Math.abs(Math.cos(dt * (6 + rnd("w") * 6) + i));
        return (
          <div key={i} style={{
            position: "absolute", left: x, top: y, width: tam, height: forma < 0.55 ? tam * 0.45 : tam,
            background: COLORES[i % COLORES.length], borderRadius: forma < 0.55 ? 3 : forma < 0.8 ? "50%" : 4,
            transform: `rotate(${giro}deg) scaleY(${0.25 + aleteo * 0.75})`, boxShadow: "0 2px 4px rgba(0,0,0,0.15)",
          }} />
        );
      })}
    </>
  );
};

// ---------- piezas ----------

/** «Salud Can quiere decirte gracias»: insignia blanca redonda con el logo completo en azul (se arma por
 *  capas), centrada debajo de la cabeza; corazones en «gracias». */
const Gracias: React.FC = () => {
  const r = useReloj("gracias");
  const { width, height } = useVideoConfig();
  const X = width * 0.5, Y = height * 0.515, EN = 1.25;
  return (
    <AbsoluteFill style={{ opacity: salida(r, 0.22) }}>
      <Corazones r={r} en={3.12} x={X} y={Y - 120} n={5} semilla="gr" abanico={300} />
      <Insignia r={r} en={EN} x={X} y={Y} d={320}>
        <Logo r={r} en={EN} w={215} color={AZUL} />
      </Insignia>
    </AbsoluteFill>
  );
};

/** «Durante 24 años»: el numero rueda de 0 a 24 sobre la cabeza y salen chispas. */
const Anios: React.FC = () => {
  useCausten();
  const r = useReloj("anios");
  const { width, height } = useVideoConfig();
  const EN = 3.72, N = 4.62, ANIOS = 4.98;
  const fuera = salida(r, 0.25);
  const cuenta = Math.round(interpolate(r.t, [EN + 0.1, N + 0.1], [0, 24], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.bezier(0.3, 0, 0.2, 1) }));
  const golpe = resorte(r, N + 0.1, 7, 220, 0.5);
  const a = rango(r.t, ANIOS - 0.12, ANIOS + 0.25);
  const entra = resorte(r, EN, 11, 150, 0.7);
  const X = width * 0.5, Y = height * 0.165;
  return (
    <AbsoluteFill style={{ opacity: fuera, transform: `scale(${0.9 + fuera * 0.1})`, transformOrigin: `${X}px ${Y}px` }}>
      <div style={{
        position: "absolute", left: X - 300, top: Y - 160, width: 600, height: 320, fontFamily: FUENTE, textAlign: "center",
        color: "#FFFFFF", textShadow: SOMBRA_TXT, transform: `scale(${entra})`, opacity: Math.min(1, entra * 2),
      }}>
        <div style={{ fontWeight: 700, fontSize: 200, lineHeight: 0.95, transform: `scale(${r.t > N ? 1 + (1 - golpe) * 0.2 : 1})` }}>{cuenta}</div>
        <div style={{ fontWeight: 700, fontSize: 84, lineHeight: 1, color: AMBAR, opacity: a, transform: `translateY(${(1 - a) * 18}px)` }}>años</div>
      </div>
      <Chispas r={r} en={N + 0.1} x={X} y={Y - 50} n={10} radio={150} />
    </AbsoluteFill>
  );
};

/** historias / abrazos / silencios: un album de fotos instantaneas (dibujo de la marca + la palabra)
 *  que caen una a una inclinadas; en «corazon» se apilan al centro y les cae encima un sticker de corazon. */
const Historias: React.FC = () => {
  useCausten();
  const r = useReloj("historias");
  const { width, height } = useVideoConfig();
  const Y = height * 0.15, FW = 210, FH = 250;
  const fotos: [string, string, number, number, number][] = [
    ["01", "historias", 6.92, 0.2, -8], ["21", "abrazos", 7.74, 0.5, 4], ["16", "silencios", 8.48, 0.8, -3],
  ];
  const juntar = rango(r.t, 10.2, 10.6, Easing.bezier(0.6, 0, 0.4, 1)); // «con el corazon»
  const sticker = resorte(r, 10.62, 7, 200, 0.5);
  const late = 1 + 0.06 * Math.sin(Math.max(0, r.t - 10.75) * 10);
  const XC = width * 0.5;
  return (
    <AbsoluteFill style={{ opacity: salida(r, 0.3), fontFamily: FUENTE }}>
      {fotos.map(([f, palabra, en, px, giro], i) => {
        const e = resorte(r, en, 12, 160, 0.8);
        if (r.t < en) return null;
        const x = width * px + (XC - width * px) * juntar;
        const g = giro * (1 - juntar) + (i - 1) * 6 * juntar; // al apilarse quedan en abanico
        return (
          <div key={f} style={{
            position: "absolute", left: x - FW / 2, top: Y - FH / 2, width: FW, height: FH, background: "#FFFFFF", borderRadius: 10,
            boxShadow: SOMBRA, padding: 14, boxSizing: "border-box", display: "flex", flexDirection: "column", alignItems: "center",
            transform: `translateY(${(1 - e) * -160}px) rotate(${g + (1 - e) * 14}deg) scale(${0.8 + e * 0.2})`, opacity: Math.min(1, e * 2), zIndex: i,
          }}>
            <div style={{ width: FW - 28, height: FW - 40, borderRadius: 6, background: "#E6F0FF", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Dibujo f={f} w={FW - 64} />
            </div>
            <div style={{ marginTop: 8, fontWeight: 700, fontSize: 30, color: MARINO }}>{palabra}</div>
          </div>
        );
      })}
      {r.t >= 10.62 && (
        <>
          <Corazones r={r} en={10.7} x={XC} y={Y} n={6} semilla="hi" />
          <svg width={150} height={150} viewBox="-1 -1 26 26" style={{ position: "absolute", left: XC + 40, top: Y - 150, transform: `rotate(12deg) scale(${sticker * late})`, filter: "drop-shadow(0 6px 14px rgba(6,36,74,0.45))", overflow: "visible", zIndex: 5 }}>
            <path d={D_CORAZON} fill={AMBAR} stroke="#FFFFFF" strokeWidth={1.8} strokeLinejoin="round" />
          </svg>
        </>
      )}
    </AbsoluteFill>
  );
};

/** «Acompañar la vida de tus mascotas»: huellas blancas que caminan subiendo por la izquierda. */
const Huellas: React.FC = () => {
  const r = useReloj("huellas");
  const { width, height } = useVideoConfig();
  const N = 7;
  return (
    <AbsoluteFill style={{ opacity: salida(r, 0.3) }}>
      {Array.from({ length: N }, (_, i) => {
        const en = 11.5 + i * 0.2;
        const dt = r.t - en;
        if (dt < 0) return null;
        const x = width * (i % 2 ? 0.16 : 0.09);
        const y = height * (0.72 - i * 0.065);
        const op = rango(dt, 0, 0.15) * (1 - rango(dt, 0.9, 1.4));
        const s = resorte(r, en, 9, 200, 0.5);
        return (
          <Huella key={i} size={78} color={i % 3 === 2 ? AMBAR : "#FFFFFF"}
            style={{ position: "absolute", left: x - 39, top: y - 39, opacity: op, transform: `rotate(${i % 2 ? 14 : -6}deg) scale(${s})`, filter: "drop-shadow(0 3px 8px rgba(6,36,74,0.45))" }} />
        );
      })}
    </AbsoluteFill>
  );
};

/** «en buenas manos» (insignia de las manos en corazon) + fichas cariño / respeto / vocacion. */
const Cuidados: React.FC = () => {
  useCausten();
  const r = useReloj("cuidados");
  const { width, height } = useVideoConfig();
  const fuera = salida(r);
  const TIT = 18.04;
  const items: [string, number][] = [["Cariño", 18.92], ["Respeto", 19.84], ["Vocación", 20.84]];
  const Y0 = height * 0.47;
  const tt = rango(r.t, TIT - 0.05, TIT + 0.35);
  const raya = rango(r.t, TIT + 0.05, TIT + 0.55);
  return (
    <AbsoluteFill style={{ opacity: fuera, fontFamily: FUENTE }}>
      <Insignia r={r} en={17.45} x={width * 0.8} y={height * 0.155} d={180}>
        <Dibujo f="07" w={120} />
      </Insignia>
      <div style={{ position: "absolute", top: Y0 - 130, width, display: "flex", alignItems: "center", justifyContent: "center", gap: 22, opacity: tt, transform: `translateY(${(1 - tt) * 20}px)` }}>
        <div style={{ height: 5, width: 70 * raya, background: AMBAR, borderRadius: 3 }} />
        <div style={{ color: "#FFFFFF", fontWeight: 700, fontSize: 44, letterSpacing: 6, textTransform: "uppercase", textShadow: "0 3px 12px rgba(6,36,74,0.7)" }}>Cuidados con</div>
        <div style={{ height: 5, width: 70 * raya, background: AMBAR, borderRadius: 3 }} />
      </div>
      {items.map(([txt, en], i) => {
        const e = resorte(r, en - 0.08, 12, 170, 0.7);
        const check = rango(r.t, en + 0.15, en + 0.5);
        return (
          <div key={txt} style={{ position: "absolute", top: Y0 + i * 150 - 56, width, display: "flex", justifyContent: "center", opacity: r.t >= en - 0.08 ? Math.min(1, e * 2) : 0 }}>
            <div style={{
              display: "flex", alignItems: "center", gap: 22, height: 112, padding: "0 46px 0 14px", borderRadius: 56,
              background: "#FFFFFF", boxShadow: SOMBRA, transform: `translateY(${(1 - e) * 70}px) scale(${0.85 + e * 0.15}) rotate(${(1 - e) * (i % 2 ? 4 : -4)}deg)`,
            }}>
              <div style={{ width: 84, height: 84, borderRadius: "50%", background: AZUL, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Corazon size={46} color="#FFFFFF" style={{ transform: `scale(${check})` }} />
              </div>
              <div style={{ fontWeight: 700, fontSize: 54, color: MARINO, whiteSpace: "nowrap" }}>{txt}</div>
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

/** Arbol: destello en la estrella en «Navidad»; insignias de familia y mascota al final. */
const Navidad: React.FC = () => {
  const r = useReloj("navidad");
  const { width, height } = useVideoConfig();
  const SX = width * ESTRELLA.x, SY = height * ESTRELLA.y, EN = 23.1;
  const dt = r.t - EN;
  const brillo = rango(dt, 0, 0.18) * (1 - rango(dt, 0.35, 1.1, SUAVE));
  const giro = dt * 40;
  return (
    <AbsoluteFill style={{ opacity: salida(r, 0.3) }}>
      {dt >= 0 && (
        <>
          <div style={{ position: "absolute", left: SX - 170, top: SY - 170, width: 340, height: 340, borderRadius: "50%", opacity: brillo * 0.85,
            background: "radial-gradient(circle, rgba(255,240,200,0.95) 0%, rgba(245,162,10,0.45) 30%, rgba(245,162,10,0) 70%)" }} />
          <Estrella size={150} color="#FFFFFF" style={{ position: "absolute", left: SX - 75, top: SY - 75, opacity: brillo, transform: `rotate(${giro}deg) scale(${0.6 + brillo * 0.5})` }} />
          <Chispas r={r} en={EN + 0.05} x={SX} y={SY} n={8} radio={110} tam={26} />
        </>
      )}
      <Insignia r={r} en={28.3} x={width * 0.2} y={height * 0.3} d={160}>
        <Dibujo f="17" w={110} />
      </Insignia>
      <Insignia r={r} en={28.95} x={width * 0.8} y={height * 0.3} d={160}>
        <Dibujo f="21" w={110} />
      </Insignia>
    </AbsoluteFill>
  );
};
/** La estrella del arbol en el cuadro (fraccion), medida en el 23,1 s. */
const ESTRELLA = { x: 0.445, y: 0.035 };

/** «De corazon a corazon»: un corazon a cada lado; en el segundo «corazon» se juntan y laten. */
const DosCorazones: React.FC = () => {
  const r = useReloj("corazones");
  const { width, height } = useVideoConfig();
  const Y = height * 0.22, S = 130;
  const junta = rango(r.t, 31.2, 31.6, Easing.bezier(0.6, 0, 0.3, 1));
  const uno = resorte(r, 30.6, 9, 170, 0.6);
  const otro = resorte(r, 30.9, 9, 170, 0.6);
  const grande = resorte(r, 31.55, 7, 200, 0.5);
  const late = 1 + 0.07 * Math.sin(Math.max(0, r.t - 31.6) * 10);
  const lados: [number, number][] = [[0.2, uno], [0.8, otro]];
  return (
    <AbsoluteFill style={{ opacity: salida(r, 0.3) }}>
      {junta < 1 && lados.map(([px, e], i) => {
        const x = width * px + (width * 0.5 - width * px) * junta;
        return (
          <svg key={i} width={S} height={S} viewBox="-1 -1 26 26" style={{ position: "absolute", left: x - S / 2, top: Y - S / 2, transform: `scale(${e * (1 - junta * 0.3)})`, filter: "drop-shadow(0 6px 14px rgba(6,36,74,0.45))", overflow: "visible" }}>
            <path d={D_CORAZON} fill={i ? AMBAR : "#FFFFFF"} stroke={i ? "#FFFFFF" : AMBAR} strokeWidth={1.4} />
          </svg>
        );
      })}
      {r.t >= 31.55 && (
        <>
          <Corazones r={r} en={31.6} x={width * 0.5} y={Y} n={6} semilla="dc" />
          <svg width={210} height={210} viewBox="-1 -1 26 26" style={{ position: "absolute", left: width * 0.5 - 105, top: Y - 105, transform: `scale(${grande * late})`, filter: "drop-shadow(0 6px 14px rgba(6,36,74,0.45))", overflow: "visible" }}>
            <path d={D_CORAZON} fill={AMBAR} stroke="#FFFFFF" strokeWidth={1.6} strokeLinejoin="round" />
          </svg>
        </>
      )}
    </AbsoluteFill>
  );
};

/** «les deseamos SaludCan ¡Woo!»: dos tandas de confeti de la marca desde abajo. */
const Fiesta: React.FC = () => {
  const r = useReloj("fiesta");
  const { width, height } = useVideoConfig();
  return (
    <AbsoluteFill>
      <Confeti r={r} en={35.62} n={60} origen={{ x: width * 0.05, y: height * 0.8 }} angulo={70} abanico={40} vel={[1500, 2300]} semilla="iz" />
      <Confeti r={r} en={35.7} n={60} origen={{ x: width * 0.95, y: height * 0.8 }} angulo={110} abanico={40} vel={[1500, 2300]} semilla="de" />
    </AbsoluteFill>
  );
};

const PIEZA: Record<PiezaSC3, React.FC> = {
  gracias: Gracias, anios: Anios, historias: Historias, huellas: Huellas,
  cuidados: Cuidados, navidad: Navidad, corazones: DosCorazones, fiesta: Fiesta,
};

export const SaludCan03Motion: React.FC<SaludCan03Props> = ({ pieza }) => {
  const C = PIEZA[pieza];
  return (
    <AbsoluteFill>
      <C />
    </AbsoluteFill>
  );
};
