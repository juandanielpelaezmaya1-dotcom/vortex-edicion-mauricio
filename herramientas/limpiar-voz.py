"""Limpia la voz de un video que ya llega mezclado (voz + musica en la misma pista).

1. Demucs separa la voz de la musica (htdemucs_ft, en la GPU si hay).
2. WPE (nara_wpe) le quita la reverberacion del cuarto a la voz: el eco.
3. noisereduce le quita el ruido de fondo (aire, calle, zumbido), con mascara suave.
4. ffmpeg: graves fuera, un poco de presencia, compresion suave.
5. Se vuelve a mezclar con la musica separada, que no se toca.

Deja un WAV para usar como pista en el manifest (con "limpiar": false, que ya va limpio):
    "pistas": [{ "archivo": "material/audio-limpio.wav", "en_s": 0, "limpiar": false }]
y las tomas con "volumen": 0.

Uso (con el python de _assets/audio-venv: torch, demucs, nara_wpe, noisereduce):
    _assets/audio-venv/Scripts/python herramientas/limpiar-voz.py <video> <salida.wav>
        [--musica_db 0] [--voz_db 0] [--ruido 0.8] [--eco 1]
"""
import argparse
import subprocess
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf

ap = argparse.ArgumentParser()
ap.add_argument("video")
ap.add_argument("salida")
ap.add_argument("--musica_db", type=float, default=0.0, help="ganancia de la musica al remezclar")
ap.add_argument("--voz_db", type=float, default=0.0, help="ganancia de la voz al remezclar")
ap.add_argument("--tramo", action="append", default=[],
                help="ganancia de la voz solo en un tramo: 'desde-hasta:dB' (p. ej. 7.1-14.15:5). "
                     "Para una voz en off mas baja que las entrevistas. Los bordes van en silencios")
ap.add_argument("--ruido", type=float, default=0.8, help="cuanto ruido se quita (0-1)")
ap.add_argument("--eco", type=float, default=1.0, help="1 aplica WPE, 0 no")
a = ap.parse_args()

tmp = Path(tempfile.mkdtemp(prefix="limpiar-voz-"))
wav = tmp / "mezcla.wav"
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", a.video, "-vn", "-ac", "2", "-ar", "44100", str(wav)], check=True)

# 1. Separacion
import demucs.separate  # noqa: E402

demucs.separate.main(["--two-stems", "vocals", "-n", "htdemucs_ft", "--float32", "-o", str(tmp), str(wav)])
d = tmp / "htdemucs_ft" / "mezcla"
voz, sr = sf.read(d / "vocals.wav", always_2d=True)
musica, _ = sf.read(d / "no_vocals.wav", always_2d=True)
print(f"  separado: {voz.shape[0] / sr:.1f} s")

# 2. Eco: WPE por canal en el dominio STFT
if a.eco > 0:
    from nara_wpe.utils import istft, stft
    from nara_wpe.wpe import wpe

    size, shift = 512, 128
    Y = stft(voz.T, size=size, shift=shift)  # (canales, T, F)
    Y = Y.transpose(2, 0, 1)  # (F, canales, T)
    Z = wpe(Y, taps=10, delay=3, iterations=3, statistics_mode="full")
    limpia = istft(Z.transpose(1, 2, 0), size=size, shift=shift)[:, : voz.shape[0]].T
    if limpia.shape[0] < voz.shape[0]:
        limpia = np.pad(limpia, ((0, voz.shape[0] - limpia.shape[0]), (0, 0)))
    voz = a.eco * limpia + (1 - a.eco) * voz
    print("  eco: WPE aplicado")

# 3. Ruido
import noisereduce as nr  # noqa: E402

voz = nr.reduce_noise(y=voz.T, sr=sr, stationary=False, prop_decrease=a.ruido,
                      time_mask_smooth_ms=64, freq_mask_smooth_hz=300).T
print(f"  ruido: reducido al {int(a.ruido * 100)} %")
sf.write(tmp / "voz.wav", voz, sr, subtype="FLOAT")
sf.write(tmp / "musica.wav", musica, sr, subtype="FLOAT")

# 4 y 5. Tratamiento de la voz y remezcla
voz_cadena = ("highpass=f=85,lowpass=f=15000,"
              "equalizer=f=250:t=q:w=1.2:g=-2,equalizer=f=3200:t=q:w=1.0:g=2,"
              "acompressor=threshold=-20dB:ratio=2.5:attack=8:release=120:makeup=2dB,"
              f"volume={a.voz_db}dB")
for t in a.tramo:
    rango, db = t.split(":")
    desde, hasta = rango.split("-")
    voz_cadena += f",volume={float(db)}dB:enable='between(t,{float(desde)},{float(hasta)})'"
subprocess.run([
    "ffmpeg", "-loglevel", "error", "-y", "-i", str(tmp / "voz.wav"), "-i", str(tmp / "musica.wav"),
    "-filter_complex",
    f"[0]{voz_cadena}[v];[1]volume={a.musica_db}dB[m];[v][m]amix=inputs=2:normalize=0,"
    "alimiter=limit=0.89:level=false,aresample=48000",
    "-c:a", "pcm_s24le", a.salida], check=True)
print(f"  listo: {a.salida}  (temporales en {tmp})")
