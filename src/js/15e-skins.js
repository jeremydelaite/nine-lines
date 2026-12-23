// ---------- skins : les robes du chat, débloquées par des succès (15d) ----------
// Le pelage est recoloré dans le rendu (ROBE et ROBE_F, dans 04b) : a = rayures, b = fond, c = parties claires, œil.
// motif : 0 rayé, 1 siamois (masque, oreilles, pattes et queue sombres), 2 calico (taches). Sans « s », la robe est offerte ;
// « tout » : il faut tous les succès, et la robe reste secrète (silhouette, sans nom) jusque-là.
const SKINS = [
  { id: 'tigre', a: '#2a1d14', b: '#857362', c: '#fff0dc', oeil: '#5fae4e' },
  { id: 'roux', s: 'pigeons', a: '#a8420f', b: '#e8893a', c: '#fff0d8', oeil: '#7ec04a' },
  { id: 'blanc', s: 'toilette', a: '#aeaac6', b: '#d6d2e4', c: '#f2f0f8', oeil: '#4aa8f0' },
  { id: 'gris', s: 'sieste', a: '#435066', b: '#5b6a82', c: '#7b8aa2', oeil: '#f0a030' },
  { id: 'noir', s: 'tour', a: '#15121c', b: '#1f1b28', c: '#2c2736', oeil: '#ffd23f' },
  { id: 'smoking', s: 'photo', a: '#15121c', b: '#1f1b28', c: '#ffffff', oeil: '#8ed04a' },
  { id: 'siamois', s: 'metro', motif: 1, a: '#4a3026', b: '#cdb795', c: '#e2d0b2', oeil: '#3f9cf5' },
  { id: 'calico', s: 'bus', motif: 2, a: '#2b2430', b: '#e8893a', c: '#fff6ea', oeil: '#7ec04a' },
  { id: 'rose', s: 'roue', a: '#e0488c', b: '#ff9cc6', c: '#d8f4ff', oeil: '#4fc8ff' },
  { id: 'or', tout: true, a: '#a86a08', b: '#f5bd2c', c: '#fff0a8', oeil: '#5ff6ff' },
];
const SKIN_TXT = {
  fr: { title: 'Skins', neuf: 'Nouveau skin', mis: 'Porté', secret: 'Skin secret', tout: 'Débloquer tous les succès', it: { tigre: 'Tigré', roux: 'Roux', blanc: 'Flocon', gris: 'Chartreux', noir: 'Minuit', smoking: 'Smoking', siamois: 'Siamois', calico: 'Calico', rose: 'Barbe à papa', or: 'Chat d\'or' } },
  en: { title: 'Skins', neuf: 'New skin', mis: 'Equipped', secret: 'Secret skin', tout: 'Unlock every achievement', it: { tigre: 'Tabby', roux: 'Ginger', blanc: 'Snowflake', gris: 'Blue', noir: 'Midnight', smoking: 'Tuxedo', siamois: 'Siamese', calico: 'Calico', rose: 'Cotton candy', or: 'Golden cat' } },
};
const skinTxt = () => SKIN_TXT[settings.lang] || SKIN_TXT.fr;
const skinOuvert = k => k.tout ? succ.ok.size >= SUCC_L.length : !k.s || succ.ok.has(k.s);
function skinMettre(id) {
  const k = SKINS.find(k => k.id === id && skinOuvert(k)) || SKINS[0];
  settings.skin = k.id; ROBE.motif.value = k === SKINS[0] ? -1 : k.motif || 0;
  for (const c of ['a', 'b', 'c', 'oeil']) ROBE[c].value.set(k[c]);
}
// page Skins : la caméra passe devant le chat, cadré en entier à droite du panneau, et tourne doucement autour de lui.
// En pause, on le montre là où il est, du côté le plus dégagé ; la vue d'avant revient en quittant la page.
const VITR = { on: false, t: 0, a: 0, bat: 0, d: 3.7, avant: null, m: new V3(), c: new V3() };
const vitrLibre = a => { const c = VITR.c, L = nearB(p, 12); for (let k = .3; k <= 1.05; k += .15) { c.set(p.x + Math.sin(a) * VITR.d * k, p.y + .1 + .5 * k, p.z + Math.cos(a) * VITR.d * k); if (insideAny(c, L, .35)) return false; } return true; };
function skinVitrine(dt) {
  const on = menuSub === 'skins' && mode !== 'play';
  if (on !== VITR.on) {
    VITR.on = on; $('menu').classList.toggle('skin', on);
    if (!on) { if (VITR.avant && mode !== 'menu') { camera.position.copy(VITR.avant.p); camera.quaternion.copy(VITR.avant.q); camera.fov = VITR.avant.fov; camera.updateProjectionMatrix(); } VITR.avant = null; return; }
    VITR.avant = { p: camera.position.clone(), q: camera.quaternion.clone(), fov: camera.fov }; VITR.t = 0;
    const f = VITR.m.set(0, 0, 1).applyQuaternion(hero.getWorldQuaternion(new THREE.Quaternion())), a0 = mode === 'menu' ? Math.atan2(ACCU.face.x, ACCU.face.z) : Math.atan2(f.x, f.z);
    let e = [.7, -.7, 1.3, -1.3, 0, 2, -2, 2.7, -2.7].find(x => vitrLibre(a0 + x)); if (e === undefined) e = .7;
    VITR.a = a0 + e; VITR.bat = .1; for (const b of [.25, .45, .7, .95]) if (vitrLibre(VITR.a + b) && vitrLibre(VITR.a - b)) VITR.bat = b; else break;
  }
  if (!on) return;
  VITR.t += dt; const large = innerWidth > innerHeight * 1.15, a = VITR.a + VITR.bat * Math.sin(VITR.t * .45), d = large ? VITR.d : VITR.d * 1.5, m = VITR.m.copy(p); m.y += .05;
  if (camera.fov !== 45) { camera.fov = 45; camera.updateProjectionMatrix(); }
  camera.position.set(m.x + Math.sin(a) * d, m.y + .55, m.z + Math.cos(a) * d); camera.up.set(0, 1, 0); camera.lookAt(m);
  // le chat glisse à droite du panneau (même décalage que dans style.css), ou au-dessus sur un écran étroit
  const h = Math.tan(camera.fov * Math.PI / 360), px = Math.min(innerWidth * .24, 380) * 1.1;
  if (large) camera.rotateY(Math.atan(px / (innerWidth / 2) * h * innerWidth / innerHeight)); else camera.rotateX(-Math.atan(.5 * h));
  camera.updateMatrixWorld(true);
}
function skinTete(k) { // petite tête dessinée, aux couleurs de la robe
  const E = '#140a26', si = k.motif === 1, ca = k.motif === 2, o = si ? k.a : ca ? k.a : k.b, id = 'sk' + k.id;
  return `<svg viewBox="0 0 64 56" aria-hidden="true"><clipPath id="${id}"><ellipse cx="32" cy="32" rx="25" ry="20"/></clipPath>` +
    `<g stroke="${E}" stroke-width="3" stroke-linejoin="round"><path d="M9 26 10 4 27 14Z" fill="${o}"/><path d="M55 26 54 4 37 14Z" fill="${ca ? k.b : o}"/><ellipse cx="32" cy="32" rx="25" ry="20" fill="${ca ? k.c : k.b}"/></g>` +
    `<g clip-path="url(#${id})">` + (ca ? `<circle cx="13" cy="21" r="13" fill="${k.a}"/><circle cx="52" cy="22" r="13" fill="${k.b}"/>` : si ? `<ellipse cx="32" cy="36" rx="15" ry="14" fill="${k.a}"/>` :
      `<path d="M32 10v10M25 11l1 8M39 11l-1 8M5 30l9 1M5 37l9-1M59 30l-9 1M59 37l-9-1" stroke="${k.a}" stroke-width="3" stroke-linecap="round"/><ellipse cx="32" cy="45" rx="15" ry="10" fill="${k.c}"/>`) + '</g>' +
    `<g stroke="${E}" stroke-width="2"><ellipse cx="22" cy="31" rx="5" ry="6" fill="${k.oeil}"/><ellipse cx="42" cy="31" rx="5" ry="6" fill="${k.oeil}"/></g><path d="M22 27v8M42 27v8" stroke="${E}" stroke-width="3" stroke-linecap="round"/>` +
    `<path d="M29 39h6l-3 3.500Z" fill="#f28a9a"/><path d="M32 42q-3 5-7 2M32 42q3 5 7 2" fill="none" stroke="${si ? '#1c100c' : E}" stroke-width="2" stroke-linecap="round"/></svg>`;
}
const skinSecret = '<svg viewBox="0 0 64 56" aria-hidden="true"><path d="M9 28 10 4 26 13Q32 12 38 13L54 4 55 28Q60 52 32 52T9 28Z" fill="#4a4060" stroke="#140a26" stroke-width="3" stroke-linejoin="round"/><text x="32" y="43" text-anchor="middle" font-family="Bangers,Impact,sans-serif" font-size="30" fill="#efe9f7">?</text></svg>';
function skinMenu() {
  const L = skinTxt(), S = str(), box = $('pSkins');
  box.innerHTML = `<h2>${sesc(L.title)} <span>${SKINS.filter(skinOuvert).length} / ${SKINS.length}</span></h2><div class="skins">` + SKINS.map(k => {
    const ok = skinOuvert(k), mis = settings.skin === k.id, cache = k.tout && !ok, n = k.tout ? SUCC_L.length : SUCC_N[k.s], q = k.tout ? ['', L.tout] : k.s && S.it[k.s], fait = k.tout ? succ.ok.size : succ.max[k.s] || 0;
    return `<button type="button" data-skin="${k.id}" aria-pressed="${mis}"${ok ? '' : ' aria-disabled="true"'}>${cache ? skinSecret : skinTete(k)}<b>${sesc(cache ? L.secret : L.it[k.id])}</b>` +
      (ok ? `<small>${mis ? sesc(L.mis) : '&nbsp;'}</small>` /* ligne toujours réservée : la case ne grandit pas quand on la choisit */ : `<small>${cache ? '' : '🔒 '}${sesc(q[1])}${n ? ` (${Math.min(n, fait)} / ${n}${q[2] || ''})` : ''}</small>`) + '</button>';
  }).join('') + '</div>';
  for (const b of box.querySelectorAll('[data-skin]')) b.addEventListener('click', () => {
    const k = SKINS.find(k => k.id === b.dataset.skin); if (!skinOuvert(k)) return;
    skinMettre(k.id); saveSettings(); const y = box.scrollTop; skinMenu(); box.scrollTop = y; box.querySelector(`[data-skin="${k.id}"]`).focus({ preventScroll: true });
  });
}
skinMettre(settings.skin);
