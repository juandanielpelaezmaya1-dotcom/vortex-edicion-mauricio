import React from "react";
import { CalculateMetadataFunction, Composition } from "remotion";
import { FPS, Reel, ReelProps, duracionTotal } from "./Reel";
import { Cinematico, CineProps, framesCine } from "./Cinematico";
import { LogoVortex } from "./LogoVortex";
import { DejasteHuellaLogo, FRAMES_DH } from "./DejasteHuellaLogo";
import { DHCierre, framesCierre } from "./DHCierre";
import { DH03Motion, EVENTOS_DH03, framesDH03 } from "./DH03Motion";
import { DH02Fotos, DURACION_DH02_FOTOS } from "./DH02Fotos";
import { DH03Fotos, T_DH03_FOTOS } from "./DH03Fotos";
import { AJ04Motion, EVENTOS_AJ04, framesAJ04 } from "./AJTipsMotion";
import { AJ05Motion, EVENTOS_AJ05, framesAJ05 } from "./AJ05Motion";
import { GestanteMotion, EVENTOS_GESTANTE, framesGestante } from "./GestanteMotion";
import { Abogados, AbogadosProps, framesAbogados } from "./Abogados";
import { AJNavidad, AJNavidadProps, framesAJNavidad } from "./AJNavidad";
import { VortexIntro, VortexIntroProps, framesVortexIntro } from "./VortexIntro";
import { TeamLeonFightNight, FightNightProps, framesFightNight } from "./TeamLeonFightNight";
import { PeleaEstelar, PeleaEstelarProps, framesPeleaEstelar } from "./PeleaEstelar";
import { TeamLeonSketch, SketchProps, framesSketch } from "./TeamLeonSketch";
import { TeamLeonDiciembre, DiciembreProps, framesDiciembre } from "./TeamLeonDiciembre";
import { TeamLeonCaraACara, CaraACaraProps, framesCaraACara } from "./TeamLeonCaraACara";
import { TradicionAbuela, framesTradicion } from "./TradicionAbuela";
import { JulissaKTips, FPS_JKT, DURACION_JKT_S } from "./JulissaKTips";
import { CubanitosNavidad, FPS_CUB, DURACION_CUB_S } from "./CubanitosNavidad";
import { JesusBastidasAnoNuevo, JBProps, FPS_JB, DURACION_JB_S } from "./JesusBastidasAnoNuevo";
import { KhronoxNavidad, FPS_KX, DURACION_KX_S } from "./KhronoxNavidad";
import { SaludCanCierre, DURACION_SC_S } from "./SaludCanCierre";
import { SaludCanTransicion, DURACION_SCT_S } from "./SaludCanTransicion";
import { SaludCanMotion, SaludCanMotionProps, framesPiezaSC } from "./SaludCanMotion";
import { SaludCan02Motion, SaludCan02Props, framesSC2 } from "./SaludCan02Motion";
import { SaludCan03Motion, SaludCan03Props, framesSC3 } from "./SaludCan03Motion";
import { SaludCan04Motion, SaludCan04Props, framesSC4 } from "./SaludCan04Motion";
import { AmbrosiaReel, AmbrosiaProps, framesAmbrosia } from "./AmbrosiaReel";
import { EmpanadasMajo, EmpanadasMajoProps, framesEmpanadasMajo } from "./EmpanadasMajo";

// Team Leon Fight Night (team-leon-fight-night-12-dic): todo sale del manifest (--props).
const calcularFN: CalculateMetadataFunction<FightNightProps> = ({ props }) => ({
  fps: props.fps ?? 30,
  durationInFrames: Math.max(1, props.recap ? framesFightNight(props) : 30),
});

// Pelea estelar Team Leon (team-leon-pelea-estelar-12-dic): todo sale del manifest (--props).
const calcularPE: CalculateMetadataFunction<PeleaEstelarProps> = ({ props }) => ({
  fps: props.fps ?? 30,
  durationInFrames: Math.max(1, props.apertura ? framesPeleaEstelar(props) : 30),
});

