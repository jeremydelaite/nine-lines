"""Modélise les véhicules du jeu (citadine, berline, taxi, bus, camion, camionnette, vélo, voitures du métro, roues) et écrit directement leurs données.

blender -b --factory-startup -P outils/blender/vehicules.py -- src/js/04u-vehicules-donnees.js
Repère du jeu : x côté, y haut, z avant ; unités du jeu. Pas de texture : chaque sommet porte une couleur de PAL.
Deux versions par véhicule : « pres » (arrondis et détails) et « loin » (formes simples).
"""
import bpy, bmesh, sys, json, zlib, base64, math, numpy as np
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree
sortie = sys.argv[sys.argv.index('--') + 1]
# couleur, part de peinture (couleur du véhicule), lumière (1 phare, 2 feu arrière, 3 enseigne)
PAL = {'peinture': ('#ffffff', 1, 0), 'sombre': ('#1c1730', 0, 0), 'vitre': ('#2b2f6b', 0, 0), 'reflet': ('#7f9be8', 0, 0), 'gris': ('#6d6a86', 0, 0), 'chrome': ('#c9c6dc', 0, 0), 'creme': ('#efe6d2', 0, 0),
       'phare': ('#fff2b8', 0, 1), 'feu': ('#e8233c', 0, 2), 'orange': ('#ff9a2e', 0, 0), 'plaque': ('#f1efe6', 0, 0), 'enseigne': ('#ffe9a0', 0, 3), 'noir': ('#120e1e', 0, 0), 'jaune': ('#ffc93a', 0, 0), 'pneu': ('#1d1a26', 0, 0), 'rose': ('#ff4f8b', 0, 0), 'ambre': ('#ffb23a', 0, 3), 'baie': ('#4c82c4', 0, 3), 'lampe': ('#ffffff', 1, 1), 'acier': ('#a29ec2', 0, 0), 'framboise': ('#d61f62', 0, 0)}
NOMS = list(PAL); DET = True # DET : version détaillée
class Modele:
    def __init__(s): s.v, s.f, s.fi, s.vus = [], [], [], {}
    def coin(s, p, n, e, c):
        k = (*(round(x * 2000) for x in p), *(round(x * 127) for x in n), *(round(x * 127) for x in e), c)
        if k not in s.vus: s.vus[k] = len(s.v); s.v.append(k)
        return s.vus[k]
    def volume(s, bm, coul, encre=True, angle=48):
        """Ajoute un volume fermé ; coul : nom, ou fonction (centre, normale) → nom. Normales pondérées par l'aire : les grandes faces restent planes."""
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bmesh.ops.triangulate(bm, faces=bm.faces); bm.normal_update(); lim = math.cos(math.radians(angle))
        def moy(v, ref=None):
            n = V((0, 0, 0))
            for g in v.link_faces:
                if ref is None or g.normal.dot(ref) > lim: n += g.normal * (g.calc_area() + 1e-5)
            return n.normalized() if n.length > 1e-9 else (ref or V((0, 1, 0)))
        E = {v: moy(v) for v in bm.verts}
        for f in bm.faces:
            if f.calc_area() < 1e-7: continue
            c = NOMS.index(coul if isinstance(coul, str) else coul(f.calc_center_median(), f.normal)); t = [s.coin(v.co, moy(v, f.normal), E[v], c) for v in f.verts]
            s.f += t
            if encre: s.fi += t
    def plaque(s, pts, coul, dehors, centre=None):
        """Une forme plate posée sur une surface (vitre, joint, phare) : pas de contour d'encre."""
        P = [V(p) for p in pts]; c = V(centre) if centre is not None else None; k = NOMS.index(coul); d = V(dehors).normalized()
        T = [(c, P[i], P[(i + 1) % len(P)]) for i in range(len(P))] if c else [(P[0], P[i], P[i + 1]) for i in range(1, len(P) - 1)]
        for a, b, e in T:
            n = (b - a).cross(e - a)
            if n.length < 1e-9: continue
            n.normalize()
            if n.dot(d) < 0: b, e, n = e, b, -n
            s.f += [s.coin(q, n, n, k) for q in (a, b, e)]
def boite(x, y, z, l, h, p, r=0, seg=2, conique=0): # centre, tailles, arrondi ; conique : le haut plus étroit
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: k = 1 - conique * (v.co.y > 0); v.co = V((x + v.co.x * l * k, y + v.co.y * h, z + v.co.z * p * k))
    if r and DET: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=r, segments=seg, profile=.5, affect='EDGES', clamp_overlap=True)
    return bm
def caisse(prof, W, roues, R, r=.07):
    """Bas de caisse : profil de côté (z, y) dans l'ordre arrière → avant par le dessus, avec les passages de roue, étiré sur la largeur."""
    bas = prof[0][1]; pts = [V((0, y, z)) for z, y in prof]
    for zr, yr in sorted(roues, reverse=True):
        n = 10 if DET else 5; a0 = math.asin(max(-1, (prof[-1][1] - yr) / R))
        pts += [V((0, yr + R * math.sin(a), zr + R * math.cos(a))) for a in np.linspace(a0, math.pi - a0, n)]
    bm = bmesh.new(); f = bm.faces.new([bm.verts.new((-W / 2, p.y, p.z)) for p in pts]); g = bmesh.ops.extrude_face_region(bm, geom=[f])['geom']
    for v in g:
        if isinstance(v, bmesh.types.BMVert): v.co.x = W / 2
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if DET: bmesh.ops.bevel(bm, geom=[e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > .9], offset=r, segments=2, profile=.5, affect='EDGES', clamp_overlap=True)
    return bm
def coupe(bm, axe, L): # ajoute des lignes de points pour pouvoir galber
    for c in L: no = V((0, 0, 0)); no[axe] = 1; co = no * c; bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-5, plane_co=co, plane_no=no)
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, (x - a) / (b - a))))
def galbe(bm, W, L, yc, bombe=.05, coins=.14, nez=.16): # flancs bombés, coins arrondis vus de dessus, nez et coffre arrondis
    for v in bm.verts:
        x, y, z = v.co; b = sm(.62, 1, abs(z) / (L / 2)); v.co.x = x * (1 - bombe * ((y - yc) / .5) ** 2) * (1 - coins * b * b); v.co.z = z - math.copysign(nez * (2 * x / W) ** 2 * b, z)
def arrondi(P, r, n=3): # polygone 2D aux coins arrondis
    if not DET: return P
    out = []
    for i, p in enumerate(P):
        p, a, b = V(p), V(P[i - 1]), V(P[(i + 1) % len(P)]); u, w = (a - p), (b - p); k = min(r, u.length * .45, w.length * .45); u, w = p + u.normalized() * k, p + w.normalized() * k
        out += [tuple(u.lerp(p, t).lerp(p.lerp(w, t), t)) for t in np.linspace(0, 1, n)]
    return out
