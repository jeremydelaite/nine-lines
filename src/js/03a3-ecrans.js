// ===== Miaou Square : les grands écrans =====
// Des publicités à image fixe, dessinées une fois sur un canevas ; le chat est celui du jeu, détouré (03a2). Places des écrans : ECRANS (03-ville).
const PUB_BANG = px => `${px}px Bangers, Impact, sans-serif`, PUB_RUB = px => `800 ${px}px Rubik, Arial, sans-serif`, PUB_GEO = px => `italic 700 ${px}px Georgia, serif`;
const PUB_IMG = {};
function pubFond(x, w, h, a, b) { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, w, h); }
function pubRayons(x, w, h, cx, cy, coul, n = 14) { x.fillStyle = coul; for (let k = 0; k < n; k++) { const a = k / n * 6.283, R = w + h; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); x.lineTo(cx + Math.cos(a + 3.1416 / n) * R, cy + Math.sin(a + 3.1416 / n) * R); x.fill(); } }
function pubTrame(x, w, h, coul, y0 = .5) { x.fillStyle = coul; for (let j = 0; j * 22 < h; j++) for (let i = 0; i * 22 < w + 11; i++) { const r = 10 * Math.max(0, (j * 22 / h - y0) / (1 - y0)); if (r > .5) { x.beginPath(); x.arc(i * 22 + j % 2 * 11, j * 22, r, 0, 7); x.fill(); } } }
function pubMot(x, txt, police, px, cx, cy, large, coul, bord = '#140a26', ep = .16, tour = 0) {
  x.save(); x.translate(cx, cy); x.rotate(tour); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.font = police(px); const l = x.measureText(txt).width; if (l > large) { px *= large / l; x.font = police(px); }
  if (bord) { x.strokeStyle = bord; x.lineWidth = px * ep; x.strokeText(txt, px * .03, px * .05); } x.fillStyle = coul; x.fillText(txt, 0, 0); x.restore();
}
function pubChat(x, nom, cx, bas, haut, miroir = false, tour = 0) { // le chat, posé : bas = pattes, haut = sa hauteur
  const im = PUB_IMG[nom]; if (!im) return; const l = im.width / im.height * haut;
  x.save(); x.translate(cx, bas - haut / 2); x.rotate(tour); if (miroir) x.scale(-1, 1); x.drawImage(im, -l / 2, -haut / 2, l, haut); x.restore();
}
const pubRond = (x, cx, cy, r, c, bord) => { x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fillStyle = c; x.fill(); if (bord) { x.lineWidth = bord; x.strokeStyle = '#140a26'; x.stroke(); } };
const PUBS = {
  // --- couchées (1024 × 512)
  square: [1024, 512, (x, w, h) => {
    pubFond(x, w, h, '#2a1266', '#e0246e'); pubRayons(x, w, h, w / 2, h * .62, 'rgba(255,210,63,.16)', 18);
    for (let k = 0; k < 34; k++) { const t = k / 34 * 2 * (w + h - 80), X = t < w - 40 ? t : t < w + h - 80 ? w - 40 : t < 2 * w + h - 120 ? 2 * w + h - 120 - t : 0, Y = t < w - 40 ? 0 : t < w + h - 80 ? t - w + 40 : t < 2 * w + h - 120 ? h - 40 : 2 * (w + h - 80) - t; pubRond(x, X + 20, Y + 20, 10, k % 2 ? '#fff2a8' : '#ff8ac0', 3); }
    pubMot(x, 'MIAOU', PUB_BANG, 230, w * .5, h * .33, 900, '#ffd23f'); pubMot(x, 'SQUARE', PUB_BANG, 175, w * .5, h * .69, 900, '#5ff6ff');
    pubMot(x, 'LE CARREFOUR QUI NE DORT QUE 18 H PAR JOUR', PUB_RUB, 30, w * .5, h * .88, 860, '#fff', null);
  }],
  soda: [1024, 512, (x, w, h) => {
    pubFond(x, w, h, '#0c5fc0', '#35d6e6'); pubRayons(x, w, h, w * .76, h * .5, 'rgba(255,255,255,.13)');
    for (let k = 0; k < 40; k++) { const a = vhash(k, 1, 31), b = vhash(k, 2, 32), r = 6 + 20 * vhash(k, 3, 33); x.beginPath(); x.arc(a * w, b * h, r, 0, 7); x.strokeStyle = 'rgba(255,255,255,.6)'; x.lineWidth = 3; x.stroke(); }
    x.save(); x.translate(w * .78, h * .5); x.rotate(.16); x.lineWidth = 9; x.strokeStyle = '#140a26'; x.fillStyle = '#ff4f8b'; x.beginPath(); x.roundRect(-92, -190, 184, 380, 34); x.fill(); x.stroke(); // la canette
    x.fillStyle = '#c9c3e6'; x.fillRect(-72, -207, 144, 24); x.strokeRect(-72, -207, 144, 24); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(-88, 40); x.quadraticCurveTo(0, -40, 88, 20); x.lineTo(88, 90); x.quadraticCurveTo(0, 30, -88, 110); x.fill();
    x.fillStyle = '#ffd23f'; x.save(); x.translate(0, -85); x.scale(62, 62); x.clearDot = () => {}; ENS_DESSIN.patte(x); x.restore(); pubMot(x, 'BULLE', PUB_BANG, 66, 0, 55, 170, '#ff4f8b', null, 0, -.12); x.restore();
    pubMot(x, 'SODA BULLE', PUB_BANG, 165, w * .33, h * .36, 610, '#ffd23f'); pubMot(x, 'ÇA PÉTILLE JUSQU’AUX MOUSTACHES', PUB_RUB, 40, w * .33, h * .62, 590, '#fff');
  }],
  burger: [1024, 512, (x, w, h) => {
    pubFond(x, w, h, '#ffb52e', '#e0333d'); pubRayons(x, w, h, w * .3, h * .55, 'rgba(255,240,180,.25)');
    x.lineWidth = 9; x.strokeStyle = '#140a26'; const bx = w * .29, c = (y, ha, l, co, r) => { x.fillStyle = co; x.beginPath(); x.roundRect(bx - l / 2, y, l, ha, r); x.fill(); x.stroke(); }; // le burger, étage par étage
    c(378, 66, 380, '#e8a24a', [12, 12, 46, 46]); c(334, 50, 410, '#6b3a24', 24); c(312, 28, 420, '#ffd23f', 8); c(272, 46, 410, '#6b3a24', 24); c(246, 32, 430, '#7ed04a', 16); c(224, 26, 400, '#e0333d', 12);
    x.fillStyle = '#f0ae55'; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(bx + s * 175, 160); x.lineTo(bx + s * 150, 48); x.lineTo(bx + s * 52, 98); x.fill(); x.stroke(); } x.beginPath(); x.moveTo(bx - 200, 230); x.bezierCurveTo(bx - 200, 60, bx + 200, 60, bx + 200, 230); x.closePath(); x.fill(); x.stroke();
    x.fillStyle = '#fff2cf'; for (let k = 0; k < 13; k++) { x.beginPath(); x.ellipse(bx - 130 + k * 22, 160 + 34 * Math.sin(k * 2.4) + Math.abs(k - 6) * 5, 9, 5, k, 0, 7); x.fill(); }
    pubMot(x, 'CROC’BURGER', PUB_BANG, 150, w * .74, h * .3, 470, '#fff'); pubMot(x, 'LE DOUBLE MATOU', PUB_BANG, 76, w * .74, h * .53, 440, '#ffd23f'); pubMot(x, 'DEUX STEAKS, NEUF VIES', PUB_RUB, 34, w * .74, h * .7, 420, '#fff');
  }],
  metro: [1024, 512, (x, w, h) => {
    pubFond(x, w, h, '#1c1530', '#4a2f9a'); x.lineWidth = 26; x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = '#ff4f8b'; x.beginPath(); x.moveTo(-20, 420); x.lineTo(300, 420); x.lineTo(430, 300); x.lineTo(1050, 300); x.stroke();
    for (const [a, b] of [[120, 420], [365, 360], [620, 300], [900, 300]]) pubRond(x, a, b, 24, '#fff', 9);
    pubRond(x, 150, 170, 105, '#ffd23f', 9); pubMot(x, '9', PUB_BANG, 180, 150, 180, 200, '#1c1530', null);
    pubMot(x, 'NEUF VIES, UNE SEULE LIGNE', PUB_BANG, 100, w * .63, h * .24, 720, '#fff'); pubMot(x, 'MONTEZ. OU MONTEZ DESSUS.', PUB_RUB, 42, w * .63, h * .42, 640, '#ffd23f', null); pubChat(x, 'assis', 780, 498, 235, true);
  }],
  laine: [1024, 512, (x, w, h) => {
    pubFond(x, w, h, '#ffdf6b', '#ff8a3d'); pubTrame(x, w, h, 'rgba(224,51,61,.28)', .35);
    x.strokeStyle = '#d61f62'; x.lineWidth = 12; x.beginPath(); x.moveTo(470, 470); x.bezierCurveTo(640, 380, 700, 520, 1040, 430); x.stroke(); pubRond(x, 430, 415, 74, '#ff4f8b', 9); x.lineWidth = 6; x.strokeStyle = '#a3215f'; for (const k of [-.5, 0, .5]) { x.beginPath(); x.ellipse(430 + k * 40, 415, 66 - Math.abs(k) * 16, 24, .8, 0, 7); x.stroke(); }
    pubChat(x, 'jeu', 190, 500, 450); pubMot(x, 'PELOTE ET CIE', PUB_BANG, 140, w * .67, h * .27, 610, '#a3215f', '#fff2cf'); pubMot(x, '100 % LAINE, 0 % CHIEN', PUB_RUB, 48, w * .68, h * .52, 580, '#5a1f3d', null);
  }],
  pattes: [1024, 512, (x, w, h) => {
    pubFond(x, w, h, '#0f8f86', '#063f5c'); x.fillStyle = 'rgba(255,255,255,.14)'; for (let k = 0; k < 9; k++) x.fillRect(0, 60 + k * 48, 260 + 300 * vhash(k, 5, 34), 10);
    pubChat(x, 'cours', 300, 470, 290, true); pubMot(x, 'QUATRE PATTES', PUB_BANG, 135, w * .6, h * .19, 760, '#ffd23f'); pubMot(x, '-50 %', PUB_BANG, 175, w * .79, h * .55, 380, '#fff', '#e0333d', .2, -.08); pubMot(x, 'SUR LA DEUXIÈME PAIRE', PUB_RUB, 38, w * .77, h * .82, 420, '#fff', null);
  }],
  // --- en hauteur (640 × 960)
  film: [640, 960, (x, w, h) => {
    pubFond(x, w, h, '#0d0a2e', '#5a1f6e'); pubRond(x, w * .55, h * .4, 215, '#ffe9b0'); x.fillStyle = '#140a26'; for (let k = 0; k < 11; k++) { const H = 130 + 210 * vhash(k, 7, 35); x.fillRect(k * 60 - 6, h * .76 - H + 70, 56, H + 40); x.fillStyle = '#ffd23f'; for (let j = 0; j < 9; j++) if (vhash(k, j, 36) > .6) x.fillRect(k * 60 + 6 + j % 3 * 13, h * .76 - H + 86 + j * 20, 8, 11); x.fillStyle = '#140a26'; }
    x.strokeStyle = '#ff4f8b'; x.lineWidth = 7; x.beginPath(); x.moveTo(w * .1, -10); x.quadraticCurveTo(w * .2, h * .12, w * .35, h * .235); x.stroke(); pubChat(x, 'pend', w * .54, h * .6, 390);
    x.fillStyle = '#140a26'; x.fillRect(0, h * .76, w, h * .24); pubMot(x, 'SUSPENDU À UN FIL', PUB_BANG, 100, w / 2, h * .825, 590, '#ffd23f', null); pubMot(x, 'IL RETOMBE TOUJOURS SUR SES PATTES. OU PRESQUE.', PUB_RUB, 25, w / 2, h * .9, 580, '#fff', null); pubMot(x, 'EN CE MOMENT AU CINÉ-MIAOU', PUB_RUB, 27, w / 2, h * .955, 560, '#ff8ac0', null);
  }],
  parfum: [640, 960, (x, w, h) => {
    pubFond(x, w, h, '#e8b84a', '#3b1230'); x.globalAlpha = .5; pubRond(x, w / 2, h * .62, 300, '#ffdf9a'); x.globalAlpha = 1;
    pubChat(x, 'tete', w * .5, h, 575); pubMot(x, 'Ronron', PUB_GEO, 165, w / 2, h * .13, 560, '#fff', '#3b1230', .06); pubMot(x, 'EAU DE SIESTE', PUB_RUB, 40, w / 2, h * .235, 460, '#3b1230', null); pubMot(x, 'ÇA SENT LE COUSSIN CHAUD', PUB_RUB, 30, w / 2, h * .3, 480, '#fff2cf', '#3b1230');
  }],
  mode: [640, 960, (x, w, h) => {
    pubFond(x, w, h, '#5ff6ff', '#8a4fd6'); x.save(); x.translate(w / 2, h * .55); x.rotate(-.12); x.fillStyle = '#ffd23f'; x.fillRect(-250, -290, 500, 560); x.restore(); pubTrame(x, w, h, 'rgba(255,79,139,.4)', .4);
    pubChat(x, 'rose', w * .5, h * .885, 640); pubMot(x, 'CHAT-BILLE-TOI', PUB_BANG, 125, w / 2, h * .105, 590, '#ff4f8b', '#fff'); pubMot(x, 'NOUVELLE COLLECTION : POIL D’HIVER', PUB_RUB, 30, w / 2, h * .185, 580, '#1c1530', null); pubMot(x, 'SE PORTE AUSSI L’ÉTÉ, HÉLAS', PUB_RUB, 32, w / 2, h * .94, 560, '#fff');
  }],
  hotel: [640, 960, (x, w, h) => {
    pubFond(x, w, h, '#12164a', '#6a5ae0'); for (let k = 0; k < 60; k++) pubRond(x, w * vhash(k, 1, 37), h * .6 * vhash(k, 2, 38), 1.5 + 3 * vhash(k, 3, 39), '#fff'); pubRond(x, w * .76, h * .34, 92, '#ffe9b0'); pubRond(x, w * .7, h * .32, 80, '#1f2463');
    for (const [a, b, r] of [[90, 790, 100], [220, 760, 120], [380, 765, 125], [530, 790, 110], [320, 830, 160], [130, 850, 130], [520, 850, 140]]) pubRond(x, a, b, r, '#f2e6ff'); pubChat(x, 'dort', w / 2, h * .775, 330); x.fillStyle = '#f2e6ff'; x.fillRect(0, h * .87, w, h * .13);
    pubMot(x, 'HÔTEL RONRON', PUB_BANG, 125, w / 2, h * .12, 580, '#ffd23f'); pubMot(x, 'DORMEZ 18 H PAR JOUR,', PUB_RUB, 36, w / 2, h * .2, 560, '#fff', null); pubMot(x, 'ON NE JUGE PAS', PUB_RUB, 36, w / 2, h * .245, 560, '#fff', null); pubMot(x, 'Z z z', PUB_BANG, 90, w * .28, h * .4, 250, '#c9c2ff'); pubMot(x, 'PETIT DÉJEUNER SERVI À 4 H DU MATIN', PUB_RUB, 28, w / 2, h * .935, 570, '#2a2f7a', null);
  }],
  assur: [640, 960, (x, w, h) => {
    pubFond(x, w, h, '#ff8a3d', '#d61f62'); pubRayons(x, w, h, w / 2, h * .56, 'rgba(255,255,255,.12)', 16); pubMot(x, '9', PUB_BANG, 760, w * .5, h * .56, 620, 'rgba(255,210,63,.95)');
    pubChat(x, 'assis', w * .5, h * .845, 480); pubMot(x, 'NEUF VIES', PUB_BANG, 150, w / 2, h * .1, 590, '#fff'); pubMot(x, 'ASSURANCES', PUB_BANG, 90, w / 2, h * .195, 560, '#ffd23f'); pubMot(x, 'TOMBEZ TRANQUILLE', PUB_BANG, 80, w / 2, h * .91, 580, '#fff'); pubMot(x, 'LES HUIT PREMIÈRES CHUTES OFFERTES', PUB_RUB, 27, w / 2, h * .965, 580, '#fff', null);
  }],
  // --- carrées (768 × 768)
  poil: [768, 768, (x, w, h) => {
    pubFond(x, w, h, '#c98bff', '#5b2fb0'); for (let k = 0; k < 46; k++) { const r = 14 + 46 * vhash(k, 4, 41), a = w * vhash(k, 1, 42), b = h * (.55 + .5 * vhash(k, 2, 43)); pubRond(x, a, b, r, 'rgba(255,255,255,.35)'); pubRond(x, a - r * .3, b - r * .3, r * .22, '#fff'); }
    pubChat(x, 'assis', w * .27, h * .97, 540); pubMot(x, 'CHAT-MPOING', PUB_BANG, 150, w / 2, h * .14, 700, '#5ff6ff'); pubMot(x, 'POUR CEUX', PUB_BANG, 84, w * .7, h * .42, 360, '#fff'); pubMot(x, 'QUI SE LÈCHENT', PUB_BANG, 84, w * .7, h * .54, 380, '#fff'); pubMot(x, 'BIEN', PUB_BANG, 150, w * .7, h * .71, 360, '#ffd23f');
  }],
  lune: [768, 768, (x, w, h) => {
    pubFond(x, w, h, '#0b1040', '#2f5fc4'); for (let k = 0; k < 50; k++) pubRond(x, w * vhash(k, 1, 44), h * vhash(k, 2, 45), 1.5 + 3 * vhash(k, 3, 46), '#fff'); pubRond(x, w / 2, h * .76, 220, '#ffd98a', 9); for (const [a, b, r] of [[300, 560, 34], [450, 620, 48], [500, 510, 22]]) pubRond(x, a, b, r, '#e8b45a');
    pubChat(x, 'cours', w / 2, h * .57, 225, true, -.12); pubMot(x, 'CROQ’LUNE', PUB_BANG, 160, w / 2, h * .125, 700, '#ffd23f'); pubMot(x, 'LES CROQUETTES QUI DÉCROCHENT', PUB_RUB, 36, w / 2, h * .905, 700, '#fff'); pubMot(x, 'DES ÉTAGÈRES', PUB_RUB, 36, w / 2, h * .96, 700, '#fff');
  }],
  fm: [768, 768, (x, w, h) => {
    pubFond(x, w, h, '#ff4f8b', '#7a1fa0'); x.lineWidth = 12; for (let k = 1; k < 8; k++) { x.beginPath(); x.arc(w * .5, h * .74, 130 + k * 62, 0, 7); x.strokeStyle = `rgba(95,246,255,${.55 - k * .06})`; x.stroke(); }
    pubChat(x, 'tete', w * .5, h, 440); pubMot(x, 'MIAOU FM', PUB_BANG, 170, w / 2, h * .13, 700, '#fff'); pubMot(x, '99.9  LA RADIO QUI RONRONNE', PUB_RUB, 40, w / 2, h * .275, 690, '#ffd23f');
  }],
};
{
  const mats = {};
  const redessine = () => { for (const k in mats) { const [w, h, d] = PUBS[k], cv = mats[k].t.image, x = cv.getContext('2d'); x.lineJoin = 'round'; x.lineCap = 'round'; d(x, w, h); x.strokeStyle = '#140a26'; x.lineWidth = 6; x.strokeRect(0, 0, w, h); mats[k].t.needsUpdate = true; } };
  const uE = { ...fogU, nuitE: nightU };
  for (const e of ECRANS) if (!mats[e.pub]) {
    const cv = document.createElement('canvas'); [cv.width, cv.height] = PUBS[e.pub]; const t = new THREE.CanvasTexture(cv); t.anisotropy = 8;
    mats[e.pub] = { t, m: new THREE.ShaderMaterial({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -16, uniforms: { ...uE, im: { value: t } },
      vertexShader: 'varying vec2 vUv; varying float vF; varying vec3 vW; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vec4 mv=viewMatrix*w; vF=-mv.z; gl_Position=projectionMatrix*mv; }',
      fragmentShader: `uniform sampler2D im; uniform vec3 fogCol; uniform float fogNear, fogFar, nuitE; varying vec2 vUv; varying float vF; varying vec3 vW;
        ${FOGF}
        void main(){ vec3 c=texture2D(im,vUv).rgb*(.95-.09*nuitE); gl_FragColor=vec4(mix(c,fogMix(c,fogCol,fogNear,fogFar,vF,vW),.7),1.); }` }) };
  }
  // un cadre sombre presque à ras du mur (plus épais, le chat qui grimpe dessus s'y enfoncerait), l'image juste devant
  boxes(ECRANS.map(e => ({ pos: new V3(e.x + e.nx * .01, e.y, e.z + e.nz * .01), size: new V3(e.nx ? .16 : e.w + 1.1, e.h + 1.1, e.nz ? .16 : e.w + 1.1), q: Q0, c: new THREE.Color('#4a3f7a') })), { NOWIN: '' });
  for (const e of ECRANS) { const m = new THREE.Mesh(new THREE.PlaneGeometry(e.w, e.h), mats[e.pub].m); m.position.set(e.x + e.nx * .11, e.y, e.z + e.nz * .11); m.rotation.y = Math.atan2(e.nx, e.nz); m.updateMatrix(); m.matrixAutoUpdate = false; scene.add(m); }
  redessine();
  const im = Object.entries(PUB_CHATS).map(([k, src]) => new Promise(r => { const i = new Image(); i.onload = () => { PUB_IMG[k] = i; r(); }; i.onerror = r; i.src = src; }));
  Promise.all([...im, document.fonts.load('66px Bangers', 'ÉÀ').catch(() => {}), document.fonts.load('800 21px Rubik', 'É').catch(() => {})]).then(redessine);
}
