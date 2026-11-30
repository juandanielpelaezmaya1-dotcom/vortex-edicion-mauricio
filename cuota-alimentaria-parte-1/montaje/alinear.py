"""Despues de `subtitular` + mudos.py: calcula cuantas palabras de whisper cubre cada frase (alineando el texto
de las frases contra lo que oyo whisper con difflib) y lo guarda en montaje/palabras-<parte>.json.
armar.py lo lee: si la cuenta coincide con las palabras del texto no pone nada (las palabras entran una a una);
si difiere, pone "palabras". Correr desde la raiz, luego armar.py otra vez."""
import json, os, re, sys, unicodedata, difflib
AQUI = os.path.dirname(os.path.abspath(__file__))
n = lambda s: "".join(ch for ch in unicodedata.normalize("NFD", s.lower()) if ch.isalnum())
for p, carpeta in (("p1", "cuota-alimentaria-parte-1"), ("p2", "cuota-alimentaria-parte-2")):
    m = json.load(open(os.path.join(carpeta, "manifest.json"), encoding="utf-8"))
    cap = json.load(open(os.path.join(carpeta, "subtitulos", "captions.json"), encoding="utf-8"))
    W = []
    for c in cap:
        if W and not c["text"].startswith(" "): W[-1] += c["text"]
        else: W.append(c["text"])
    Wn = [n(w) for w in W]
    frases = [f["texto"] for f in m["subtitulos"]["frases"]]
    FT, dueno = [], []
    for i, t in enumerate(frases):
        for w in re.sub(r"[*_/]", " ", t).split():
            if n(w): FT.append(n(w)); dueno.append(i)
    sm = difflib.SequenceMatcher(None, FT, Wn, autojunk=False)
    mapa = {}
    for a, b, k in sm.get_matching_blocks():
        for j in range(k): mapa[a + j] = b + j
    ini = []
    for i in range(len(frases)):
        toks = [j for j in range(len(FT)) if dueno[j] == i]
        hit = [j for j in toks if j in mapa]
        b = mapa[hit[0]] - (hit[0] - toks[0]) if hit else (ini[-1] + 1 if ini else 0)
        b = max(b, ini[-1] + 1 if ini else 0)
        ini.append(b)
    ini[0] = 0
    ini.append(len(W))
    out = {}
    for i, t in enumerate(frases):
        cnt = ini[i + 1] - ini[i]
        natural = len([w for w in re.sub(r"[*_/]", " ", t).split()])
        out[t] = cnt
        marca = "" if cnt == natural else f"   <- {cnt}"
        print(f"{p} {t[:42]:42} | {' '.join(W[ini[i]:ini[i+1]])}{marca}")
    json.dump(out, open(os.path.join(AQUI, f"palabras-{p}.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