class Pose: # pose des formes plates sur un volume, en les projetant depuis un côté
    def __init__(s, M, bm): s.M, s.arbre = M, BVHTree.FromBMesh(bm)
    def pt(s, cote, a, b, e): # cote : (±1,0,0) (a=z, b=y) ; (0,0,±1) (a=x, b=y) ; (0,1,0) (a=x, b=z)
        d = V(cote); o = V((9 * d.x, b, a)) if d.x else V((a, b, 9 * d.z)) if d.z else V((a, 9, b)); q = s.arbre.ray_cast(o, -d)[0]
        return None if q is None else q + d * e
    def forme(s, cote, P, coul, e=None, centre=True, fin=False):
        e = e or (.016 if DET else .045); a0, a1 = min(a for a, _ in P), max(a for a, _ in P)
        if DET and cote[2] and a1 - a0 > .45 and not fin: # face avant ou arrière, galbée : la forme est découpée en bandes qui suivent la courbe
            n = math.ceil((a1 - a0) / .2)
            for i in range(n):
                Q = P
                for lim, sens in ((a0 + (a1 - a0) * i / n, 1), (a0 + (a1 - a0) * (i + 1) / n, -1)):
                    R = []
                    for (x0, y0), (x1, y1) in zip(Q, Q[1:] + Q[:1]):
                        d0, d1 = (x0 - lim) * sens, (x1 - lim) * sens
                        if d0 >= 0: R.append((x0, y0))
                        if d0 * d1 < 0: t = d0 / (d0 - d1); R.append((x0 + (x1 - x0) * t, y0 + (y1 - y0) * t))
                    Q = R
                if len(Q) > 2: s.forme(cote, Q, coul, e, False, True)
            return
        q = [s.pt(cote, a, b, e) for a, b in P]
        if any(x is None for x in q): print('hors du volume', coul, P[0]); return
        c = s.pt(cote, sum(a for a, _ in P) / len(P), sum(b for _, b in P) / len(P), e) if centre else None; s.M.plaque(q, coul, cote, c)
    def ellipse(s, cote, a, b, ra, rb, coul, e=None, n=14): n = n if DET else 6; s.forme(cote, [(a + ra * math.cos(t), b + rb * math.sin(t)) for t in np.linspace(0, 2 * math.pi, n, endpoint=False)], coul, e)
    def trait(s, cote, L, ep, coul, e=None, pas=.25): # ligne épaisse qui épouse la surface
        for (a0, b0), (a1, b1) in zip(L, L[1:]):
            l = math.hypot(a1 - a0, b1 - b0); n = max(1, round(l / pas)) if DET else 1; u, w = -(b1 - b0) / l * ep / 2, (a1 - a0) / l * ep / 2
            for i in range(n):
                f = lambda t, k: (a0 + (a1 - a0) * t + u * k, b0 + (b1 - b0) * t + w * k); s.forme(cote, [f(i / n, -1), f((i + 1) / n, -1), f((i + 1) / n, 1), f(i / n, 1)], coul, e, False)
def panneau(M, A, B, C, D, P, coul, e=None): # A, B bas (gauche, droite) ; C, D haut (droite, gauche) ; P : polygone (u, v) dans ce quadrilatère
    A, B, C, D = V(A), V(B), V(C), V(D); n = (B - A).cross(D - A).normalized(); e = e or (.016 if DET else .045); M.plaque([A.lerp(B, u).lerp(D.lerp(C, u), v) + n * e for u, v in P], coul, n)
def vitrage(M, A, B, C, D, u0, u1, v0, v1, r=.05, reflets=1, pente=0, coul='vitre'):
    """Vitre arrondie avec son joint sombre et ses reflets en biais ; pente : décale le bas (u) pour suivre un montant penché."""
    la, ha = (V(B) - V(A)).length, (V(D) - V(A)).length; E = lambda q: [(u / la, v / ha) for u, v in q]
    R = lambda m: E(arrondi([(u0 * la - m, v0 * ha - m), (u1 * la + m, v0 * ha - m), (u1 * la + m, v1 * ha + m), (u0 * la - m, v1 * ha + m)], r + m))
    if DET: panneau(M, A, B, C, D, R(.035), 'noir', .01)
    panneau(M, A, B, C, D, R(0), coul, .02 if DET else .045)
    if DET:
        du, h = u1 - u0, (v1 - v0) * ha * .55 / la
        for i in range(reflets):
            for a, w in ((.18 + i * .42, .1), (.34 + i * .42, .04)): x = u0 + du * a; b, t = v0 + (v1 - v0) * .1, v0 + (v1 - v0) * .9; panneau(M, A, B, C, D, [(x, b), (x + du * w, b), (x + du * w + h * .5, t), (x + h * .5, t)] if x + du * w + h * .5 < u1 - .01 else [(x, b), (x + du * w, b), (x + du * w + h * .2, t), (x + h * .2, t)], 'reflet', .026)
def texte(M, mot, h, fn, coul): # mot en relief plat ; fn : (x, y) → point, et sa normale
    c = bpy.data.curves.new('t', 'FONT'); c.body = mot; c.size = 1; c.resolution_u = 3 if h > .22 else 1; c.align_x = 'CENTER'; c.offset = .02; o = bpy.data.objects.new('t', c); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); ys = [v.co.y for v in me.vertices]; y0, k = min(ys), h / (max(ys) - min(ys)); me.calc_loop_triangles()
    for t in me.loop_triangles: q = [fn((me.vertices[i].co.x) * k, (me.vertices[i].co.y - y0) * k - h / 2) for i in t.vertices]; M.plaque([p for p, _ in q], coul, q[0][1])
