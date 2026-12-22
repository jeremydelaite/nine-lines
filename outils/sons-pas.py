# met les bruits de pas (audio/bruitages/pas-*.wav) dans src/js/07b-sons-pas.js, en FLAC (sans perte ; ffmpeg requis) : le mp3 ajoute un retard au début
import base64, glob, io, os, subprocess
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
def flac(f):
    b = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-map_metadata', '-1', '-compression_level', '12', '-f', 'flac', '-'], capture_output=True, check=True).stdout
    k = 4  # on ne garde que le premier bloc d'en-tête (STREAMINFO) : ffmpeg ajoute 8 Ko de vide
    while True:
        fin, k = b[k] & 128, k + 4 + int.from_bytes(b[k + 1:k + 4], 'big')
        if fin: break
    return b[:4] + bytes([128]) + b[5:42] + b[k:]
L = [f"  '{os.path.basename(f)[:-4]}': '{base64.b64encode(flac(f)).decode()}'," for f in sorted(glob.glob('audio/bruitages/pas-*.wav'))]
io.open('src/js/07b-sons-pas.js', 'w', encoding='utf-8', newline='').write("// bruits de pas du chat, d'après deux enregistrements CC0 de Freesound (fichier fait par outils/sons-pas.py, à ne pas éditer à la main)\nObject.assign(SND, {\n" + '\n'.join(L) + "\n});\n")
print(len(L), 'sons')
