import React, { useEffect, useState } from "react";
import {
  AbsoluteFill,
  Easing,
  cancelRender,
  continueRender,
  delayRender,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import inter from "./fuentes/inter.ttf";
// Vectores sacados de los PNG maestros del design system (8 aspas + V R T E X).
import vectores from "./vortex-logo-vectores.json";

/**
 * Animacion del logo de Vortex, 8 s. Arma el isotipo linea por linea (cada aspa entra
 * girada y se dibuja), lo lleva a su lugar como la O del wordmark girando en antihorario
 * (design system: el vortice es el unico gesto de marca y gira asi), arma cada letra desde
 * franjas desplazadas, recorre la marca con un brillo y escribe el tagline.
 */

const NAVY = "#060835";
const ROYAL = "#305aa3";
const SKY = "#7cb9f2";
const FOG = "#d4d5d5";
const ENTRA = Easing.bezier(0.2, 0.7, 0.2, 1);
const VIAJE = Easing.bezier(0.65, 0, 0.35, 1);

type Aspa = { d: string; ang: number; largo: number };
type Letra = { letra: string; d: string; caja: number[]; largo: number };
const ISO = vectores.isotipo as { caja: number[]; centro: number[]; aspas: Aspa[] };
const WM = vectores.wordmark as { ancho: number; alto: number; letras: Letra[] };
const LETRAS = WM.letras.filter((l) => l.letra !== "O");
// La O del wordmark (medida en el PNG): centro y diametro en px del archivo.
const O_CENTRO = [414, 145.5];
const O_DIAM = 290;
const TAGLINE = "Un giro hacia el éxito.";

const usarInter = () => {
  const [espera] = useState(() => delayRender("Inter"));
  useEffect(() => {
    const f = new FontFace("Inter", `url(${inter}) format("truetype")`, { weight: "100 900" });
    f.load()
      .then((c) => {
        document.fonts.add(c);
        continueRender(espera);
      })
      .catch((e: unknown) => cancelRender(e));
  }, [espera]);
};

export const LogoVortex: React.FC = () => {
  usarInter();
  const frame = useCurrentFrame();
  const { fps, width: W, height: H } = useVideoConfig();
  const t = frame / fps;
  const v = (a: number, b: number, de: number, a2: number, ease = ENTRA) =>
    interpolate(t, [a, b], [de, a2], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });

  const horizontal = W > H;
  const cx = W / 2;
  const cy = H / 2;
  const base = Math.min(W, H);

  // --- Wordmark final ---
  const wmAncho = horizontal ? 0.46 * W : 0.74 * W;
  const k = wmAncho / WM.ancho;
  const wmAlto = WM.alto * k;
  const wmX = cx - wmAncho / 2;
  const wmY = cy - wmAlto / 2 - 0.02 * H;

  // --- Isotipo: de grande al centro a ser la O ---
  const grande = base * 0.56;
  const chico = O_DIAM * k;
  const destinoX = wmX + O_CENTRO[0] * k;
  const destinoY = wmY + O_CENTRO[1] * k;
  const viaje = v(2.7, 3.7, 0, 1, VIAJE);
  const isoX = cx + (destinoX - cx) * viaje;
  const isoY = cy + (destinoY - cy) * viaje;
  const isoD = grande + (chico - grande) * viaje;
  const isoK = isoD / ISO.caja[2];
  // Antihorario: el angulo baja. Llega girando desde 300° y da una vuelta mas al viajar.
  const giro = v(0.5, 2.7, 300, 0, Easing.out(Easing.cubic)) + v(2.7, 3.7, 360, 0, VIAJE);
  const [icx, icy] = ISO.centro;
  const trazoIso = 2.4 / isoK; // px de pantalla -> unidades del isotipo

  // --- Fondo tecnologico ---
  const grilla = v(0, 1.0, 0, 0.55) * v(5.5, 7.5, 1, 0.45);
  const paso = base / 18;
  const deriva = (t * paso * 0.25) % paso;
  const barrido = v(0.15, 1.35, -0.05, 1.05, Easing.inOut(Easing.quad));
  const hud = v(0.15, 0.85, 0, 1);
  const hudOp = v(0.15, 0.4, 0, 0.9) * v(5.0, 7.0, 1, 0.35);
  const anillos = v(0.35, 1.15, 0, 1);
  const anillosOp = v(0.35, 0.6, 0, 0.8) * v(2.1, 2.7, 1, 0);

  // --- Brillo que recorre la marca ---
  const brillo = v(4.45, 5.45, -0.3, 1.3, Easing.inOut(Easing.quad));
  // Linea que corre por el borde de cada aspa ya armada.
  const corre = v(4.3, 6.6, 0, 1, Easing.linear);
  const correOp = v(4.3, 4.6, 0, 1) * v(6.2, 6.6, 1, 0);

  // --- Tagline ---
  const raya = v(4.9, 5.4, 0, 1);
  const escritos = Math.floor(v(5.25, 6.35, 0, TAGLINE.length, Easing.linear));
  const cursor = t >= 5.1 && t < 7.2 && Math.floor(t * 2.4) % 2 === 0;
  const rayaY = wmY + wmAlto + 0.075 * wmAncho;
  const tagTam = 0.056 * wmAncho;

  const esquina = (x: number, y: number, sx: number, sy: number, i: number) => {
    const l = base * 0.075;
    return (
      <path
        key={i}
        d={`M ${x + sx * l} ${y} L ${x} ${y} L ${x} ${y + sy * l}`}
        fill="none"
        stroke={SKY}
        strokeWidth={2}
        pathLength={1}
        strokeDasharray="1 1"
        strokeDashoffset={1 - hud}
        opacity={hudOp}
      />
    );
  };
  const m = base * 0.07;

  return (
    <AbsoluteFill style={{ backgroundColor: NAVY }}>
      {/* Acercamiento lento de camara desde que la marca queda armada: el reposo no se ve muerto. */}
      <AbsoluteFill style={{ transform: `scale(${v(3.7, 8, 1, 1.045, Easing.linear)})` }}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        <defs>
          <radialGradient id="luz" cx="50%" cy="46%" r="65%">
            <stop offset="0%" stopColor={ROYAL} stopOpacity={0.42} />
            <stop offset="55%" stopColor={ROYAL} stopOpacity={0.1} />
            <stop offset="100%" stopColor={NAVY} stopOpacity={0} />
          </radialGradient>
          <radialGradient id="mascaraGrilla" cx="50%" cy="48%" r="55%">
            <stop offset="0%" stopColor="#fff" stopOpacity={1} />
            <stop offset="100%" stopColor="#fff" stopOpacity={0} />
          </radialGradient>
          <mask id="enfoque">
            <rect width={W} height={H} fill="url(#mascaraGrilla)" />
          </mask>
          <pattern id="grilla" width={paso} height={paso} patternUnits="userSpaceOnUse" x={0} y={deriva}>
            <path d={`M ${paso} 0 L 0 0 L 0 ${paso}`} fill="none" stroke={SKY} strokeWidth={1} strokeOpacity={0.24} />
          </pattern>
          <linearGradient id="barrido" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor={SKY} stopOpacity={0} />
            <stop offset="1" stopColor={SKY} stopOpacity={0.55} />
          </linearGradient>
          <linearGradient id="relleno" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="1" stopColor="#e6f1fc" />
          </linearGradient>
          <linearGradient id="brillo" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#fff" stopOpacity={0} />
            <stop offset="0.5" stopColor={SKY} stopOpacity={0.95} />
            <stop offset="1" stopColor="#fff" stopOpacity={0} />
          </linearGradient>
          {/* La marca entera como recorte, para que el brillo solo se vea sobre ella. */}
          <clipPath id="marca">
            <g transform={`translate(${wmX} ${wmY}) scale(${k})`}>
              {LETRAS.map((l) => (
                <path key={l.letra} d={l.d} fillRule="evenodd" />
              ))}
            </g>
            <g transform={`translate(${destinoX} ${destinoY}) scale(${chico / ISO.caja[2]}) translate(${-icx} ${-icy})`}>
              {ISO.aspas.map((a, i) => (
                <path key={i} d={a.d} />
              ))}
            </g>
          </clipPath>
          {/* Franjas para armar cada letra desde pedazos desplazados. */}
          {[0, 1, 2, 3].map((b) => (
            <clipPath key={b} id={`franja${b}`}>
              <rect x={-50} y={(b * WM.alto) / 4 - 1} width={WM.ancho + 100} height={WM.alto / 4 + 2} />
            </clipPath>
          ))}
        </defs>

        {/* Fondo: luz, grilla que deriva, barrido de escaneo, esquinas de visor */}
        <rect width={W} height={H} fill="url(#luz)" />
        <rect width={W} height={H} fill="url(#grilla)" mask="url(#enfoque)" opacity={grilla} />
        {barrido > -0.05 && barrido < 1.05 ? (
          <rect x={0} y={barrido * H - H * 0.035} width={W} height={H * 0.035} fill="url(#barrido)" opacity={0.35} />
        ) : null}
        {barrido > -0.05 && barrido < 1.05 ? (
          <rect x={0} y={barrido * H - 0.75} width={W} height={1.5} fill={SKY} opacity={0.9} />
        ) : null}
        {esquina(m, m, 1, 1, 0)}
        {esquina(W - m, m, -1, 1, 1)}
        {esquina(m, H - m, 1, -1, 2)}
        {esquina(W - m, H - m, -1, -1, 3)}

        {/* Anillos guia: el borde del vortice y su hueco central (0,46 X) */}
        <g opacity={anillosOp}>
          <circle cx={cx} cy={cy} r={grande * 0.53} fill="none" stroke={SKY} strokeWidth={1.5}
            pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - anillos} transform={`rotate(-90 ${cx} ${cy})`} />
          <circle cx={cx} cy={cy} r={grande * 0.235} fill="none" stroke={SKY} strokeWidth={1.5}
            pathLength={1} strokeDasharray="1 1" strokeDashoffset={-(1 - anillos)} transform={`rotate(90 ${cx} ${cy})`} />
          {[0, 45, 90, 135].map((a) => (
            <line key={a} x1={cx} y1={cy - grande * 0.6 * anillos} x2={cx} y2={cy + grande * 0.6 * anillos}
              stroke={SKY} strokeWidth={1} strokeOpacity={0.25} transform={`rotate(${a} ${cx} ${cy})`} />
          ))}
        </g>

        {/* Isotipo: cada aspa entra girada y chica, se dibuja su contorno y se llena */}
        <g transform={`translate(${isoX} ${isoY}) rotate(${giro}) scale(${isoK}) translate(${-icx} ${-icy})`}>
          {ISO.aspas.map((a, i) => {
            const t0 = 0.55 + i * 0.07;
            const dibujo = v(t0, t0 + 0.75, 0, 1);
            const forma = v(t0, t0 + 1.0, 0, 1, Easing.out(Easing.cubic));
            const lleno = v(1.75 + i * 0.05, 2.25 + i * 0.05, 0, 1);
            const contorno = v(0.5, 0.6, 0, 1) * v(2.2 + i * 0.05, 2.6 + i * 0.05, 1, 0);
            return (
              <g key={i} transform={`rotate(${(1 - forma) * 70} ${icx} ${icy}) translate(${icx} ${icy}) scale(${0.55 + 0.45 * forma}) translate(${-icx} ${-icy})`}>
                <path d={a.d} fill="url(#relleno)" fillOpacity={lleno} />
                <path d={a.d} fill="none" stroke={SKY} strokeWidth={trazoIso} strokeLinejoin="round"
                  pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - dibujo} opacity={contorno} />
                {correOp > 0 ? (
                  <path d={a.d} fill="none" stroke={SKY} strokeWidth={trazoIso * 1.1} strokeLinecap="round"
                    pathLength={1} strokeDasharray="0.14 0.86" strokeDashoffset={-(corre * 2 + i * 0.125)} opacity={correOp} />
                ) : null}
              </g>
            );
          })}
        </g>

        {/* Letras: contorno que se dibuja + franjas que se acomodan + relleno */}
        <g transform={`translate(${wmX} ${wmY}) scale(${k})`}>
          {LETRAS.map((l, i) => {
            const t0 = 3.05 + i * 0.11;
            const p = v(t0, t0 + 0.55, 0, 1);
            const dibujo = v(t0 - 0.1, t0 + 0.45, 0, 1);
            const lleno = v(t0 + 0.2, t0 + 0.6, 0, 1);
            const contorno = v(t0 - 0.1, t0, 0, 1) * v(t0 + 0.5, t0 + 0.8, 1, 0);
            const sube = (1 - p) * 26;
            const desfases = [70, -55, 40, -80].map((d, b) => d * (i % 2 ? -1 : 1) * (1 - v(t0 + b * 0.05, t0 + 0.45 + b * 0.05, 0, 1)));
            return (
              <g key={l.letra} transform={`translate(0 ${sube})`}>
                {lleno > 0
                  ? desfases.map((dx, b) => (
                      <g key={b} clipPath={`url(#franja${b})`}>
                        <path d={l.d} fillRule="evenodd" fill="#ffffff" fillOpacity={lleno} transform={`translate(${dx} 0)`} />
                      </g>
                    ))
                  : null}
                <path d={l.d} fillRule="evenodd" fill="none" stroke={SKY} strokeWidth={2.2 / k} strokeLinejoin="round"
                  pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - dibujo} opacity={contorno} />
              </g>
            );
          })}
        </g>

        {/* Brillo que recorre la marca */}
        {brillo > -0.3 && brillo < 1.3 ? (
          <g clipPath="url(#marca)">
            <rect x={wmX + (brillo - 0.15) * wmAncho} y={wmY - wmAlto} width={wmAncho * 0.3} height={wmAlto * 3}
              fill="url(#brillo)" opacity={0.9} transform={`skewX(-20)`} style={{ transformOrigin: `${cx}px ${cy}px` }} />
          </g>
        ) : null}

        {/* Raya y tagline */}
        <line x1={cx - wmAncho * 0.16 * raya} x2={cx + wmAncho * 0.16 * raya} y1={rayaY} y2={rayaY}
          stroke={SKY} strokeWidth={3} strokeOpacity={0.85} />
      </svg>

      <div
        style={{
          position: "absolute",
          left: 0,
          width: W,
          top: rayaY + 0.035 * wmAncho,
          textAlign: "center",
          fontFamily: '"Inter", sans-serif',
          fontWeight: 500,
          fontSize: tagTam,
          color: FOG,
          whiteSpace: "pre",
        }}
      >
        <span>{TAGLINE.slice(0, escritos)}</span>
        <span style={{ color: SKY, opacity: cursor ? 1 : 0 }}>▍</span>
        {/* Lo que falta escribir ocupa su lugar invisible: el texto no se corre al escribirse. */}
        <span style={{ opacity: 0 }}>{TAGLINE.slice(escritos)}</span>
      </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