def berline(nom):
    M = Modele(); cit = nom == 'citadine'; W = 2.3; L = 4.5 if cit else 5.3; h = L / 2; yr, R = .42, .53; zr = [-1.4, 1.42] if cit else [-1.62, 1.68]
    prof = ([(-h + .1, .32), (-h, .55), (-h, .98), (-h + .12, 1.2), (.7, 1.2), (1.65, 1.1), (h - .12, .95), (h, .7), (h - .05, .34)] if cit else
            [(-h + .1, .32), (-h, .58), (-h + .02, 1.0), (-h + .16, 1.17), (-1.5, 1.2), (.95, 1.2), (2.1, 1.09), (h - .12, .95), (h, .72), (h - .05, .34)])
    bm = caisse(prof, W, [(z, yr) for z in zr], R)
    if DET: coupe(bm, 1, [.62, .85, 1.02]); coupe(bm, 2, [-h * .93, -h * .8, -h * .66, h * .66, h * .8, h * .93]); coupe(bm, 0, [-.8, -.4, 0, .4, .8])
    galbe(bm, W, L, .8); P = Pose(M, bm)
    dessous = lambda c, n: 'sombre' if n.y < -.5 and c.y < .5 or any(math.hypot(c.z - z, c.y - yr) < R + .02 for z in zr) and abs(n.x) < .6 else 'peinture'
    # habitacle : base large, toit plus étroit
    zb, zt, yb, yt = ((-2.08, 1.0), (-1.62, .12), 1.12, 2.15) if cit else ((-1.95, 1.3), (-1.2, .4), 1.12, 2.1); xb, xt = 1.0, .8
    K = {(s, a, t): V((s * (xt if t else xb), yt if t else yb, (zt if t else zb)[a])) for s in (-1, 1) for a in (0, 1) for t in (0, 1)}
    hb = bmesh.new(); vs = {k: hb.verts.new(p) for k, p in K.items()}
    for q in ([(-1, 0, 0), (-1, 1, 0), (-1, 1, 1), (-1, 0, 1)], [(1, 0, 0), (1, 1, 0), (1, 1, 1), (1, 0, 1)], [(-1, 0, 0), (1, 0, 0), (1, 0, 1), (-1, 0, 1)], [(-1, 1, 0), (1, 1, 0), (1, 1, 1), (-1, 1, 1)], [(-1, 0, 1), (1, 0, 1), (1, 1, 1), (-1, 1, 1)], [(-1, 0, 0), (1, 0, 0), (1, 1, 0), (-1, 1, 0)]): hb.faces.new([vs[k] for k in q])
    if DET: # anneaux aux coins arrondis, empilés de la base au toit : aucun triangle tordu aux montants
        hb = bmesh.new(); r, n, anneaux = .13, 4, []
        for y, d in [(yb, 0), (yt - r, 0)] + [(yt - r + r * math.sin(a), r * (1 - math.cos(a))) for a in (math.pi / 6, math.pi / 3, math.pi / 2)]:
            t = (y - yb) / (yt - yb); x = xb + (xt - xb) * t - d; z0, z1 = (zb[k] + (zt[k] - zb[k]) * t + (d if k == 0 else -d) for k in (0, 1)); q = r - d * .6
            C = [(x - q, z1 - q, 0), (-x + q, z1 - q, 1), (-x + q, z0 + q, 2), (x - q, z0 + q, 3)]
            anneaux.append([hb.verts.new((cx + q * math.cos((k + i / n) * math.pi / 2), y, cz + q * math.sin((k + i / n) * math.pi / 2))) for cx, cz, k in C for i in range(n + 1)])
        for A, B in zip(anneaux, anneaux[1:]):
            for i in range(len(A)): j = (i + 1) % len(A); hb.faces.new([A[i], A[j], B[j], B[i]])
        hb.faces.new(anneaux[0]); hb.faces.new(anneaux[-1])
    M.volume(bm, dessous); M.volume(hb, 'peinture', angle=60)
    # vitres : pare-brise, lunette, deux de chaque côté
    vitrage(M, K[-1, 1, 0], K[1, 1, 0], K[1, 1, 1], K[-1, 1, 1], .09, .91, .16, .86, .1, 2); vitrage(M, K[1, 0, 0], K[-1, 0, 0], K[-1, 0, 1], K[1, 0, 1], .12, .88, .24 if cit else .18, .84, .1, 1)
    vit = [(.13, .43), (.49, .86)] if cit else [(.15, .47), (.52, .85)]
    for s in (-1, 1):
        A, B, C, D = (K[s, 0, 0], K[s, 1, 0], K[s, 1, 1], K[s, 0, 1]); inv = s > 0
        for u0, u1 in vit:
            if inv: vitrage(M, B, A, D, C, 1 - u1, 1 - u0, .2, .84, .09)
            else: vitrage(M, A, B, C, D, u0, u1, .2, .84, .09)
    for s in (-1, 1):
        X = (s, 0, 0); zm = zb[0] + (zb[1] - zb[0]) * (.46 if cit else .5); a, b = zb[1] - .22, zr[0] + R + .1
        P.trait(X, [(a, 1.1), (a + .06, .8), (a - .12, .5), (zm if cit else b, .5)] + ([] if cit else []), .022, 'sombre'); P.trait(X, [(zm, 1.12), (zm, .5)], .022, 'sombre')
        if not cit: P.trait(X, [(b, .5), (b - .02, .75), (zb[0] + .55, 1.12)], .022, 'sombre')
        if DET: P.forme(X, arrondi([(zm + .1, .97), (zm + .36, .97), (zm + .36, 1.03), (zm + .1, 1.03)], .03), 'chrome')
        if DET and not cit: P.forme(X, arrondi([(b + .12, .97), (b + .38, .97), (b + .38, 1.03), (b + .12, 1.03)], .03), 'chrome')
        P.trait(X, [(zr[0] + R + .08, .42), (zr[1] - R - .08, .42)], .13, 'sombre')
        M.volume(boite(s * 1.16, 1.3, zb[1] - .32, .2, .17, .13, .05), 'peinture')
        # phares ronds, clignotants, feux
        F, G = (0, 0, 1), (0, 0, -1)
        P.ellipse(F, s * .74, .8, .235, .19, 'noir', .022 if DET else .03); P.ellipse(F, s * .74, .8, .19, .15, 'phare', .034 if DET else .05)
        if DET: P.ellipse(F, s * .69, .84, .05, .045, 'plaque', .04, 8)
        P.forme(G, arrondi([(s * .56, .72), (s * .95, .72), (s * .95, .96), (s * .56, .96)], .07), 'feu', .02 if DET else .05)
        if DET: P.forme(G, arrondi([(s * .59, .75), (s * .7, .75), (s * .7, .93), (s * .59, .93)], .03), 'orange', .026)
    # calandre, plaques, pare-chocs
    P.forme((0, 0, 1), arrondi([(-.42, .68), (.42, .68), (.42, .86), (-.42, .86)], .08), 'noir', .014 if DET else .04)
    if DET:
        for y in (.735, .8): P.trait((0, 0, 1), [(-.36, y), (.36, y)], .02, 'chrome', .024)
    for z in (1, -1):
        c = boite(0, .47, z * (h - .02), 2.18, .2, .3, .08)
        if DET: coupe(c, 0, [-.9, -.6, -.3, 0, .3, .6, .9])
        for v in c.verts: v.co.z -= z * .24 * (v.co.x / 1.09) ** 2 * 1.0; v.co.x *= 1 - .04 * (abs(v.co.x) > .9)
        M.volume(c, 'gris'); Q = Pose(M, c)
        if DET: P.forme((0, 0, z), arrondi([(-.27, .43), (.27, .43), (.27, .57), (-.27, .57)], .03), 'plaque', .2)
        if DET: Q.forme((0, 0, z), arrondi([(-.27, .4), (.27, .4), (.27, .54), (-.27, .54)], .03), 'plaque', .015)
    if DET: # lignes du capot, essuie-glaces
        T = (0, 1, 0)
        for s in (-1, 1): P.trait(T, [(s * .72, zb[1] + .12), (s * .62, h - .42)], .02, 'sombre')
        P.trait(T, [(-.8, -h + .5), (.8, -h + .5)], .02, 'sombre') if not cit else None
        A, B, C, D = K[-1, 1, 0], K[1, 1, 0], K[1, 1, 1], K[-1, 1, 1]
        for u in (.22, .55): panneau(M, A, B, C, D, [(u, .15), (u + .02, .13), (u + .27, .3), (u + .26, .33)], 'noir', .032)
    if nom == 'taxi':
        z0 = (zt[0] + zt[1]) / 2; M.volume(boite(0, yt + .05, z0, .98, .1, .42, .03), 'sombre'); e = boite(0, yt + .25, z0, .9, .32, .36, .07, 2, .12); M.volume(e, 'enseigne')
        if DET:
            for s in (1, -1): texte(M, 'TAXI', .17, lambda x, y, s=s: (V((s * x, yt + .24 + y, z0 + s * (.172 - y * .065 + .008))), (0, 0, s)), 'noir')
        # damier sur les flancs
        for s in (-1, 1):
            n = 18 if DET else 0; a, b = -h + .55, h - .75; c = (b - a) / max(1, n)
            for i in range(n):
                for r in (0, 1):
                    if (i + r) % 2 == 0: y = .74 + r * .085; P.forme((s, 0, 0), [(a + i * c, y), (a + (i + 1) * c, y), (a + (i + 1) * c, y + .085), (a + i * c, y + .085)], 'noir', .02, False)
            if not DET: P.trait((s, 0, 0), [(a, .8), (b, .8)], .1, 'noir')
    return M
