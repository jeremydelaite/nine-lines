// ---------- musique de jeu : « Toits au soleil », pop / hip-hop ensoleillé à 92 bpm, 64 mesures (2 min 47) qui rebouclent ----------
// guitare pincée en arpèges, basse 808 qui glisse, clap sur 2 et 4, charleston avec roulements, mélodie « chantée » au refrain.
// Morceau original (mi bémol majeur) : le menu garde le morceau lo-fi, celui-ci accompagne la course.
const JBPM = 92, JSD = 60 / JBPM / 4, JSW = JSD * .1, JBARS = 64;
const JPROG = {
  A: [[39, [55, 58, 62, 63]], [36, [55, 58, 63, 67]], [44, [55, 60, 63, 67]], [46, [53, 58, 62, 67]]], // Ebmaj7 Cm7 Abmaj7 Bb6
  B: [[41, [56, 60, 63, 65]], [43, [55, 58, 62, 65]], [44, [55, 60, 63, 67]], [46, [53, 58, 63, 65]]], // Fm7 Gm7 Abmaj7 Bbsus4
};
// [mesure, progression, instruments]
const JSECT = [
  [0, 'A', { gtr: 1, pad: .5 }],                                             // intro
  [4, 'A', { gtr: 1, bass: 1, kick: 1, clap: 1, hats: .6 }],                 // couplet
  [12, 'A', { gtr: 1, bass: 1, kick: 1, clap: 1, hats: 1, pad: 1, lead: 1 }], // refrain
  [20, 'A', { gtr: 1, bass: 1, kick: 1, clap: 1, hats: 1, counter: 1 }],     // couplet 2
  [28, 'A', { gtr: 1, bass: 1, kick: 1, clap: 1, hats: 1, pad: 1, lead: 1 }], // refrain
  [36, 'B', { gtr: 1, pad: 1, hats: .5, lead: .6, bass: .6 }],                // pont, sans grosse caisse
  [44, 'A', { gtr: 1, bass: 1, kick: 1, clap: 1, hats: 1, pad: 1, lead: 1 }], // refrain
  [52, 'A', { gtr: 1, bass: 1, kick: 1, clap: 1, hats: 1, pad: 1, lead: 1, hi: 1 }], // dernier refrain, mélodie à l'octave
  [60, 'A', { gtr: 1, pad: .6, hats: .4 }],                                  // fin : retour vers l'intro
];
const jSection = bar => { let s = JSECT[0]; for (const x of JSECT) if (bar >= x[0]) s = x; return s; };
// mélodie du refrain : 4 mesures [pas, note, durée en pas], pentatonique de mi bémol
const HOOK = [
  [[0, 70, 2], [2, 72, 2], [4, 70, 1], [5, 67, 3], [10, 65, 2], [12, 67, 4]],
  [[0, 63, 2], [3, 65, 1], [4, 67, 3], [8, 70, 2], [10, 67, 2], [12, 65, 4]],
  [[0, 70, 2], [2, 72, 2], [4, 75, 3], [8, 72, 2], [10, 70, 2], [12, 67, 2], [14, 65, 2]],
  [[0, 67, 6], [8, 63, 2], [10, 65, 2], [12, 63, 4]],
];
const ARP = [0, 2, 1, 3, 2, 1, 3, 2]; // ordre des notes de l'accord en croches

