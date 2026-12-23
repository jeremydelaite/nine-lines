// ===== enseignes des commerces =====
// Tous les magasins de la ville sont tenus par des chats. Chaque commerce est dessiné une fois sur une grande image (l'atlas) :
// un bandeau couché (512 × 128) et, s'il a un nom court, une enseigne en hauteur (128 × 448). 03b les pose sur les immeubles.
// [nom, métier, dessin, fond, texte, badge, nom court pour l'enseigne en hauteur, police]
const ENSEIGNES = [
  // épiceries et supermarchés
  ['MIAOU MARKET', 'SUPERMARCHÉ', 'panier', '#e0333d', '#fff', '#ffd23f', 'MIAOU'],
  ['ÉPICERIE FÉLINE', 'PRODUITS DU COIN', 'panier', '#1f6b45', '#ffe9b0', '#ffe9b0', 'ÉPICERIE', 'g'],
  ['SUPER MINOU', 'OUVERT 9 VIES SUR 7', 'panier', '#ffd23f', '#1c1530', '#ff4f8b', 'MINOU'],
  ['CHAT ALORS !', 'FRUITS ET LÉGUMES', 'fleur', '#ff8a3d', '#fff', '#9be564', 'PRIMEUR'],
  ['LA CROQUETTE', 'ÉPICERIE DE NUIT', 'os', '#2b2f8f', '#5ff6ff', '#ffd23f', '24H/24'],
  ['LE THON D’OR', 'POISSONNERIE', 'poisson', '#1b7fa8', '#fff', '#bff4ff', 'POISSON'],
  // vêtements
  ['CHAT-BILLE-TOI', 'PRÊT-À-PORTER', 'cintre', '#ff4f8b', '#fff', '#fff', 'MODE'],
  ['CHAT-PEAU', 'CHAPEAUX ET CASQUETTES', 'chapeau', '#3b2566', '#ffd23f', '#ff8ac0', 'CHAT-PEAU'],
  ['PATTES D’EPH', 'JEANS ET PANTALONS', 'cintre', '#2f5fc4', '#fff', '#ffd23f', 'JEANS'],
  ['POIL ET CHIC', 'HAUTE COUTURE', 'cintre', '#f6ecdc', '#1c1530', '#e8b84a', 'CHIC', 'g'],
  ['QUATRE PATTES', 'CHAUSSURES PAR DEUX PAIRES', 'patte', '#0f8f86', '#fff', '#ffd23f', 'SHOES'],
  // fast-foods
  ['CROC’BURGER', 'FAST-FOOD', 'burger', '#d42a2a', '#ffd23f', '#fff', 'BURGER'],
  ['CHAT-WARMA', 'KEBAB ET GRILLADES', 'flamme', '#7a1f2b', '#ffd23f', '#ff8a3d', 'KEBAB'],
  ['PIZZA MIAOU', 'À EMPORTER', 'pizza', '#1e8a4c', '#fff', '#ffd23f', 'PIZZA'],
  ['TACOS MATOU', 'ÇA GRIFFE UN PEU', 'flamme', '#ffb52e', '#7a1f2b', '#e0333d', 'TACOS'],
  ['CHAT FRITES', 'FRITERIE', 'frites', '#1c1530', '#ffd23f', '#e0333d', 'FRITES'],
  // restaurants et cafés
  ['CHEZ MATOU', 'RESTAURANT', 'poisson', '#5a1f3d', '#ffe9b0', '#e8b84a', 'RESTO', 'g'],
  ['MIAOU-SHI', 'SUSHIS TRÈS FRAIS', 'poisson', '#f4f0ff', '#d42a2a', '#ff8a8a', 'SUSHI'],
  ['CHAT-TEAUBRIAND', 'GRILL', 'flamme', '#2a1520', '#ff8a3d', '#ffd23f', 'GRILL', 'g'],
  ['NOUILLES ET PELOTES', 'BAR À RAMEN', 'pelote', '#c4312f', '#fff', '#ffe9b0', 'RAMEN'],
  ['CHAT-PUCCINO', 'CAFÉ', 'tasse', '#6b4028', '#ffe9b0', '#ffe9b0', 'CAFÉ'],
  ['PATTE À CHOUX', 'PÂTISSERIE', 'patte', '#ff9ec7', '#5a1f3d', '#fff', 'GÂTEAUX'],
  ['MIE-AOU', 'BOULANGERIE', 'pain', '#e8a24a', '#4a2412', '#ffe9b0', 'PAIN'],
  // le reste du quartier
  ['CHAT-MPOING', 'COIFFEUR', 'ciseaux', '#8a4fd6', '#fff', '#5ff6ff', 'COIFFEUR'],
  ['PHARMACHAT', 'PHARMACIE', 'croix', '#f4fff6', '#14934a', '#7be08f', 'PHARMACIE'],
  ['CHAT-PITRE UN', 'LIBRAIRIE', 'livre', '#23395e', '#ffe9b0', '#ff8a3d', 'LIVRES', 'g'],
  ['L’HERBE À CHAT', 'FLEURISTE', 'fleur', '#4fae4a', '#fff', '#ffb8dc', 'FLEURS'],
  ['CINÉ-MIAOU', 'TOUS LES FILMS ONT DU CHIEN', 'etoile', '#1c1530', '#ff4f8b', '#ffd23f', 'CINÉMA'],
  ['HÔTEL RONRON', 'SIESTE 18 H PAR JOUR', 'lune', '#2a2f7a', '#ffd23f', '#c9c2ff', 'HÔTEL'],
  ['LA LÉCHOUILLE', 'LAVERIE AUTOMATIQUE', 'goutte', '#35b6e6', '#fff', '#fff', 'LAVERIE'],
  ['PELOTE ET CIE', 'MERCERIE', 'pelote', '#ffdf6b', '#a3215f', '#ff4f8b', 'LAINE'],
  ['ŒIL DE CHAT', 'OPTICIEN', 'lunettes', '#12304a', '#9be564', '#9be564', 'OPTIQUE'],
  ['GRIFFES D’ACIER', 'SALLE DE SPORT', 'haltere', '#2b2b38', '#ff8a3d', '#ffd23f'],
  ['MIAOU-RAOKÉ', 'CHANTEZ SUR LES TOITS', 'note', '#a3215f', '#5ff6ff', '#ffd23f'],
  ['LE CHAT-PITAL', 'BANQUE', 'piece', '#17463a', '#ffe9b0', '#ffd23f', undefined, 'g'],
  ['SOURIS DE BUREAU', 'INFORMATIQUE', 'souris', '#3fc1c9', '#1c1530', '#fff'],
];
const ENS_ENCRE = '#140a26';
const ENS_COUCHE = [], ENS_HAUT = []; // [coin gauche, coin bas, largeur, hauteur] dans l'atlas, de 0 à 1 ; même ordre que ENSEIGNES (null : pas d'enseigne en hauteur)
{ let h = 0; ENSEIGNES.forEach((e, i) => { ENS_COUCHE.push([(i % 4) / 4, 1 - (Math.floor(i / 4) + 1) / 16, 1 / 4, 1 / 16]); if (e[6]) { ENS_HAUT.push([(h % 16) / 16, 1 - (1152 + 448 * (Math.floor(h / 16) + 1)) / 2048, 1 / 16, 448 / 2048]); h++; } else ENS_HAUT.push(null); }); }
// petits dessins, dans un carré de -1 à 1 (trait et remplissage à l'encre)
const ENS_DESSIN = {
  patte(x) { x.beginPath(); x.ellipse(0, .35, .5, .4, 0, 0, 7); x.fill(); for (const [a, b] of [[-.62, -.12], [-.23, -.5], [.23, -.5], [.62, -.12]]) { x.beginPath(); x.ellipse(a, b, .18, .25, a * .5, 0, 7); x.fill(); } },
  poisson(x) { x.beginPath(); x.ellipse(-.15, 0, .62, .38, 0, 0, 7); x.fill(); x.beginPath(); x.moveTo(.3, 0); x.lineTo(.85, -.42); x.lineTo(.85, .42); x.fill(); x.clearDot(-.45, -.08, .08); },
  panier(x) { x.beginPath(); x.moveTo(-.8, -.1); x.lineTo(.8, -.1); x.lineTo(.55, .7); x.lineTo(-.55, .7); x.fill(); x.beginPath(); x.arc(0, -.1, .5, Math.PI, 0); x.stroke(); },
  cintre(x) { x.beginPath(); x.moveTo(0, -.2); x.lineTo(.85, .45); x.lineTo(-.85, .45); x.closePath(); x.stroke(); x.beginPath(); x.arc(0, -.45, .22, Math.PI, Math.PI * 2.5); x.stroke(); },
  chapeau(x) { x.fillRect(-.45, -.65, .9, .95); x.fillRect(-.85, .28, 1.7, .22); },
  os(x) { x.fillRect(-.5, -.16, 1, .32); for (const a of [-.55, .55]) for (const b of [-.2, .2]) { x.beginPath(); x.arc(a, b, .25, 0, 7); x.fill(); } },
  burger(x) { x.beginPath(); x.arc(0, -.08, .72, Math.PI, 0); x.fill(); x.fillRect(-.8, .04, 1.6, .18); x.beginPath(); x.roundRect(-.72, .34, 1.44, .34, .15); x.fill(); },
  flamme(x) { x.beginPath(); x.moveTo(.05, -.85); x.quadraticCurveTo(.75, -.1, .55, .4); x.quadraticCurveTo(.35, .85, 0, .8); x.quadraticCurveTo(-.65, .75, -.55, .15); x.quadraticCurveTo(-.45, -.1, -.3, -.3); x.quadraticCurveTo(-.2, 0, -.05, -.05); x.quadraticCurveTo(.15, -.4, .05, -.85); x.fill(); },
  pizza(x) { x.beginPath(); x.moveTo(-.75, -.5); x.quadraticCurveTo(0, -.9, .75, -.5); x.lineTo(0, .85); x.fill(); x.clearDot(-.2, -.25, .14); x.clearDot(.25, -.15, .14); x.clearDot(0, .25, .12); },
  frites(x) { for (const [a, b] of [[-.45, -.55], [-.2, -.8], [.05, -.65], [.3, -.78]]) x.fillRect(a, b, .17, 1); x.beginPath(); x.moveTo(-.65, 0); x.lineTo(.65, 0); x.lineTo(.45, .8); x.lineTo(-.45, .8); x.fill(); },
  tasse(x) { x.beginPath(); x.roundRect(-.65, -.2, 1, .85, .2); x.fill(); x.beginPath(); x.arc(.4, .15, .25, -1.5, 1.5); x.stroke(); for (const a of [-.4, -.05]) { x.beginPath(); x.moveTo(a, -.38); x.quadraticCurveTo(a + .18, -.55, a, -.78); x.stroke(); } },
  pain(x) { x.save(); x.rotate(-.6); x.beginPath(); x.ellipse(0, 0, .85, .32, 0, 0, 7); x.fill(); for (const a of [-.4, 0, .4]) x.clearDot(a, -.05, .09); x.restore(); },
  ciseaux(x) { x.beginPath(); x.moveTo(-.4, -.8); x.lineTo(.3, .3); x.moveTo(.4, -.8); x.lineTo(-.3, .3); x.stroke(); for (const a of [-.4, .4]) { x.beginPath(); x.arc(a, .5, .24, 0, 7); x.stroke(); } },
  croix(x) { x.fillRect(-.25, -.75, .5, 1.5); x.fillRect(-.75, -.25, 1.5, .5); },
  livre(x) { x.beginPath(); x.moveTo(-.05, -.4); x.lineTo(-.8, -.6); x.lineTo(-.8, .45); x.lineTo(-.05, .65); x.fill(); x.beginPath(); x.moveTo(.05, -.4); x.lineTo(.8, -.6); x.lineTo(.8, .45); x.lineTo(.05, .65); x.fill(); },
  fleur(x) { for (let k = 0; k < 6; k++) { x.beginPath(); x.arc(Math.cos(k * 1.047) * .48, Math.sin(k * 1.047) * .48, .28, 0, 7); x.fill(); } x.clearDot(0, 0, .22); },
  etoile(x) { x.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? .38 : .88, a = k * .6283 - 1.571; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.fill(); },
  lune(x) { x.beginPath(); x.arc(0, 0, .75, .7, 5.1); x.arc(.32, -.22, .62, 4.9, 1.05, true); x.fill(); },
  goutte(x) { x.beginPath(); x.moveTo(0, -.85); x.quadraticCurveTo(.95, .3, .35, .7); x.quadraticCurveTo(0, .9, -.35, .7); x.quadraticCurveTo(-.95, .3, 0, -.85); x.fill(); },
  pelote(x) { x.beginPath(); x.arc(0, 0, .7, 0, 7); x.stroke(); for (const a of [-.35, 0, .35]) { x.beginPath(); x.ellipse(a * .5, a * .5, .68, .25, .8, 0, 7); x.stroke(); } x.beginPath(); x.moveTo(.3, .65); x.quadraticCurveTo(.6, .9, .95, .7); x.stroke(); },
  lunettes(x) { for (const a of [-.45, .45]) { x.beginPath(); x.arc(a, .05, .35, 0, 7); x.stroke(); } x.beginPath(); x.moveTo(-.12, 0); x.lineTo(.12, 0); x.moveTo(-.8, 0); x.lineTo(-.9, -.35); x.moveTo(.8, 0); x.lineTo(.9, -.35); x.stroke(); },
  haltere(x) { x.fillRect(-.6, -.1, 1.2, .2); for (const s of [-1, 1]) { x.fillRect(s * .5 - .12, -.55, .24, 1.1); x.fillRect(s * .78 - .1, -.35, .2, .7); } },
  note(x) { x.beginPath(); x.ellipse(-.4, .5, .28, .2, -.3, 0, 7); x.ellipse(.42, .35, .28, .2, -.3, 0, 7); x.fill(); x.beginPath(); x.moveTo(-.16, .45); x.lineTo(-.16, -.5); x.lineTo(.66, -.68); x.lineTo(.66, .3); x.stroke(); },
  piece(x) { x.beginPath(); x.arc(0, 0, .72, 0, 7); x.stroke(); x.save(); x.scale(.55, .55); ENS_DESSIN.patte(x); x.restore(); },
  souris(x) { x.beginPath(); x.ellipse(0, .15, .45, .62, 0, 0, 7); x.stroke(); x.beginPath(); x.moveTo(0, -.45); x.lineTo(0, 0); x.moveTo(0, -.45); x.quadraticCurveTo(.1, -.9, .6, -.8); x.stroke(); },
};
const ensCv = document.createElement('canvas'); ensCv.width = ensCv.height = 2048;
const ensTex = new THREE.CanvasTexture(ensCv); ensTex.anisotropy = 8;
function ensPolice(e, px) { return e[7] === 'g' ? `italic 700 ${px * .92}px Georgia, serif` : `${px}px Bangers, Impact, sans-serif`; }
function ensBadge(x, e, cx, cy, r) { // une tête de chat : un rond et deux oreilles, avec le dessin du métier dedans
  x.fillStyle = e[5]; x.strokeStyle = ENS_ENCRE; x.lineWidth = 5; x.lineJoin = 'round';
  for (const s of [-1, 1]) { x.beginPath(); x.moveTo(cx + s * r * .97, cy - r * .1); x.lineTo(cx + s * r * .86, cy - r * 1.32); x.lineTo(cx + s * r * .16, cy - r * .9); x.fill(); x.stroke(); }
  x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke(); x.fill();
  x.save(); x.translate(cx, cy + r * .04); x.scale(r * .68, r * .68); x.fillStyle = x.strokeStyle = ENS_ENCRE; x.lineWidth = .17; x.lineCap = 'round';
  x.clearDot = (a, b, q) => { x.fillStyle = e[5]; x.beginPath(); x.arc(a, b, q, 0, 7); x.fill(); x.fillStyle = ENS_ENCRE; };
  ENS_DESSIN[e[2]](x); x.restore();
}
function ensTexte(x, txt, police, px, large, cx, cy, coul) { // rétrécit le texte jusqu'à ce qu'il tienne
  x.font = police(px); const w = x.measureText(txt).width; if (w > large) x.font = police(px * large / w);
  x.fillStyle = coul; x.fillText(txt, cx, cy);
}
function ensDessine() {
  const x = ensCv.getContext('2d'); x.fillStyle = ENS_ENCRE; x.fillRect(0, 0, 2048, 2048); x.textAlign = 'center'; x.textBaseline = 'middle';
  let h = 0;
  ENSEIGNES.forEach((e, i) => {
    const [, metier, , fond, coul, badge, court] = e, X = (i % 4) * 512, Y0 = Math.floor(i / 4) * 128, pol = px => ensPolice(e, px);
    x.fillStyle = fond; x.fillRect(X + 7, Y0 + 7, 498, 114); x.strokeStyle = badge; x.lineWidth = 3; x.strokeRect(X + 14, Y0 + 14, 484, 100);
    ensBadge(x, e, X + 66, Y0 + 70, 37);
    const acc = /[ÀÉÈÊÔÂ]/.test(e[0]) && e[7] !== 'g'; ensTexte(x, e[0], pol, acc ? 55 : 66, 368, X + 304, Y0 + (acc ? 59 : 54), coul); // (les accents ne débordent pas)
    ensTexte(x, metier, px => `800 ${px}px Rubik, Arial, sans-serif`, 21, 350, X + 304, Y0 + 98, coul);
    if (!court) return;
    const A = (h % 16) * 128, C = 1152 + Math.floor(h / 16) * 448; h++;
    x.fillStyle = fond; x.fillRect(A + 7, C + 7, 114, 434); x.strokeStyle = badge; x.lineWidth = 3; x.strokeRect(A + 14, C + 14, 100, 420);
    ensBadge(x, e, A + 64, C + 68, 34);
    const n = court.length, pas = Math.min(62, 318 / n); // les lettres l'une sous l'autre
    x.fillStyle = coul; const fp = Math.min(66, pas * 1.12); for (let k = 0; k < n; k++) { const acc = /[ÉÔÂ]/.test(court[k]); x.font = pol(acc ? fp * .8 : fp); x.fillText(court[k] === '-' ? '·' : court[k], A + 64, C + 112 + 160 + (k - (n - 1) / 2) * pas + (acc ? fp * .12 : 3)); }
  });
  ensTex.needsUpdate = true;
}
ensDessine();
Promise.all([document.fonts.load('66px Bangers', 'ÉŒ'), document.fonts.load('800 21px Rubik', 'É')]).then(ensDessine).catch(() => {}); // redessiné quand les polices de la page sont là