def bus():
    M = Modele(); L, W, yt, h = 12.4, 2.9, 3.75, 6.2; yr, R = .55, .7; zr = [-3.5, 3.9]
    bm = caisse([(-h + .06, .4), (-h, .7), (-h, 3.35), (-h + .22, yt), (h - .5, yt), (h - .08, 3.1), (h, 1.5), (h, .75), (h - .06, .42)], W, [(z, yr) for z in zr], R, .16); coupe(bm, 1, [1.52, 3.12])
    if DET: coupe(bm, 0, [-1, -.5, 0, .5, 1]); coupe(bm, 2, [-5.7, -5, 5, 5.7])
    for v in bm.verts: b = sm(.8, 1, abs(v.co.z) / h); v.co.z -= math.copysign(.2 * (v.co.x / 1.45) ** 2 * b, v.co.z)
    M_ = lambda c, n: 'sombre' if n.y < -.5 and c.y < .8 or any(math.hypot(c.z - z, c.y - yr) < R + .03 for z in zr) and abs(n.x) < .6 else 'creme' if 1.52 < c.y < 3.12 else 'peinture'
    P = Pose(M, bm); M.volume(bm, M_); F, G = (0, 0, 1), (0, 0, -1)
    def vitre(X, a0, a1, b0, b1, r=.12, reflets=1, joint=.045, coul='vitre'):
        if DET: P.forme(X, arrondi([(a0 - joint, b0 - joint), (a1 + joint, b0 - joint), (a1 + joint, b1 + joint), (a0 - joint, b1 + joint)], r + joint), 'noir', .012)
        P.forme(X, arrondi([(a0, b0), (a1, b0), (a1, b1), (a0, b1)], r), coul, .024 if DET else .05)
        if DET:
            for i in range(reflets):
                for k, w in ((.16, .16), (.42, .06)): d = (a1 - a0) / reflets; x = a0 + d * (i + k); q = min(.3, d * .3); P.forme(X, [(x, b0 + .1), (x + w * min(1, d), b0 + .1), (x + w * min(1, d) + q, b1 - .1), (x + q, b1 - .1)], 'reflet', .032, False)
    # côté trottoir (x négatif) : deux portes ; côté rue : des vitres tout du long
    portes = [(4.72, 5.72), (-.55, .75)]
    for s in (-1, 1):
        X = (s, 0, 0); zs = [-5.75, -4.35, -2.95, -1.55] + ([.0, 1.4, 2.8, 4.2] if s > 0 else [.9, 2.15, 3.4])
        for z in zs: vitre(X, z + .06, z + (1.28 if s > 0 or z < 0 else 1.13), 1.78, 2.92)
        if s < 0:
            for a, b in portes:
                P.forme(X, arrondi([(a - .06, .5), (b + .06, .5), (b + .06, 3.02), (a - .06, 3.02)], .08), 'noir', .012 if DET else .04); m = (a + b) / 2
                for u, w in ((a + .03, m - .025), (m + .025, b - .03)): vitre(X, u, w, .72, 2.9, .06, 1, 0)
        else: vitre(X, 5.5, 5.85, 1.78, 2.92, .1, 0)
        # bande jaune et patte de chat
        P.trait(X, [(-5.9, 1.36), (-4.55, 1.36)] if False else [(-5.85, 1.36), (5.85 if s > 0 else 4.6, 1.36)], .12, 'jaune', .02 if DET else .045, .8)
        if DET:
            for a, b, ra, rb in ((-1.75, .92, .2, .16), (-2.02, 1.12, .07, .09), (-1.86, 1.2, .07, .09), (-1.66, 1.2, .07, .09), (-1.49, 1.12, .07, .09)): P.ellipse(X, a, b - .06, ra, rb, 'creme', .02, 10)
            for a in (-5.3, -4.9, -4.5): P.trait(X, [(a, .75), (a, 1.1)], .06, 'sombre')
        P.ellipse(F, s * 1.02, .98, .24, .2, 'noir', .012 if DET else .035); P.ellipse(F, s * 1.02, .98, .19, .155, 'phare', .024 if DET else .055)
        if DET: P.forme(F, arrondi([(s * .55, .92), (s * .72, .92), (s * .72, 1.04), (s * .55, 1.04)], .04), 'orange', .02)
        P.forme(G, arrondi([(s * 1.0, .85), (s * 1.26, .85), (s * 1.26, 1.4), (s * 1.0, 1.4)], .06), 'feu', .02 if DET else .05)
        if DET: # rétroviseurs sur leur bras
            M.volume(boite(s * 1.6, 2.78, h - .02, .34, .06, .06, .02), 'noir'); M.volume(boite(s * 1.74, 2.5, h - .02, .17, .56, .13, .05), 'noir')
    vitre(F, -1.24, 1.24, 1.62, 2.9, .18, 2); vitre(F, -1.02, 1.02, 3.02, 3.38, .06, 0, .04, 'noir'); vitre(G, -1.05, 1.05, 1.85, 2.9, .16, 1)
    if DET:
        P.trait(F, [(0, 1.62), (0, 2.9)], .035, 'noir', .036)
        for s in (-1, 1): P.trait(F, [(s * .25, 1.66), (s * .85, 2.2)], .035, 'noir', .04)
        texte(M, '9  NINE LINES', .2, lambda x, y: (P.pt(F, x, 3.2 + y, .034), F), 'ambre')
        for y in (.75, .87, .99, 1.11): P.trait(G, [(-.7, y), (.7, y)], .05, 'sombre')
        P.forme(G, arrondi([(-.3, 1.24), (.3, 1.24), (.3, 1.4), (-.3, 1.4)], .03), 'plaque', .022)
        P.forme(F, arrondi([(-.3, .78), (.3, .78), (.3, .94), (-.3, .94)], .03), 'plaque', .022)
    for z in (1, -1):
        c = boite(0, .55, z * (h - .04), 2.8, .26, .32, .09)
        if DET: coupe(c, 0, [-1, -.5, 0, .5, 1])
        for v in c.verts: v.co.z -= z * .2 * (v.co.x / 1.45) ** 2
        M.volume(c, 'gris')
    M.volume(boite(0, yt + .12, -3.2, 1.7, .32, 2.4, .1), 'creme'); M.volume(boite(0, yt + .08, 1.6, 1.2, .22, 1.3, .08), 'creme')
    return M