let jm = null;
function startGameMusic() {
  if (!ac || jm) return;
  const out = ac.createGain(); out.gain.value = 0;
  const tone = ac.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 9000; tone.Q.value = .3;
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3; comp.attack.value = .01; comp.release.value = .2;
  tone.connect(comp); comp.connect(out); out.connect(ac.destination);
  const rv = ac.createConvolver(), L = Math.floor(ac.sampleRate * 2.2), ir = ac.createBuffer(2, L, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < L; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / L, 3.5); }
  rv.buffer = ir; rv.connect(tone);
  const bus = (wet, dest = tone) => { const g = ac.createGain(); g.connect(dest); if (wet) { const s = ac.createGain(); s.gain.value = wet; g.connect(s); s.connect(rv); } return g; };
  // « pompe » : guitare et nappe s'effacent un instant à chaque grosse caisse
  const duck = ac.createGain(); duck.connect(tone);
  // guitare un peu à gauche, écho de la mélodie un peu à droite : le morceau respire en stéréo
  const panL = ac.createStereoPanner(), panR = ac.createStereoPanner(); panL.pan.value = -.35; panR.pan.value = .4; panL.connect(duck); panR.connect(tone);
  const gtrB = bus(.35, panL), padB = bus(.6, duck), bassB = bus(0), drumB = bus(.08), leadB = bus(.45);
  const dly = ac.createDelay(1), fb = ac.createGain(), df = ac.createBiquadFilter();
  dly.delayTime.value = JSD * 3; fb.gain.value = .3; df.type = 'lowpass'; df.frequency.value = 2600;
  leadB.connect(dly); dly.connect(df); df.connect(fb); fb.connect(dly); df.connect(panR);
  // saturation douce de la 808
  const sat = ac.createWaveShaper(), cv = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; cv[i] = Math.tanh(x * 1.6) / Math.tanh(1.6) * .8; }
  sat.curve = cv; bassB.disconnect(); bassB.connect(sat); sat.connect(tone);
  jm = { out, tone, duck, gtrB, padB, bassB, drumB, leadB, next: ac.currentTime + .1, step: 0, silentT: 99 };
  jm.iv = setInterval(jmTick, 40);
}
function jGtr(m, t, vel) { // corde pincée : dent de scie filtrée dont le filtre se referme vite
  const f = mtof(m), g = ac.createGain(), lp = ac.createBiquadFilter();
  lp.type = 'lowpass'; lp.Q.value = 2; lp.frequency.setValueAtTime(f * 7, t); lp.frequency.exponentialRampToValueAtTime(f * 1.4, t + .25);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vel, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + .9);
  lp.connect(g); g.connect(jm.gtrB);
  for (const det of [-4, 5]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det; o.connect(lp); o.start(t); o.stop(t + .95); }
}
function jPad(chord, t, dur, vel) {
  const g = ac.createGain(), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400;
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vel, t + .6); g.gain.setValueAtTime(vel, t + dur - .3); g.gain.linearRampToValueAtTime(.0001, t + dur + .4);
  lp.connect(g); g.connect(jm.padB);
  for (const m of chord) for (const det of [-9, 8]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(m + 12); o.detune.value = det; o.connect(lp); o.start(t); o.stop(t + dur + .5); }
}
function j808(m, t, dur, vel, glideTo) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine';
  o.frequency.setValueAtTime(mtof(m) * 2.2, t); o.frequency.exponentialRampToValueAtTime(mtof(m), t + .05);
  if (glideTo) o.frequency.setTargetAtTime(mtof(glideTo), t + dur * .55, .05);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vel, t + .006); g.gain.setTargetAtTime(vel * .55, t + .08, .25); g.gain.setTargetAtTime(.0001, t + dur, .06);
  o.connect(g); g.connect(jm.bassB); o.start(t); o.stop(t + dur + .4);
}
function jKick(t, vel) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(48, t + .09);
  g.gain.setValueAtTime(vel, t); g.gain.exponentialRampToValueAtTime(.0001, t + .32);
  o.connect(g); g.connect(jm.drumB); o.start(t); o.stop(t + .34);
  jm.duck.gain.setValueAtTime(.45, t); jm.duck.gain.linearRampToValueAtTime(1, t + .2);
}
function jNoise(t, vel, type, freq, dur, q = 1, dest) {
  const s = ac.createBufferSource(); s.buffer = noiseBuf;
  const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ac.createGain(); g.gain.setValueAtTime(vel, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(dest || jm.drumB); s.start(t, Math.random() * 1.5); s.stop(t + dur + .02);
}
const jClap = (t, vel) => { for (const [d, v] of [[0, .7], [.011, .8], [.023, 1]]) jNoise(t + d, vel * v, 'bandpass', 1500, d < .02 ? .03 : .2, 1.1); };
const jHat = (t, vel, open) => jNoise(t, vel * 1.8, 'highpass', 7000, open ? .22 : .04);
function jLead(m, t, dur, vel) { // voix synthétique douce, vibrato qui arrive après l'attaque
  const f = mtof(m), g = ac.createGain(), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400; lp.Q.value = 1.5;
  const vib = ac.createOscillator(), vg = ac.createGain(); vib.frequency.value = 5.2; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * .005, t + .3);
  vib.connect(vg);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vel, t + .03); g.gain.setTargetAtTime(vel * .7, t + .1, .2); g.gain.setTargetAtTime(.0001, t + dur, .08);
  lp.connect(g); g.connect(jm.leadB);
  for (const [type, det, a] of [['sawtooth', -6, .45], ['triangle', 6, .5], ['sine', 0, .8]]) {
    const o = ac.createOscillator(), og = ac.createGain(); o.type = type; o.frequency.value = f; o.detune.value = det; og.gain.value = a;
    vg.connect(o.frequency); o.connect(og); og.connect(lp); o.start(t); o.stop(t + dur + .5);
  }
  vib.start(t); vib.stop(t + dur + .5);
}
function jStep(gstep, t) {
  const bar = Math.floor(gstep / 16) % JBARS, st = gstep % 16;
  const [s0, pk, ly] = jSection(bar), rel = bar - s0;
  const prog = JPROG[pk], [root, chord] = prog[bar % 4], nextRoot = prog[(bar + 1) % 4][0];
  if (ly.gtr && st % 2 === 0) {
    const idx = ARP[st / 2], m = chord[idx] + (st === 0 ? 0 : 12 * (idx === 3 && rr(bar, st, 1) < .3));
    jGtr(m, t, (st % 4 === 0 ? .17 : .12) * ly.gtr);
    if (st === 6 || st === 14) if (rr(bar, st, 2) < .4) jGtr(chord[(idx + 1) % 4] + 12, t + JSD, .07 * ly.gtr); // petite note fantôme
  }
  if (ly.pad && st === 0) jPad(chord, t, JSD * 16, .03 * ly.pad);
  if (ly.bass) {
    const v = .17 * ly.bass;
    if (st === 0) j808(root, t, JSD * 6, v);
    if (st === 7) j808(root, t, JSD * 2, v * .7);
    if (st === 10) j808(root + (rr(bar, 10, 3) < .5 ? 7 : 12), t, JSD * 4, v * .8, rr(bar, 10, 4) < .35 ? nextRoot + 12 : 0); // glissé vers l'accord suivant
  }
  if (ly.kick && (st === 0 || st === 10 || (st === 7 && rr(bar, 7, 5) < .5) || (st === 3 && bar % 2 && rr(bar, 3, 6) < .4))) jKick(t, st === 0 ? .38 : .28);
  if (ly.clap && (st === 4 || st === 12)) jClap(t, .45);
  if (ly.hats) {
    const roll = rel % 4 === 3 && st >= 12; // roulement en fin de phrase : triolets serrés
    if (roll) { for (let k = 0; k < 3; k++) jHat(t + k * JSD / 3, .05 * ly.hats); }
    else if (st % 2 === 0) jHat(t, (st % 4 === 2 ? .07 : .05) * ly.hats);
    if (st === 14 && rr(bar, 14, 7) < .5 && !roll) jHat(t, .045 * ly.hats, true);
  }
  if (ly.lead) {
    const phrase = HOOK[rel % 4], oct = ly.hi ? 12 : 0, varr = pk === 'B' ? -5 : 0;
    for (const [s, m, len] of phrase) if (s === st) jLead(m + oct + varr * (rr(bar, s, 9) < .5 ? 1 : 0), t, JSD * len * .95, .12 * ly.lead);
  }
  if (ly.counter && st % 4 === 2 && rr(bar, st, 10) < .45) jLead(chord[3] + 12, t, JSD * 1.5, .055); // petites réponses au couplet 2
}
function jmTick() {
  if (!jm || ac.state !== 'running') return;
  if (jm.next < ac.currentTime - .2) { const lag = Math.ceil((ac.currentTime - jm.next) / JSD); jm.step += lag; jm.next += lag * JSD; }
  // silencieux depuis un moment : la prochaine fois qu'on l'entend, le morceau repart de son intro
  if (musMix.jeu < .01) { jm.silentT += .04; if (jm.silentT > 3) { jm.step = 0; jm.next = ac.currentTime + .1; } return; }
  jm.silentT = 0;
  while (jm.next < ac.currentTime + .3) { jStep(jm.step, jm.next + (jm.step % 2 ? JSW : 0)); jm.next += JSD; jm.step++; }
}
