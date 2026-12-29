import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import {
  AMBAR, AZUL, Confeti, Corazones, Dibujo, FUENTE, Huella, Insignia, Logo, MARINO, Reloj, SOMBRA, SUAVE,
  rango, resorte, salida, useCausten,
} from "./SaludCan03Motion";

/**
 * Motion graphics de Salud Can, video 04 (vacunas en navidad). Misma linea grafica que el 01-03:
 * insignias blancas con aro ambar, dibujos de la marca, tarjetas blancas y cupon azul.
 * Los tiempos de PIEZAS_SC4 son los del video (s), de salud-can-video-04/subtitulos/captions.json.
 * Render: bash motion/motion.sh [pieza] desde salud-can-video-04.
 */
export const PIEZAS_SC4 = {
  gancho: [1.4, 4.25], // jeringa con una notificacion encima: 1 -> ! en «No te confíes»
  esquema: [4.65, 9.05], // tarjeta: primovacunacion, 3 dosis, cada 15 dias
  refuerzo: [10.0, 13.55], // jeringa con flecha que gira, calendario, huellas hasta el corazon
  carnet: [13.95, 16.5], // carnet que se abre y se sella; insignia con el logo en «SaludCan»
  cupon: [16.5, 20.4], // 10 % de descuento en cualquiera de sus vacunas
  carino: [20.2, 21.75], // corazones sobre el perrito
} as const;
export type PiezaSC4 = keyof typeof PIEZAS_SC4;
export type SaludCan04Props = { pieza: PiezaSC4 };
export const framesSC4 = (p: SaludCan04Props, fps: number) =>
  Math.round((PIEZAS_SC4[p.pieza][1] - PIEZAS_SC4[p.pieza][0]) * fps);

const useReloj = (pieza: PiezaSC4): Reloj => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const [desde, fin] = PIEZAS_SC4[pieza];
  return { t: desde + frame / fps, fps, fin };
};

/** Jeringa de linea, del trazo de los dibujos de la marca. `carga` 0-1 = liquido. */
const Jeringa: React.FC<{ size: number; color?: string; liquido?: string; carga?: number }> = ({ size, color = MARINO, liquido = AMBAR, carga = 1 }) => {
  const h = 38 * carga;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100">
      <g transform="rotate(45 50 50)" fill="none" stroke={color} strokeWidth={4.6} strokeLinecap="round" strokeLinejoin="round">
        <rect x={40} y={68 - h} width={20} height={h} fill={liquido} stroke="none" />
        <path d="M38 26h24v38a5 5 0 0 1-5 5H43a5 5 0 0 1-5-5z" />
        <path d="M32 26h36M50 26V9M41 9h18M50 69v7M50 76v17" />
        <path d="M54 38h7M54 47h7M54 56h7" strokeWidth={3.4} />
      </g>
    </svg>
  );
};

/** Una sola insignia: la jeringa, y encima una notificacion que salta en «una sola vacuna» (1) y
 *  pasa a «!» en «No te confíes». */