def roue(): # rayon 1, axe x, face extérieure du côté +x ; largeur .7
    M = Modele(); n = 20 if DET else 10; bm = bmesh.new(); T = np.linspace(0, 2 * math.pi, n, endpoint=False)
    an = [(-.35, .86), (-.24, 1), (.24, 1), (.35, .86), (.35, .66), (.27, .62)] if DET else [(-.35, 1), (.35, 1)]
    A = [[bm.verts.new((x, r * math.sin(t), r * math.cos(t))) for t in T] for x, r in an]
    for a, b in zip(A, A[1:]):
        for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    bm.faces.new(A[0]); bm.faces.new(A[-1]); M.volume(bm, lambda c, m: 'pneu' if abs(m.x) < .9 or c.x < 0 or math.hypot(c.y, c.z) > .64 and DET else 'gris', angle=40); X = V((1, 0, 0)); x = .285 if DET else .4
    if DET: # jante à cinq branches
        M.plaque([(x, .6 * math.sin(t), .6 * math.cos(t)) for t in T], 'chrome', X, (x, 0, 0))
        for k in range(5): a = k * 2 * math.pi / 5; M.plaque([(x + .02, r * math.sin(a + d), r * math.cos(a + d)) for r, d in ((.26, -.34), (.5, -.36), (.54, 0), (.5, .36), (.26, .34))], 'sombre', X)
        M.plaque([(x + .03, .16 * math.sin(t), .16 * math.cos(t)) for t in T[::2]], 'gris', X, (x + .06, 0, 0))
    else: M.plaque([(x, .6 * math.sin(t), .6 * math.cos(t)) for t in T], 'chrome', X)
    return M
def quai(P, X, a0, a1, b0, b1, r=.12, reflets=1, joint=.045, coul='vitre', e=0): # vitre rectangulaire posée sur une paroi, avec joint et reflets
    if DET and joint: P.forme(X, arrondi([(a0 - joint, b0 - joint), (a1 + joint, b0 - joint), (a1 + joint, b1 + joint), (a0 - joint, b1 + joint)], r + joint), 'noir', .012)
    P.forme(X, arrondi([(a0, b0), (a1, b0), (a1, b1), (a0, b1)], r), coul, .024 + e if DET else .05 + e)
    if DET:
        for i in range(reflets):
            for k, w in ((.16, .16), (.42, .06)): d = (a1 - a0) / reflets; x = a0 + d * (i + k); q = min(.3, d * .3); P.forme(X, [(x, b0 + .1), (x + w * min(1, d), b0 + .1), (x + w * min(1, d) + q, b1 - .1), (x + q, b1 - .1)], 'reflet', .032 + e * 1.4, False)
def patte(P, X, a, b, k, coul, e=.03): # empreinte de chat
    for x, y, ra, rb in ((0, -.1, .2, .16), (-.27, .1, .07, .09), (-.11, .2, .07, .09), (.09, .2, .07, .09), (.26, .1, .07, .09)): P.ellipse(X, a + x * k, b + y * k, ra * k, rb * k, coul, e, 10)
def pare_chocs(M, y, z, l, h, p, courbe, coul='gris'):
    c = boite(0, y, z, l, h, p, .08)
    if DET: coupe(c, 0, [-l * .36, -l * .18, 0, l * .18, l * .36])
    for v in c.verts: v.co.z -= math.copysign(courbe * (2 * v.co.x / l) ** 2, z)
    M.volume(c, coul)
def ecrit(M, P, X, mot, h, a, b, coul, e=.03): # texte à plat sur un flanc (se lit de l'extérieur) ou sur une face avant/arrière
    s = 1 if X[0] < 0 or X[2] > 0 else -1; texte(M, mot, h, lambda x, y: (P.pt(X, a + s * x, b + y, e), X), coul)
def camion():
    M = Modele(); W = 2.7; yr, R = .55, .7; zr = [-3.6, -2.3, 3.25]; F, G = (0, 0, 1), (0, 0, -1)
    # châssis, jupes, garde-boue
    M.volume(boite(0, .82, -1.2, 1.5, .34, 6.9, .04), 'sombre')
    for s in (-1, 1): M.volume(boite(s * 1.2, .72, .25, .12, .5, 3.3, .04), 'gris'); M.volume(boite(s * 1.05, .62, -4.45, .5, .6, .06, .02), 'noir')
    if DET: M.volume(boite(.85, .72, 1.45, .55, .5, .95, .12), 'chrome')
    # caisse de livraison : parois claires, bandeau de peinture
    b = boite(0, 2.45, -1.42, W, 2.6, 6.55, .09); coupe(b, 1, [1.5, 1.85]); P = Pose(M, b)
    M.volume(b, lambda c, n: 'sombre' if n.y < -.8 else 'peinture' if 1.5 < c.y < 1.85 or c.y < 1.24 and abs(n.y) < .8 else 'creme')
    for s in (-1, 1):
        X = (s, 0, 0)
        if DET:
            ecrit(M, P, X, 'MIAOU EXPRESS', .46, -1.95 if s > 0 else -.9, 2.7, 'noir'); patte(P, X, -3.95 if s < 0 else 1.1, 2.7, 1.5, 'rose')
            for z in (-4.62, 1.78): P.trait(X, [(z, 1.3), (z, 3.6)], .05, 'gris', .015, .6)
        else: P.trait(X, [(-3.2, 2.75), (.9, 2.75)], .4, 'sombre', .05, 9)
        P.forme(G, arrondi([(s * .8, .72 + .55), (s * 1.24, .72 + .55), (s * 1.24, 1.42), (s * .8, 1.42)], .05), 'feu', .025 if DET else .05)
    if DET: # portes arrière
        P.trait(G, [(0, 1.5), (0, 3.62)], .035, 'sombre')
        for s in (-1, 1): P.trait(G, [(s * .16, 1.55), (s * .16, 3.55)], .05, 'chrome', .03); P.trait(G, [(s * 1.2, 1.5), (s * 1.2, 3.62)], .03, 'sombre')
        P.forme(G, arrondi([(-.28, 1.2), (.28, 1.2), (.28, 1.36), (-.28, 1.36)], .03), 'plaque', .025)
    M.volume(boite(0, .62, -4.62, 2.5, .18, .2, .05), 'gris')
    # cabine
    c = caisse([(1.98, .5), (1.98, 2.9), (3.95, 2.9), (4.45, 2.72), (4.7, 1.6), (4.75, 1.4), (4.75, .5)], 2.6, [(3.25, yr)], R, .13); coupe(c, 1, [1.5]); coupe(c, 0, [-1, -.5, 0, .5, 1])
    for v in c.verts: b = sm(3.6, 4.75, v.co.z); v.co.z -= .26 * (v.co.x / 1.3) ** 2 * b
    Q = Pose(M, c); M.volume(c, lambda c, n: 'sombre' if n.y < -.5 and c.y < .8 or math.hypot(c.z - 3.25, c.y - yr) < R + .03 and abs(n.x) < .6 else 'peinture')
    quai(Q, F, -1.1, 1.1, 1.68, 2.62, .14, 2)
    if DET:
        for s in (-1, 1): Q.trait(F, [(s * .15, 1.72), (s * .75, 2.05)], .035, 'noir', .04)
    Q.forme(F, arrondi([(-.78, .82), (.78, .82), (.78, 1.38), (-.78, 1.38)], .1), 'noir', .016 if DET else .045)
    if DET:
        for y in (.93, 1.05, 1.17, 1.29): Q.trait(F, [(-.7, y), (.7, y)], .035, 'chrome', .026)
        patte(Q, F, 0, 1.12, .62, 'jaune', .04)
    for s in (-1, 1):
        X = (s, 0, 0); q = [(2.75, 1.72), (4.22, 1.72), (4.08, 2.6), (2.75, 2.6)]
        if DET: Q.forme(X, arrondi([(2.7, 1.67), (4.28, 1.67), (4.13, 2.65), (2.7, 2.65)], .13), 'noir', .012)
        Q.forme(X, arrondi(q, .1), 'vitre', .024 if DET else .05)
        if DET:
            for a, w in ((3.0, .22), (3.4, .08)): Q.forme(X, [(a, 1.8), (a + w, 1.8), (a + w + .3, 2.52), (a + .3, 2.52)], 'reflet', .032, False)
            Q.trait(X, [(2.6, 2.72), (2.6, 1.05)], .025, 'sombre'); Q.trait(X, [(2.6, 1.5), (4.45, 1.5)], .05, 'creme', .02); Q.forme(X, arrondi([(2.7, 1.32), (3.0, 1.32), (3.0, 1.39), (2.7, 1.39)], .03), 'chrome')
            M.volume(boite(s * 1.46, 2.62, 4.2, .34, .06, .06, .02), 'noir'); M.volume(boite(s * 1.6, 2.25, 4.2, .16, .66, .14, .05), 'noir')
            Q.forme(F, arrondi([(s * .5, 2.76), (s * .66, 2.76), (s * .66, 2.83), (s * .5, 2.83)], .02), 'ambre', .02)
        Q.forme(F, arrondi([(s * .84, .9), (s * 1.18, .9), (s * 1.18, 1.22), (s * .84, 1.22)], .09), 'noir', .016 if DET else .045); Q.forme(F, arrondi([(s * .88, .94), (s * 1.14, .94), (s * 1.14, 1.18), (s * .88, 1.18)], .07), 'phare', .03 if DET else .06)
        if DET: Q.forme(F, arrondi([(s * .88, 1.28), (s * 1.14, 1.28), (s * 1.14, 1.36), (s * .88, 1.36)], .03), 'orange', .022)
    pare_chocs(M, .6, 4.68, 2.62, .32, .34, .24)
    # déflecteur sur le toit de la cabine
    d = boite(0, 3.2, 2.55, 2.1, .66, 1.0, 0)
    for v in d.verts:
        if v.co.y > 3.2 and v.co.z > 2.5: v.co.z -= .72; v.co.x *= .9
    if DET: bmesh.ops.bevel(d, geom=d.edges[:], offset=.07, segments=2, profile=.5, affect='EDGES', clamp_overlap=True)
    M.volume(d, 'peinture')
    return M
