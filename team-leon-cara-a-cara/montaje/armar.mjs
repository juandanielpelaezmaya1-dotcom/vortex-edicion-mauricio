// Arma manifest.json del cara a cara (composicion TeamLeonCaraACara).
// Las frases se escriben aqui; los tiempos salen de subtitulos/palabras.json (whisper medium,
// una palabra por linea): cada frase consume, en orden, tantas palabras de whisper como tiene,
// dentro del tramo [in_s, out_s] de su toma. `muay thai` va con espacio duro: whisper lo da
// a veces como una sola palabra ("Muaytay").
// Uso, desde la carpeta del proyecto: node montaje/armar.mjs
import fs from "node:fs";

const PULSO = 0.4296; // kulakovka-boxing: ~139,7 BPM. Golpe inicial 0,47 s; drops 14,18 y 123,88 s
const DROP1 = 14.18;
const DROP2 = 123.88;
const FPS = 24000 / 1001;
const palabras = JSON.parse(fs.readFileSync("subtitulos/palabras.json", "utf8"));
const P = (n) => `cache/proxy/${n}.mp4`;
const NB = "\u00a0";

// Cada frase: texto con marcas (*serif*, " / " parte la linea). `w` = palabras de whisper que
// cubre si no coincide con las del texto.
const habla = (n, in_s, out_s, frases, extra = {}) => {
  const lista = (palabras[n] ?? []).filter(([a]) => a >= in_s - 0.15 && a < out_s);
  let k = 0;
  const subtitulos = frases.map((f) => {
    const texto = (typeof f === "string" ? f : f.texto).replace(/muay thai/gi, (m) => m.replace(" ", NB));
    const toks = texto.replace(/ \/ /g, " ").split(" ").filter(Boolean);
    const cubre = typeof f === "string" ? toks.length + (texto.match(new RegExp(NB, "g")) ?? []).length : f.w ?? toks.length;
    const ws = lista.slice(k, k + cubre);
    if (ws.length < cubre) throw new Error(`${n}: "${texto}" se queda sin palabras de whisper`);
    k += cubre;
    // Si la frase cubre menos o mas palabras que las que muestra, reparte los tiempos.
    const t = toks.map((_, i) => ws[Math.min(ws.length - 1, Math.round((i * ws.length) / toks.length))][0]);
    const avisos = typeof f === "string" ? ws.map((w) => w[2]).join(" ") : null;
    if (avisos) console.log(`  ${n}  ${texto.replace(/\*/g, "")}   <- ${avisos}`);
    return { texto, t: t.map((x) => Math.max(in_s, +x.toFixed(2))), ...(typeof f === "object" && f.y ? { y: f.y } : {}) };
  });
  if (k < lista.length) console.log(`  ${n}: sin frase -> ${lista.slice(k).map((w) => w[2]).join(" ")}`);
  return { tipo: "habla", archivo: P(n), in_s, out_s, subtitulos, ...extra };
};
const toma = (n, in_s, pulsos, extra = {}) => ({ archivo: P(n), in_s, pulsos, volumen: 0.22, ...extra });

