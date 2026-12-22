// ---------- musique : morceau lo-fi urbain de 68 mesures à 78 bpm (3 min 29) qui reboucle sans coupure ----------
// tout se calcule à partir du numéro de mesure : le morceau est identique à chaque passage, et la dernière
// mesure (ré mineur) ramène naturellement au fa majeur de l'intro
const BPM = 78, SD = 60 / BPM / 4, SWING = SD * .28, BARS = 68;
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
const PROG = {
  A: [[41, [57, 60, 64, 67]], [45, [55, 60, 64, 69]], [38, [53, 57, 60, 64]], [46, [57, 60, 62, 65]]], // Fmaj9 Am7 Dm9 Bbmaj9
  B: [[43, [53, 58, 62, 65]], [36, [52, 58, 62, 64]], [41, [52, 57, 60, 64]], [38, [53, 57, 60, 65]]]  // Gm7 C9 Fmaj7 Dm7
};
// sections : [mesure de départ, progression, instruments]
const FULL = { keys: 1, bass: 1, hats: 1, kick: 1, snare: 1, lead: 1 };
const SECT = [
  [0, 'A', { keys: 1 }],                                  // intro : piano et vinyle
  [4, 'A', { keys: 1, bass: 1, hats: 1, rim: 1 }],         // la ville s'éveille
  [20, 'A', FULL],                                        // en plein vol
  [36, 'B', { keys: 1, lead: .6 }],                       // pause au-dessus des toits
  [44, 'A', FULL],                                        // retour du groove
  [60, 'B', { keys: 1, bass: 1, hats: 1, rim: 1 }],        // descente vers le début
  [66, 'B', { keys: 1, rim: 1 }]                          // les deux dernières mesures s'effacent pour rejoindre l'intro
];
const rr = (a, b, c) => { const x = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return x - Math.floor(x); };
const sectionAt = bar => { let s = SECT[0]; for (const x of SECT) if (bar >= x[0]) s = x; return s; };

let mus = null, sfxOut = null;
// mélange des deux morceaux : le lo-fi au menu d'accueil et à la fin, la musique de jeu pendant la course
const musMix = { lofi: 1, jeu: 0 };
function startMusic() {
  if (!ac || mus) return;
  const out = ac.createGain(); out.gain.value = settings.music * 1.6;
  const tone = ac.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 6000; tone.Q.value = .4;
  tone.connect(out); out.connect(ac.destination);
  // réverbération (salle générée)
  const rv = ac.createConvolver(), L = Math.floor(ac.sampleRate * 2.6), ir = ac.createBuffer(2, L, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < L; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / L, 3); }
  rv.buffer = ir; rv.connect(tone);
  const bus = (wet, dest = tone) => { const g = ac.createGain(); g.connect(dest); if (wet) { const s = ac.createGain(); s.gain.value = wet; g.connect(s); s.connect(rv); } return g; };
  // claviers : léger pleurage de cassette (un seul retard modulé pour tout le bus)
  const wobble = ac.createDelay(.05); wobble.delayTime.value = .012; wobble.connect(tone);
  const lfo = ac.createOscillator(), lfoG = ac.createGain(); lfo.frequency.value = .45; lfoG.gain.value = .0016;
  lfo.connect(lfoG); lfoG.connect(wobble.delayTime); lfo.start();
  const keysB = bus(.5, wobble), bassB = bus(0), drumB = bus(.1), leadB = bus(.6);
  // écho de la mélodie
  const dly = ac.createDelay(1), fb = ac.createGain(), df = ac.createBiquadFilter();
  dly.delayTime.value = SD * 3; fb.gain.value = .35; df.type = 'lowpass'; df.frequency.value = 1800;
  leadB.connect(dly); dly.connect(df); df.connect(fb); fb.connect(dly); df.connect(tone);
  // craquements de vinyle et rumeur lointaine de la ville, en boucle
  const loopNoise = (fill, sec, vol, type, freq) => {
    const b = ac.createBuffer(1, Math.floor(ac.sampleRate * sec), ac.sampleRate), d = b.getChannelData(0); fill(d);
    const F = 3000; for (let i = 0; i < F; i++) { d[i] *= i / F; d[d.length - 1 - i] *= i / F; } // raccord sans clic
    const s = ac.createBufferSource(); s.buffer = b; s.loop = true;
    const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq;
    const g = ac.createGain(); g.gain.value = vol; s.connect(f); f.connect(g); g.connect(tone); s.start();
  };
  loopNoise(d => { for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * .03 + (Math.random() < .0005 ? (Math.random() * 2 - 1) * .7 : 0); }, 5, .3, 'highpass', 600);
  loopNoise(d => { let l = 0; for (let i = 0; i < d.length; i++) { l = (l + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.5; } }, 6, .1, 'bandpass', 320);
  mus = { out, tone, keysB, bassB, drumB, leadB, next: ac.currentTime + .15, step: 0, silentT: 0 };
  setInterval(musTick, 40);
  startGameMusic();
}

