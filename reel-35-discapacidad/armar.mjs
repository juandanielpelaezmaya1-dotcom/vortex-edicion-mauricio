import fs from "fs";
const m = JSON.parse(fs.readFileSync("manifest.json", "utf8"));
const cap = JSON.parse(fs.readFileSync("subtitulos/captions.json", "utf8"));
const palabras = (cap.captions ?? cap).map(w => ({ t: w.text.trim().toLowerCase().replace(/[¿?,.]/g, ""), s: w.startMs / 1000 }));
const F = [
  ["¿y si por un momento"],
  ["dejáramos de mirar / las *diferencias*"],
  ["y empezáramos / a reconocer"],
  ["a las *personas*?"],
  ["la discapacidad / no está por encima"],
  ["de las *capacidades*"],
  ["los sueños ni / los proyectos de vida"],
  ["de *nadie*", { hasta_s: 11.05 }],
  ["toda persona tiene / una *historia*"],
  ["una voz y una / manera de vivir"],
  ["todas merecen / ser *escuchadas*"],
  ["respetadas / y *reconocidas*", { hasta_s: 18.13 }],
  ["como sociedad / todavía tenemos"],
  ["*barreras* / por derribar"],
  ["aquellas que / *discriminan*"],
  ["dificultan el acceso / a los servicios"],
  ["y limitan la / *participación*", { hasta_s: 26.95 }],
  ["desde Poblaciones / Especiales"],
  ["de la Secretaría / de Salud"],
  ["reconocemos que / la *inclusión*"],
  ["va más allá / de un discurso", { hasta_s: 32.89 }],
  ["implica garantizar / *derechos*"],
  ["promover una / *atención digna*"],
  ["y construir espacios"],
  ["donde todas / las personas"],
  ["tengan las mismas / *oportunidades*", { hasta_s: 40.13 }],
  ["porque una sociedad"],
  ["verdaderamente / *incluyente*"],
  ["no es aquella que"],
  ["simplemente reconoce / las diferencias"],
  ["es aquella que / las acepta"],
  ["las garantiza / y promueve"],
  ["que *nadie* / quede atrás", { hasta_s: 51.26 }],
  ["este 3 de diciembre", { y: 72 }],
  ["hagamos de la / *inclusión*", { y: 70 }],
  ["un *compromiso* / de todos", { y: 70 }],
];
m.subtitulos.frases = F.map(([texto, extra]) => ({ texto, ...(extra ?? {}) }));

// Pop en cada palabra clave grande: se busca su tiempo en whisper, en orden.
const efectos = [];
let i = 0;
for (const [texto] of F) {
  const tokens = texto.replace(/ \/ /g, " ").split(/\s+/);
  for (const tok of tokens) {
    const limpio = tok.replace(/[*_¿?]/g, "").toLowerCase();
    while (i < palabras.length && palabras[i].t !== limpio) i++;
    if (tok.startsWith("*") && i < palabras.length) efectos.push({ archivo: "material/sfx/pop.wav", en_s: +(palabras[i].s - 0.02).toFixed(2), volumen: 0.45 });
    i++;
  }
}
// Whoosh en cada corte: el pico del barrido (0,21 s) cae sobre el corte.
for (const c of [5.04, 11.09, 18.17, 26.99, 32.93, 40.17, 51.30])
  efectos.push({ archivo: "material/sfx/whoosh.wav", en_s: +(c - 0.21).toFixed(2), volumen: 0.4 });
efectos.push({ archivo: "material/sfx/brillo.wav", en_s: 51.45, volumen: 0.55 });
m.efectos = efectos.sort((a, b) => a.en_s - b.en_s);

m.textos = [{
  texto: "Día internacional / de las *personas* / con *discapacidad*",
  estilo: "editorial", marca: "secretaria-salud", cursiva_oro: true, sombra: true,
  desde_s: 51.45, hasta_s: 58.38, pos: { y: 49 }, escala: 1.45,
}];
fs.writeFileSync("manifest.json", JSON.stringify(m, null, 2) + "\n");
console.log(m.efectos.filter(e => e.archivo.includes("pop")).length, "pops;", m.efectos.length, "efectos");
