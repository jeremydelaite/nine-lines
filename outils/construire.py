"""Assemble le jeu : src/page.html + src/style.css + src/js/*.js (dans l'ordre des numéros) -> index.html.

Le jeu reste un fichier unique pour marcher en double-cliquant dessus (file://) et comme artefact Claude.
Les fichiers de src/js partagent la même portée : ils sont collés bout à bout dans un seul <script>.

Usage : python outils/construire.py   (depuis le dossier du jeu ou n'importe où)
"""
import base64, io, os, subprocess, sys

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(RACINE, 'src')


def lire(*chemin):
    with io.open(os.path.join(SRC, *chemin), encoding='utf-8', newline='') as f:
        return f.read()


def construire():
    page = lire('page.html')
    js = ''.join(lire('js', n) for n in sorted(os.listdir(os.path.join(SRC, 'js'))) if n.endswith('.js'))
    for marque in ('/*@STYLE@*/\n', '/*@SCRIPTS@*/\n'):
        if page.count(marque) != 1:
            sys.exit('page.html : repère %r manquant ou en double' % marque.strip())
    html = page.replace('/*@STYLE@*/\n', lire('style.css')).replace('/*@SCRIPTS@*/\n', js)
    html = html.replace('/*@LOGO@*/', lire('logo.svg').strip()) # dessiné par outils/logo.py
    # favicon intégrée à la page : le jeu reste un seul fichier
    html = html.replace('/*@FAVICON@*/', 'data:image/svg+xml;base64,' + base64.b64encode(lire('favicon.svg').encode('utf-8')).decode())
    with io.open(os.path.join(RACINE, 'index.html'), 'w', encoding='utf-8', newline='') as f:
        f.write(html)
    print('index.html construit (%d Ko)' % (len(html.encode('utf-8')) // 1024))
    # contrôle de syntaxe si Node.js est installé
    try:
        r = subprocess.run(['node', '--check', '-'], input=js, capture_output=True, text=True, encoding='utf-8')
        print('syntaxe JS : ok' if r.returncode == 0 else 'ERREUR de syntaxe JS :\n' + r.stderr)
        if r.returncode:
            sys.exit(1)
    except FileNotFoundError:
        pass


if __name__ == '__main__':
    construire()