// Cara a cara Team Leon (team-leon-cara-a-cara): todo sale del manifest (--props).
const calcularTLC: CalculateMetadataFunction<CaraACaraProps> = ({ props }) => ({
  fps: props.fps ?? 23.976,
  durationInFrames: Math.max(1, props.segmentos ? framesCaraACara(props) : 24),
});

// Sketch Team Leon (team-leon-domingo-te-lo-cuentan): Reel + tarjeta de cierre (estudio.mjs, `cine`).
const calcularTLS: CalculateMetadataFunction<SketchProps> = ({ props }) => ({
  fps: props.fps ?? FPS,
  durationInFrames: Math.max(1, framesSketch(props)),
});

// Team Leon 05 «En diciembre no se para» (team-leon-diciembre-no-se-para): Reel + chat + llamado (estudio.mjs, `cine`).
const calcularTLD: CalculateMetadataFunction<DiciembreProps> = ({ props }) => ({
  fps: props.fps ?? FPS,
  durationInFrames: Math.max(1, framesDiciembre(props)),
});

// Empanadas Majo (empanadas-majo-logo): todo sale del manifest (--props).
const calcularEM: CalculateMetadataFunction<EmpanadasMajoProps> = ({ props }) => ({
  fps: props.fps ?? 59.94,
  durationInFrames: Math.max(1, props.fuente_cuadros ? framesEmpanadasMajo(props) : 60),
});

// Vortex intro 02: la duracion y los fps salen del manifest del proyecto (--props).
const calcularVxi: CalculateMetadataFunction<VortexIntroProps> = ({ props }) => ({
  fps: props.fps ?? 59.94,
  durationInFrames: Math.max(1, framesVortexIntro(props)),
});

// La duracion sale de los clips del manifest (estudio.mjs pasa los props).
const calcular: CalculateMetadataFunction<ReelProps> = ({ props }) => ({
  fps: props.fps ?? FPS,
  durationInFrames: duracionTotal(props.clips ?? [], props.fps ?? FPS),
});

// Cinematico suma el negro de la frase y la cortinilla de marca a los clips.
const calcularCine: CalculateMetadataFunction<CineProps> = ({ props }) => ({
  fps: props.fps ?? FPS,
  durationInFrames: framesCine(props),
});

const calcularAbg: CalculateMetadataFunction<AbogadosProps> = ({ props }) => ({
  fps: props.fps ?? FPS,
  durationInFrames: framesAbogados(props),
});

// Accion Juridica, Video 06 de navidad: clips + nieve, transiciones navidenas, insignias y cortina.
const calcularAJN: CalculateMetadataFunction<AJNavidadProps> = ({ props }) => ({
  fps: props.fps ?? FPS,
  durationInFrames: Math.max(1, framesAJNavidad(props)),
});

const calcularAmb: CalculateMetadataFunction<AmbrosiaProps> = ({ props }) => {
  const fps = props.fps ?? 23.976;
  return { fps, durationInFrames: framesAmbrosia(props, fps) };
};

const vacio: ReelProps = { clips: [] };