function vKeys(m, t, dur, vel) {
  const f = mtof(m), g = ac.createGain(), lp = ac.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.value = 3400;
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vel, t + .01);
  g.gain.exponentialRampToValueAtTime(vel * .45, t + .5); g.gain.exponentialRampToValueAtTime(.0001, t + dur + .8);
  lp.connect(g); g.connect(mus.keysB);
  for (const [mul, type, amp] of [[1, 'sine', 1], [2, 'sine', .2], [1.003, 'triangle', .16]]) {
    const o = ac.createOscillator(), og = ac.createGain(); o.type = type; o.frequency.value = f * mul; og.gain.value = amp;
    o.connect(og); og.connect(lp); o.start(t); o.stop(t + dur + .9);
  }
  const ti = ac.createOscillator(), tg = ac.createGain(); ti.frequency.value = f * 4; // petite attaque « tine » de piano électrique
  tg.gain.setValueAtTime(vel * .1, t); tg.gain.exponentialRampToValueAtTime(.0001, t + .22);
  ti.connect(tg); tg.connect(mus.keysB); ti.start(t); ti.stop(t + .25);
}
function vBass(m, t, dur, vel) {
  const f = mtof(m), o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), lp = ac.createBiquadFilter();
  o.type = 'triangle'; o.frequency.value = f; o2.type = 'sine'; o2.frequency.value = f; lp.type = 'lowpass'; lp.frequency.value = 420;
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vel, t + .02);
  g.gain.exponentialRampToValueAtTime(vel * .6, t + .3); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(mus.bassB);
  o.start(t); o2.start(t); o.stop(t + dur + .05); o2.stop(t + dur + .05);
}
function vKick(t, vel) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(45, t + .12);
  g.gain.setValueAtTime(vel, t); g.gain.exponentialRampToValueAtTime(.0001, t + .38);
  o.connect(g); g.connect(mus.drumB); o.start(t); o.stop(t + .4);
}
function vNoise(t, vel, type, freq, dur, q = 1) {
  const s = ac.createBufferSource(); s.buffer = noiseBuf;
  const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ac.createGain(); g.gain.setValueAtTime(vel, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(mus.drumB); s.start(t, Math.random() * 1.5); s.stop(t + dur + .02);
}
const vSnare = (t, vel) => { vNoise(t, vel, 'bandpass', 1800, .18, .7); vNoise(t, vel * .6, 'lowpass', 400, .08); };
const vRim = (t, vel) => vNoise(t, vel, 'bandpass', 3200, .05, 2);
const vHat = (t, vel) => vNoise(t, vel, 'highpass', 7500, .035);
function vLead(m, t, vel) {
  const f = mtof(m), o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), g2 = ac.createGain();
  o.type = 'triangle'; o.frequency.value = f; o2.type = 'sine'; o2.frequency.value = f * 2; g2.gain.value = .3;
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vel, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + .9);
  o.connect(g); o2.connect(g2); g2.connect(g); g.connect(mus.leadB);
  o.start(t); o2.start(t); o.stop(t + 1); o2.stop(t + 1);
}

const SCALE = [65, 67, 69, 72, 74, 77, 79]; // pentatonique de fa
function playStep(gstep, t) {
  const bar = Math.floor(gstep / 16) % BARS, st = gstep % 16;
  const [s0, pk, ly] = sectionAt(bar), rel = bar - s0;
  const prog = pk === 'B' || (ly.kick && Math.floor(rel / 4) % 4 === 2) ? PROG.B : PROG.A;
  const [root, chord] = prog[bar % 4], nextRoot = prog[(bar + 1) % 4][0];
  if (ly.keys) {
    if (st === 0) chord.forEach((m, i) => vKeys(m, t + i * .018, SD * 13, .1 - i * .008));
    if (st === 10 && rr(bar, 10, 1) < .5) chord.slice(1).forEach((m, i) => vKeys(m, t + i * .015, SD * 5, .05));
  }
  if (ly.bass) {
    if (st === 0) vBass(root, t, SD * 5, .17);
    if (st === 6 && rr(bar, 6, 2) < .6) vBass(root + 7, t, SD * 3, .12);
    if (st === 10) vBass(root + (rr(bar, 10, 3) < .5 ? 12 : 0), t, SD * 3, .11);
    if (st === 14 && rr(bar, 14, 4) < .45) vBass(nextRoot - 1, t, SD * 2, .1); // note de passage vers l'accord suivant
  }
  if (ly.kick && (st === 0 || st === 7 || (st === 10 && rr(bar, 10, 5) < .5))) vKick(t, st === 0 ? .42 : .3);
  if (ly.snare && (st === 4 || st === 12)) vSnare(t, .2);
  if (ly.snare && rel % 8 === 7 && st >= 13) vSnare(t, .07 + (st - 13) * .03); // petit roulement en fin de phrase
  if (ly.rim && (st === 4 || st === 12)) vRim(t, .12);
  if (ly.hats && st % 2 === 0) vHat(t, st % 4 === 0 ? .09 : .055);
  if (ly.hats && st % 2 === 1 && rr(bar, st, 6) < .2) vHat(t, .025);
  if (ly.lead && st % 2 === 0) {
    // phrases de 8 mesures qui reviennent, avec une variante dans la seconde moitié du morceau
    const ph = rel % 8 + (bar >= 44 ? 100 : 0);
    if (rr(ph, st, 7) < .3 * ly.lead) vLead(SCALE[Math.floor(rr(ph, st, 8) * SCALE.length)], t, .09);
  }
}
function musTick() {
  if (!mus || ac.state !== 'running') return;
  if (mus.next < ac.currentTime - .2) { // onglet en veille : on se recale sans rejouer les notes manquées
    const lag = Math.ceil((ac.currentTime - mus.next) / SD); mus.step += lag; mus.next += lag * SD;
  }
  if (musMix.lofi < .01) { mus.silentT += .04; if (mus.silentT > 3) { mus.step = 0; mus.next = ac.currentTime + .1; } return; }
  mus.silentT = 0;
  while (mus.next < ac.currentTime + .3) { playStep(mus.step, mus.next + (mus.step % 2 ? SWING : 0)); mus.next += SD; mus.step++; }
}

