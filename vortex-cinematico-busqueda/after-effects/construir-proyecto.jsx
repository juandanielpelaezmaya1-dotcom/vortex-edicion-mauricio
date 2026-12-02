// vortex-cinematico-busqueda — proyecto de After Effects armado desde el manifest del estudio de Vortex.
// Generado por herramientas/exportar-after-effects.mjs: si cambia el manifest, se vuelve a generar.
// Uso: After Effects > Archivo > Scripts > Ejecutar archivo de script... > este archivo.
// Guarda vortex-cinematico-busqueda.aep en esta misma carpeta. Requiere las fuentes Inter (carpeta fuentes/).
(function () {
var D = {"slug":"vortex-cinematico-busqueda","fps":29.97,"W":1080,"H":1920,"introF":150,"clipsF":2010,"cierreF":105,"totalF":2265,"clips":[{"n":1,"video":"01.MP4","in_s":3,"desde_f":150,"frames":129,"volumen":0.35,"zoom":{"tipo":"in","intensidad":1.08,"hacia":{"x":50,"y":45}}},{"n":2,"video":"02.MP4","in_s":0.5,"desde_f":279,"frames":90,"volumen":0.35,"zoom":null},{"n":3,"video":"05.MP4","in_s":0.3,"desde_f":369,"frames":90,"volumen":0.35,"zoom":{"tipo":"in","intensidad":1.1,"hacia":{"x":50,"y":40}}},{"n":4,"video":"03.MP4","in_s":3,"desde_f":459,"frames":72,"volumen":0.35,"zoom":null},{"n":5,"video":"06.MP4","in_s":3.5,"desde_f":531,"frames":120,"volumen":0.35,"zoom":{"tipo":"in","intensidad":1.06,"hacia":{"x":50,"y":35}}},{"n":6,"video":"04.MP4","in_s":0.3,"desde_f":651,"frames":105,"volumen":0.35,"zoom":{"tipo":"in","intensidad":1.12,"hacia":{"x":35,"y":40}}},{"n":7,"video":"10.MP4","in_s":3,"desde_f":756,"frames":105,"volumen":0.35,"zoom":null},{"n":8,"video":"11.MP4","in_s":4,"desde_f":861,"frames":135,"volumen":0.4,"zoom":{"tipo":"in","intensidad":1.08,"hacia":{"x":55,"y":40}}},{"n":9,"video":"07.MP4","in_s":2,"desde_f":996,"frames":75,"volumen":0.35,"zoom":{"tipo":"in","intensidad":1.1,"hacia":{"x":40,"y":45}}},{"n":10,"video":"08.MP4","in_s":5,"desde_f":1071,"frames":36,"volumen":0.4,"zoom":null},{"n":11,"video":"09.MP4","in_s":1,"desde_f":1107,"frames":105,"volumen":0.35,"zoom":{"tipo":"in","intensidad":1.08,"hacia":{"x":40,"y":45}}},{"n":12,"video":"12.MP4","in_s":1.5,"desde_f":1212,"frames":27,"volumen":0.4,"zoom":null},{"n":13,"video":"13.MP4","in_s":0.5,"desde_f":1239,"frames":24,"volumen":0.4,"zoom":null},{"n":14,"video":"20.MP4","in_s":0.5,"desde_f":1263,"frames":24,"volumen":0.4,"zoom":null},{"n":15,"video":"14.MP4","in_s":0.5,"desde_f":1287,"frames":21,"volumen":0.4,"zoom":null},{"n":16,"video":"02.MP4","in_s":6,"desde_f":1308,"frames":24,"volumen":0.4,"zoom":null},{"n":17,"video":"13.MP4","in_s":3,"desde_f":1332,"frames":24,"volumen":0.4,"zoom":null},{"n":18,"video":"14.MP4","in_s":4,"desde_f":1356,"frames":24,"volumen":0.4,"zoom":null},{"n":19,"video":"18.MP4","in_s":1,"desde_f":1380,"frames":24,"volumen":0.4,"zoom":null},{"n":20,"video":"14.MP4","in_s":9,"desde_f":1404,"frames":30,"volumen":0.4,"zoom":null},{"n":21,"video":"15.MP4","in_s":0.8,"desde_f":1434,"frames":141,"volumen":0.4,"zoom":{"tipo":"in","intensidad":1.08,"hacia":{"x":45,"y":45}}},{"n":22,"video":"16.MP4","in_s":9.5,"desde_f":1575,"frames":90,"volumen":0.35,"zoom":null},{"n":23,"video":"17.MP4","in_s":6,"desde_f":1665,"frames":90,"volumen":0.35,"zoom":null},{"n":24,"video":"19.MP4","in_s":4,"desde_f":1755,"frames":105,"volumen":0.4,"zoom":null},{"n":25,"video":"20.MP4","in_s":9,"desde_f":1860,"frames":120,"volumen":0.4,"zoom":null},{"n":26,"video":"18.MP4","in_s":11.5,"desde_f":1980,"frames":180,"volumen":0.4,"zoom":null}],"pistas":[{"archivo":"musica-tramo-1.wav","en_s":0,"volumen":1},{"archivo":"musica-tramo-2.wav","en_s":34.94,"volumen":1},{"archivo":"musica-tramo-3.wav","en_s":52,"volumen":1}],"color":{"brillo":-4,"contraste":8,"saturacion":-12},"look":{"tinte":0.35,"vineta":0.55,"grano":0.07},"frase":[{"texto":"Todos buscan cómo conseguir\rmás clientes.","en_s":0.4},{"texto":"Pocos saben a quién llamar.","en_s":2.2}],"intro_s":5,"cierre":{"s":3.5,"archivo":"vortex-wordmark-blanco.png","ancho_px":1624,"alto_px":298,"o":[269,560],"tagline":"Un giro hacia el éxito."}};
var BASE = new File($.fileName).parent.fsName;
var LOG = new File(BASE + "/construir-proyecto.log");
LOG.encoding = "UTF-8"; LOG.open("w"); LOG.close();
// Se abre y se cierra en cada linea: si AE se queda colgado, el log dice hasta donde llego.
function log(m) { LOG.open("a"); LOG.writeln(m); LOG.close(); }
var FR = D.fps === 29.97 ? 30000 / 1001 : D.fps;
function seg(f) { return f / FR; }
function P(capa, mn) { return capa.property("ADBE Transform Group").property(mn); }
function rgb(hex) { return [parseInt(hex.substr(1, 2), 16) / 255, parseInt(hex.substr(3, 2), 16) / 255, parseInt(hex.substr(5, 2), 16) / 255]; }
// Entrada de marca (--e-enter): arranca rapido y frena.
function suavizar(prop) {
  for (var k = 1; k <= prop.numKeys; k++) {
    // Cuantas curvas pide depende de la propiedad (espacial: 1; escala: 2...). Se prueba.
    for (var dims = 1; dims <= 3; dims++) {
      var e = [], s = [];
      for (var d = 0; d < dims; d++) { e.push(new KeyframeEase(0, 85)); s.push(new KeyframeEase(0, 20)); }
      try { prop.setTemporalEaseAtKey(k, e, s); break; } catch (err) { if (dims === 3) log("AVISO suavizado: " + prop.name); }
    }
  }
}
function mascaraRect(capa, x0, y0, x1, y1) {
  var m = capa.property("ADBE Mask Parade").addProperty("ADBE Mask Atom");
  var sh = new Shape(); sh.vertices = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; sh.closed = true;
  m.property("ADBE Mask Shape").setValue(sh);
  return m;
}
function mascaraElipse(capa, cx, cy, rx, ry) {
  var k = 0.5523, m = capa.property("ADBE Mask Parade").addProperty("ADBE Mask Atom");
  var sh = new Shape();
  sh.vertices = [[cx, cy - ry], [cx + rx, cy], [cx, cy + ry], [cx - rx, cy]];
  sh.inTangents = [[-rx * k, 0], [0, -ry * k], [rx * k, 0], [0, ry * k]];
  sh.outTangents = [[rx * k, 0], [0, ry * k], [-rx * k, 0], [0, -ry * k]];
  sh.closed = true;
  m.property("ADBE Mask Shape").setValue(sh);
  return m;
}
function texto(comp, contenido, fuente, tam, color, interlinea, x, y) {
  var capa = comp.layers.addText(contenido);
  var prop = capa.property("ADBE Text Properties").property("ADBE Text Document");
  var td = prop.value;
  td.resetCharStyle(); td.resetParagraphStyle();
  td.text = contenido; td.font = fuente; td.fontSize = tam;
  td.applyFill = true; td.fillColor = color; td.applyStroke = false;
  td.justification = ParagraphJustification.CENTER_JUSTIFY;
  if (interlinea) { td.autoLeading = false; td.leading = interlinea; }
  prop.setValue(td);
  P(capa, "ADBE Position").setValue([x, y]);
  if (capa.property("ADBE Text Properties").property("ADBE Text Document").value.font !== fuente) log("AVISO: no se encontro la fuente " + fuente + " (instala fuentes/).");
  return capa;
}
function entrada(capa, t0, x, y) {
  var op = P(capa, "ADBE Opacity"), pos = P(capa, "ADBE Position");
  op.setValueAtTime(t0, 0); op.setValueAtTime(t0 + 0.3, 100);
  pos.setValueAtTime(t0, [x, y + 12]); pos.setValueAtTime(t0 + 0.3, [x, y]);
  suavizar(op); suavizar(pos);
}

try {
  app.beginSuppressDialogs();
  app.newProject();
  var proj = app.project;
  log("proyecto nuevo");
  var fComp = proj.items.addFolder("00 Composiciones");
  var fVid = proj.items.addFolder("01 Videos");
  var fMus = proj.items.addFolder("02 Musica");
  var fLogo = proj.items.addFolder("03 Logo");
  var fSol = proj.items.addFolder("04 Solidos");
  function importar(rel, carpeta) {
    var it = proj.importFile(new ImportOptions(new File(BASE + "/(Footage)/" + rel)));
    it.parentFolder = carpeta; return it;
  }

  var dur = seg(D.totalF);
  var comp = proj.items.addComp(D.slug + " 9x16", D.W, D.H, 1, dur, FR);
  comp.parentFolder = fComp; comp.bgColor = [0, 0, 0];
  var cx = D.W / 2, cy = D.H / 2;
  var inicioClips = seg(D.introF), finClips = seg(D.introF + D.clipsF);

  // --- Tomas ---
  var cacheVid = {};
  for (var i = 0; i < D.clips.length; i++) {
    var c = D.clips[i];
    if (!cacheVid[c.video]) cacheVid[c.video] = importar("videos/" + c.video, fVid);
    var it = cacheVid[c.video];
    log("toma " + c.n + " " + c.video + " " + it.width + "x" + it.height);
    var capa = comp.layers.add(it);
    var t0 = seg(c.desde_f), t1 = seg(c.desde_f + c.frames);
    var inS = Math.round(c.in_s * FR) / FR;
    capa.startTime = t0 - inS; capa.inPoint = t0; capa.outPoint = t1;
    capa.name = (c.n < 10 ? "0" : "") + c.n + "  " + c.video + "  [" + c.in_s + " s]";
    // Sony marca la rotacion en metadatos: si AE la ignora, la toma llega acostada.
    var rot = it.width > it.height ? 90 : 0;
    var ancho = rot ? it.height : it.width, alto = rot ? it.width : it.height;
    var s = Math.max(D.W / ancho, D.H / alto) * 100;
    P(capa, "ADBE Rotate Z").setValue(rot);
    P(capa, "ADBE Scale").setValue([s, s]);
    P(capa, "ADBE Position").setValue([cx, cy]);
    if (c.zoom) {
      var z = c.zoom.intensidad || 1.15, hx = (c.zoom.hacia ? c.zoom.hacia.x : 50) / 100 * D.W, hy = (c.zoom.hacia ? c.zoom.hacia.y : 50) / 100 * D.H;
      var a = c.zoom.tipo === "out" ? z : 1, b = c.zoom.tipo === "out" ? 1 : (c.zoom.tipo === "fijo" ? z : z);
      if (c.zoom.tipo === "fijo") a = z;
      P(capa, "ADBE Scale").setValueAtTime(t0, [s * a, s * a]); P(capa, "ADBE Scale").setValueAtTime(t1, [s * b, s * b]);
      P(capa, "ADBE Position").setValueAtTime(t0, [hx + (cx - hx) * a, hy + (cy - hy) * a]);
      P(capa, "ADBE Position").setValueAtTime(t1, [hx + (cx - hx) * b, hy + (cy - hy) * b]);
    }
    if (capa.hasAudio) {
      if (c.volumen <= 0) capa.audioEnabled = false;
      else { var db = 20 * Math.log(c.volumen) / Math.LN10; capa.property("ADBE Audio Group").property("ADBE Audio Levels").setValue([db, db]); }
    }
  }

  log("tomas listas");
  // --- Look de noche (encima de las tomas, solo en su tramo) ---
  function tramo(capa) { capa.inPoint = inicioClips; capa.outPoint = finClips; }
  var ajuste = comp.layers.addSolid([1, 1, 1], "Color - correccion", D.W, D.H, 1);
  ajuste.adjustmentLayer = true; tramo(ajuste);
  var bc = ajuste.property("ADBE Effect Parade").addProperty("ADBE Brightness & Contrast 2");
  bc.property(1).setValue(D.color.brillo); bc.property(2).setValue(D.color.contraste);
  var hls = ajuste.property("ADBE Effect Parade").addProperty("ADBE Color Balance (HLS)");
  hls.property(3).setValue(D.color.saturacion);

  var tinte = comp.layers.addSolid(rgb("#0b1a48"), "Look - tinte frio", D.W, D.H, 1);
  tinte.blendingMode = BlendingMode.SOFT_LIGHT; P(tinte, "ADBE Opacity").setValue(D.look.tinte * 100); tramo(tinte);

  var vin = comp.layers.addSolid([0, 0, 0], "Look - vineta", D.W, D.H, 1);
  var mv = mascaraElipse(vin, cx, D.H * 0.48, 0.75 * D.W * 0.775, 0.6 * D.H * 0.775);
  mv.inverted = true; mv.property("ADBE Mask Feather").setValue([0.75 * D.W * 0.45, 0.6 * D.H * 0.45]);
  P(vin, "ADBE Opacity").setValue(D.look.vineta * 100); tramo(vin);

  var grano = comp.layers.addSolid([1, 1, 1], "Look - grano", D.W, D.H, 1);
  grano.adjustmentLayer = true; tramo(grano);
  var ruido = grano.property("ADBE Effect Parade").addProperty("ADBE Noise");
  ruido.property(1).setValue(D.look.grano * 70); ruido.property(2).setValue(0);

  log("look listo");
  // --- Intro: negro con la frase ---
  if (D.frase.length) {
    var y0 = cy - 110.5, lh = 65, ys = [];
    var acum = y0;
    for (var g = 0; g < D.frase.length; g++) {
      var lineas = D.frase[g].texto.split("\r").length;
      ys.push(acum + 7.5 + 36.5); acum += lineas * lh + 26;
    }
    for (var g2 = 0; g2 < D.frase.length; g2++) {
      var fr = D.frase[g2];
      var cap = texto(comp, fr.texto, g2 === 0 ? "Inter-Regular" : "Inter-SemiBold", 50, g2 === 0 ? rgb("#d4d5d5") : [1, 1, 1], lh, cx, ys[g2]);
      cap.name = "Intro - frase " + (g2 + 1);
      cap.inPoint = 0; cap.outPoint = seg(D.introF);
      entrada(cap, fr.en_s, cx, ys[g2]);
      var op = P(cap, "ADBE Opacity");
      op.setValueAtTime(D.intro_s - 0.7, 100); op.setValueAtTime(D.intro_s - 0.1, 0);
    }
  }

  log("intro lista");
  // --- Cierre: cortinilla de marca (design system 7.9) ---
  if (D.cierre) {
    var C = D.cierre;
    var cc = proj.items.addComp("Cierre - marca Vortex", D.W, D.H, 1, C.s, FR);
    cc.parentFolder = fComp;
    var fondo = cc.layers.addSolid(rgb("#060835"), "Fondo navy-950", D.W, D.H, 1);
    var manchas = [[0.25, 0.3, 0.42, "#305aa3", 0.45, 22, 0], [0.8, 0.62, 0.38, "#305aa3", 0.35, 28, 1.3], [0.45, 0.85, 0.3, "#7cb9f2", 0.12, 25, 2.1]];
    for (var mI = 0; mI < manchas.length; mI++) {
      var mm = manchas[mI], r = mm[2] * D.W, lado = Math.round(2 * r + 600);
      var sol = cc.layers.addSolid(rgb(mm[3]), "Aurora " + (mI + 1), lado, lado, 1);
      mascaraElipse(sol, lado / 2, lado / 2, r, r);
      sol.property("ADBE Effect Parade").addProperty("ADBE Gaussian Blur 2").property(1).setValue(0.11 * D.W * 2);
      P(sol, "ADBE Opacity").setValue(mm[4] * 100);
      P(sol, "ADBE Position").expression = "var w=" + D.W + ",h=" + D.H + ";[" + mm[0] + "*w+Math.sin(time/" + mm[5] + "*2*Math.PI+" + mm[6] + ")*0.05*w," + mm[1] + "*h+Math.cos(time/" + mm[5] + "*2*Math.PI+" + mm[6] + ")*0.03*h]";
    }
    var wm = importar("logo/" + C.archivo, fLogo);
    var k = 0.7 * D.W / C.ancho_px, wcy = 874.35 * D.H / 1920, izq = cx - C.ancho_px / 2 * k, arriba = wcy - C.alto_px / 2 * k;
    function pedazo(nombre, a, b) {
      var l = cc.layers.add(wm); l.name = nombre;
      mascaraRect(l, a, 0, b, C.alto_px);
      P(l, "ADBE Scale").setValue([k * 100, k * 100]);
      P(l, "ADBE Position").setValue([cx, wcy]);
      return l;
    }
    var letrasI = pedazo("Wordmark - V", 0, C.o[0] - 4);
    var letrasD = pedazo("Wordmark - RTEX", C.o[1] + 4, C.ancho_px);
    entrada(letrasI, 0.7, cx, wcy); entrada(letrasD, 0.7, cx, wcy);
    var O = pedazo("Wordmark - O (vortice)", C.o[0] - 2, C.o[1] + 2);
    var ax = (C.o[0] + C.o[1]) / 2, ay = C.alto_px * 0.49;
    O.property("ADBE Transform Group").property("ADBE Anchor Point").setValue([ax, ay]);
    P(O, "ADBE Position").setValue([izq + ax * k, arriba + ay * k]);
    var rotO = P(O, "ADBE Rotate Z"); rotO.setValueAtTime(0, 360); rotO.setValueAtTime(0.9, 0);
    var escO = P(O, "ADBE Scale"); escO.setValueAtTime(0, [85 * k, 85 * k]); escO.setValueAtTime(0.9, [100 * k, 100 * k]);
    var opO = P(O, "ADBE Opacity"); opO.setValueAtTime(0, 0); opO.setValueAtTime(4 / FR, 100);
    if (C.tagline) {
      var tg = texto(cc, C.tagline, "Inter-Medium", 0.036 * D.W, rgb("#d4d5d5"), 0, cx, 1060 * D.H / 1920);
      tg.name = "Tagline"; entrada(tg, 1.5, cx, 1060 * D.H / 1920);
    }
    var capaCierre = comp.layers.add(cc);
    capaCierre.startTime = seg(D.introF + D.clipsF);
    var opC = P(capaCierre, "ADBE Opacity");
    opC.setValueAtTime(capaCierre.startTime + C.s - 0.35, 100); opC.setValueAtTime(capaCierre.startTime + C.s, 0);
  }

  log("cierre listo");
  // --- Musica (tramos ya cortados, nivelados y con fundidos) ---
  for (var pI = 0; pI < D.pistas.length; pI++) {
    var pi = D.pistas[pI];
    var am = importar("musica/" + pi.archivo, fMus);
    var ca = comp.layers.add(am); ca.startTime = pi.en_s; ca.name = "Musica - tramo " + (pI + 1);
    ca.moveToEnd();
  }

  // --- Marcadores ---
  var mk = comp.property("ADBE Marker");
  if (D.introF) mk.setValueAtTime(0, new MarkerValue("Intro - frase"));
  mk.setValueAtTime(inicioClips, new MarkerValue("Tomas"));
  if (D.cierre) mk.setValueAtTime(finClips, new MarkerValue("Cierre - marca"));

  // Ordenar los solidos en su carpeta.
  for (var s2 = 1; s2 <= proj.numItems; s2++) {
    var itS = proj.item(s2);
    if (itS instanceof FootageItem && itS.mainSource instanceof SolidSource) itS.parentFolder = fSol;
  }

  comp.openInViewer();
  var aep = new File(BASE + "/" + D.slug + ".aep");
  proj.save(aep);
  log("OK " + aep.fsName);
  log("video 1: " + cacheVid[D.clips[0].video].width + "x" + cacheVid[D.clips[0].video].height);

  // Cuadros de control (solo si se pide desde la herramienta).
  if ($.getenv("VORTEX_AE_CUADROS")) {
    var ts = $.getenv("VORTEX_AE_CUADROS").split(",");
    for (var q = 0; q < ts.length; q++) {
      var png = new File(BASE + "/_control/cuadro-" + ts[q] + ".png");
      png.parent.create();
      comp.saveFrameToPng(parseFloat(ts[q]), png);
    }
    $.sleep(15000);
    log("cuadros: " + ts.join(","));
  }
  app.endSuppressDialogs(false);
  if ($.getenv("VORTEX_AE_SALIR")) app.quit();
} catch (e) {
  log("ERROR linea " + e.line + ": " + e.toString());
  app.endSuppressDialogs(false);
  if ($.getenv("VORTEX_AE_SALIR")) app.quit();
}
})();