// Las dos composiciones del estudio. Una pieza con motion a la medida va en su propio
// archivo de src/ y se registra aqui abajo con su id (ver docs/manual-estudio.md, 4f).
// `"composicion": "Cinematico"` en el manifest hace que `render` use las Cinematico*.
export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="Reel9x16" component={Reel} defaultProps={vacio} calculateMetadata={calcular}
      durationInFrames={FPS} fps={FPS} width={1080} height={1920} />
    <Composition id="Reel16x9" component={Reel} defaultProps={vacio} calculateMetadata={calcular}
      durationInFrames={FPS} fps={FPS} width={1920} height={1080} />
    <Composition id="Cinematico9x16" component={Cinematico} defaultProps={vacio} calculateMetadata={calcularCine}
      durationInFrames={FPS} fps={FPS} width={1080} height={1920} />
    <Composition id="Cinematico16x9" component={Cinematico} defaultProps={vacio} calculateMetadata={calcularCine}
      durationInFrames={FPS} fps={FPS} width={1920} height={1080} />
    {/* Entrevista con el look de la referencia de abogados: vineta, luces y cortinilla del cliente. */}
    <Composition id="Abogados9x16" component={Abogados} defaultProps={vacio} calculateMetadata={calcularAbg}
      durationInFrames={FPS} fps={FPS} width={1080} height={1920} />
    <Composition id="Abogados16x9" component={Abogados} defaultProps={vacio} calculateMetadata={calcularAbg}
      durationInFrames={FPS} fps={FPS} width={1920} height={1080} />
    {/* Accion Juridica, Video 06 de navidad (video-06-accion-juridica): "composicion": "AJNavidad" en el manifest. */}
    <Composition id="AJNavidad9x16" component={AJNavidad} defaultProps={vacio} calculateMetadata={calcularAJN}
      durationInFrames={FPS} fps={FPS} width={1080} height={1920} />
    {/* Pieza ya montada + motion a la medida (vortex-intro-02). Render directo con --props=../vortex-intro-02/manifest.json */}
    <Composition id="VortexIntro9x16" component={VortexIntro} defaultProps={{ fps: 59.94, total_s: 1 } as VortexIntroProps}
      calculateMetadata={calcularVxi} durationInFrames={60} fps={59.94} width={1080} height={1920} />
    {/* Animacion del logo de Vortex, 8 s. Se renderiza directo (manual, 4f). */}
    <Composition id="LogoVortex9x16" component={LogoVortex} durationInFrames={240} fps={30} width={1080} height={1920} />
    <Composition id="LogoVortex16x9" component={LogoVortex} durationInFrames={240} fps={30} width={1920} height={1080} />
    {/* Animacion del logo de Dejaste Huella (DURACION_S en el archivo). Render con --public-dir=../dejaste-huella-logo */}
    <Composition id="DejasteHuellaLogo9x16" component={DejasteHuellaLogo} durationInFrames={FRAMES_DH(59.94)} fps={59.94} width={1080} height={1920} />
    <Composition id="DejasteHuellaLogo9x16Apilado" component={DejasteHuellaLogo} defaultProps={{ apilado: true }} durationInFrames={FRAMES_DH(59.94)} fps={59.94} width={1080} height={1920} />
    <Composition id="DejasteHuellaLogo9x16Contactos" component={DejasteHuellaLogo} defaultProps={{ apilado: true, contactos: ["318 414 1020", "302 674 6545"] }} durationInFrames={FRAMES_DH(59.94) + 60} fps={59.94} width={1080} height={1920} />
    <Composition id="DHCierreFuneraria" component={DHCierre} defaultProps={{ contactos: ["318 414 1020", "302 674 6545"] }} durationInFrames={framesCierre(59.94)} fps={59.94} width={1080} height={1920} />
    {/* Gancho de fotos del resumen Dejaste Huella 02. Render con --public-dir=../dejaste-huella-resumen */}
    <Composition id="DH02Fotos" component={DH02Fotos} durationInFrames={Math.round(DURACION_DH02_FOTOS * 59.94)} fps={59.94} width={1080} height={1920} />
    {/* Fotos flotando detras de Gabriela (DH03, 0-10 s). Render con --public-dir=../dejaste-huella-03 */}
    <Composition id="DH03Fotos" component={DH03Fotos} durationInFrames={Math.round(T_DH03_FOTOS.total * 59.94)} fps={59.94} width={1080} height={1920} />
    {EVENTOS_DH03.map((e) => (
      <Composition key={e.id} id={`DH03-${e.id}`} component={DH03Motion} defaultProps={{ evento: e.id }} durationInFrames={framesDH03(e.id, 59.94)} fps={59.94} width={1080} height={1920} />
    ))}
    {/* Motion del Video 04 de tips de Accion Juridica (video-04-tips-abogados), WebM con alfa */}
    {EVENTOS_AJ04.map((e) => (
      <Composition key={e.id} id={`AJ04-${e.id}`} component={AJ04Motion} defaultProps={{ evento: e.id }} durationInFrames={framesAJ04(e.id, 25)} fps={25} width={1080} height={1920} />
    ))}
    {/* Motion del Video 05 de Accion Juridica (video-05-accion-juridica), WebM con alfa */}
    {EVENTOS_AJ05.map((e) => (
      <Composition key={e.id} id={`AJ05-${e.id}`} component={AJ05Motion} defaultProps={{ evento: e.id }} durationInFrames={framesAJ05(e.id, 29.97)} fps={29.97} width={1080} height={1920} />
    ))}
    {/* Motion del recap Dia de la Escucha a la Gestante (madres-lactantes-recap), WebM con alfa */}
    {EVENTOS_GESTANTE.map((e) => (
      <Composition key={e.id} id={`GEST-${e.id}`} component={GestanteMotion} defaultProps={{ evento: e.id }} durationInFrames={framesGestante(e.id, 29.97)} fps={29.97} width={1080} height={1920} />
    ))}
    {/* Reel de comida de Ambrosia con rampas de velocidad. Render: --public-dir=../ambrosia-reel-01 --props=../ambrosia-reel-01/montaje.json */}
    <Composition id="AmbrosiaReel9x16" component={AmbrosiaReel} defaultProps={{ fps: 23.976, bpm: 120, tomas: [] } as AmbrosiaProps}
      calculateMetadata={calcularAmb} durationInFrames={30} fps={23.976} width={1080} height={1920} />
    {/* Promo Team Leon Fight Night. Render directo: --props=../team-leon-fight-night-12-dic/manifest.json */}
    <Composition id="TeamLeonFightNight9x16" component={TeamLeonFightNight} defaultProps={{} as FightNightProps}
      calculateMetadata={calcularFN} durationInFrames={30} fps={30} width={1080} height={1920} />
    {/* Pelea estelar Team Leon (Galviz vs El Gallo). Render directo:
        --props=../team-leon-pelea-estelar-12-dic/manifest.json --public-dir=../team-leon-pelea-estelar-12-dic */}
    <Composition id="TeamLeonCaraACara9x16" component={TeamLeonCaraACara} defaultProps={{} as CaraACaraProps}
      calculateMetadata={calcularTLC} durationInFrames={24} fps={23.976} width={1080} height={1920} />
    <Composition id="PeleaEstelar9x16" component={PeleaEstelar} defaultProps={{} as PeleaEstelarProps}
      calculateMetadata={calcularPE} durationInFrames={30} fps={30} width={1080} height={1920} />
    <Composition id="TeamLeonSketch9x16" component={TeamLeonSketch} defaultProps={vacio as SketchProps}
      calculateMetadata={calcularTLS} durationInFrames={30} fps={30} width={1080} height={1920} />
    <Composition id="TeamLeonDiciembre9x16" component={TeamLeonDiciembre} defaultProps={vacio as DiciembreProps}
      calculateMetadata={calcularTLD} durationInFrames={30} fps={30} width={1080} height={1920} />
    {/* Empanadas Majo con transiciones, resplandor y el logo de Tradicion de mi Abuela al final.
        Render directo: --props=../empanadas-majo-logo/manifest.json --public-dir=../empanadas-majo-logo */}
    <Composition id="EmpanadasMajo9x16" component={EmpanadasMajo} defaultProps={{} as EmpanadasMajoProps}
      calculateMetadata={calcularEM} durationInFrames={60} fps={59.94} width={1080} height={1920} />
    {/* El logo animado de Tradicion de mi Abuela solo, sobre blanco. */}
    <Composition id="TradicionAbuelaLogo9x16" component={TradicionAbuela} durationInFrames={framesTradicion(59.94)} fps={59.94} width={1080} height={1920} />
    <Composition id="TradicionAbuelaCirculo9x16" component={TradicionAbuela} defaultProps={{ version: "circulo" as const }} durationInFrames={framesTradicion(59.94)} fps={59.94} width={1080} height={1920} />
    {/* Julissa K video 03 tips: subtitulos script, TIP detras de ella y motion por tip. Render con --public-dir=../julissa-k-video-03-tips */}
    <Composition id="JulissaKTips9x16" component={JulissaKTips} durationInFrames={Math.round(DURACION_JKT_S * FPS_JKT)} fps={FPS_JKT} width={1080} height={1920} />
    <Composition id="CubanitosNavidad9x16" component={CubanitosNavidad} durationInFrames={Math.round(DURACION_CUB_S * FPS_CUB)} fps={FPS_CUB} width={1080} height={1920} />
    {/* Jesus Bastidas reel 07, año nuevo 2027. Render: --public-dir=../jesus-bastidas-reel-07 --props=../jesus-bastidas-reel-07/montaje.json */}
    <Composition id="JesusBastidasAnoNuevo9x16" component={JesusBastidasAnoNuevo} defaultProps={{ frases: [], deseos: [], fuegos: [], fuegos_cierre: [] } as JBProps}
      durationInFrames={Math.round(DURACION_JB_S * FPS_JB)} fps={FPS_JB} width={1080} height={1920} />
    <Composition id="KhronoxNavidad9x16" component={KhronoxNavidad} durationInFrames={Math.round(DURACION_KX_S * FPS_KX)} fps={FPS_KX} width={1080} height={1920} />
    {/* Salud Can video 01: una pieza de motion por render (--props='{"pieza":"horario"}'), con alfa. */}
    <Composition id="SaludCanMotion9x16" component={SaludCanMotion} defaultProps={{ pieza: "horario" } as SaludCanMotionProps}
      calculateMetadata={({ props }) => ({ durationInFrames: framesPiezaSC(props, 59.94) })}
      durationInFrames={60} fps={59.94} width={1080} height={1920} />
    {/* Salud Can video 02: piezas de motion con tiempos de montaje/motion.json (--props=archivo, --public-dir=../salud-can-video-02). */}
    <Composition id="SaludCan02Motion9x16" component={SaludCan02Motion}
      defaultProps={{ pieza: "diez", dur: 2.2, marcas: [0.25, 1.3, 1.7, 2.2] } as SaludCan02Props}
      calculateMetadata={({ props }) => ({ durationInFrames: framesSC2(props, 59.94) })}
      durationInFrames={60} fps={59.94} width={1080} height={1920} />
    {/* Salud Can video 03 (navidad): piezas con tiempos del video en PIEZAS_SC3 (--props='{"pieza":"..."}'). */}
    <Composition id="SaludCan03Motion9x16" component={SaludCan03Motion} defaultProps={{ pieza: "anios" } as SaludCan03Props}
      calculateMetadata={({ props }) => ({ durationInFrames: framesSC3(props, 59.94) })}
      durationInFrames={60} fps={59.94} width={1080} height={1920} />
    {/* Salud Can video 04 (vacunas): piezas con tiempos del video en PIEZAS_SC4 (--props='{"pieza":"..."}'). */}
    <Composition id="SaludCan04Motion9x16" component={SaludCan04Motion} defaultProps={{ pieza: "gancho" } as SaludCan04Props}
      calculateMetadata={({ props }) => ({ durationInFrames: framesSC4(props, 59.94) })}
      durationInFrames={60} fps={59.94} width={1080} height={1920} />
    {/* Salud Can: transicion del logo viejo al nuevo (--public-dir=../salud-can-transicion-logo). */}
    <Composition id="SaludCanTransicion9x16" component={SaludCanTransicion} durationInFrames={DURACION_SCT_S * 30} fps={30} width={1080} height={1920} />
    <Composition id="SaludCanCierre9x16" component={SaludCanCierre} durationInFrames={Math.round(DURACION_SC_S * 59.94)} fps={59.94} width={1080} height={1920} />
    <Composition id="DejasteHuellaLogo16x9" component={DejasteHuellaLogo} durationInFrames={FRAMES_DH(59.94)} fps={59.94} width={1920} height={1080} />
  </>
);
