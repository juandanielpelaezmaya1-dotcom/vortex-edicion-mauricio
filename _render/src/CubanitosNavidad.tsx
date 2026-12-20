import React, { useEffect, useState } from "react";
import {
  AbsoluteFill,
  cancelRender,
  continueRender,
  delayRender,
  Easing,
  Freeze,
  Img,
  interpolate,
  OffthreadVideo,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import baloo from "./fuentes/baloo2.ttf";
import arimo from "./fuentes/arimo.ttf";

/**
 * Cubanitos Express Las Cuadras — «Caravana navideña» (julissa-k-cubanitos).
 * Pedido de Mauricio (2026-12-19): motion graphics de navidad + subtitulos, optimizado para IG.
 * Fuente: export de After Effects de Mauricio (voz + musica mezcladas). La voz manda (G1).
 *
 * Identidad (logo del cliente, material/logo/logo-cubanitos.jpg): letras de burbuja rojas con la
 * C amarilla y contorno blanco, «Las Cuadras» en palo seco. Medidos: rojo #E00F1C, fondo #C2000B,
 * amarillo #F8AD12. Fuentes libres: Arimo (metrica de Arial, como «Las Cuadras») de base y
 * Baloo 2 ExtraBold (redonda, inflada) para la palabra grande, amarilla con contorno rojo.
 *
 * Motion (cada uno es lo que se dice, M1):
 *  - nieve en todo el video (mas con las presentadoras) y destellos en las luces del Papa Noel
 *  - «Este 26 de diciembre»: un «26» gigante de baston de caramelo DETRAS de las tres presentadoras
 *    (mascara: motion/mascara.py + motion/persona.sh), con «DICIEMBRE» arriba; en vez de subtitulo
 *  - «Nexus Comunidad Empresarial»: brillo que cruza el logo de Nexus de la esquina
 *  - «realizaremos nuestra caravana anual»: guirnalda de luces que se enciende por palabra
 *  - «juguetes, ropa y alimentos»: tres insignias rojas con su icono, al decir cada una
 *  - «sumarse… con sus donaciones»: caja de regalo que se dibuja y se abre en «donaciones»
 *  - «cada aporte cuenta… hacer feliz a un niño»: corazon que se dibuja y se llena en «feliz»
 *  - «el punto de recoleccion es en Cubanitos Express Las Cuadras»: pin sobre la fachada y la
 *    tarjeta del logo de Cubanitos en lugar del subtitulo (T1: una sola capa de texto)
 *  - cierre: lluvia dorada en «magia / Navidad» y 1,85 s de cola con SOLO el logo de Nexus (R4)
 *  - logo de Nexus (organizador) vectorizado en blanco (motion/nexus.py) arriba a la izquierda
 *  - estrellas y luces pequenas y sutiles (pedido de Mauricio)
 *
 * Version 2 (2026-12-19): Mauricio rehizo el montaje en AE (material/nexus-regalos.mp4, 35,2 s):
 * ya trae a las presentadoras en sincronia y un texto nuevo con la fecha. No se reordena nada.
 * Tomas: gancho 0-3,59 | las tres 3,59-~7,05 (transicion) | dos con micro ~7,05-11,46 |
 * dos 11,70-12,60 | caravana y entregas | fachada 26,66-28,38 | Plaza 28,38-29,75 | las tres 29,75-35,24.
 */

export const FPS_CUB = 59.94;
const FIN_VIDEO = 35.235; // fin del export de AE
const COLA = 1.85;
export const DURACION_CUB_S = FIN_VIDEO + COLA; // 37,085
// tramos con las presentadoras frente al Papa Noel de luces (titileo y mas nieve)
const CON_LUCES: [number, number][] = [[0, 7.0], [29.75, FIN_VIDEO]];
// toma de las tres (mascara para el «26» detras de ellas)
const TRES_DESDE = 3.5871;
const PERSONA = "material/persona-tres.webm";

const VIDEO = "material/nexus-regalos.mp4";
const LOGO = "material/logo/logo-cubanitos.jpg";
const NEXUS = "material/logo/nexus-blanco.svg"; // 1140x315, blanco
const NEXUS_PROP = 315 / 1140;

const ROJO = "#E00F1C";
const ROJO_OSC = "#C2000B";
const AMARILLO = "#F8AD12";
const GRANDE = '"Baloo 2", sans-serif';
const BASE = '"Arimo", sans-serif';

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const tramo = (t: number, a: number, b: number, ease = Easing.out(Easing.cubic)) =>
  interpolate(t, [a, b], [0, 1], { ...clamp, easing: ease });
const pop = (t: number, a: number, d = 0.45) => tramo(t, a, a + d, Easing.out(Easing.back(2.2)));
// pseudo-azar estable
const rnd = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

// --- tiempos de la voz (whisper, captions.json) --------------------------------------------------
const T = {
  navidad: 0.6,
  este: 4.04, veintiseis: 4.62, diciembre: 5.06, cubanitosDice: 5.72, nexusDice: 7.44,
  // guirnalda en «realizaremos nuestra caravana anual»: se prende con caravana / anual / para
  caravana2: 11.84, juguetes2: 12.76, ropa2: 13.16, alimentos2: 13.58, finGuirnalda: 14.08,
  juguetes: 14.2, ropa: 14.92, alimentos: 15.8, finIconos: 17.6,
  invitamos: 19.24, iniciativa: 22.2, donaciones: 23.2, finRegalo: 24.1,
  aporte: 24.54, feliz: 26.24, finCorazon: 27.3,
  punto: 27.52, tienda: 28.4, cubanitos: 29.32, finPin: 31.45,
  magia: 31.98, navidad2: 32.54, compartir: 34.3,
};

// --- subtitulos: [primera palabra, ultima palabra] (1 = primera de captions.json) -------------
// *x* = Baloo grande · / parte la linea. Sin subtitulo: 9-12 («Este 26 de diciembre», lo dice el
// numero grande) y 74-77 («Cubanitos Express Las Cuadras», lo dice la tarjeta del logo).
type Frase = { texto: string; de: number; a: number; hasta?: number };
const FRASES: Frase[] = [
  { texto: "Esta *Navidad*", de: 1, a: 2 },
  { texto: "queremos llenar / de sonrisas", de: 3, a: 6 },
  { texto: "muchos corazones", de: 7, a: 8, hasta: 3.98 },
  { texto: "Cubanitos Express,", de: 13, a: 14 },
  { texto: "Nexus / Comunidad Empresarial,", de: 15, a: 17 },
  { texto: "Navidad Celeste / y muchas marcas más,", de: 18, a: 23 },
  { texto: "realizaremos / nuestra caravana anual", de: 24, a: 27 },
  { texto: "para llevar / juguetes,", de: 28, a: 30 },
  { texto: "ropa y alimentos", de: 31, a: 33 },
  { texto: "a quienes más / lo necesitan", de: 34, a: 38 },
  { texto: "en nuestra ciudad / de Pasto", de: 39, a: 43 },
  { texto: "Invitamos / a toda la comunidad", de: 44, a: 48 },
  { texto: "a sumarse a esta / hermosa iniciativa", de: 49, a: 54 },
  { texto: "con sus / *donaciones*", de: 55, a: 57 },
  { texto: "Cada aporte cuenta", de: 58, a: 60 },
  // whisper oye «ser»; Mauricio confirmo «hacer» (2026-12-19)
  { texto: "y puede hacer / *feliz* a un niño", de: 61, a: 67 },
  { texto: "El punto de / recolección es en", de: 68, a: 73, hasta: 29.3 },
  { texto: "porque la magia / de la Navidad", de: 78, a: 83 },
  { texto: "está en / *compartir*", de: 84, a: 86 },
];
const SUB_Y = 68; // % del alto: sobre ropa / piso en todas las tomas, lejos de las caras

type Palabra = { text: string; startMs: number; endMs: number };

const useDatos = () => {
  const [palabras, setPalabras] = useState<Palabra[] | null>(null);
  const [espera] = useState(() => delayRender("captions + fuentes CubanitosNavidad"));
  useEffect(() => {
    const fuentes = [
      new FontFace("Baloo 2", `url(${baloo}) format("truetype")`, { weight: "400 800" }),
      new FontFace("Arimo", `url(${arimo}) format("truetype")`, { weight: "400 700" }),
    ];
    Promise.all([
      ...fuentes.map((f) => f.load().then((x: FontFace) => document.fonts.add(x))),
      fetch(staticFile("subtitulos/captions.json")).then((r) => r.json() as Promise<Palabra[]>).then((j) => setPalabras(j)),
    ]).then(() => continueRender(espera)).catch((e) => cancelRender(e));
  }, [espera]);
  return palabras;
};

// ---------------------------------------------------------------------------------------------
// Subtitulos
// ---------------------------------------------------------------------------------------------
type Trozo = { txt: string; grande: boolean; linea: number };

const partir = (texto: string): Trozo[] => {
  const out: Trozo[] = [];
  texto.split(" / ").forEach((linea, li) => {
    linea.split(/(\*[^*]+\*)/g).filter((s) => s.trim()).forEach((seg) => {
      const grande = seg.startsWith("*");
      (grande ? seg.slice(1, -1) : seg).split(" ").filter(Boolean).forEach((w) => out.push({ txt: w, grande, linea: li }));
    });
  });
  return out;
};

const Subtitulos: React.FC<{ palabras: Palabra[]; t: number }> = ({ palabras, t }) => {
  const { width: W, height: H } = useVideoConfig();
  const ini = (f: Frase) => palabras[f.de - 1].startMs / 1000 - 0.1;
  const fin = (i: number) => {
    const f = FRASES[i];
    const sig = FRASES[i + 1];
    return Math.min(palabras[f.a - 1].endMs / 1000 + 0.4, sig ? ini(sig) : 99, f.hasta ?? 99);
  };
  const idx = FRASES.findIndex((f, i) => t >= ini(f) && t < fin(i));
  if (idx < 0) return null;
  const f = FRASES[idx];
  const hasta = fin(idx);
  const trozos = partir(f.texto);
  const n = f.a - f.de + 1;
  const tiempoDe = (k: number) => {
    const w = Math.min(n - 1, Math.floor((k * n) / trozos.length));
    return palabras[f.de - 1 + w].startMs / 1000 - 0.06;
  };
  const sale = tramo(t, hasta - 0.16, hasta, Easing.in(Easing.quad));
  const lineas = Math.max(...trozos.map((x) => x.linea)) + 1;
  const tam = W * 0.058;
  return (
    <div style={{
      position: "absolute", left: W * 0.07, width: W * 0.86, top: (SUB_Y / 100) * H, transform: `translateY(-50%) scale(${1 - sale * 0.06})`,
      display: "flex", flexDirection: "column", alignItems: "center", opacity: 1 - sale,
    }}>
      {Array.from({ length: lineas }, (_, li) => (
        <div key={li} style={{ display: "flex", alignItems: "baseline", justifyContent: "center", gap: tam * 0.28, lineHeight: 1.08 }}>
          {trozos.map((tr, k) => {
            if (tr.linea !== li) return null;
            const e = pop(t, tiempoDe(k), 0.32);
            const grande = tr.grande;
            return (
              <span key={k} style={{
                fontFamily: grande ? GRANDE : BASE,
                fontWeight: grande ? 800 : 700,
                fontSize: grande ? tam * 1.95 : tam,
                color: grande ? AMARILLO : "#FFFFFF",
                WebkitTextStroke: grande ? `${tam * 0.09}px ${ROJO}` : undefined,
                paintOrder: "stroke fill",
                opacity: Math.min(1, e * 1.6),
                display: "inline-block",
                transform: `translateY(${(1 - e) * 16}px) scale(${0.85 + 0.15 * e})`,
                // sombra solo en las letras (T6), nunca caja de fondo
                textShadow: grande
                  ? `0 ${tam * 0.06}px 0 ${ROJO_OSC}, 0 4px 14px rgba(0,0,0,0.35)`
                  : "0 2px 3px rgba(0,0,0,0.55), 0 3px 16px rgba(0,0,0,0.35)",
                marginTop: grande ? -tam * 0.3 : 0,
                lineHeight: grande ? 1.0 : 1.08,
              }}>{tr.txt}</span>
            );
          })}
        </div>
      ))}
    </div>
  );
};

// ---------------------------------------------------------------------------------------------
// Nieve: copos en tres planos (los grandes, desenfocados y rapidos), nunca quieta
// ---------------------------------------------------------------------------------------------
const intensidadNieve = (t: number) =>
  interpolate(t, [0, 6.8, 7.6, 29.4, 30.1, DURACION_CUB_S], [1, 1, 0.5, 0.5, 1, 1], clamp);

const Nieve: React.FC<{ t: number }> = ({ t }) => {
  const { width: W, height: H } = useVideoConfig();
  const k = intensidadNieve(t);
  const N = 130;
  return (
    <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
      <defs>
        <radialGradient id="copo">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity={1} />
          <stop offset="55%" stopColor="#FFFFFF" stopOpacity={0.75} />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity={0} />
        </radialGradient>
      </defs>
      {Array.from({ length: N }, (_, i) => {
        // la mitad de los copos solo aparece con intensidad alta
        const umbral = i < N / 2 ? 0 : (i - N / 2) / (N / 2);
        const vis = Math.max(0, Math.min(1, (k - umbral * 0.5) / 0.5)) * (i < N / 2 ? 1 : k);
        if (vis <= 0.01) return null;
        const plano = rnd(i) < 0.15 ? 2 : rnd(i) < 0.55 ? 1 : 0;
        const r = [4, 7.5, 14][plano] * (0.8 + rnd(i + 7) * 0.5);
        const vel = [55, 95, 190][plano] * (0.8 + rnd(i + 3) * 0.4);
        const y = ((rnd(i + 11) * (H + 60) + t * vel) % (H + 60)) - 30;
        const x = rnd(i + 23) * W + Math.sin(t * (0.6 + rnd(i + 5)) + i) * (18 + plano * 14);
        const op = [0.7, 0.85, 0.5][plano] * vis;
        return <circle key={i} cx={x} cy={y} r={r} fill="url(#copo)" opacity={op} />;
      })}
    </svg>
  );
};

// ---------------------------------------------------------------------------------------------
// Destello de cuatro puntas (luces navidenas). Se mezcla en screen.
// ---------------------------------------------------------------------------------------------
// Mauricio (2026-12-19): estrellas y luces mas pequenas y sutiles -> todas a 55 % del tamano y 65 % de opacidad
const ESTRELLA_TAM = 0.55;
const ESTRELLA_OP = 0.65;
const Estrella: React.FC<{ x: number; y: number; r: number; op: number; color?: string; giro?: number }> = ({ x, y, r: r0, op: op0, color = "#FFF6D8", giro = 0 }) => {
  const r = r0 * ESTRELLA_TAM;
  const op = op0 * ESTRELLA_OP;
  if (op <= 0.01 || r <= 0.5) return null;
  const a = r * 0.16;
  const d = `M ${x} ${y - r} Q ${x + a} ${y - a} ${x + r} ${y} Q ${x + a} ${y + a} ${x} ${y + r} Q ${x - a} ${y + a} ${x - r} ${y} Q ${x - a} ${y - a} ${x} ${y - r} Z`;
  return (
    <g opacity={op} transform={`rotate(${giro} ${x} ${y})`} style={{ filter: `drop-shadow(0 0 ${r * 0.25}px ${color})` }}>
      <circle cx={x} cy={y} r={r * 0.9} fill={color} opacity={0.18} />
      <path d={d} fill={color} />
      <circle cx={x} cy={y} r={r * 0.12} fill="#FFFFFF" />
    </g>
  );
};

// titilan sobre el Papa Noel de luces (gancho y las tres, que ahora van seguidas). Puntos sobre
// las luces, no sobre caras ni sobre el logo de Nexus (arriba a la izquierda).
const PUNTOS_LUCES = [
  [0.72, 0.06], [0.88, 0.12], [0.08, 0.22], [0.93, 0.27], [0.06, 0.38], [0.9, 0.4], [0.24, 0.19], [0.8, 0.18], [0.55, 0.05],
];
const Titileo: React.FC<{ t: number }> = ({ t }) => {
  const { width: W, height: H } = useVideoConfig();
  const tr = CON_LUCES.find(([a, b]) => t >= a && t <= b);
  if (!tr) return null;
  const ent = tramo(t, tr[0], tr[0] + 0.3) * (1 - tramo(t, tr[1] - 0.3, tr[1]));
  // golpe en «Navidad» (gancho) y en «magia»/«Navidad» (las tres)
  const golpe = (x: number) => Math.exp(-Math.pow((t - x - 0.2) / 0.35, 2));
  const g = Math.max(golpe(T.navidad), golpe(T.magia), golpe(T.navidad2));
  return (
    <svg width={W} height={H} style={{ position: "absolute", inset: 0, mixBlendMode: "screen" }}>
      {PUNTOS_LUCES.map(([px, py], i) => {
        const fase = rnd(i + 40) * 6.28;
        const tw = Math.max(0, Math.sin(t * (2.2 + rnd(i) * 1.8) + fase));
        const r = W * (0.018 + 0.014 * tw + 0.015 * g * rnd(i + 2));
        return <Estrella key={i} x={W * px} y={H * py} r={r} op={Math.min(1, (0.4 + 0.4 * tw) * ent + g * 0.25 * ent)} giro={t * 20 + i * 30} />;
      })}
    </svg>
  );
};

// ---------------------------------------------------------------------------------------------
// Iconos (trazo blanco). Cada uno en un cuadro de 100x100.
// ---------------------------------------------------------------------------------------------
const IconoRegalo: React.FC<{ p?: number }> = ({ p = 1 }) => (
  <g strokeDasharray="400" strokeDashoffset={400 * (1 - p)}>
    <rect x="20" y="42" width="60" height="42" rx="4" />
    <rect x="15" y="30" width="70" height="14" rx="3" />
    <line x1="50" y1="30" x2="50" y2="84" />
    <path d="M50 30 C 40 14, 24 20, 34 30" />
    <path d="M50 30 C 60 14, 76 20, 66 30" />
  </g>
);
const IconoCamisa: React.FC<{ p?: number }> = ({ p = 1 }) => (
  <g strokeDasharray="400" strokeDashoffset={400 * (1 - p)}>
    <path d="M38 18 L 18 28 L 10 46 L 24 52 L 28 44 L 28 84 L 72 84 L 72 44 L 76 52 L 90 46 L 82 28 L 62 18 C 58 26, 42 26, 38 18 Z" />
  </g>
);
const IconoComida: React.FC<{ p?: number; t: number }> = ({ p = 1, t }) => (
  <g strokeDasharray="400" strokeDashoffset={400 * (1 - p)}>
    <path d="M14 56 L 86 56 C 86 74, 70 84, 50 84 C 30 84, 14 74, 14 56 Z" />
    <line x1="10" y1="56" x2="90" y2="56" />
    {/* vapor */}
    {[34, 50, 66].map((x, i) => (
      <path key={i} d={`M${x} 46 C ${x - 6} 38, ${x + 6} 32, ${x} ${24 + 2 * Math.sin(t * 4 + i)}`} opacity={0.85} />
    ))}
  </g>
);

const Insignia: React.FC<{ x: number; y: number; size: number; e: number; t: number; children: React.ReactNode; dibujo: number }> = ({ x, y, size, e, t, children, dibujo }) => {
  if (e <= 0.001) return null;
  const bob = Math.sin(t * 2.4 + x) * 6;
  return (
    <g transform={`translate(${x} ${y + bob}) scale(${e}) translate(${-size / 2} ${-size / 2})`}>
      <circle cx={size / 2} cy={size / 2 + size * 0.04} r={size / 2} fill={ROJO_OSC} />
      <circle cx={size / 2} cy={size / 2} r={size / 2} fill={ROJO} stroke="#FFFFFF" strokeWidth={size * 0.045} />
      <circle cx={size / 2} cy={size / 2} r={size / 2 - size * 0.09} fill="none" stroke={AMARILLO} strokeWidth={size * 0.02} strokeDasharray={`${size * 0.04} ${size * 0.05}`} />
      <g transform={`translate(${size * 0.2} ${size * 0.18}) scale(${(size * 0.6) / 100})`} fill="none" stroke="#FFFFFF" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round">
        {React.Children.map(children, (c) => React.isValidElement(c) ? React.cloneElement(c as React.ReactElement<{ p?: number }>, { p: dibujo }) : c)}
      </g>
    </g>
  );
};

// «juguetes, ropa y alimentos» (1.a vez)
const Entregas: React.FC<{ t: number }> = ({ t }) => {
  const { width: W, height: H } = useVideoConfig();
  if (t < T.juguetes - 0.1 || t > T.finIconos + 0.1) return null;
  const sale = tramo(t, T.finIconos - 0.35, T.finIconos, Easing.in(Easing.back(1.5)));
  const s = W * 0.2;
  const items = [
    { x: 0.24, at: T.juguetes, ico: <IconoRegalo /> },
    { x: 0.5, at: T.ropa, ico: <IconoCamisa /> },
    { x: 0.76, at: T.alimentos, ico: <IconoComida t={t} /> },
  ];
  return (
    <svg width={W} height={H} style={{ position: "absolute", inset: 0, filter: "drop-shadow(0 6px 14px rgba(0,0,0,0.35))" }}>
      {items.map((it, i) => {
        const e = pop(t, it.at - 0.08, 0.5) * (1 - sale);
        const dib = tramo(t, it.at + 0.05, it.at + 0.6, Easing.inOut(Easing.cubic));
        // chispas al entrar
        const lt = t - it.at;
        return (
          <g key={i}>
            <Insignia x={W * it.x} y={H * 0.205} size={s} e={e} t={t} dibujo={dib}>{it.ico}</Insignia>
            {lt > 0 && lt < 0.7 && Array.from({ length: 8 }, (_, j) => {
              const an = (j / 8) * Math.PI * 2 + i;
              const k = tramo(lt, 0, 0.7);
              const d = s * (0.55 + 0.45 * k);
              return <Estrella key={j} x={W * it.x + Math.cos(an) * d} y={H * 0.205 + Math.sin(an) * d} r={W * 0.014 * (1 - k)} op={1 - k} color={j % 2 ? AMARILLO : "#FFFFFF"} />;
            })}
          </g>
        );
      })}
    </svg>
  );
};

// ---------------------------------------------------------------------------------------------
// «con sus donaciones»: caja de regalo que se dibuja, salta en «iniciativa» y se abre en «donaciones»
// ---------------------------------------------------------------------------------------------
const Regalo: React.FC<{ t: number }> = ({ t }) => {
  const { width: W, height: H } = useVideoConfig();
  if (t < T.invitamos - 0.1 || t > T.finRegalo + 0.1) return null;
  const e = pop(t, T.invitamos, 0.6);
  const sale = tramo(t, T.finRegalo - 0.35, T.finRegalo, Easing.in(Easing.quad));
  const dib = tramo(t, T.invitamos + 0.1, T.invitamos + 1.4, Easing.inOut(Easing.cubic));
  const salto = Math.sin(tramo(t, T.iniciativa, T.iniciativa + 0.45, Easing.linear) * Math.PI) * 18
    + Math.sin(tramo(t, T.donaciones - 0.3, T.donaciones, Easing.linear) * Math.PI) * 10;
  const abre = tramo(t, T.donaciones, T.donaciones + 0.45, Easing.out(Easing.back(2)));
  const cx = W * 0.5;
  const cy = H * 0.2;
  const S = W * 0.3; // ancho de la caja
  const caja = { x: cx - S / 2, y: cy - S * 0.15, w: S, h: S * 0.62 };
  const tapa = { w: S * 1.12, h: S * 0.2 };
  const lt = t - T.donaciones;
  const per = 2 * (caja.w + caja.h);
  const brillo = Math.exp(-Math.pow((lt - 0.15) / 0.3, 2));
  return (
    <svg width={W} height={H} style={{ position: "absolute", inset: 0, opacity: e > 0 ? 1 - sale : 0, filter: "drop-shadow(0 8px 18px rgba(0,0,0,0.4))" }}>
      <g transform={`translate(${cx} ${cy - salto}) scale(${e}) translate(${-cx} ${-cy})`}>
        {/* luz que sale de la caja */}
        {lt > 0 && (
          <g style={{ mixBlendMode: "screen" }}>
            <path d={`M ${caja.x + caja.w * 0.15} ${caja.y} L ${cx - S * 0.9} ${cy - S * 1.6} L ${cx + S * 0.9} ${cy - S * 1.6} L ${caja.x + caja.w * 0.85} ${caja.y} Z`}
              fill="url(#haz)" opacity={0.55 * abre * (0.6 + 0.4 * brillo)} />
          </g>
        )}
        <defs>
          <linearGradient id="haz" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#FFE9A8" stopOpacity={0.9} />
            <stop offset="100%" stopColor="#FFE9A8" stopOpacity={0} />
          </linearGradient>
        </defs>
        {/* cuerpo: se llena de rojo cuando termina de dibujarse */}
        <rect x={caja.x} y={caja.y} width={caja.w} height={caja.h} rx={10} fill={ROJO} fillOpacity={tramo(dib, 0.7, 1)}
          stroke="#FFFFFF" strokeWidth={7} strokeDasharray={per} strokeDashoffset={per * (1 - dib)} />
        <rect x={cx - S * 0.07} y={caja.y} width={S * 0.14} height={caja.h} fill={AMARILLO} opacity={tramo(dib, 0.75, 1)} />
        {/* tapa: sube y gira al abrirse */}
        <g transform={`translate(${cx + abre * S * 0.28} ${caja.y - abre * S * 0.42}) rotate(${abre * 24})`}>
          <rect x={-tapa.w / 2} y={-tapa.h} width={tapa.w} height={tapa.h} rx={8} fill={ROJO_OSC} fillOpacity={tramo(dib, 0.7, 1)}
            stroke="#FFFFFF" strokeWidth={7} strokeDasharray={2 * (tapa.w + tapa.h)} strokeDashoffset={2 * (tapa.w + tapa.h) * (1 - dib)} />
          <rect x={-S * 0.07} y={-tapa.h} width={S * 0.14} height={tapa.h} fill={AMARILLO} opacity={tramo(dib, 0.75, 1)} />
          {/* moño */}
          <g fill="none" stroke={AMARILLO} strokeWidth={9} strokeLinecap="round" opacity={tramo(dib, 0.6, 1)}>
            <path d={`M 0 ${-tapa.h} C ${-S * 0.25} ${-tapa.h - S * 0.28}, ${-S * 0.34} ${-tapa.h - S * 0.02}, 0 ${-tapa.h}`} />
            <path d={`M 0 ${-tapa.h} C ${S * 0.25} ${-tapa.h - S * 0.28}, ${S * 0.34} ${-tapa.h - S * 0.02}, 0 ${-tapa.h}`} />
          </g>
        </g>
        {/* lo que sale: estrellas y corazoncitos que suben */}
        {lt > 0 && Array.from({ length: 16 }, (_, j) => {
          const k = tramo(lt, 0.02 * j, 0.9 + 0.02 * j, Easing.out(Easing.cubic));
          if (k <= 0) return null;
          const dx = (rnd(j + 60) - 0.5) * S * 2.2;
          const dy = -S * (0.6 + rnd(j + 61) * 1.0);
          const x = cx + dx * k;
          const y = caja.y + dy * k;
          const op = 1 - tramo(lt, 0.9 + 0.02 * j, 1.4 + 0.02 * j);
          return j % 3 === 0
            ? <path key={j} transform={`translate(${x} ${y}) scale(${0.9 + rnd(j) * 0.6})`} d="M0 6 C -10 -4, -6 -14, 0 -7 C 6 -14, 10 -4, 0 6 Z" fill="#FFFFFF" opacity={op} />
            : <Estrella key={j} x={x} y={y} r={W * (0.012 + rnd(j + 62) * 0.014)} op={op} color={j % 2 ? AMARILLO : "#FFF6D8"} giro={lt * 90} />;
        })}
      </g>
    </svg>
  );
};

// ---------------------------------------------------------------------------------------------
// «cada aporte cuenta… hacer feliz a un niño»: corazon que se dibuja y se llena en «feliz»
// ---------------------------------------------------------------------------------------------
const Corazon: React.FC<{ t: number }> = ({ t }) => {
  const { width: W, height: H } = useVideoConfig();
  if (t < T.aporte - 0.15 || t > T.finCorazon + 0.1) return null;
  const e = pop(t, T.aporte - 0.1, 0.5);
  const sale = tramo(t, T.finCorazon - 0.3, T.finCorazon, Easing.in(Easing.quad));
  const dib = tramo(t, T.aporte, T.aporte + 1.1, Easing.inOut(Easing.cubic));
  const llena = tramo(t, T.feliz - 0.15, T.feliz + 0.55, Easing.inOut(Easing.cubic));
  const late = 1 + 0.08 * Math.exp(-Math.pow((t - T.feliz - 0.35) / 0.12, 2)) + 0.05 * Math.exp(-Math.pow((t - T.feliz - 0.65) / 0.1, 2));
  const cx = W * 0.5;
  const cy = H * 0.19;
  const s = (W * 0.28) / 100; // el corazon mide 100 unidades -> 28 % del ancho
  const d = "M 0 32 C -8 24, -50 0, -50 -24 C -50 -44, -26 -54, 0 -32 C 26 -54, 50 -44, 50 -24 C 50 0, 8 24, 0 32 Z";
  const L = 330;
  const lt = t - T.feliz;
  return (
    <svg width={W} height={H} style={{ position: "absolute", inset: 0, opacity: 1 - sale, filter: "drop-shadow(0 8px 18px rgba(0,0,0,0.4))" }}>
      <defs>
        <clipPath id="relleno">
          <rect x={-60} y={32 - 90 * llena} width={120} height={90} />
        </clipPath>
      </defs>
      <g transform={`translate(${cx} ${cy}) scale(${s * e * late})`}>
        <path d={d} fill={ROJO} clipPath="url(#relleno)" />
        {/* brillo de burbuja, como las letras del logo */}
        <path d="M -34 -30 C -34 -40, -22 -44, -14 -38" fill="none" stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" opacity={0.75 * llena} />
        <path d={d} fill="none" stroke="#FFFFFF" strokeWidth={4.5} strokeLinejoin="round" strokeDasharray={L} strokeDashoffset={L * (1 - dib)} />
      </g>
      {/* corazoncitos que suben al llenarse */}
      {lt > 0 && Array.from({ length: 9 }, (_, j) => {
        const k = tramo(lt, 0.05 * j, 1.0 + 0.05 * j, Easing.out(Easing.quad));
        if (k <= 0) return null;
        const x = cx + (rnd(j + 80) - 0.5) * W * 0.55 + Math.sin(lt * 3 + j) * 10;
        const y = cy + W * 0.05 - k * W * (0.2 + rnd(j + 81) * 0.15);
        const sc = 1.2 + rnd(j + 82) * 1.2;
        return <path key={j} transform={`translate(${x} ${y}) scale(${sc})`} d="M0 6 C -10 -4, -6 -14, 0 -7 C 6 -14, 10 -4, 0 6 Z"
          fill={j % 3 === 0 ? AMARILLO : "#FFFFFF"} opacity={(1 - k) * 0.95} />;
      })}
    </svg>
  );
};

// ---------------------------------------------------------------------------------------------
// La caravana (2.a vez): guirnalda de luces arriba, se enciende con juguetes / ropa / alimentos
// ---------------------------------------------------------------------------------------------
const COLORES_FOCO = [ROJO, AMARILLO, "#2DBE5A", "#FFFFFF"];
const Guirnalda: React.FC<{ t: number }> = ({ t }) => {
  const { width: W, height: H } = useVideoConfig();
  if (t < T.caravana2 - 0.1 || t > T.finGuirnalda + 0.1) return null;
  const dib = tramo(t, T.caravana2, T.caravana2 + 1.1, Easing.inOut(Easing.cubic));
  const sube = tramo(t, T.finGuirnalda - 0.45, T.finGuirnalda, Easing.in(Easing.cubic));
  // dos guirnaldas que cuelgan (catenaria aproximada con una cuadratica)
  const tiras = [
    // mas abajo que antes: arriba a la izquierda va el logo de Nexus
    { y0: 0.165, y1: 0.15, caida: 0.05, n: 11, fase: 0 },
    { y0: 0.15, y1: 0.18, caida: 0.04, n: 9, fase: 3 },
  ];
  const ola = (x: number, at: number) => Math.exp(-Math.pow((t - at - x * 0.5) / 0.18, 2)); // la luz corre de izq. a der.
  return (
    <svg width={W} height={H} style={{ position: "absolute", inset: 0, transform: `translateY(${-sube * H * 0.2}px)` }}>
      <defs>
        <radialGradient id="halo">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity={0.9} />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity={0} />
        </radialGradient>
      </defs>
      {tiras.map((tr, ti) => {
        const xa = -W * 0.05, xb = W * 1.05;
        const ya = H * tr.y0, yb = H * tr.y1;
        const cxq = W * 0.5, cyq = (ya + yb) / 2 + H * tr.caida * 2;
        const punto = (u: number) => ({
          x: (1 - u) * (1 - u) * xa + 2 * (1 - u) * u * cxq + u * u * xb,
          y: (1 - u) * (1 - u) * ya + 2 * (1 - u) * u * cyq + u * u * yb + Math.sin(t * 1.4 + ti) * 3 * Math.sin(u * Math.PI),
        });
        const pasos = 40;
        const pts = Array.from({ length: pasos + 1 }, (_, i) => punto((i / pasos) * dib));
        return (
          <g key={ti}>
            <polyline points={pts.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" stroke="#1E3A22" strokeWidth={4} />
            {Array.from({ length: tr.n }, (_, i) => {
              const u = (i + 0.5) / tr.n;
              if (u > dib) return null;
              const p = punto(u);
              const col = COLORES_FOCO[(i + tr.fase) % 4];
              const enc = tramo(t, T.caravana2 + u * 1.1, T.caravana2 + u * 1.1 + 0.2);
              const parpadeo = 0.75 + 0.25 * Math.sin(t * 5 + i * 1.7 + ti);
              const golpe = Math.max(ola(u, T.juguetes2), ola(u, T.ropa2), ola(u, T.alimentos2));
              const luz = enc * Math.min(1, parpadeo + golpe);
              const r = W * 0.012;
              return (
                <g key={i} transform={`rotate(${Math.sin(t * 2 + i) * 6} ${p.x} ${p.y})`}>
                  <circle cx={p.x} cy={p.y + r * 1.4} r={r * (1.5 + 0.7 * golpe)} fill={col} opacity={0.12 * luz + 0.18 * golpe} style={{ mixBlendMode: "screen" }} />
                  <rect x={p.x - r * 0.45} y={p.y - r * 0.2} width={r * 0.9} height={r * 0.7} rx={2} fill="#3A3A3A" />
                  <ellipse cx={p.x} cy={p.y + r * 1.4} rx={r * 0.75} ry={r * 1.05} fill={col} opacity={0.35 + 0.65 * luz} />
                  <ellipse cx={p.x - r * 0.22} cy={p.y + r * 1.05} rx={r * 0.18} ry={r * 0.3} fill="#FFFFFF" opacity={0.7 * luz} />
                </g>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
};

// ---------------------------------------------------------------------------------------------
// «el punto de recoleccion es en Cubanitos Express Las Cuadras»: pin + tarjeta del logo
// ---------------------------------------------------------------------------------------------
const Pin: React.FC<{ t: number }> = ({ t }) => {
  const { width: W, height: H } = useVideoConfig();
  if (t < T.tienda - 0.05 || t > T.finPin + 0.1) return null;
  const cae = tramo(t, T.tienda, T.tienda + 0.55, Easing.bounce);
  const sale = tramo(t, T.finPin - 0.3, T.finPin, Easing.in(Easing.quad));
  // cae sobre el letrero de la fachada (28,4-29,0 s) y se queda marcando el punto con la tarjeta
  const x = W * 0.5;
  const yBase = H * 0.18;
  const y = yBase - (1 - cae) * H * 0.25;
  const S = W * 0.16;
  const lt = t - T.tienda - 0.4;
  return (
    <svg width={W} height={H} style={{ position: "absolute", inset: 0, opacity: 1 - sale }}>
      {/* ondas en el piso del pin */}
      {lt > 0 && [0, 0.5, 1.0].map((d, i) => {
        const k = ((lt - d) % 1.5) / 1.5;
        if (lt - d < 0) return null;
        return <ellipse key={i} cx={x} cy={yBase + S * 0.62} rx={S * (0.15 + 0.6 * k)} ry={S * (0.05 + 0.18 * k)} fill="none" stroke="#FFFFFF" strokeWidth={3} opacity={(1 - k) * 0.8} />;
      })}
      <g transform={`translate(${x} ${y})`} style={{ filter: "drop-shadow(0 8px 14px rgba(0,0,0,0.45))" }}>
        <path d={`M 0 ${S * 0.62} C ${-S * 0.12} ${S * 0.38}, ${-S * 0.42} ${S * 0.12}, ${-S * 0.42} ${-S * 0.12} A ${S * 0.42} ${S * 0.42} 0 1 1 ${S * 0.42} ${-S * 0.12} C ${S * 0.42} ${S * 0.12}, ${S * 0.12} ${S * 0.38}, 0 ${S * 0.62} Z`}
          fill={ROJO} stroke="#FFFFFF" strokeWidth={S * 0.05} />
        <circle cx={0} cy={-S * 0.12} r={S * 0.17} fill={AMARILLO} stroke="#FFFFFF" strokeWidth={S * 0.03} />
        <path d={`M ${-S * 0.24} ${-S * 0.36} C ${-S * 0.2} ${-S * 0.44}, ${-S * 0.1} ${-S * 0.48}, ${-S * 0.02} ${-S * 0.47}`} fill="none" stroke="#FFFFFF" strokeWidth={S * 0.035} strokeLinecap="round" opacity={0.7} />
      </g>
    </svg>
  );
};

// tarjeta = el logo del cliente tal cual (recorte del JPEG con su fondo rojo y dibujos)
const TarjetaLogo: React.FC<{ e: number; ancho: number; cx: number; cy: number; giro?: number; recorte?: boolean }> = ({ e, ancho, cx, cy, giro = 0, recorte = true }) => {
  if (e <= 0.001) return null;
  // recorte horizontal del logo: en el JPEG de 958 px, el logo va de y ~330 a ~640
  const alto = recorte ? ancho * (330 / 900) : ancho;
  return (
    <div style={{
      position: "absolute", left: cx - ancho / 2, top: cy - alto / 2, width: ancho, height: alto,
      borderRadius: ancho * 0.06, overflow: "hidden", border: `${ancho * 0.012}px solid #FFFFFF`,
      boxShadow: "0 18px 40px rgba(0,0,0,0.45)",
      transform: `scale(${e}) rotate(${giro}deg)`, opacity: Math.min(1, e * 1.5),
    }}>
      <Img src={staticFile(LOGO)} style={recorte
        ? { position: "absolute", width: ancho * (958 / 900), left: -ancho * (29 / 900), top: -ancho * (318 / 900) }
        : { width: "100%", height: "100%", objectFit: "cover" }} />
    </div>
  );
};

// la tarjeta entra en «Cubanitos» y se va antes de «porque»
const LogoPunto: React.FC<{ t: number }> = ({ t }) => {
  const { width: W, height: H } = useVideoConfig();
  if (t < T.cubanitos - 0.05) return null;
  const e = pop(t, T.cubanitos, 0.55);
  const flota = Math.sin((t - T.cubanitos) * 2.2) * 6;
  const lt = t - T.cubanitos;
  // se va antes de «porque» (ahi vuelven los subtitulos); al final solo va Nexus
  const sale = tramo(t, T.finPin - 0.25, T.finPin + 0.1, Easing.in(Easing.quad));
  if (sale >= 1) return null;
  return (
    <>
      <div style={{ position: "absolute", inset: 0, transform: `translateY(${flota + sale * 40}px)`, opacity: 1 - sale }}>
        <TarjetaLogo e={e} ancho={W * 0.78} cx={W * 0.5} cy={H * 0.68} giro={-3 + 1.5 * Math.sin(lt * 1.5)} />
      </div>
      <svg width={W} height={H} style={{ position: "absolute", inset: 0, mixBlendMode: "screen" }}>
        {lt > 0 && lt < 0.9 && Array.from({ length: 10 }, (_, j) => {
          const k = tramo(lt, 0, 0.9);
          const an = (j / 10) * Math.PI * 2;
          return <Estrella key={j} x={W * 0.5 + Math.cos(an) * W * (0.3 + 0.18 * k)} y={H * 0.68 + Math.sin(an) * W * (0.12 + 0.1 * k)} r={W * 0.02 * (1 - k)} op={1 - k} color={j % 2 ? AMARILLO : "#FFFFFF"} />;
        })}
      </svg>
    </>
  );
};

// ---------------------------------------------------------------------------------------------
// Cierre: destellos dorados que caen en «magia» y «Navidad»
// ---------------------------------------------------------------------------------------------
const LluviaDorada: React.FC<{ t: number }> = ({ t }) => {
  const { width: W, height: H } = useVideoConfig();
  if (t < T.magia - 0.05) return null;
  return (
    <svg width={W} height={H} style={{ position: "absolute", inset: 0, mixBlendMode: "screen" }}>
      {[T.magia, T.navidad2].map((at, gi) => Array.from({ length: 14 }, (_, j) => {
        const lt = t - at - j * 0.03;
        if (lt < 0 || lt > 2.2) return null;
        const k = lt / 2.2;
        const x = W * (0.05 + rnd(j + gi * 50 + 100) * 0.9) + Math.sin(lt * 3 + j) * 12;
        const y = -20 + Easing.out(Easing.quad)(k) * H * (0.25 + rnd(j + 101) * 0.25);
        return <Estrella key={`${gi}-${j}`} x={x} y={y} r={W * (0.01 + rnd(j + 102) * 0.016)} op={(1 - k) * 0.85} color={j % 3 ? "#FFE7A0" : "#FFFFFF"} giro={lt * 120} />;
      }))}
    </svg>
  );
};

// ---------------------------------------------------------------------------------------------
// Cola (R4): el ultimo cuadro se congela, se acerca y se desenfoca; entra solo el logo de Nexus (organizador)
// ---------------------------------------------------------------------------------------------
const Cola: React.FC<{ t: number }> = ({ t }) => {
  const { fps, width: W, height: H } = useVideoConfig();
  const lt = t - FIN_VIDEO;
  const ultimo = Math.round(FIN_VIDEO * fps) - 2; // ultimo cuadro: las tres presentadoras
  const acerca = 1 + 0.06 * tramo(lt, 0, COLA, Easing.out(Easing.quad));
  const blur = 14 * tramo(lt, 0, 0.5);
  const oscuro = 0.35 * tramo(lt, 0, 0.5);
  const e = pop(t, FIN_VIDEO + 0.15, 0.6);
  const flota = Math.sin(lt * 2) * 6;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ transform: `scale(${acerca})`, filter: `blur(${blur}px)` }}>
        <Freeze frame={ultimo}>
          <OffthreadVideo src={staticFile(VIDEO)} muted />
        </Freeze>
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "#000", opacity: oscuro }} />
      <div style={{ position: "absolute", inset: 0, transform: `translateY(${flota}px)` }}>
        <Img src={staticFile(NEXUS)} style={{
          position: "absolute", width: W * 0.8, left: W * 0.1, top: H * 0.45 - (W * 0.8 * NEXUS_PROP) / 2,
          opacity: Math.min(1, e * 1.4), transform: `scale(${0.85 + 0.15 * e})`,
          filter: `drop-shadow(0 4px 14px rgba(0,0,0,0.45))${e < 0.99 ? ` blur(${(1 - e) * 6}px)` : ""}`,
        }} />
      </div>
    </AbsoluteFill>
  );
};

// Nexus, organizador: arriba a la izquierda todo el video (zona segura: desde el 8,5 % del alto).
// Se esconde mientras esta el «26» (ocupa la parte de arriba) y le cruza un brillo en «Nexus».
const NexusMarca: React.FC<{ t: number }> = ({ t }) => {
  const { width: W, height: H } = useVideoConfig();
  const oculto = tramo(t, T.veintiseis - 0.25, T.veintiseis + 0.05) * (1 - tramo(t, 6.75, 7.15));
  const e = tramo(t, 0.15, 0.75) * (1 - tramo(t, FIN_VIDEO - 0.15, FIN_VIDEO + 0.15)) * (1 - oculto);
  if (e <= 0.001) return null;
  const ancho = W * 0.3;
  const brillo = tramo(t, T.nexusDice - 0.05, T.nexusDice + 0.75, Easing.inOut(Easing.quad));
  const hayBrillo = brillo > 0 && brillo < 1;
  const mascara = { WebkitMaskImage: `url(${staticFile(NEXUS)})`, maskImage: `url(${staticFile(NEXUS)})`, WebkitMaskSize: "100% 100%", maskSize: "100% 100%" };
  return (
    <div style={{
      position: "absolute", left: W * 0.06, top: H * 0.085, width: ancho, height: ancho * NEXUS_PROP,
      opacity: e * 0.95, transform: `translateY(${(1 - e) * -10}px)`,
    }}>
      <Img src={staticFile(NEXUS)} style={{ width: "100%", height: "100%", filter: "drop-shadow(0 1px 2px rgba(0,0,0,0.5)) drop-shadow(0 2px 10px rgba(0,0,0,0.35))" }} />
      {hayBrillo && (
        <div style={{
          position: "absolute", inset: 0, ...mascara,
          background: `linear-gradient(105deg, rgba(255,255,255,0) ${brillo * 160 - 45}%, rgba(255,236,170,0.95) ${brillo * 160 - 30}%, rgba(255,255,255,0) ${brillo * 160 - 15}%)`,
        }} />
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------------------------
// «Este 26 de diciembre»: «26» gigante de baston de caramelo DETRAS de las tres presentadoras.
// Cae con rebote digito a digito, las rayas corren sin parar (M1), brillo dorado atras y destellos
// chicos. Cuando empiezan los subtitulos («Cubanitos Express») se retira a fantasma (T1).
// ---------------------------------------------------------------------------------------------
const Fecha26: React.FC<{ t: number }> = ({ t }) => {
  const { width: W, height: H } = useVideoConfig();
  if (t < T.veintiseis - 0.2 || t > 7.0) return null;
  const fs = W * 0.56; // tamano de letra del numero
  const base = H * 0.115 + fs * 0.68; // linea base: el tope de los digitos queda en ~11,5 % del alto
  const cae = (a: number) => tramo(t, a, a + 0.55, Easing.out(Easing.back(1.6)));
  const c2 = cae(T.veintiseis - 0.12);
  const c6 = cae(T.veintiseis + 0.02);
  const retira = tramo(t, T.cubanitosDice - 0.1, T.cubanitosDice + 0.5, Easing.inOut(Easing.cubic));
  const sale = tramo(t, 6.55, 6.95, Easing.in(Easing.quad));
  const op = (1 - 0.62 * retira) * (1 - sale);
  const esc = 1 - 0.06 * retira;
  const corre = (t * 90) % 64; // las rayas del caramelo corren
  const brillo = Math.exp(-Math.pow((t - T.veintiseis - 0.45) / 0.35, 2));
  const dic = tramo(t, T.diciembre - 0.05, T.diciembre + 0.5);
  const letras = "DICIEMBRE".split("");
  const digito = (txt: string, dx: number, e: number) => (
    <g transform={`translate(${W / 2 + dx} ${base - (1 - e) * H * 0.22}) rotate(${(1 - e) * (dx < 0 ? -8 : 8)})`} opacity={Math.min(1, e * 2)}>
      {/* sombra roja oscura abajo (volumen) */}
      <text x={0} y={fs * 0.03} textAnchor="middle" fontFamily={GRANDE} fontWeight={800} fontSize={fs} fill={ROJO_OSC}
        stroke={ROJO_OSC} strokeWidth={fs * 0.05} strokeLinejoin="round">{txt}</text>
      {/* borde blanco + relleno de caramelo */}
      <text x={0} y={0} textAnchor="middle" fontFamily={GRANDE} fontWeight={800} fontSize={fs} fill="url(#caramelo)"
        stroke="#FFFFFF" strokeWidth={fs * 0.035} strokeLinejoin="round" style={{ paintOrder: "stroke fill" }}>{txt}</text>
      {/* brillo de dulce arriba */}
      <text x={0} y={0} textAnchor="middle" fontFamily={GRANDE} fontWeight={800} fontSize={fs} fill="url(#lustre)">{txt}</text>
    </g>
  );
  return (
    <AbsoluteFill style={{ opacity: op, transform: `scale(${esc})`, transformOrigin: "50% 22%" }}>
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <pattern id="caramelo" patternUnits="userSpaceOnUse" width={64} height={64} patternTransform={`rotate(-35) translate(${corre} 0)`}>
            <rect width={64} height={64} fill="#FFFFFF" />
            <rect width={30} height={64} fill={ROJO} />
            <rect x={30} width={4} height={64} fill="#F6C9C9" />
          </pattern>
          <linearGradient id="lustre" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity={0.55} />
            <stop offset="35%" stopColor="#FFFFFF" stopOpacity={0.08} />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity={0} />
          </linearGradient>
          <radialGradient id="aura">
            <stop offset="0%" stopColor="#FFD98A" stopOpacity={0.55} />
            <stop offset="100%" stopColor="#FFD98A" stopOpacity={0} />
          </radialGradient>
        </defs>
        {/* aura dorada detras del numero */}
        <ellipse cx={W / 2} cy={base - fs * 0.33} rx={W * (0.48 + 0.04 * brillo)} ry={fs * 0.55} fill="url(#aura)"
          opacity={Math.max(c2, c6) * (0.55 + 0.45 * brillo)} style={{ mixBlendMode: "screen" }} />
        {digito("2", -fs * 0.29, c2)}
        {digito("6", fs * 0.29, c6)}
        {/* destellos chicos sobre el borde de los digitos */}
        {[[-0.52, -0.55], [-0.08, -0.72], [0.47, -0.62], [0.55, -0.15], [-0.6, -0.1]].map(([px, py], i) => {
          const tw = Math.max(0, Math.sin(t * 3.2 + i * 1.7));
          return <Estrella key={i} x={W / 2 + fs * px} y={base + fs * py} r={W * (0.03 + 0.02 * tw)} op={Math.max(c2, c6) * (0.5 + 0.5 * tw)} giro={t * 25 + i * 20} />;
        })}
      </svg>
      {/* DICIEMBRE, letra a letra, arriba del numero */}
      <div style={{
        position: "absolute", left: 0, right: 0, top: H * 0.088, display: "flex", justifyContent: "center",
        fontFamily: BASE, fontWeight: 700, fontSize: W * 0.058, letterSpacing: "0.32em", color: "#FFFFFF",
        textShadow: `0 2px 0 ${ROJO_OSC}, 0 3px 12px rgba(0,0,0,0.45)`, paddingLeft: "0.32em",
      }}>
        {letras.map((l, i) => {
          const e = tramo(dic, i / letras.length * 0.6, i / letras.length * 0.6 + 0.4);
          return <span key={i} style={{ opacity: e, display: "inline-block", transform: `translateY(${(1 - e) * 12}px)` }}>{l}</span>;
        })}
      </div>
    </AbsoluteFill>
  );
};

// las tres recortadas (alfa), encima del «26»
const PersonaTres: React.FC = () => {
  const { fps } = useVideoConfig();
  const ini = Math.round(TRES_DESDE * fps);
  return (
    <Sequence from={ini} durationInFrames={Math.round(7.0 * fps) - ini}>
      <AbsoluteFill>
        <OffthreadVideo src={staticFile(PERSONA)} transparent muted />
      </AbsoluteFill>
    </Sequence>
  );
};

export const CubanitosNavidad: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const palabras = useDatos();
  const enCola = t >= FIN_VIDEO;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Sequence durationInFrames={Math.round(FIN_VIDEO * fps)}>
        <OffthreadVideo src={staticFile(VIDEO)} muted />
      </Sequence>
      <Fecha26 t={t} />
      <PersonaTres />
      {enCola && <Cola t={t} />}
      <NexusMarca t={t} />
      <Titileo t={t} />
      <Guirnalda t={t} />
      <Entregas t={t} />
      <Regalo t={t} />
      <Corazon t={t} />
      <Pin t={t} />
      <LogoPunto t={t} />
      <LluviaDorada t={t} />
      <Nieve t={t} />
      {palabras && !enCola && <Subtitulos palabras={palabras} t={t} />}
    </AbsoluteFill>
  );
};
