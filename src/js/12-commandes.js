// ---------- input ----------
addEventListener('keydown', e => {
  if (mode === 'play' && (e.code === 'Space' || e.code.startsWith('Arrow'))) e.preventDefault(); // au menu, les flèches règlent le curseur
  if (keys[e.code]) return; keys[e.code] = true;
  if (mode !== 'play') return;
  if (e.code === 'Space') jumpPress();
  if (e.code === 'KeyE') doZip();
  // C en l'air est gardé en mémoire : la glissade part dès qu'on touche le sol (enchaîner glissade, saut, glissade…)
  if (e.code === 'KeyC' && mode === 'play') { if (grounded) { if (sliding || Math.hypot(v.x, v.z) >= 8 || !edgeHang()) slide(); if (sliding) tutoOk('glissade'); } else slideBufT = T; }
  if (e.code === 'KeyF') vrille();
  // Shift pendant une glissade : on se relève et on repart en sprint (sortie sans sauter)
  if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !e.repeat && mode === 'play' && sliding) {
    sliding = false; sprintT = T; sfx.step(true); popAtHero('GO!', 'cy');
  }
  if (e.code === 'KeyR') { resetRun(); toast(tr().newRun); }
  if (e.code === 'KeyP') { document.exitPointerLock?.(); showMenu('pause'); }
});
addEventListener('keyup', e => {
  keys[e.code] = false;
});
addEventListener('blur', () => { chJ = null; for (const k in keys) keys[k] = false; webHeld = false; webOff(false); });
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('mousedown', e => {
  if (mode !== 'play') return;
  if (!document.pointerLockElement && hadLock) lock();
  if (e.button === 0) { webHeld = true; webOn(); }
  if (e.button === 2) doZip();
});
addEventListener('mouseup', e => { if (e.button === 0) { webHeld = false; webOff(true); } });
addEventListener('mousemove', e => {
  if (mode !== 'play') return;
  if (document.pointerLockElement !== canvas && !e.buttons) return;
  const k = .0026 * settings.sens; camSourisT = T;
  yaw -= e.movementX * k; pitch = Math.min(1.38, Math.max(-1.1, pitch + e.movementY * k)); // vers le haut, au-delà de -0,45 : on lève les yeux vers les étages
});

