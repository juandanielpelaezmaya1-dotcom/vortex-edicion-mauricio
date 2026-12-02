import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  cancelRender,
  continueRender,
  delayRender,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { useFuentes } from "./SubtitulosEditorial";

/**
 * Animacion del logo de Dejaste Huella, 8 s, fondo blanco.
 * Capas sacadas del PNG del cliente con dejaste-huella-logo/capas.py (material/capas/).
 * Render con --public-dir=../dejaste-huella-logo
 *
 * Orden: el fondo de color se difumina al blanco · perro y su aro · gato · conejo · ave
 * (cada uno con luz de fondo y un anillo de linea) · la rama crece desde la punta del
 * corazon con una luz en la punta y las hojas brotan · letras una a una desde la derecha ·
 * lema por palabras · un brillo recorre la marca.
 */

// Tabla de tiempos (s). Una correccion es cambiar un numero.
const T = {
  fondoFuera: [0, 1.8],
  perro: 0.2,
  aroPerro: 0.5,
  gato: 0.65,
  aroGato: 0.85,
  conejo: 0.95,
  aroConejo: 1.15,
  ave: 1.25,
  aroAve: 1.45,
  rama: [0.2, 2.0], // crece al mismo tiempo que entran los animales
  dejaste: 1.9,
  huella: 2.3,
  paso: 0.05, // entre letras
  lema: 2.75,
  pasoLema: 0.06,
  brillo: [3.7, 4.4],
};
const DURACION_S = 6;
const RIGIDEZ = 260; // resortes mas rapidos

const ORO = "#D9912D";
const VERDE = "#157365";
const SALMON = "#D17F57";
const ENTRA = Easing.bezier(0.16, 1, 0.3, 1);
const SUAVE = Easing.bezier(0.45, 0, 0.25, 1);

type Capa = {
  id: string; x: number; y: number; w: number; h: number; cx: number; cy: number;
  d0?: number; ox?: number; oy?: number;
};
type Datos = { ancho: number; alto: number; capas: Capa[]; punta: number[][][] };

const ANIMALES: { id: string; aro: string; t: number; tAro: number; color: string }[] = [
  { id: "perro", aro: "aro_perro", t: T.perro, tAro: T.aroPerro, color: VERDE },
  { id: "gato", aro: "aro_gato", t: T.gato, tAro: T.aroGato, color: ORO },
  { id: "conejo", aro: "aro_conejo", t: T.conejo, tAro: T.aroConejo, color: SALMON },
  { id: "ave", aro: "aro_ave", t: T.ave, tAro: T.aroAve, color: ORO },
];

const cargarImg = (src: string) =>
  new Promise<HTMLImageElement>((ok, mal) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => mal(new Error("No cargo " + src));
    i.src = src;
  });

const usarDatos = () => {
  const [espera] = useState(() => delayRender("capas Dejaste Huella"));
  const [d, setD] = useState<{ datos: Datos; tallo: ImageData; dist: Float32Array } | null>(null);
  useEffect(() => {
    (async () => {
      const datos: Datos = await (await fetch(staticFile("material/capas/capas.json"))).json();
      const [ti, di] = await Promise.all([
        cargarImg(staticFile("material/capas/tallos.png")),
        cargarImg(staticFile("material/capas/tallos_dist.png")),
      ]);
      const leer = (im: HTMLImageElement) => {
        const c = document.createElement("canvas");
        c.width = im.width;
        c.height = im.height;
        const x = c.getContext("2d", { willReadFrequently: true })!;
        x.drawImage(im, 0, 0);
        return x.getImageData(0, 0, im.width, im.height);
      };
      const tallo = leer(ti);
      const dd = leer(di).data;
      const dist = new Float32Array(ti.width * ti.height);
      for (let i = 0; i < dist.length; i++) dist[i] = (dd[i * 4] * 256 + dd[i * 4 + 1]) / 65535;
      setD({ datos, tallo, dist });
      continueRender(espera);
    })().catch((e: unknown) => cancelRender(e));
  }, [espera]);
  return d;
};

