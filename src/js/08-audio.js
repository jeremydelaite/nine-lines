// ---------- audio ----------
// pas du chat. force : volume général ; haut / bas : seuils de levée et de pose (m) ; serre : des pattes qui se posent à moins de tant de secondes ne font qu'un son (marche et trot, galop)
const PAS = { force: .7, haut: .045, bas: .018, serre: [.1, .2] };
let pasN = 0;
let purrG = null, catSndT = -9, shutT = -9;
let ac = null, noiseBuf = null, windG = null, windF = null, cityG = null, windSrc = null, jourG = null, nuitG = null;
const sb = {};
function b64buf(b) { const s = atob(b), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a.buffer; }
// boucle sans raccord audible : la fin est fondue dans le début (le mp3 ajoute un petit silence au bord)
function loopify(buf, xf = .6) {
  const sr = buf.sampleRate, X = Math.floor(sr * xf), pad = Math.floor(sr * .06), L = buf.length - 2 * pad - X;
  const out = ac.createBuffer(1, L, sr), d = buf.getChannelData(0), o = out.getChannelData(0);
  for (let i = 0; i < L; i++) o[i] = d[pad + i];
  for (let i = 0; i < X; i++) { const k = i / X; o[i] = d[pad + i] * Math.sqrt(k) + d[pad + L + i] * Math.sqrt(1 - k); }
  return out;
}
function decode(ab) { return new Promise((ok, ko) => { const r = ac.decodeAudioData(ab, ok, ko); if (r && r.then) r.then(ok, ko); }); }
async function loadSounds() {
  for (const k in SND) { try { sb[k] = await decode(b64buf(SND[k])); } catch (e) {} }
  for (const [k, dest] of [['wind', windF], ['city', cityG], ['jour', jourG], ['nuit', nuitG], ['purr', purrG]]) {
    if (!sb[k]) continue;
    const src = ac.createBufferSource(); src.buffer = loopify(sb[k]); src.loop = true; src.connect(dest); src.start();
    if (k === 'wind') windSrc = src;
  }
}
// joue un bruitage enregistré ; renvoie false s'il n'est pas (encore) chargé, pour se rabattre sur le synthé
function play(name, vol = 1, rate = 1, at = 0) {
  if (!ac || !sb[name]) return false;
  const t = ac.currentTime + at, s = ac.createBufferSource(), g = ac.createGain();
  s.buffer = sb[name]; s.playbackRate.value = rate; g.gain.value = vol;
  s.connect(g).connect(sfxOut); s.start(t); return true;
}
const vary = (a = .08) => 1 + (Math.random() * 2 - 1) * a;
function audioInit() {
  if (ac) { ac.resume?.(); return; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    sfxOut = ac.createGain(); sfxOut.gain.value = settings.sfx; sfxOut.connect(ac.destination); // volume des effets sonores
    windF = ac.createBiquadFilter(); windF.type = 'lowpass'; windF.frequency.value = 800; windF.Q.value = .3;
    windG = ac.createGain(); windG.gain.value = 0; windF.connect(windG).connect(sfxOut);
    cityG = ac.createGain(); cityG.gain.value = 0; cityG.connect(sfxOut);
    // ambiances du cycle : oiseaux le jour, grillons la nuit
    jourG = ac.createGain(); jourG.gain.value = 0; jourG.connect(sfxOut);
    nuitG = ac.createGain(); nuitG.gain.value = 0; nuitG.connect(sfxOut);
    purrG = ac.createGain(); purrG.gain.value = 0; purrG.connect(sfxOut); // ronronnement : monte quand le chat se repose
    loadSounds();
    startMusic();
  } catch (e) { ac = null; }
}
function nz(dur, f0, f1, type, vol, at = 0) {
  if (!ac) return; const t = ac.currentTime + at;
  const s = ac.createBufferSource(); s.buffer = noiseBuf;
  const f = ac.createBiquadFilter(); f.type = type; f.Q.value = 1.2; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  s.connect(f).connect(g).connect(sfxOut); s.start(t, Math.random()); s.stop(t + dur + .05);
}
function tn(f0, dur, vol, type = 'sine', at = 0, f1 = f0) {
  if (!ac) return; const t = ac.currentTime + at;
  const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ac.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  o.connect(g).connect(sfxOut); o.start(t); o.stop(t + dur + .05);
}
const sfx = {
  web() { play('web', .9, vary(.1) * 1.15) || (nz(.16, 5500, 1400, 'bandpass', .55), tn(1100, .12, .12, 'triangle', 0, 320)); },
  release() { play('release', .55, vary()) || nz(.4, 350, 1800, 'bandpass', .4); },
  zip() { play('zip', .75, vary(.05)) || (nz(.5, 1400, 6000, 'bandpass', .4), tn(380, .45, .08, 'sawtooth', 0, 1300)); },
  jump() { (play('jump', .6, vary()) && play('step1', .35, 1.1)) || nz(.18, 700, 2200, 'bandpass', .25); },
  flip() { play('flip', .55, vary(.06)) || tn(520, .25, .1, 'triangle', 0, 1040); },
  spin() { play('spin', .7, vary(.08) * .9) || (nz(.3, 600, 3000, 'bandpass', .35), tn(300, .3, .08, 'triangle', 0, 900)); },
  slide() { play('slide', .7, vary(.05)) || nz(.7, 900, 250, 'lowpass', .45); },
  step(sprint) { this.pas(pasSurface(), sprint ? 1.1 : .9); },
  pas(surf, vol) { if (!surf) return; pasN = (pasN + 1) % 6; play('pas-' + surf + '-' + (pasN + 1), vol * PAS.force); }, // (six prises qui se suivent, jamais deux fois la même)
  land(hard) {
    if (hard) { (play('landHeavy', .8, vary(.05)) && play('land', .6)) || (tn(110, .22, .45, 'sine', 0, 40), nz(.12, 600, 200, 'lowpass', .3)); }
    else play('land', .4, vary());
  },
  ring() { play('ring', .55, vary(.03)) || (tn(880, .25, .18), tn(1320, .35, .18, 'sine', .07), tn(1760, .5, .14, 'sine', .14)); },
  // --- le chat ---
  meow(vol = .5) { // jamais deux miaulements collés
    if (!ac || ac.currentTime - catSndT < 1.2) return; catSndT = ac.currentTime;
    play('meow' + (1 + Math.floor(Math.random() * 3)), vol, vary(.1));
  },
  hiss() { if (!ac || ac.currentTime - catSndT < .8) return; catSndT = ac.currentTime; play('hiss', .45, vary(.08)); },
  pof() { play('pof', .8, vary(.15)); },
  purr(k) { if (purrG) purrG.gain.setTargetAtTime(k * .55, ac.currentTime, .4); },
  shutter(d) { if (!ac || ac.currentTime - shutT < .25 || d > 45) return; shutT = ac.currentTime; play('shutter', .5 * (1 - d / 50), vary(.06)); },
  bark(d) { if (!ac || d > 60) return; play(Math.random() < .5 ? 'bark1' : 'bark2', .6 * (1 - d / 65), vary(.12)); },
  win() { play('win', .7) || [523, 659, 784, 1047].forEach((f, i) => tn(f, .5, .16, 'triangle', i * .12)); }
};