const Gancho: React.FC = () => {
  useCausten();
  const r = useReloj("gancho");
  const { width, height } = useVideoConfig();
  const NOTI = 2.4, ALERTA = 3.3, D = 250, N = 96;
  const X = width * 0.8, Y = height * 0.2;
  const sacude = (en: number, a: number) => (r.t < en ? 0 : Math.sin((r.t - en) * 38) * a * Math.exp(-(r.t - en) * 4.5));
  const golpe = (en: number) => (r.t < en ? 0 : Math.exp(-(r.t - en) * 6));
  const noti = resorte(r, NOTI, 8, 200, 0.5);
  const flota = Math.sin((r.t - 1.52) * 2.4) * 5; // el mismo vaiven de la insignia
  const onda = rango(r.t, NOTI + 0.05, NOTI + 0.75);
  return (
    <AbsoluteFill style={{ opacity: salida(r, 0.2) }}>
      <Insignia r={r} en={1.52} x={X} y={Y} d={D} escala={1 + golpe(ALERTA) * 0.1}>
        <div style={{ height: 160, transform: `translate(-18px, 18px) rotate(${sacude(NOTI, 12) + sacude(ALERTA, 16)}deg)` }}>
          <Jeringa size={160} carga={rango(r.t, 1.7, 2.3)} />
        </div>
      </Insignia>
      <div style={{ position: "absolute", left: X + D * 0.36 - N / 2, top: Y - D * 0.38 - N / 2 + flota, width: N, height: N, opacity: r.t >= NOTI ? 1 : 0 }}>
        <div style={{ position: "absolute", inset: 0, borderRadius: "50%", border: `6px solid ${AMBAR}`, boxSizing: "border-box", transform: `scale(${1 + onda * 0.9})`, opacity: 1 - onda }} />
        <div style={{
          position: "absolute", inset: 0, boxSizing: "border-box", borderRadius: "50%", background: AMBAR, border: "6px solid #FFFFFF", boxShadow: SOMBRA,
          display: "flex", alignItems: "center", justifyContent: "center", color: "#FFFFFF", fontFamily: FUENTE, fontWeight: 700, fontSize: 58, lineHeight: 1,
          transform: `scale(${noti * (1 + golpe(ALERTA) * 0.3)})`,
        }}>{r.t >= ALERTA ? "!" : "1"}</div>
      </div>
    </AbsoluteFill>
  );
};

