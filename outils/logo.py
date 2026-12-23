"""Dessine le logo (lettres tracées à la main, sans police) et l'écrit dans src/logo.svg, que construire.py place dans la page."""
import io, os
N = 'M0 105V15L52 105V15'; I = 'M0 15V105'; E = 'M46 15H0V105H46M0 60H36'; L = 'M0 15V105H44'
S = 'M54 30C46 8 4 8 4 36C4 64 56 56 56 84C56 112 10 114 0 90'
# lettre, position, petit décalage de hauteur, rotation
MOT = [(N, 0, 0, -2), (I, 99, 3, 2), (N, 146, -1, -1), (E, 246, 2, 1), (L, 356, -2, -1), (I, 446, 2, 2), (N, 493, 0, -1), (E, 593, 2, 1), (S, 687, -2, 0)]
# le bord extérieur prolonge la barre du N (x = -15 et 67), le bord intérieur rejoint l'arrondi en courbe : pas de cassure
OREILLES = 'M-15 40V-20Q-15 -27 -10 -23Q9 -7 15 15V40ZM67 40V-20Q67 -27 62 -23Q43 -7 37 15V40Z'
tr = lambda x, y, r: f'translate({x} {y}) rotate({r} 28 60)'
lettres = ''.join(f'<path d="{d}" transform="{tr(x, y, r)}"/>' for d, x, y, r in MOT)
oreilles = f'<path d="{OREILLES}" transform="{tr(*MOT[0][1:])}"/>'
# marques tigrées : des pointes qui partent du bord des lettres (x, y du bord, longueur signée, hauteur)
def pointe(x, y, l, h=9): return f'M{x} {y - h / 2}Q{x + l * .5} {y - h * .55} {x + l} {y + 2}Q{x + l * .5} {y + h * .75} {x} {y + h / 2}Z'
G, D = -16, 16
MARQUES = {0: [(G, 48, 19), (G, 64, 21), (G, 80, 18), (68, 40, -19), (68, 56, -21), (68, 72, -18)], 1: [(G, 34, 19), (G, 50, 21), (D, 76, -20), (D, 92, -18)],
           2: [(G, 58, 20), (G, 74, 18), (68, 32, -19), (68, 48, -20)], 3: [(G, 36, 19), (G, 78, 20), (G, 94, 17)], 4: [(G, 32, 19), (G, 48, 21), (G, 64, 18)],
           5: [(D, 30, -19), (D, 46, -20), (G, 74, 20), (G, 90, 18)], 6: [(G, 44, 19), (G, 60, 20), (68, 52, -20), (68, 68, -18)], 7: [(G, 32, 18), (G, 48, 0), (G, 78, 20), (G, 94, 17)], 8: []}
marques = ''.join(f'<path d="{"".join(pointe(*m) for m in MARQUES[i] if m[2])}" transform="{tr(*MOT[i][1:])}"/>' for i in range(8))
# le S est la queue du chat : anneaux et bout sombre
queue = f'<g transform="{tr(*MOT[8][1:])}" fill="none" stroke-width="32" stroke-linecap="butt"><path d="{S}" pathLength="100" stroke-dasharray="0 22 5 9 5 9 5 9 5 100"/><path d="{S}" pathLength="100" stroke-dasharray="11 200" stroke-linecap="round"/></g>'
trait = 'fill="none" stroke-linecap="round" stroke-linejoin="round"'
fil = 'M8 141C120 158 240 128 360 141S600 152 716 143'
pelote = '<circle cx="738" cy="137" r="21"/>'
def couche(c, w, dx=0): return f'<g transform="translate({dx} {dx})" stroke="{c}"><use href="#lgL" stroke-width="{w}"/><use href="#lgO" stroke-width="{w - 30}" fill="{c}"/></g>'
svg = f'''<svg id="logoSrc" width="0" height="0" aria-hidden="true" style="position:absolute"><defs>
<g id="lgL" {trait}>{lettres}</g><g id="lgO" stroke-linejoin="round">{oreilles}</g>
<mask id="lgM" maskUnits="userSpaceOnUse" x="-60" y="-60" width="900" height="260"><use href="#lgL" stroke="#fff" stroke-width="30"/></mask>
<clipPath id="lgP">{pelote}</clipPath></defs>
<symbol id="logo" viewBox="-44 -46 838 220"><g transform="skewX(-5) translate(7 0)">
{''.join(couche('#140a26', 46, k) for k in (0, 3, 6, 9))}
{''.join(couche('#ff4f8b', 36, k) for k in (9, 7, 5))}
{couche('#140a26', 44)}
<g stroke="#ffe3ac"><use href="#lgL" stroke-width="30"/><use href="#lgO" stroke-width="0" fill="#ffe3ac"/></g>
<path d="M-7 8V-11Q3 -3 6 8ZM59 8V-11Q49 -3 46 8Z" fill="#ff8fb3" stroke="#ff8fb3" stroke-width="3" stroke-linejoin="round" transform="{tr(*MOT[0][1:])}"/>
<g mask="url(#lgM)"><g fill="#c9793a">{marques}</g><g stroke="#c9793a">{queue}</g></g>
<g fill="none" stroke-linecap="round"><path d="{fil}" stroke="#140a26" stroke-width="14"/><path d="{fil}" stroke="#ff4f8b" stroke-width="7"/></g>
<g fill="#ff4f8b" stroke="#140a26" stroke-width="6">{pelote}</g>
<g clip-path="url(#lgP)" fill="none" stroke="#b3215c" stroke-width="3"><path d="M716 128Q738 118 760 130M714 138Q738 128 762 142M718 149Q738 139 760 153M724 114Q720 138 734 160M738 114Q734 138 748 160"/></g>
</g></symbol></svg>'''
sortie = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'logo.svg')
io.open(sortie, 'w', encoding='utf-8', newline='\n').write(svg.replace('\n', '') + '\n'); print('src/logo.svg', len(svg), 'octets')
# la même chose en image autonome, pour la page GitHub
seul = svg.replace(' id="logoSrc"', ' xmlns="http://www.w3.org/2000/svg"').replace('width="0" height="0" aria-hidden="true" style="position:absolute"', 'viewBox="0 0 838 220" width="838" height="220"').replace('</symbol></svg>', '</symbol><use href="#logo"/></svg>')
io.open(os.path.join(os.path.dirname(sortie), '..', 'docs', 'images', 'logo.svg'), 'w', encoding='utf-8', newline='\n').write(seul.replace('\n', '') + '\n')