const segmentos = [
  // 1. Gancho: su voz, en blanco y negro (G1). La cancion arranca con el y su golpe cae en el 0,47.
  habla(6286, 0.0, 8.14, [
    "van a ver algo / muy distinto",
    "fuera de / lo normal",
    "un *animal / diferente*",
    "no se lo pierdan",
    "le va a arrancar / *la cabeza*",
  ], { blanco_negro: true, subtitulos_y: 64, _dice: "gancho" }),

  // 2. Cara a cara al pulso hasta el drop
  { tipo: "montaje", tomas: [
    toma(6274, 3.0, 3, { _que: "gorra azul vs tatuado, gritos" }),
    toma(6270, 3.5, 3, { _que: "capuchas negras, frente a frente" }),
    toma(6268, 6.8, 2, { _que: "sin camiseta, frente con frente" }),
    toma(6279, 7.5, 2, { _que: "Gracie Barra vs camiseta blanca" }),
    toma(6266, 7.4, 4, { _que: "capucha vs camiseta blanca" }),
  ] },

  // 3. Titulo en el drop
  { tipo: "titulo", ante: "Team León Fight Night", linea1: "CARA", linea2: "A CARA", dur_s: 4 * PULSO },

  // 4. Galviz y el Gallo (el Gallo tambien es el del gancho: tatuaje en la cara, camiseta negra adidas)
  habla(6290, 0.0, 10.9, [
    "a mí me gusta mucho / la gente que habla",
    "la gente que habla / *se la calla*",
    "mañana vamos / a demostrarle",
    "lo que es el verdadero / *poder colombiano*",
    { texto: "lo que es el / muay thai puro", w: 6 },
    "y que mucho habla / *poco hace*",
  ], { rotulo: { nombre: "Nicolás", apellido: "Galviz", ante: "Pelea estelar", hasta_s: 2.3, y: 20 }, subtitulos_y: 66,
    apoyos: [{ archivo: P(6273), in_s: 0.3, en_s: 7.85, dur_s: 1.45 }], _dice: "Galviz" }),
  habla(6291, 4.96, 10.1, [
    "sé que toda la gente / va con él",
    "porque es / *colombiano*",
    "pero no siento / ningún tipo / de *presión*",
  ], { rotulo: { nombre: "Anthony", apellido: "El Gallo", ante: "Ecuador", hasta_s: 6.9, y: 20 }, subtitulos_y: 66,
    transicion: "barrido", desde: "der", _dice: "el Gallo" }),

  habla(6288, 14.86, 20.7, [
    "me gustan / los retos",
    "me gusta la gente / *difícil*",
    "y lo voy a / *aplastar*",
  ], { subtitulos_y: 66, apoyos: [{ archivo: P(6282), in_s: 4.0, en_s: 14.86, dur_s: 1.2 }], _dice: "el Gallo: lo voy a aplastar (apoyo tapa el salto desde 6291)" }),

  // 5. Mas cara a cara
  { tipo: "montaje", tomas: [
    toma(6275, 6.5, 2, { _que: "levanta el cinturon" }),
    toma(6269, 4.0, 2, { _que: "camisa vinotinto vs Palace" }),
    toma(6280, 3.2, 2, { _que: "sacan bicep" }),
    toma(6264, 3.5, 2, { _que: "guardia arriba" }),
  ] },

  habla(6294, 6.98, 16.14, [
    "la primera vez / que peleé con ella",
    "peleé con ella / y había entrenado / 7 meses",
    "no hice muay thai / porque no sabía",
    "muay thai, / *ya lo sé*",
    "entonces vamos a ver / si me puedes ganar",
    "por *segunda vez*",
  ], { subtitulos_y: 66, transicion: "barrido", desde: "izq",
    apoyos: [{ archivo: P(6265), in_s: 6.6, en_s: 11.0, dur_s: 1.9 }], _dice: "revancha" }),

  { tipo: "montaje", tomas: [
    toma(6271, 11.0, 2, { _que: "ellas con el cinturon" }),
    toma(6277, 1.4, 2, { _que: "ellas, guardia" }),
    toma(6276, 2.0, 2, { _que: "tatuado con el cinturon" }),
  ] },

  // 6. El giro: evolucionar, disciplina
  habla(6299, 4.96, 12.84, [
    "lo único que aprendí / de mi última pelea",
    "es que más que / demostrarle a la gente",
    "quiero demostrarme / a mí mismo",
    "que uno puede / *evolucionar*",
  ], { subtitulos_y: 66, _dice: "demostrarme a mi mismo" }),
  habla(6299, 22.04, 25.98, [
    "vengo preparado / de la mejor forma",
    "mi *mejor versión*",
  ], { subtitulos_y: 66, apoyos: [{ archivo: P(6281), in_s: 0.3, en_s: 22.04, dur_s: 1.3 }], _dice: "mi mejor version" }),
  habla(6284, 11.7, 18.98, [
    "que le quiten / el tabú al deporte",
    "esto no es solamente / violencia",
    "esto es *disciplina*",
    "esto es respeto",
    "esto es amor, / esto es perseverancia",
  ], { subtitulos_y: 66, transicion: "golpe", _dice: "no es solamente violencia" }),
  habla(6305, 7.7, 14.16, [
    "hay talento, / está la plataforma",
    "mañana nos vamos / a encontrar",
    "en *Boulevard Plaza*",
    "desde las 5 / de la tarde",
  ], { subtitulos_y: 66, _dice: "organizador: Boulevard Plaza" }),

  // 7. Cierre en el segundo drop
  { tipo: "cierre", archivo: P(6267), in_s: 3.0, velocidad: 0.5, dur_s: 6, ante: "", lugar: "Boulevard Plaza", patrocinadores_s: 2.6 },
];