def camionnette():
    M = Modele(); W, h = 2.36, 2.75; yr, R = .42, .54; zr = [-1.75, 1.8]; F, G = (0, 0, 1), (0, 0, -1)
    bm = caisse([(-h + .06, .34), (-h, .6), (-h + .02, 2.45), (-h + .2, 2.7), (.85, 2.7), (1.1, 2.6), (1.95, 1.5), (2.5, 1.27), (h - .08, 1.05), (h, .75), (h - .04, .36)], W, [(z, yr) for z in zr], R, .05)
    coupe(bm, 1, [.7, 1.12, 1.45, 2.0, 2.4]); coupe(bm, 0, [-.8, -.4, 0, .4, .8]); coupe(bm, 2, [2.42, -2.42])
    for v in bm.verts:
        x, y, z = v.co; v.co.x = x * (1 - .11 * sm(1.3, 2.7, y) ** 1.5) * (1 - .1 * sm(2.34, h, z)); b = sm(.6, h, z); v.co.z = z - (.2 * b + .05 * (z < -2.6) * -1) * (2 * x / W) ** 2
    P = Pose(M, bm); M.volume(bm, lambda c, n: 'sombre' if n.y < -.5 and c.y < .6 or any(math.hypot(c.z - z, c.y - yr) < R + .02 for z in zr) and abs(n.x) < .6 else 'peinture', angle=40)
    quai(P, F, -.9, .9, 1.62, 2.5, .14, 2)
    if DET:
        for s in (0, 1): P.trait(F, [(-.62 + s * .75, 1.66), (-.1 + s * .75, 1.86)], .03, 'noir', .04)
    P.forme(F, arrondi([(-.5, .74), (.5, .74), (.5, .98), (-.5, .98)], .08), 'noir', .016 if DET else .045)
    if DET:
        for y in (.81, .9): P.trait(F, [(-.43, y), (.43, y)], .022, 'chrome', .026)
    for s in (-1, 1):
        X = (s, 0, 0)
        if DET: P.forme(X, arrondi([(.3, 1.5), (1.78, 1.5), (1.02, 2.47), (.3, 2.47)], .1), 'noir', .012)
        P.forme(X, arrondi([(.35, 1.55), (1.66, 1.55), (1.0, 2.42), (.35, 2.42)], .08), 'vitre', .024 if DET else .05)
        P.trait(X, [(zr[0] + R + .16, .47), (zr[1] - R - .16, .47)], .12, 'sombre')
        P.trait(X, [(-2.6, 1.1), (1.95, 1.1)], .07, 'sombre', .016 if DET else .045, .5)
        # enseigne ronde sur le flanc
        P.forme(X, arrondi([(-2.35, 1.2), (-.35, 1.2), (-.35, 2.3), (-2.35, 2.3)], .22), 'jaune', .02 if DET else .05)
        if DET:
            P.trait(X, [(.62, 1.65), (.86, 2.32)], .15, 'reflet', .036, .1); P.trait(X, [(.86, 1.65), (1.0, 2.05)], .05, 'reflet', .036, .1)
            patte(P, X, -1.35, 1.93, 1.05, 'noir', .034); ecrit(M, P, X, "CROQ'MINOU", .24, -1.35, 1.45, 'noir', .034)
            P.trait(X, [(.18, 2.5), (.18, .5)], .025, 'sombre'); P.trait(X, [(1.72, 1.45), (1.6, .98)], .022, 'sombre'); P.trait(X, [(-.22, 2.5), (-.22, .5)], .02, 'sombre')
            for a in (.28, -.12): P.forme(X, arrondi([(a, 1.24), (a + .26, 1.24), (a + .26, 1.31), (a, 1.31)], .03), 'chrome')
            M.volume(boite(s * 1.27, 1.66, 1.6, .24, .3, .14, .06), 'noir')
        P.ellipse(F, s * .8, .88, .22, .19, 'noir', .02 if DET else .04); P.ellipse(F, s * .8, .88, .175, .15, 'phare', .034 if DET else .06)
        P.forme(G, arrondi([(s * .84, .95), (s * 1.0, .95), (s * 1.0, 1.6), (s * .84, 1.6)], .06), 'feu', .02 if DET else .05)
        if DET: P.forme(G, arrondi([(s * .86, 1.44), (s * .98, 1.44), (s * .98, 1.57), (s * .86, 1.57)], .03), 'orange', .03)
        quai(P, G, min(s * .08, s * .74), max(s * .08, s * .74), 1.72, 2.4, .08, 1)
    if DET: P.trait(G, [(0, .6), (0, 2.6)], .03, 'sombre'); P.forme(G, arrondi([(.06, 1.35), (.12, 1.35), (.12, 1.6), (.06, 1.6)], .02), 'chrome', .03); P.forme(G, arrondi([(-.27, .8), (.27, .8), (.27, .95), (-.27, .95)], .03), 'plaque', .022); P.forme(F, arrondi([(-.27, .56), (.27, .56), (.27, .69), (-.27, .69)], .03), 'plaque', .03)
    for z in (1, -1): pare_chocs(M, .47, z * (h - .02), 2.2, .2, .3, .2 if z > 0 else .06)
    return M