// El tallo se dibuja hasta la distancia `s` (0-1) desde la punta del corazon.
const Tallo: React.FC<{ c: Capa; tallo: ImageData; dist: Float32Array; s: number }> = ({ c, tallo, dist, s }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const buf = useMemo(() => new ImageData(new Uint8ClampedArray(tallo.data), tallo.width, tallo.height), [tallo]);
  useLayoutEffect(() => {
    const src = tallo.data;
    const out = buf.data;
    const borde = 0.012;
    for (let i = 0; i < dist.length; i++) {
      const a = src[i * 4 + 3];
      if (a === 0) continue;
      const k = Math.min(1, Math.max(0, (s - dist[i]) / borde));
      out[i * 4 + 3] = a * k;
    }
    ref.current!.getContext("2d")!.putImageData(buf, 0, 0);
  }, [s, buf, dist, tallo]);
  return (
    <canvas ref={ref} width={tallo.width} height={tallo.height}
      style={{ position: "absolute", left: c.x, top: c.y, width: c.w, height: c.h }} />
  );
};

const enPunta = (camino: number[][], s: number) => {
  if (s <= camino[0][0]) return null;
  for (let i = 1; i < camino.length; i++) {
    if (camino[i][0] >= s) return { x: camino[i][1], y: camino[i][2] };
  }
  return null; // ya termino: la luz se apaga
};

export const FRAMES_DH = (fps: number) => Math.floor(DURACION_S * fps);

/** `contactos`: telefonos bajo el logo apilado (cierre de un reel). El logo se achica para
 *  dejarles sitio y entran despues del lema. Sin ella, el logo como siempre. */
export type DHProps = { apilado?: boolean; contactos?: string[]; rotulo?: string; velocidad?: number };
const T_CONTACTOS = 3.0;

// Las fuentes van aparte: `useFuentes` no puede ir despues del return temprano del logo.
export const DejasteHuellaLogo: React.FC<DHProps> = (p) => {
  useFuentes();
  return <LogoDH {...p} />;
};

const Telefono: React.FC<{ size: number; color: string }> = ({ size, color }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
    <path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1l-2.3 2.2z" />
  </svg>
);

