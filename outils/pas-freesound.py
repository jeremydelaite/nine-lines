"""Découpe les pas du chat dans deux enregistrements Freesound (CC0, dans audio/) :
  sol  : 732573 « Footsteps Carpet », LewisEmmott5      parc : 658429 « Animal Footsteps », IENBA
Les prises sont choisies toutes seules (nettes, isolées, régulières), presque brutes : découpe, fondus, niveau égal à l'oreille.
usage : python outils/pas-freesound.py   puis   python outils/sons-pas.py   puis   python outils/construire.py"""
import glob, os, subprocess, wave
import numpy as np
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
SR = 44100; N = 6; CIBLE = .03  # niveau perçu (pondération A) des 100 ms les plus fortes
def lire(f): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(float)
def spectre(x, g): n = len(x) + 8192; return np.fft.irfft(np.fft.rfft(x, n) * g(np.fft.rfftfreq(n, 1 / SR)), n)[:len(x)]
def poidsA(f): f2 = f * f; return 1.2589 * 12194 ** 2 * f2 ** 2 / ((f2 + 20.6 ** 2) * np.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2) + 1e-9)
def entendu(x, ms=100): k = int(SR * ms / 1000); e = np.convolve(spectre(x, poidsA) ** 2, np.ones(k) / k, 'same'); return np.sqrt(np.maximum(e, 0))
def passe(lo, hi): return lambda f: (f / lo) ** 2 / np.sqrt(1 + (f / lo) ** 4) / np.sqrt(1 + (f / hi) ** 4)
def decoupe(f, lo, hi, av, ms):
    x = spectre(lire(f), passe(lo, hi)); e = entendu(x, 12); h = SR // 200; d = 20 * np.log10(e[::h] + 1e-7); fond = np.percentile(d, 20); L = []
    for i in range(40, len(d) - 90):
        if d[i] < d[i - 24:i + 25].max() or d[i] < fond + 14: continue
        a = i
        while a > i - 16 and d[a] > d[i] - 14: a -= 1
        avant, apres = d[a - 12:a - 2].max() - d[i], d[i + ms // 5 - 4:i + ms // 5 + 8].max() - d[i]
        L.append((max(avant, apres) + .4 * abs((i - a) * 5 - 25) / 5, a * h, d[i], avant, apres))
    med = np.median([l[2] for l in L]); L = [l for l in L if abs(l[2] - med) < 9]; L.sort(); out = []
    for l in L[:N]:
        c = l[1] + int(np.argmax(np.abs(x[l[1]:l[1] + int(.09 * SR)]))); deb = max(0, c - int(.014 * SR))  # le choc arrive 14 ms après le début : le son colle à la patte
        y = x[deb:][:int(ms * SR / 1000)].copy(); t = np.arange(len(y)) / SR * 1000
        y *= np.sin(np.minimum(1, t / av) * np.pi / 2) ** 2 * np.cos(np.clip((t - ms * .5) / (ms * .5), 0, 1) * np.pi / 2) ** 2
        y *= CIBLE / entendu(y).max(); out.append(y); s = np.abs(np.fft.rfft(y)) ** 2; q = np.fft.rfftfreq(len(y), 1 / SR)
        print(os.path.basename(f)[:12], 't %.2f s, avant %.0f dB, après %.0f dB, brillance %d Hz, crête %.2f' % (l[1] / SR, l[3], l[4], (s * q).sum() / s.sum(), np.abs(y).max()))
    return out
if __name__ == '__main__':
    for v in glob.glob('audio/bruitages/pas-*.wav'): os.remove(v)
    for nom, L in (('sol', decoupe('audio/732573__lewisemmott5__footsteps-carpet.wav', 140, 6000, 8, 190)), ('parc', decoupe('audio/658429__ienba__animal-footsteps.wav', 120, 9000, 10, 200))):
        for i, y in enumerate(L):
            w = wave.open(f'audio/bruitages/pas-{nom}-{i + 1}.wav', 'wb'); w.setparams((1, 2, SR, 0, 'NONE', '')); w.writeframes((np.clip(y, -1, 1) * 32767).astype('<i2').tobytes()); w.close()