def tube(M, L, r, coul, n=8, plat=1): # tuyau le long des points L ; plat : écrase la largeur
    n = n if DET else 4
    for a, b in zip(L, L[1:]):
        a, b = V(a), V(b); d = b - a; bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r, depth=d.length); q = V((0, 0, 1)).rotation_difference(d)
        for v in bm.verts: v.co = q @ v.co; v.co.x *= plat; v.co += (a + b) / 2
        M.volume(bm, coul)
VELO = dict(ped=(.40, -.06), roues=(-.72, .74), r=.46, selle=(1.02, -.36), guidon=(1.2, .38)) # (y, z)
def velo():
    M = Modele(); y0, z0 = VELO['ped']; za, zv = VELO['roues']; r = VELO['r']; ys, zs = VELO['selle']; yg, zg = VELO['guidon']; e = .035 if DET else .05
    S_, T = (0, ys - .14, zs + .02), (0, yg - .24, zg + .06) # haut du tube de selle, tube de direction
    tube(M, [(0, y0, z0), S_], e, 'peinture'); tube(M, [(0, y0, z0), (0, T[1] - .12, T[2] + .04)], e * 1.15, 'peinture'); tube(M, [S_, (0, T[1] + .02, T[2])], e, 'peinture')
    for s in ((-1, 1) if DET else (0,)):
        tube(M, [(s * .03, y0, z0), (s * .075, r, za)], .022, 'peinture', 6); tube(M, [(s * .03, S_[1] - .03, S_[2]), (s * .075, r, za)], .02, 'peinture', 6); tube(M, [(s * .07, T[1] - .12, T[2] + .05), (s * .075, r, zv)], .025, 'chrome', 6)
    tube(M, [S_, (0, ys - .02, zs)], .025, 'chrome', 6); tube(M, [(0, T[1] - .16, T[2] + .05), (0, yg, zg + .02)], .035, 'noir')
    tube(M, [(-.3, yg, zg - .04), (-.12, yg + .01, zg + .02), (.12, yg + .01, zg + .02), (.3, yg, zg - .04)] if DET else [(-.3, yg, zg), (.3, yg, zg)], .024, 'noir', 6)
    if DET:
        for s in (-1, 1): tube(M, [(s * .2, yg + .003, zg - .01), (s * .33, yg - .003, zg - .05)], .036, 'sombre')
    b = boite(0, ys + .02, zs - .02, .22, .09, .42, .04)
    for v in b.verts: v.co.x *= .45 if v.co.z > zs + .08 else 1
    M.volume(b, 'noir')
    # garde-boue, porte-bagages, sac de livraison
    if DET:
        for zc, a0, a1 in ((za, .5, 2.9), (zv, .9, 2.6)):
            A = np.linspace(a0, a1, 9); bm = bmesh.new(); q = [[bm.verts.new((s * .06, r + k * math.sin(a), zc + k * math.cos(a))) for s, k in ((-1, .5), (1, .5), (1, .52), (-1, .52))] for a in A]
            for u, w in zip(q, q[1:]):
                for i in range(4): bm.faces.new((u[i], u[(i + 1) % 4], w[(i + 1) % 4], w[i]))
            bm.faces.new(q[0]); bm.faces.new(q[-1]); M.volume(bm, 'sombre')
        for s in (-1, 1): tube(M, [(s * .16, 1.0, za - .12), (s * .08, r, za)], .015, 'noir', 5)
    M.volume(boite(0, 1.01, za - .1, .42, .04, .62, .015), 'noir')
    s_ = boite(0, 1.34, za - .12, .66, .62, .6, .06); P = Pose(M, s_); M.volume(s_, 'peinture'); M.volume(boite(0, 1.655, za - .12, .69, .06, .63, .025), 'sombre')
    for X in ((1, 0, 0), (-1, 0, 0), (0, 0, -1)):
        a = za - .12 if X[0] else 0
        if DET: patte(P, X, a, 1.38, .6, 'creme', .015)
        P.trait(X, [(a - .22, 1.11), (a + .22, 1.11)], .05, 'creme', .013 if DET else .04, .7)
    if DET: M.volume(boite(0, .98, zv - .2, .13, .13, .1, .04), 'noir'); M.plaque([(.055 * math.cos(t), .98 + .055 * math.sin(t), zv - .148) for t in np.linspace(0, 2 * math.pi, 10, endpoint=False)], 'phare', (0, 0, 1), (0, .98, zv - .13))
    M.volume(boite(0, .9, za - .44, .12, .08, .05, .02), 'feu')
    return M
def roue_velo(): # rayon 1, axe x, jante à rayons : on voit à travers
    M = Modele(); n = 26 if DET else 12; m = 6 if DET else 4; bm = bmesh.new(); T = np.linspace(0, 2 * math.pi, n, endpoint=False); e = .055 if DET else .07
    A = [[bm.verts.new((e * math.cos(b), (1 - e + e * math.sin(b)) * math.sin(t), (1 - e + e * math.sin(b)) * math.cos(t))) for b in np.linspace(0, 2 * math.pi, m, endpoint=False)] for t in T]
    for i in range(n):
        for j in range(m): bm.faces.new((A[i][j], A[(i + 1) % n][j], A[(i + 1) % n][(j + 1) % m], A[i][(j + 1) % m]))
    M.volume(bm, 'pneu')
    R0, R1 = .84, .9
    for s in (1, -1):
        for i in range(n): a, b = T[i], T[(i + 1) % n]; M.plaque([(s * .04, R0 * math.sin(a), R0 * math.cos(a)), (s * .04, R0 * math.sin(b), R0 * math.cos(b)), (s * .04, R1 * math.sin(b), R1 * math.cos(b)), (s * .04, R1 * math.sin(a), R1 * math.cos(a))], 'chrome', (s, 0, 0))
    k = 10 if DET else 5
    for i in range(k):
        a = i * 2 * math.pi / k; d = V((0, math.sin(a), math.cos(a))); w = V((0, math.cos(a), -math.sin(a))) * (.013 if DET else .022)
        for s in (1, -1): M.plaque([d * .08 - w, d * .08 + w, d * .87 + w, d * .87 - w], 'chrome', (s, 0, 0))
    tube(M, [(-.12, 0, 0), (.12, 0, 0)], .08, 'gris'); return M
def pedalier(): # axe x, au milieu ; la manivelle droite (x négatif) vers le haut
    M = Modele(); L = .17
    n = 14 if DET else 8
    for s in (1, -1): M.plaque([(-.07, .1 * math.sin(t), .1 * math.cos(t)) for t in np.linspace(0, 2 * math.pi, n, endpoint=False)], 'gris', (s, 0, 0), (-.07, 0, 0))
    for s in (-1, 1): y = L * -s; tube(M, [(s * .08, 0, 0), (s * .1, y, 0)], .022, 'chrome', 6); tube(M, [(s * .1, y, 0), (s * .24, y, 0)], .035, 'noir', 6)
    return M
