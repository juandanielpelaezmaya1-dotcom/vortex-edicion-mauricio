import React from "react";
import { AbsoluteFill, Easing, OffthreadVideo, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { DejasteHuellaLogo } from "./DejasteHuellaLogo";

/**
 * Cierre de Dejaste Huella Funeraria (sede Ipiales): el dron llega rapido a la fachada,
 * la camara se acerca al logo dorado, el logo de la fachada brilla y de el se abre la
 * animacion del logo (acelerada) con los contactos.
 * Render con --public-dir=<proyecto>: necesita material/dron-rampa.mp4 (motion/rampa-dron.py)
 * y material/capas/ (copia de dejaste-huella-logo/material/capas).
 */

// Tabla de tiempos (s). Una correccion es cambiar un numero.
export const CIERRE = {
  llegada: 3.14, // termina la rampa del dron: desde aqui el cuadro esta quieto
  acercar: [3.0, 4.05],
  brillo: [3.55, 4.15], // barrido de luz sobre el logo de la fachada
  resplandor: [3.8, 4.3],
  abrir: [4.1, 4.6], // la luz blanca se abre desde el logo
  logo: 4.1, // arranca la animacion del logo
  velocidadLogo: 2,
  sostener: 3.25, // cuanto dura el logo (ya acelerado) en pantalla
};
export const framesCierre = (fps: number) => Math.round((CIERRE.logo + CIERRE.sostener) * fps);

// Logo de la fachada en el ultimo cuadro del dron (px de 1080x1920)
const LOGO = { x: 100, y: 760, w: 770, h: 310 };
const CX = LOGO.x + LOGO.w / 2;
const CY = LOGO.y + LOGO.h / 2;
const ZOOM = 1.32;

export type CierreProps = { contactos: string[]; rotulo?: string };

export const DHCierre: React.FC<CierreProps> = ({ contactos, rotulo }) => {
  const frame = useCurrentFrame();
  const { fps, width: W, height: H } = useVideoConfig();
  const t = frame / fps;
  const SUAVE = Easing.bezier(0.45, 0, 0.25, 1);
  const v = (a: number, b: number, de: number, a2: number, ease = SUAVE) =>
    interpolate(t, [a, b], [de, a2], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });

  // acercamiento: el centro del logo viaja al centro del cuadro mientras escala
  const k = v(CIERRE.acercar[0], CIERRE.acercar[1], 0, 1);
  const esc = 1 + (ZOOM - 1) * k;
  const dx = (W / 2 - CX) * k;
  const dy = (H * 0.47 - CY) * k;
  // centro del logo en pantalla (para el brillo y la apertura)
  const sx = W / 2 + (CX - W / 2) * esc + dx * 1;
  const sy = H / 2 + (CY - H / 2) * esc + dy * 1;

  const pb = v(CIERRE.brillo[0], CIERRE.brillo[1], 0, 1);
  const res = interpolate(t, [CIERRE.resplandor[0], (CIERRE.resplandor[0] + CIERRE.resplandor[1]) / 2, CIERRE.resplandor[1]], [0, 1, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const ab = v(CIERRE.abrir[0], CIERRE.abrir[1], 0, 1, Easing.bezier(0.6, 0, 0.2, 1));
  const radio = ab * Math.hypot(W, H) * 1.05;
  const lw = LOGO.w * esc;
  const lh = LOGO.h * esc;

  return (
    <AbsoluteFill style={{ background: "#fff", overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: `translate(${dx}px, ${dy}px) scale(${esc})`, transformOrigin: `${W / 2}px ${H / 2}px` }}>
        <OffthreadVideo src={staticFile("material/dron-rampa.mp4")} muted />
      </AbsoluteFill>
      {/* barrido de luz y resplandor dorado sobre el logo de la fachada */}
      {pb > 0 && pb < 1 ? (
        <div style={{
          position: "absolute", left: sx - lw / 2, top: sy - lh / 2, width: lw, height: lh, mixBlendMode: "screen",
          background: `linear-gradient(105deg, transparent ${pb * 160 - 40}%, rgba(255,244,210,1) ${pb * 160 - 30}%, transparent ${pb * 160 - 20}%)`,
          filter: "blur(10px)",
        }} />
      ) : null}
      {res > 0 ? (
        <div style={{
          position: "absolute", left: sx - lw, top: sy - lw, width: lw * 2, height: lw * 2, borderRadius: "50%",
          mixBlendMode: "screen", opacity: res,
          background: "radial-gradient(circle, rgba(255,250,235,1) 0%, rgba(255,226,160,0.8) 22%, rgba(255,214,140,0.35) 42%, transparent 66%)",
        }} />
      ) : null}
      {/* la luz blanca se abre desde el logo y adentro arranca la animacion */}
      {ab > 0 ? (
        <AbsoluteFill style={{ clipPath: `circle(${radio}px at ${sx}px ${sy}px)` }}>
          <Sequence from={Math.round(CIERRE.logo * fps)} layout="none">
            <AbsoluteFill>
              <DejasteHuellaLogo apilado contactos={contactos} rotulo={rotulo} velocidad={CIERRE.velocidadLogo} />
            </AbsoluteFill>
          </Sequence>
        </AbsoluteFill>
      ) : null}
      {ab > 0 && ab < 1 ? (
        <div style={{
          position: "absolute", left: sx - radio, top: sy - radio, width: radio * 2, height: radio * 2, borderRadius: "50%",
          boxShadow: `0 0 ${60 + 80 * (1 - ab)}px ${30 * (1 - ab)}px rgba(255,236,200,${0.9 * (1 - ab)})`,
        }} />
      ) : null}
    </AbsoluteFill>
  );
};
