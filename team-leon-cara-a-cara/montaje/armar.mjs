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
  const lista = (palabras[n] ?? []).filter(([a]) => a >= in_s - 0.6 && a < out_s + 0.3);
  // DTW adelanta las palabras: la ventana trae alguna del tramo anterior. Se arranca en la
  // primera que coincide con la primera palabra de la primera frase.
  const norma = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9ñ]/g, "");
  const f0 = typeof frases[0] === "string" ? frases[0] : frases[0].texto;
  const p0 = norma(f0.replace(/\*/g, "").split(" ")[0]);
  let k = Math.max(0, lista.findIndex((w) => norma(w[2]) === p0));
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
    return { texto, t: t.map((x) => Math.min(out_s - 0.15, Math.max(in_s, +x.toFixed(2)))), ...(typeof f === "object" && f.y ? { y: f.y } : {}) };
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
    // Mauricio (borrador 2): en el segundo 9 va el forcejeo y la gente gritando, con su sonido.
    toma(6274, 21.6, 10, { volumen: 0.55, musica_a: 0.25, _que: "forcejeo: el tatuado lo agarra del cuello, la gente grita, el arbitro los separa" }),
    toma(6270, 3.5, 2, { _que: "capuchas negras, frente a frente" }),
    toma(6268, 6.8, 2, { _que: "sin camiseta, frente con frente" }),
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
  // Mauricio (borrador 2): en el 1:12 va Cesar hablando de la importancia del apoyo al deporte
  // (6296), no el anuncio de Boulevard Plaza (6305; el lugar ya sale en el cierre).
  // Tiempos a mano sobre la forma de onda: whisper se corre ~0,3 s en esta toma.
  { tipo: "habla", archivo: P(6296), in_s: 6.24, out_s: 12.76, subtitulos_y: 66, transicion: "barrido", desde: "der", subtitulos: [
    { texto: "es de suma / *importancia*", t: [6.3, 6.55, 6.7, 7.1] },
    { texto: "que valga la pena", t: [9.46, 9.66, 9.95, 10.2] },
    { texto: "que estos eventos / *crezcan*", t: [11.34, 11.5, 11.8, 12.26] },
  ], _dice: "Cesar: es de suma importancia, digamoslo, que valga la pena que estos eventos crezcan" },
  { tipo: "habla", archivo: P(6296), in_s: 26.4, out_s: 27.27, subtitulos_y: 66, subtitulos: [
    { texto: "hay mucho talento", t: [26.62, 26.8, 27.0] },
  ], apoyos: [{ archivo: P(6292), in_s: 1.6, en_s: 26.4, dur_s: 0.87 }], _dice: "Cesar: hay mucho talento (sobre el publico)" },
  { tipo: "habla", archivo: P(6296), in_s: 29.1, out_s: 31.5, subtitulos_y: 66, subtitulos: [
    { texto: "pero que necesita / estas plataformas", t: [29.16, 29.38, 29.62, 29.9, 30.2] },
    { texto: "para poderse / *impulsar*", t: [30.52, 30.75, 31.02] },
  ], _dice: "Cesar: pero que necesita estas plataformas para poderse impulsar" },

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
  "6299:4.96": -10.1, "6299:22.04": -10.4, "6284:11.7": -10.2, "6296:6.24": -9.5, "6296:26.4": -10.3, "6296:29.1": -10.2 };
for (const s of manifest.segmentos) {
  if (s.tipo !== "habla") continue;
  const l = LUFS[`${s.archivo.match(/\d+/)[0]}:${s.in_s}`];
  if (l != null) s.voz_volumen = +Math.pow(10, (-15 - l) / 20).toFixed(3);
}
fs.writeFileSync("manifest.json", JSON.stringify(manifest, null, 2));