def voiture_metro(tete):
    """Une voiture du métro, 13 de long, posée sur le rail (y = 0). tete : cabine à l'avant (z positif)."""
    M = Modele(); h = 6.5; F, G = (0, 0, 1), (0, 0, -1)
    sec = arrondi([(-1.7, .62), (-1.7, 3.5), (-1.3, 4.3), (1.3, 4.3), (1.7, 3.5), (1.7, .62)], .3, 4); bm = bmesh.new()
    f = bm.faces.new([bm.verts.new((x, y, -h)) for x, y in sec]); g = bmesh.ops.extrude_face_region(bm, geom=[f])['geom']
    for v in g:
        if isinstance(v, bmesh.types.BMVert): v.co.z = h
    coupe(bm, 1, [.9, 1.3, 1.72, 3.75])
    if tete:
        coupe(bm, 1, [2.2, 2.7, 3.2]); coupe(bm, 2, [5.4, 6]); coupe(bm, 0, [-1.2, -.6, 0, .6, 1.2])
        for v in bm.verts: x, y, z = v.co; b = sm(4.8, h, z); v.co.z = z - b * (.85 * sm(1.5, 4.3, y) ** 1.3 + .4 * (x / 1.7) ** 2 + .12 * sm(1.5, .6, y)); v.co.x = x * (1 - .08 * b)
    P = Pose(M, bm); M.volume(bm, lambda c, n: 'sombre' if n.y < -.6 or c.y < .9 else 'framboise' if 1.3 < c.y < 1.72 else 'gris' if c.y > 3.75 else 'acier', angle=40)
    for s in (-1, 1): # flancs : portes à deux battants, baies lumineuses entre elles
        X = (s, 0, 0)
        for c in (-3.2, 3.2):
            P.forme(X, arrondi([(c - .92, .95), (c + .92, .95), (c + .92, 3.45), (c - .92, 3.45)], .12), 'noir', .012 if DET else .04)
            for k in (-1, 1):
                a, b = sorted((c + k * .03, c + k * .84))
                if DET: P.forme(X, arrondi([(a, 1.0), (b, 1.0), (b, 3.38), (a, 3.38)], .06), 'jaune', .02)
                quai(P, X, a + .12, b - .12, 1.95, 3.15, .1, 1, .03, 'baie') if DET else P.forme(X, [(a, 1.95), (b, 1.95), (b, 3.15), (a, 3.15)], 'baie', .06)
        for a, b in ((-6.1, -4.5), (-1.95, -.1), (.1, 1.95), (4.5, 5.2 if tete else 6.1)): quai(P, X, a, b, 2.1, 3.25, .14, 1, .05, 'baie')
        if DET:
            ecrit(M, P, X, 'NINE LINES', .26, 0, 1.51, 'creme', .02)
            for a in (-5.3, 0): P.trait(X, [(a - .5, .76), (a + .5, .76)], .07, 'gris', .02)
    for z in (-4.5, 4.5): # bogies et roues
        M.volume(boite(0, .4, z, 2.5, .36, 2.7, .08), 'sombre')
        for s in (-1, 1):
            for d in (-.8, .8): M.plaque([(s * 1.3, .36 + .36 * math.sin(t), z + d + .36 * math.cos(t)) for t in np.linspace(0, 2 * math.pi, 14 if DET else 7, endpoint=False)], 'noir', (s, 0, 0), (s * 1.34, .36, z + d))
    M.volume(boite(0, .55, 0, 2.6, .5, 4.2, .1), 'sombre')
    for z in ((-3.4, 0, 3.4) if DET else (0,)): M.volume(boite(0, 4.3, z, 1.5, .1, 1.9, .04), 'gris')
    for z in ((-1,) if tete else (-1, 1)): # soufflet entre deux voitures
        X = (0, 0, z); M.volume(boite(0, 2.3, z * (h + .3), 1.7, 2.7, .62, .1), 'noir')
        if DET: M.volume(boite(0, 2.3, z * (h + .3), 1.78, 2.78, .1, .04), 'sombre'); M.volume(boite(0, 2.3, z * (h + .12), 1.78, 2.78, .1, .04), 'sombre')
    if tete:
        P.forme(F, arrondi([(-1.42, 1.82), (1.42, 1.82), (1.26, 3.72), (-1.26, 3.72)], .22), 'noir', .045 if DET else .05)
        quai(P, F, -1.22, 1.22, 2.0, 3.2, .18, 2, 0, 'vitre', .05)
        if DET:
            ecrit(M, P, F, 'LIGNE 9', .3, 0, 3.47, 'ambre', .075)
            for s in (-1, 1): P.trait(F, [(s * .2, 2.04), (s * .8, 2.45)], .035, 'noir', .11)
            patte(P, F, 0, 1.12, .8, 'jaune', .02)
        for s in (-1, 1): P.forme(F, arrondi([(s * .78, .98), (s * 1.36, .98), (s * 1.36, 1.24), (s * .78, 1.24)], .1), 'noir', .014 if DET else .05); P.forme(F, arrondi([(s * .83, 1.02), (s * 1.31, 1.02), (s * 1.31, 1.2), (s * .83, 1.2)], .07), 'lampe', .03 if DET else .07)
        pare_chocs(M, .62, h - .1, 2.9, .34, .4, .4, 'sombre')
    return M
def ranger(M):
    flux = bytearray()
    def col(v):
        d = np.diff(np.asarray(v, np.int64), axis=0, prepend=0).T.ravel(); z = np.where(d < 0, -2 * d - 1, 2 * d); assert z.max() < 65536, z.max(); flux.extend((z & 255).astype(np.uint8).tobytes() + (z >> 8).astype(np.uint8).tobytes())
    S = np.array(M.v); col(S); col(np.array(M.f).reshape(-1, 1)); col(np.array(M.fi).reshape(-1, 1)); c = zlib.compressobj(9, zlib.DEFLATED, -15)
    return {'n': len(S), 'f': len(M.f), 'fi': len(M.fi), 'brut': len(flux), 'z': base64.b64encode(c.compress(bytes(flux)) + c.flush()).decode()}
res = {}
for nom, fn in (('citadine', lambda: berline('citadine')), ('berline', lambda: berline('berline')), ('taxi', lambda: berline('taxi')), ('bus', bus), ('camion', camion), ('camionnette', camionnette), ('velo', velo), ('roue', roue), ('roueVelo', roue_velo), ('pedalier', pedalier), ('metroTete', lambda: voiture_metro(True)), ('metro', lambda: voiture_metro(False))):
    res[nom] = {}
    for cle in ('pres', 'loin'):
        DET = cle == 'pres'; M = fn(); res[nom][cle] = ranger(M); q = np.array(M.v)[:, :3] / 2000; print('FINI', nom, cle, len(M.v), 'points', len(M.f) // 3, 'triangles', len(M.fi) // 3, 'encre', q.min(0).round(2), q.max(0).round(2))
rgb = lambda h: [round(int(h[i:i + 2], 16) / 255, 3) for i in (1, 3, 5)]
txt = '// généré par outils/blender/vehicules.py : ne pas modifier à la main\nconst VEHI_PAL = ' + json.dumps([[*rgb(c), p, l] for c, p, l in PAL.values()], separators=(',', ':')) + ';\nconst VEHI_3D = ' + json.dumps(res, separators=(',', ':')) + ';\n'
open(sortie, 'w', encoding='utf-8', newline='\n').write(txt); print('FINI', sortie, round(len(txt) / 1024), 'Ko')