// La cancion: el drop cae en el primer cuadro del titulo.
const F = (s) => Math.round(s * FPS);
let t = 0;
for (const s of segmentos) {
  if (s.tipo === "titulo") break;
  if (s.tipo === "montaje") { let p = 0; for (const x of s.tomas) p += x.pulsos; t += F(p * PULSO); }
  else t += F(s.out_s - s.in_s);
}
const desde_s = +(DROP1 - t / FPS).toFixed(3);

const manifest = {
  slug: "team-leon-cara-a-cara",
  composicion: "TeamLeonCaraACara",
  fps: FPS,
  formatos: ["9x16"],
  acento: "#E8772E",
  _notas: [
    "Cara a cara y rueda de prensa del Team Leon Fight Night (11 dic 2026, la vispera del evento). Material: G:/PRIVATE/M4ROOT/CLIP/Cara a Cara (66 tomas Sony 4K HEVC 23,976; 6303 y 6307 llegan acostadas sin metadato: el proxy las endereza).",
    "Pedido de Mauricio: testimonios como base, lo mas importante que dicen, tension y dinamismo; cancion kulakovka-boxing; maximo 1:30; para Instagram.",
    "Este manifest lo escribe montaje/armar.mjs (frases + tiempos de subtitulos/palabras.json). No se edita a mano: se cambia armar.mjs y se vuelve a correr.",
    "Composicion: _render/src/TeamLeonCaraACara.tsx. Proxies 1080x1920 en cache/proxy (sh montaje/proxy.sh <n>), mismo tiempo que el original.",
    "Quien es quien: Galviz = camiseta blanca 'tfn' (dice 'Cesar y Nicolas' en 6303; coincide con su entrevista de la pelea estelar). El Gallo = camiseta negra adidas (6291: 'toda la gente va con el porque es colombiano'). Los demas no dicen su nombre: van sin rotulo.",
    "6291 termina en 'presion': lo que sigue whisper lo oye 'la presion es para los frijoles' y no es seguro.",
  ],
  musica: { archivo: "material/kulakovka-boxing-283968.mp3", desde_s, volumen: 0.5, volumen_bajo_voz: 0.16, salto_desde_s: DROP2 - 0.02 },
  pulso_s: PULSO,
  graficos: {
    logo: "material/graficos/logo-fight-night.png",
    fecha: "material/graficos/doce-diciembre.png",
    leon: "material/graficos/leon.png",
    fondo: "material/graficos/fondo-poster.jpg",
    patrocinadores: "material/graficos/patrocinadores-vortex.png",
  },
  efectos: "material/efectos",
  segmentos,
};
fs.writeFileSync("manifest.json", JSON.stringify(manifest, null, 2));
let total = 0;
for (const s of segmentos) {
  if (s.tipo === "montaje") { let p = 0; for (const x of s.tomas) p += x.pulsos; total += F(p * PULSO); }
  else total += F(s.tipo === "habla" ? s.out_s - s.in_s : s.dur_s);
}
console.log(`\nmusica.desde_s = ${desde_s} | duracion = ${(total / FPS).toFixed(1)} s`);

// Niveles: la voz llega por el sonido de la sala a ~-10 LUFS (medido con loudnorm en cada
// tramo). Se baja a ~-15 para que la cancion tenga lugar sin que la mezcla se pase.
const LUFS = { "6286:0": -9.4, "6290:0": -9.9, "6291:4.96": -10.1, "6288:14.86": -9.6, "6294:6.98": -10.0,
  "6299:4.96": -10.1, "6299:22.04": -10.4, "6284:11.7": -10.2, "6305:7.7": -9.3 };
for (const s of manifest.segmentos) {
  if (s.tipo !== "habla") continue;
  const l = LUFS[`${s.archivo.match(/\d+/)[0]}:${s.in_s}`];
  if (l != null) s.voz_volumen = +Math.pow(10, (-15 - l) / 20).toFixed(3);
}
fs.writeFileSync("manifest.json", JSON.stringify(manifest, null, 2));
