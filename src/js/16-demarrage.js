// ---------- boot (keeps the run across page updates) ----------
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ p: p.toArray(), v: v.toArray(), yaw, pitch, got: rings.map(r => r.got ? 1 : 0), runT, started, mode }));
function start(d) {
  if (d && Array.isArray(d.p)) {
    p.fromArray(d.p); v.fromArray(d.v || [0, 0, 0]); yaw = d.yaw ?? yaw; pitch = d.pitch ?? pitch;
    runT = d.runT || 0; started = !!d.started;
    (d.got || []).forEach((g, i) => { if (g && rings[i]) { rings[i].got = true; rings[i].m.visible = false; got++; } });
    showMenu(d.mode === 'menu' ? 'menu' : (got === RINGS && !roam ? 'end' : 'pause'));
  } else showMenu('menu');
  applyLang();
  if (!$('gate').hidden) $('menu').hidden = true; // l'écran d'entrée passe d'abord
  charger().catch(e => console.error(e)).then(() => { // (même si une étape échoue, on entre dans le jeu)
    last = performance.now(); requestAnimationFrame(frame);
    $('loading').classList.add('fini'); setTimeout(() => { $('loading').hidden = true; }, 500);
  });
}
// ---------- chargement : tout ce que la carte graphique doit préparer (shaders, textures, formes, ombres) l'est ici,
// par petits paquets pour que la barre avance ; sinon le jeu se figerait la première fois que chaque chose apparaît
async function charger() {
  const pause = () => new Promise(r => { requestAnimationFrame(() => setTimeout(r)); setTimeout(r, 150); }); // (150 ms : si l'onglet est caché)
  const etape = (k, n) => { document.querySelector('#loading .fil').style.setProperty('--k', k); $('ldTxt').textContent = tr().ld[n]; return pause(); };
  const rendu = () => { renderer.setRenderTarget(rt); renderer.render(scene, camera); };
  // 0. le chat d'abord : on n'entre jamais dans le jeu sans lui
  await etape(.03, 1); await chatPret; chatShow(); await etape(.05, 0);
  updateAccueil(0); updateCity(0); updateShadows(); scene.updateMatrixWorld(true); camera.updateMatrixWorld(true);
  // 1. les objets, paquet par paquet, y compris ceux encore cachés (fil, éclairs, onde de choc…)
  const objs = scene.children.filter(o => !o.isLight), vus = [];
  const prepare = async (L, k0, k1, n) => {
    for (const o of objs) o.visible = false;
    const N = 14;
    for (let i = 0; i < N; i++) {
      const lot = L.slice(Math.floor(i * L.length / N), Math.floor((i + 1) * L.length / N)), cul = [];
      for (const o of lot) o.traverse(m => { m.visible = true; if (m.frustumCulled) { m.frustumCulled = false; cul.push(m); } });
      try { rendu(); } catch (e) { console.warn(e); }
      for (const m of cul) m.frustumCulled = true;
      for (const o of lot) o.visible = false;
      await etape(k0 + (k1 - k0) * (i + 1) / N, n);
    }
  };
  scene.traverse(m => vus.push([m, m.visible]));
  try { await prepare(objs, .05, .7, 0); } finally { for (const [m, on] of vus) m.visible = on; }
  await etape(.8, 2);
  // 2. les ombres de toute la ville, et l'image finale
  updateShadows(); updateShadows(); dl.shadow.needsUpdate = dlLoin.shadow.needsUpdate = true; rendu(); renderer.setRenderTarget(null); renderer.render(postScene, postCam);
  await etape(.92, 2); rendu(); await etape(1, 3); await new Promise(r => setTimeout(r, 180));
}
hot?.ready ? hot.ready(start) : start(hot?.data ?? {});
}
}
