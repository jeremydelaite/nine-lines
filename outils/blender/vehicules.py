"""Modélise les véhicules du jeu (citadine, berline, taxi, bus, roue) et écrit directement leurs données.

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
       'phare': ('#fff2b8', 0, 1), 'feu': ('#e8233c', 0, 2), 'orange': ('#ff9a2e', 0, 0), 'plaque': ('#f1efe6', 0, 0), 'enseigne': ('#ffe9a0', 0, 3), 'noir': ('#120e1e', 0, 0), 'jaune': ('#ffc93a', 0, 0), 'pneu': ('#1d1a26', 0, 0), 'rose': ('#ff4f8b', 0, 0), 'ambre': ('#ffb23a', 0, 3)}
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
    c = bpy.data.curves.new('t', 'FONT'); c.body = mot; c.size = 1; c.resolution_u = 1; c.align_x = 'CENTER'; c.offset = .02; o = bpy.data.objects.new('t', c); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.update()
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
def ranger(M):
    flux = bytearray()
    def col(v):
        d = np.diff(np.asarray(v, np.int64), axis=0, prepend=0).T.ravel(); z = np.where(d < 0, -2 * d - 1, 2 * d); assert z.max() < 65536, z.max(); flux.extend((z & 255).astype(np.uint8).tobytes() + (z >> 8).astype(np.uint8).tobytes())
    S = np.array(M.v); col(S); col(np.array(M.f).reshape(-1, 1)); col(np.array(M.fi).reshape(-1, 1)); c = zlib.compressobj(9, zlib.DEFLATED, -15)
    return {'n': len(S), 'f': len(M.f), 'fi': len(M.fi), 'brut': len(flux), 'z': base64.b64encode(c.compress(bytes(flux)) + c.flush()).decode()}
res = {}
for nom, fn in (('citadine', lambda: berline('citadine')), ('berline', lambda: berline('berline')), ('taxi', lambda: berline('taxi')), ('bus', bus), ('roue', roue)):
    res[nom] = {}
    for cle in ('pres', 'loin'):
        DET = cle == 'pres'; M = fn(); res[nom][cle] = ranger(M); q = np.array(M.v)[:, :3] / 2000; print('FINI', nom, cle, len(M.v), 'points', len(M.f) // 3, 'triangles', len(M.fi) // 3, 'encre', q.min(0).round(2), q.max(0).round(2))
rgb = lambda h: [round(int(h[i:i + 2], 16) / 255, 3) for i in (1, 3, 5)]
txt = '// généré par outils/blender/vehicules.py : ne pas modifier à la main\nconst VEHI_PAL = ' + json.dumps([[*rgb(c), p, l] for c, p, l in PAL.values()], separators=(',', ':')) + ';\nconst VEHI_3D = ' + json.dumps(res, separators=(',', ':')) + ';\n'
open(sortie, 'w', encoding='utf-8', newline='\n').write(txt); print('FINI', sortie, round(len(txt) / 1024), 'Ko')