const Esquema: React.FC = () => {
  useCausten();
  const r = useReloj("esquema");
  const { width, height } = useVideoConfig();
  const fuera = salida(r, 0.2);
  const W = 820, H = 400, TOP = height * 0.555;
  const e = resorte(r, 4.68, 13, 150, 0.8);
  const abre = resorte(r, 6.6, 15, 130, 0.8);
  const ALTO0 = 142;
  const alto = ALTO0 + (H - ALTO0) * abre;
  const DOSIS = [7.32, 7.6, 7.88], D = 128, X = [150, W / 2, W - 150], Y = 262;
  const plazo = [8.05, 8.4];
  return (
    <AbsoluteFill style={{ fontFamily: FUENTE, opacity: fuera }}>
      <div style={{
        position: "absolute", left: (width - W) / 2, top: TOP, width: W, height: alto, borderRadius: 46, background: "#FFFFFF", boxShadow: SOMBRA, overflow: "hidden",
        transform: `translateY(${(1 - e) * 140}px) scale(${0.85 + e * 0.15})`, opacity: Math.min(1, e * 2),
      }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: W, height: ALTO0, background: AZUL, overflow: "hidden" }}>
          <Img src={staticFile("material/capas/patron.png")} style={{ position: "absolute", width: 1400, left: -200, top: -300, opacity: 0.1, filter: "brightness(0) invert(1)" }} />
          <div style={{ position: "absolute", width: W, top: 18, textAlign: "center", color: "#FFFFFF", fontWeight: 500, fontSize: 38, opacity: rango(r.t, 4.88, 5.2) }}>Esquema de</div>
          <div style={{ position: "absolute", width: W, top: 60, textAlign: "center", color: "#FFFFFF", fontWeight: 700, fontSize: 60, lineHeight: 1, opacity: rango(r.t, 5.4, 5.75), transform: `translateY(${(1 - rango(r.t, 5.4, 5.75)) * 22}px)` }}>primovacunación</div>
        </div>
        {[0, 1].map((i) => {
          const a = X[i] + D / 2 + 14, b = X[i + 1] - D / 2 - 14;
          const k = rango(r.t, plazo[i], plazo[i] + 0.35);
          return (
            <React.Fragment key={i}>
              <div style={{ position: "absolute", left: a, top: Y - 3, width: (b - a) * k, height: 6, borderRadius: 3, background: AMBAR }} />
              <div style={{ position: "absolute", left: a - 20, width: b - a + 40, top: Y - 52, textAlign: "center", fontWeight: 700, fontSize: 32, color: MARINO, opacity: k }}>15 días</div>
            </React.Fragment>
          );
        })}
        {DOSIS.map((en, i) => {
          const k = resorte(r, en, 9, 190, 0.6);
          return (
            <React.Fragment key={en}>
              <div style={{ position: "absolute", left: X[i] - D / 2, top: Y - D / 2, width: D, height: D, boxSizing: "border-box", borderRadius: "50%", border: "5px dashed #BBD6FB" }} />
              <div style={{ position: "absolute", left: X[i] - D / 2, top: Y - D / 2, width: D, height: D, borderRadius: "50%", background: AZUL, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${k})` }}>
                <Jeringa size={88} color="#FFFFFF" carga={rango(r.t, en + 0.1, en + 0.5)} />
              </div>
              <div style={{ position: "absolute", left: X[i] - 100, width: 200, top: Y + D / 2 + 10, textAlign: "center", fontWeight: 700, fontSize: 36, color: MARINO, opacity: rango(r.t, en + 0.05, en + 0.3) }}>Dosis {i + 1}</div>
            </React.Fragment>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

const Refuerzo: React.FC = () => {
  useCausten();
  const r = useReloj("refuerzo");
  const { width, height } = useVideoConfig();
  const Y = height * 0.2, XI = width * 0.17, XD = width * 0.83;
  const giro = rango(r.t, 10.8, 11.8, SUAVE) * 360;
  const hoja = rango(r.t, 11.5, 11.85, SUAVE);
  const N = 6, late = 1 + 0.07 * Math.sin(Math.max(0, r.t - 13.1) * 12);
  return (
    <AbsoluteFill style={{ opacity: salida(r, 0.25) }}>
      <Insignia r={r} en={10.15} x={XI} y={Y} d={200}>
        <svg width={184} height={184} viewBox="0 0 100 100" style={{ position: "absolute", left: 8, top: 8, transform: `rotate(${giro}deg)` }}>
          <path d="M50 8a42 42 0 1 1-36 20" fill="none" stroke={AZUL} strokeWidth={5} strokeLinecap="round" />
          <path d="M9 38l4-13 12 6" fill="none" stroke={AZUL} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <Jeringa size={108} />
      </Insignia>
      <Insignia r={r} en={10.95} x={XD} y={Y} d={200}>
        {/* calendario de linea: la hoja pasa en «año» */}
        <div style={{ position: "relative", width: 112, height: 112, perspective: 400 }}>
          {[0, 1].map((i) => (
            <div key={i} style={{
              position: "absolute", inset: 0, borderRadius: 16, border: `6px solid ${MARINO}`, background: "#FFFFFF", boxSizing: "border-box", overflow: "hidden",
              transformOrigin: "50% 0", transform: i ? `rotateX(${hoja * 95}deg)` : undefined, opacity: i ? 1 - rango(hoja, 0.85, 1) : 1,
            }}>
              <div style={{ height: 28, background: AZUL }} />
              <div style={{ height: 72, display: "flex", alignItems: "center", justifyContent: "center" }}>
                {i ? <div style={{ fontFamily: FUENTE, fontWeight: 700, fontSize: 60, lineHeight: 1, color: MARINO }}>1</div> : <Huella size={62} color={AMBAR} />}
              </div>
            </div>
          ))}
        </div>
      </Insignia>
      {/* «durante toda su vida»: huellas en arco de la vacuna al calendario, y corazon */}
      {Array.from({ length: N }, (_, i) => {
        const en = 12.15 + i * 0.13, k = (i + 1) / (N + 1);
        const x = XI + 90 + (XD - XI - 180) * k, y = Y - 20 - Math.sin(k * Math.PI) * 90 + (i % 2 ? 22 : -22);
        const ang = 90 - Math.cos(k * Math.PI) * 30;
        return r.t < en ? null : (
          <Huella key={i} size={76} color={i % 3 === 2 ? AMBAR : "#FFFFFF"} style={{ position: "absolute", left: x - 38, top: y - 38, transform: `rotate(${ang}deg) scale(${resorte(r, en, 9, 200, 0.5)})`, filter: "drop-shadow(0 3px 8px rgba(6,36,74,0.6))" }} />
        );
      })}
      {r.t >= 13.0 && (
        <svg width={92} height={92} viewBox="-1 -1 26 26" style={{ position: "absolute", left: XD + 24, top: Y - 128, overflow: "visible", transform: `rotate(12deg) scale(${resorte(r, 13.0, 7, 200, 0.5) * late})` }}>
          <path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.6 2.7 4.5 6.6 4.5c2.2 0 3.9 1.3 5.4 3.2 1.5-1.9 3.2-3.2 5.4-3.2 3.9 0 5.7 4.1 4.2 7.3C19.5 16.4 12 21 12 21z" fill={AMBAR} stroke="#FFFFFF" strokeWidth={1.8} />
        </svg>
      )}
    </AbsoluteFill>
  );
};

const Carnet: React.FC = () => {
  const r = useReloj("carnet");
  const { width, height } = useVideoConfig();
  const X = width * 0.5, Y = height * 0.535, W = 300, H = 350, LOGO = 15.42;
  const e = resorte(r, 14.0, 12, 150, 0.8);
  const abre = rango(r.t, 14.4, 14.8, SUAVE);
  const va = rango(r.t, LOGO - 0.15, LOGO + 0.1, SUAVE);
  return (
    <AbsoluteFill style={{ opacity: salida(r, 0.2) }}>
      {va < 1 && (
        <div style={{
          position: "absolute", left: X - W / 2 + (abre * W) / 2, top: Y - H / 2, width: W, height: H, perspective: 1600, opacity: Math.min(1, e * 2) * (1 - va),
          transform: `translateY(${(1 - e) * 140}px) rotate(${(1 - e) * -10 - 2}deg) scale(${(0.8 + e * 0.2) * (1 - va * 0.4)})`,
        }}>
          <div style={{ position: "absolute", inset: 0, background: "#FFFFFF", borderRadius: "8px 26px 26px 8px", boxShadow: SOMBRA }}>
            {[14.72, 14.92, 15.12].map((en, i) => (
              <div key={en} style={{ position: "absolute", left: 26, top: 36 + i * 100, display: "flex", alignItems: "center", gap: 18 }}>
                <Jeringa size={66} />
                <div style={{ width: 80, height: 12, borderRadius: 6, background: "#CFE1FB" }} />
                <svg width={66} height={66} viewBox="0 0 66 66" style={{ transform: `scale(${resorte(r, en, 8, 220, 0.5)})` }}>
                  <circle cx={33} cy={33} r={31} fill={AZUL} />
                  <path d="M19 34l10 10 19-21" fill="none" stroke="#FFFFFF" strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
            ))}
          </div>
          {/* tapa: gira sobre el lomo */}
          <div style={{ position: "absolute", inset: 0, transformOrigin: "0 50%", transform: `rotateY(${-abre * 180}deg)`, transformStyle: "preserve-3d" }}>
            <div style={{ position: "absolute", inset: 0, backfaceVisibility: "hidden", background: AZUL, borderRadius: "8px 26px 26px 8px", overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: SOMBRA }}>
              <Img src={staticFile("material/capas/patron.png")} style={{ position: "absolute", width: 1100, left: -200, top: -200, opacity: 0.12, filter: "brightness(0) invert(1)" }} />
              <div style={{ width: 200, height: 200, borderRadius: "50%", background: "#FFFFFF", border: `8px solid ${AMBAR}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Dibujo f="11" w={134} />
              </div>
            </div>
            <div style={{ position: "absolute", inset: 0, backfaceVisibility: "hidden", transform: "rotateY(180deg)", background: "#E6F0FF", borderRadius: "26px 8px 8px 26px", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: SOMBRA }}>
              <Dibujo f="21" w={220} />
            </div>
          </div>
        </div>
      )}
      <Insignia r={r} en={LOGO} x={X} y={Y} d={320}>
        <Logo r={r} en={LOGO - 0.1} w={215} color={AZUL} />
      </Insignia>
    </AbsoluteFill>
  );
};

const Cupon: React.FC = () => {
  useCausten();
  const r = useReloj("cupon");
  const { width, height } = useVideoConfig();
  const fuera = salida(r, 0.25);
  const W = 640, ARRIBA = 84, H = 330, TOP = height * 0.612;
  const e = resorte(r, 16.52, 13, 160, 0.8);
  const abre = resorte(r, 17.45, 14, 130, 0.8);
  const ALTO0 = 236, alto = ALTO0 + (H - ALTO0) * abre;
  const cuenta = Math.round(interpolate(r.t, [16.7, 17.2], [0, 10], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) }));
  const golpe = interpolate(r.t, [17.18, 17.28, 17.55], [1, 1.12, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const vac = rango(r.t, 18.1, 18.45);
  return (
    <AbsoluteFill style={{ fontFamily: FUENTE }}>
      {fuera > 0.5 && <Confeti r={r} en={17.2} n={34} origen={{ x: width / 2, y: TOP + 130 }} angulo={90} abanico={150} vel={[600, 1200]} semilla="cup4" />}
      <div style={{
        position: "absolute", left: (width - W) / 2, top: TOP, width: W, height: alto, borderRadius: 40, background: "#FFFFFF", boxShadow: SOMBRA, overflow: "hidden", textAlign: "center",
        opacity: Math.min(1, e * 2) * fuera, transform: `translateY(${(1 - e) * 140}px) scale(${(0.85 + e * 0.15) * (0.9 + fuera * 0.1)})`,
      }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: W, height: ARRIBA, background: AZUL, overflow: "hidden" }}>
          <Img src={staticFile("material/capas/patron.png")} style={{ position: "absolute", width: 1400, left: -200, top: -300, opacity: 0.1, filter: "brightness(0) invert(1)" }} />
          <div style={{ position: "absolute", width: W, top: 14, color: "#FFFFFF", fontWeight: 700, fontSize: 44 }}>Tienes un</div>
        </div>
        <svg width={W} height={4} style={{ position: "absolute", left: 0, top: ARRIBA - 2 }}>
          <line x1="30" y1="2" x2={W - 30} y2="2" stroke="#FFFFFF" strokeWidth="4" strokeDasharray="14 12" strokeLinecap="round" />
        </svg>
        <div style={{ position: "absolute", left: 0, width: W, top: ARRIBA + 8, height: 140, display: "flex", alignItems: "center", justifyContent: "center", gap: 22 }}>
          <div style={{ fontWeight: 700, fontSize: 146, lineHeight: "140px", letterSpacing: "-0.02em", color: AZUL, transform: `scale(${golpe})` }}>{cuenta}<span style={{ color: AMBAR }}>%</span></div>
          <div style={{ fontWeight: 700, fontSize: 42, lineHeight: 1.05, color: MARINO, textAlign: "left", opacity: rango(r.t, 17.4, 17.7), transform: `translateX(${(1 - rango(r.t, 17.4, 17.7)) * -24}px)` }}>de<br />descuento</div>
        </div>
        <div style={{ position: "absolute", left: 0, width: W, top: 244, fontWeight: 500, fontSize: 38, color: MARINO, opacity: vac, transform: `translateY(${(1 - vac) * 20}px)` }}>
          en cualquiera de sus <span style={{ fontWeight: 700, color: AZUL }}>vacunas</span>
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Carino: React.FC = () => {
  const r = useReloj("carino");
  const { width, height } = useVideoConfig();
  return (
    <AbsoluteFill style={{ opacity: salida(r, 0.2) }}>
      <Corazones r={r} en={20.25} x={width * 0.53} y={height * 0.44} n={9} semilla="ca4" abanico={170} />
    </AbsoluteFill>
  );
};

const PIEZA: Record<PiezaSC4, React.FC> = { gancho: Gancho, esquema: Esquema, refuerzo: Refuerzo, carnet: Carnet, cupon: Cupon, carino: Carino };
export const SaludCan04Motion: React.FC<SaludCan04Props> = ({ pieza }) => {
  const C = PIEZA[pieza];
  return <AbsoluteFill><C /></AbsoluteFill>;
};
