# met les bruits de pas (audio/bruitages/pas-*.wav) dans src/js/07b-sons-pas.js ; en wav : le mp3 ajoute un retard au début
import base64, glob, io, os
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
L = [f"  '{os.path.basename(f)[:-4]}': '{base64.b64encode(open(f, 'rb').read()).decode()}'," for f in sorted(glob.glob('audio/bruitages/pas-*.wav'))]
io.open('src/js/07b-sons-pas.js', 'w', encoding='utf-8', newline='').write("// bruits de pas du chat, d'après deux enregistrements CC0 de Freesound (fichier fait par outils/sons-pas.py, à ne pas éditer à la main)\nObject.assign(SND, {\n" + '\n'.join(L) + "\n});\n")
print(len(L), 'sons')