const LogoDH: React.FC<DHProps> = ({ apilado = false, contactos, rotulo = "ESCRÍBENOS", velocidad = 1 }) => {
  const frame = useCurrentFrame() * velocidad; // velocidad 2 = toda la animacion al doble
  const { fps, width: W, height: H } = useVideoConfig();
  const d = usarDatos();
  if (!d) return <AbsoluteFill style={{ background: "#fff" }} />;
  const t = frame / fps;
  const v = (a: number, b: number, de: number, a2: number, ease = ENTRA) =>
    interpolate(t, [a, b], [de, a2], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const resorte = (desde: number, damping = 11, mass = 0.7) =>
    spring({ frame: frame - Math.round(desde * fps), fps, config: { damping, mass, stiffness: RIGIDEZ } });

  const capas = new Map(d.datos.capas.map((c) => [c.id, c]));
  // apilado: icono arriba y texto abajo. Sin el, el logo como es (tambien en vertical).
  const vertical = apilado && H > W;

  // --- distribucion: el logo como es, centrado; con apilado, icono arriba y texto abajo
  const ICONO = { x: 0, y: 0, w: 1000, h: 1028 };
  const TEXTO = { x: 1035, y: 262, w: 897, h: 585 };
  let escIco: number, escTxt: number, posIco: [number, number], posTxt: [number, number];
  let yContactos = 0;
  const conContactos = vertical && !!contactos?.length;
  const altoContactos = conContactos ? 90 + contactos!.length * 104 : 0;
  if (vertical) {
    const k = conContactos ? 0.62 : 1;
    escIco = (W * 0.86 * k) / ICONO.w;
    escTxt = (W * 0.8 * k) / TEXTO.w;
    const altoTot = ICONO.h * escIco + 70 * k + TEXTO.h * escTxt + altoContactos;
    const y0 = (H - altoTot) / 2 - (conContactos ? 120 : 40);
    posIco = [(W - ICONO.w * escIco) / 2, y0];
    posTxt = [(W - TEXTO.w * escTxt) / 2 - TEXTO.x * escTxt, y0 + ICONO.h * escIco + 70 * k - TEXTO.y * escTxt];
    yContactos = y0 + ICONO.h * escIco + 70 * k + TEXTO.h * escTxt + 40;
  } else {
    const e = Math.min((W * (H > W ? 0.9 : 0.8)) / d.datos.ancho, (H * 0.78) / d.datos.alto);
    escIco = escTxt = e;
    posIco = posTxt = [(W - d.datos.ancho * e) / 2, (H - d.datos.alto * e) / 2];
  }
  // camara: un acercamiento lento de toda la pieza
  const cam = v(0, DURACION_S, 0.93, 1.0, SUAVE);
  const flota = Math.sin(t * 1.3) * 4;

  const sprite = (id: string, style: React.CSSProperties, origen?: [number, number]) => {
    const c = capas.get(id);
    if (!c) return null;
    const o = origen ?? [c.cx, c.cy];
    return (
      <Img key={id} src={staticFile(`material/capas/${id}.png`)}
        style={{
          position: "absolute", left: c.x, top: c.y, width: c.w, height: c.h,
          transformOrigin: `${o[0] - c.x}px ${o[1] - c.y}px`, ...style,
        }} />
    );
  };

  // --- animales: escala con rebote, transparencia, desenfoque que se aclara
  const animales: React.ReactNode[] = [];
  const luces: React.ReactNode[] = [];
  for (const a of ANIMALES) {
    const c = capas.get(a.id)!;
    const r = resorte(a.t, 9, 0.8);
    const op = v(a.t, a.t + 0.15, 0, 1);
    const blur = v(a.t, a.t + 0.25, 14, 0);
    const base: [number, number] = [c.cx, c.y + c.h]; // crecen desde los pies
    animales.push(sprite(a.id, {
      opacity: op,
      filter: blur > 0.05 ? `blur(${blur}px)` : undefined,
      transform: `translateY(${(1 - r) * 60}px) scale(${0.35 + 0.65 * r}, ${0.25 + 0.75 * r})`,
    }, base));
    // aro: cae desde arriba, rebota, gira un poco y luego flota
    const ra = resorte(a.tAro, 7, 0.6);
    const opA = v(a.tAro, a.tAro + 0.1, 0, 1);
    const bob = t > a.tAro + 0.6 ? Math.sin((t - a.tAro) * 3.2) * 3 : 0;
    animales.push(sprite(a.aro, {
      opacity: opA,
      transform: `translateY(${(1 - ra) * -150 + bob}px) rotate(${(1 - ra) * -22}deg) scale(${0.6 + 0.4 * ra})`,
    }));
    // luz de fondo: un halo difuso del color de la marca que respira y se va
    const lu = interpolate(t, [a.t, a.t + 0.2, a.t + 0.85], [0, 0.42, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    const rad = Math.max(c.w, c.h) * 0.95;
    luces.push(
      <div key={"luz" + a.id} style={{
        position: "absolute", left: c.cx - rad, top: c.cy - rad, width: rad * 2, height: rad * 2,
        borderRadius: "50%", opacity: lu,
        background: `radial-gradient(circle, ${a.color}55 0%, ${a.color}22 35%, transparent 68%)`,
      }} />,
    );
    // linea de luz: un anillo fino que se abre desde el animal
    const pr = v(a.t + 0.03, a.t + 0.6, 0, 1, Easing.out(Easing.cubic));
    if (pr > 0 && pr < 1) {
      const rr = rad * (0.35 + 0.75 * pr);
      luces.push(
        <div key={"anillo" + a.id} style={{
          position: "absolute", left: c.cx - rr, top: c.cy - rr, width: rr * 2, height: rr * 2,
          borderRadius: "50%", border: `${2.5 * (1 - pr) + 0.5}px solid ${a.color}`, opacity: 0.55 * (1 - pr),
        }} />,
      );
    }
  }

  // --- rama: crece desde la punta del corazon; las hojas brotan cuando la rama les llega
  const s = v(T.rama[0], T.rama[1], 0, 1.02, Easing.bezier(0.5, 0, 0.3, 1));
  const tallo = capas.get("tallos")!;
  const rama: React.ReactNode[] = [<Tallo key="tallo" c={tallo} tallo={d.tallo} dist={d.dist} s={s} />];
  const tRama = (x: number) => {
    // instante en que la rama llega a la distancia x (inversa aproximada por busqueda)
    let lo = T.rama[0], hi = T.rama[1];
    for (let i = 0; i < 20; i++) {
      const m = (lo + hi) / 2;
      const sm = interpolate(m, T.rama, [0, 1.02], { easing: Easing.bezier(0.5, 0, 0.3, 1) });
      if (sm < x) lo = m; else hi = m;
    }
    return lo;
  };
  for (const c of d.datos.capas.filter((k) => k.id.startsWith("hoja_"))) {
    const t0 = tRama(c.d0 ?? 0) + 0.03;
    const r = resorte(t0, 8, 0.5);
    rama.push(sprite(c.id, {
      opacity: v(t0, t0 + 0.08, 0, 1),
      transform: `scale(${r}) rotate(${(1 - r) * -35}deg)`,
    }, [c.ox ?? c.cx, c.oy ?? c.cy]));
  }
  // luz en la punta de cada tallo mientras crece
  for (const [i, camino] of d.datos.punta.entries()) {
    const p = enPunta(camino, s);
    if (!p) continue;
    const r = 34;
    rama.push(
      <div key={"punta" + i} style={{
        position: "absolute", left: p.x - r, top: p.y - r, width: r * 2, height: r * 2, borderRadius: "50%",
        background: "radial-gradient(circle, rgba(255,255,240,0.95) 0%, rgba(255,226,160,0.55) 30%, rgba(21,115,101,0.0) 70%)",
        mixBlendMode: "screen",
      }} />,
    );
    rama.push(
      <div key={"aura" + i} style={{
        position: "absolute", left: p.x - 90, top: p.y - 90, width: 180, height: 180, borderRadius: "50%",
        background: `radial-gradient(circle, ${VERDE}30 0%, transparent 65%)`,
      }} />,
    );
  }

  // --- letras: una a una desde la derecha, con escala y desenfoque
  const letras: React.ReactNode[] = [];
  const porX = (pref: string) =>
    d.datos.capas.filter((c) => c.id.startsWith(pref)).sort((a, b) => a.x - b.x);
  const fila = (pref: string, t0: number, paso: number, dx: number) =>
    porX(pref).forEach((c, i) => {
      const ti = t0 + i * paso;
      const r = resorte(ti, 13, 0.7);
      const blur = v(ti, ti + 0.2, 10, 0);
      letras.push(sprite(c.id, {
        opacity: v(ti, ti + 0.14, 0, 1),
        filter: blur > 0.05 ? `blur(${blur}px)` : undefined,
        transform: `translateX(${(1 - r) * dx}px) scale(${0.55 + 0.45 * r})`,
      }, [c.cx, c.y + c.h]));
    });
  fila("l_dejaste_", T.dejaste, T.paso, 160);
  fila("l_huella_", T.huella, T.paso, 160);
  porX("l_lema_").forEach((c, i) => {
    const ti = T.lema + i * T.pasoLema;
    letras.push(sprite(c.id, {
      opacity: v(ti, ti + 0.25, 0, 1),
      transform: `translateX(${v(ti, ti + 0.4, 50, 0)}px)`,
    }));
  });

  // --- brillo que recorre la marca al final
  const pb = v(T.brillo[0], T.brillo[1], 0, 1, SUAVE);
  const brillo = pb > 0 && pb < 1 ? (
    <AbsoluteFill style={{
      mixBlendMode: "screen", pointerEvents: "none",
      background: `linear-gradient(105deg, transparent ${pb * 140 - 26}%, rgba(255,250,235,0.42) ${pb * 140 - 20}%, transparent ${pb * 140 - 14}%)`,
    }} />
  ) : null;

  // --- fondo: color difuso que al inicio se difumina hacia el blanco
  const fondo = v(T.fondoFuera[0], T.fondoFuera[1], 1, 0, SUAVE);
  const deriva = t * 18;
  const mancha = (x: number, y: number, r: number, col: string) => (
    <div style={{
      position: "absolute", left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: "50%",
      background: `radial-gradient(circle, ${col} 0%, transparent 70%)`, filter: "blur(40px)",
    }} />
  );
  const m = Math.max(W, H);

  const grupo = (pos: [number, number], esc: number, hijos: React.ReactNode, origen: [number, number]) => (
    <div style={{
      position: "absolute", left: 0, top: 0, width: d.datos.ancho, height: d.datos.alto,
      transformOrigin: "0 0",
      transform: `translate(${pos[0]}px, ${pos[1] + flota}px) scale(${esc})`,
    }}>
      <div style={{
        position: "absolute", inset: 0, transformOrigin: `${origen[0]}px ${origen[1]}px`,
        transform: `scale(${cam})`,
      }}>{hijos}</div>
    </div>
  );

  return (
    <AbsoluteFill style={{ background: "#ffffff", overflow: "hidden" }}>
      <AbsoluteFill style={{ opacity: fondo }}>
        <AbsoluteFill style={{ background: "#f3efe6" }} />
        {mancha(W * 0.2 + deriva, H * 0.25, m * 0.45, "rgba(21,115,101,0.38)")}
        {mancha(W * 0.85 - deriva, H * 0.3, m * 0.4, "rgba(217,145,45,0.40)")}
        {mancha(W * 0.6, H * 0.85 - deriva, m * 0.45, "rgba(209,127,87,0.32)")}
        {mancha(W * 0.5, H * 0.5, m * 0.35, "rgba(255,255,255,0.9)")}
      </AbsoluteFill>
      {grupo(posIco, escIco, <>{luces}{rama}{animales}</>, vertical ? [500, 514] : [966, 514])}
      {grupo(posTxt, escTxt, <>{letras}</>, vertical ? [1483, 555] : [966, 514])}
      {conContactos ? (() => {
        const raya = v(T_CONTACTOS, T_CONTACTOS + 0.5, 0, 1);
        return (
          <div style={{ position: "absolute", left: 0, right: 0, top: yContactos, display: "flex", flexDirection: "column", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 22, opacity: v(T_CONTACTOS, T_CONTACTOS + 0.3, 0, 1) }}>
              <div style={{ width: 70 * raya, height: 2, background: ORO }} />
              <div style={{ fontFamily: '"Poppins", sans-serif', fontWeight: 600, fontSize: 30, letterSpacing: "0.32em", color: ORO, paddingLeft: "0.32em" }}>{rotulo}</div>
              <div style={{ width: 70 * raya, height: 2, background: ORO }} />
            </div>
            {contactos!.map((c, i) => {
              const t0 = T_CONTACTOS + 0.25 + i * 0.18;
              const a = v(t0, t0 + 0.45, 0, 1);
              return (
                <div key={c} style={{
                  marginTop: i ? 14 : 30, display: "flex", alignItems: "center", gap: 20,
                  opacity: a, transform: `translateY(${(1 - a) * 26}px)`, filter: a < 1 ? `blur(${(1 - a) * 6}px)` : undefined,
                }}>
                  <div style={{ width: 66, height: 66, borderRadius: 33, background: VERDE, display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <Telefono size={36} color="#FFFFFF" />
                  </div>
                  <div style={{ fontFamily: '"Poppins", sans-serif', fontWeight: 600, fontSize: 64, letterSpacing: "0.02em", color: VERDE }}>{c}</div>
                </div>
              );
            })}
          </div>
        );
      })() : null}
      {brillo}
    </AbsoluteFill>
  );
};
