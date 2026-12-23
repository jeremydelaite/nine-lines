// ===== ponts : chaussée, lampadaires, balises, noms à l'entrée et barrière du bout (l'ossature est dans 03-ville) =====
const PONT_NOMS = ['PONT DES MOUSTACHES', 'PONT DU GROS DOS', 'PONT DE LA SIESTE', 'PONT DES NEUF VIES'];
{
  const pt = ([u, w, o], s, l, y) => new V3().addScaledVector(u, ISL + s).addScaledVector(w, o + l).setY(y);
  // --- chaussée : bitume, lignes, trottoirs dallés et joints de dilatation, de l'avenue jusqu'à l'autre rive
  const P3 = [], SL = [], IX = [], Z0 = -(ISL - EDGE) - .5;
  for (const b of BRIDGES) for (const [s0, s1] of [[Z0, 0], [0, BR_RAMP], [BR_RAMP, BR_LOIN]]) {
    const L = s0 < 0 ? 7.6 : 10.7, n = P3.length / 3, sens = pt(b, 1, 0, 0).sub(pt(b, 0, 0, 0)).cross(pt(b, 0, 1, 0).sub(pt(b, 0, 0, 0))).y < 0;
    for (const [s, l] of [[s0, -L], [s1, -L], [s1, L], [s0, L]]) { P3.push(...pt(b, s, l, brH(s) + .03).toArray()); SL.push(s, l); }
    IX.push(...(sens ? [n, n + 2, n + 1, n, n + 3, n + 2] : [n, n + 1, n + 2, n, n + 2, n + 3]));
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P3, 3)); g.setAttribute('sl', new THREE.Float32BufferAttribute(SL, 2)); g.setIndex(IX); g.computeVertexNormals();
  const route = (mat, ordre) => { const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = ordre; scene.add(m); return m; };
  route(new THREE.ShaderMaterial({ side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4, uniforms: { ...fogU },
    vertexShader: 'attribute vec2 sl; varying vec2 q; varying vec3 vW; varying float vF; void main(){ q=sl; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vec4 mv=viewMatrix*w; vF=-mv.z; gl_Position=projectionMatrix*mv; }',
    fragmentShader: `uniform vec3 fogCol; uniform float fogNear, fogFar, lum; varying vec2 q; varying vec3 vW; varying float vF;
      ${FOGF}
      void main(){ float a=abs(q.y); vec3 c=vec3(.2,.16,.3), blanc=vec3(.85,.8,.95);
        if(abs(a-.35)<.13) c=vec3(1.,.82,.3);                         // double ligne jaune au milieu
        if(abs(a-3.9)<.11&&fract(q.x/9.)<.42) c=blanc;                // tirets entre les deux files
        if(abs(a-7.25)<.1) c=blanc;                                   // rive
        if(a>7.6){ c=vec3(.5,.44,.64); if(fract(q.x/2.6)<.03||abs(a-9.2)<.04) c=vec3(.4,.34,.53); if(a<8.05) c=vec3(.7,.66,.82); if(a<7.7) c=vec3(.12,.08,.2); } // trottoir et bordure
        if(q.x>4.&&fract(q.x/30.)<.012) c=vec3(.12,.08,.2);           // joints
        c*=lum; gl_FragColor=vec4(fogMix(c,fogCol,fogNear,fogFar,vF,vW),1.); }` }), 0);
  const om = route(new THREE.ShadowMaterial({ color: 0x1a0d3a, opacity: .42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -8 }), 1); om.receiveShadow = true;
  // --- lampadaires, tous les 40 m, en quinconce, et balises rouges en haut des pylônes
  const LP = []; for (const b of BRIDGES) for (let s = 20, k = 0; s < BR_END; s += 40, k++) for (const d of [1, -1]) if (!BR_PYL.some(T => Math.abs(T - s) < 5)) LP.push([b, s, d]);
  const mat = toon(0x3a2f5e), tete = new THREE.ShaderMaterial({ uniforms: { night: nightU }, vertexShader: 'void main(){ gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'uniform float night; void main(){ gl_FragColor=vec4(mix(vec3(.6,.57,.66),vec3(1.,.88,.6),min(1.,night*1.6)),1.); }' });
  const mat1 = inst(new THREE.CylinderGeometry(.1, .16, 1, 7), mat, LP.length, 1.5), bras = inst(new THREE.BoxGeometry(.13, .13, 2.2), mat, LP.length, 1.35), lum1 = inst(new THREE.BoxGeometry(.6, .2, 1.1), tete, LP.length, 1.25);
  const flaque = inst(new THREE.CircleGeometry(4.2, 20), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -12, uniforms: { night: nightU },
    vertexShader: 'varying vec2 v; void main(){ v=uv-.5; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'uniform float night; varying vec2 v; void main(){ gl_FragColor=vec4(vec3(1.,.72,.35)*night*.3*smoothstep(.5,.1,length(v)),1.); }' }), LP.length, 0);
  const plat = new THREE.Quaternion().setFromAxisAngle(new V3(1, 0, 0), -Math.PI / 2);
  LP.forEach(([b, s, d], i) => { const y = brH(s), n = b[1].clone().multiplyScalar(-d); QT.setFromAxisAngle(Y, Math.atan2(n.x, n.z));
    mat1.set(i, pt(b, s, d * 10.35, y + 4), Q0, SC.set(1, 8, 1)); bras.set(i, pt(b, s, d * 9.4, y + 7.9), QT, SC.set(1, 1, 1)); lum1.set(i, pt(b, s, d * 8.4, y + 7.75), QT, SC.set(1, 1, 1));
    if (s >= BR_RAMP) flaque.set(i, pt(b, s, d * 7, y + .05), plat, SC.set(1, 1, 1)); else flaque.set(i, pt(b, s, 0, -60), plat, SC.set(1, 1, 1)); });
  for (const I of [mat1, bras, lum1, flaque]) I.done();
  const balise = inst(new THREE.SphereGeometry(.55, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff3a3a }), BRIDGES.length * 4, 1.3); let nb = 0;
  for (const b of BRIDGES) for (const T of BR_PYL) for (const l of [-13, 13]) balise.set(nb++, pt(b, T, l, BR_HAUT + 3.2), Q0, SC.set(1, 1, 1)); balise.done();
  // --- panneaux : le nom du pont à l'entrée, la fermeture au bout
  const panneaux = []; let nP = 0;
  const panneau = (b, s, y, L, H, dessin, dos) => { // sur la chaussée, tourné vers la ville
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = Math.round(1024 * H / L); const t = new THREE.CanvasTexture(cv); t.anisotropy = 8;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(L, H), new THREE.ShaderMaterial({ uniforms: { ...fogU, im: { value: t } }, vertexShader: 'varying vec2 v; varying float vF; varying vec3 vW; void main(){ v=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vec4 mv=viewMatrix*w; vF=-mv.z; gl_Position=projectionMatrix*mv; }',
      fragmentShader: `uniform sampler2D im; uniform vec3 fogCol; uniform float fogNear, fogFar, night; varying vec2 v; varying float vF; varying vec3 vW;
        ${FOGF}
        void main(){ vec3 c=texture2D(im,v).rgb*(.95-.2*night); gl_FragColor=vec4(fogMix(c,fogCol,fogNear,fogFar,vF,vW),1.); }` }));
    const n = b[0].clone().multiplyScalar(dos ? 1 : -1); m.position.copy(pt(b, s, 0, y)).addScaledVector(n, .32); m.rotation.y = Math.atan2(n.x, n.z); scene.add(m); panneaux.push([cv, t, dessin]); };
  const cadre = [], boite = (b, s, l, y, a, h, c, coul) => cadre.push({ pos: pt(b, s, l, y), size: new V3(a, h, c), q: new THREE.Quaternion().setFromUnitVectors(X1, b[0]), c: new THREE.Color(coul) });
  for (const b of BRIDGES) { const n = nP++;
    // portique d'entrée, au bout du quai
    for (const l of [-11.6, 11.6]) boite(b, -4, l, 4.6, .55, 9.2, .55, '#4a3f7a'); boite(b, -4, 0, 9, .5, .5, 23.7, '#4a3f7a'); boite(b, -4, 0, 7.9, .5, 3.3, 15.4, '#2a2250');
    for (const dos of [0, 1]) panneau(b, -4, 7.9, 15, 2.9, (x, w, h) => { x.fillStyle = '#1f6f5c'; x.fillRect(0, 0, w, h); x.strokeStyle = '#fff'; x.lineWidth = 8; x.beginPath(); x.roundRect(14, 14, w - 28, h - 28, 26); x.stroke();
      pubMot(x, dos ? 'CENTRE-VILLE' : PONT_NOMS[n], PUB_BANG, 104, w / 2 + 40, h * .4, 760, '#fff', null); pubMot(x, dos ? 'RALENTIR : CHATS EN VOL' : 'L’AUTRE RIVE  640 M', PUB_RUB, 34, w / 2 + 40, h * .76, 700, '#ffd23f', null);
      x.fillStyle = '#fff'; x.save(); x.translate(92, h / 2); x.scale(46, 46); ENS_DESSIN.patte(x); x.restore(); }, dos);
    // le bout : barrières de chantier rayées, portique et cônes
    const E = BR_END; for (const l of [-10.6, 10.6]) boite(b, E, l, BR_DH + 4.2, .6, 8.4, .6, '#4a3f7a'); boite(b, E, 0, BR_DH + 6.6, .5, 3.6, 15.4, '#2a2250'); boite(b, E, 0, BR_DH + 8.2, .5, .5, 21.8, '#4a3f7a');
    panneau(b, E, BR_DH + 6.6, 15, 3.2, (x, w, h) => { x.fillStyle = '#ff9a1f'; x.fillRect(0, 0, w, h); x.strokeStyle = '#140a26'; x.lineWidth = 10; x.beginPath(); x.roundRect(14, 14, w - 28, h - 28, 26); x.stroke(); pubMot(x, 'PONT FERMÉ', PUB_BANG, 124, w / 2, h * .4, 900, '#140a26', null); pubMot(x, 'UN CHAT DORT SUR LE CHANTIER', PUB_RUB, 42, w / 2, h * .78, 880, '#140a26', null); });
    for (let k = -3; k <= 3; k++) { for (const y of [.9, 2]) for (let j = 0; j < 4; j++) boite(b, E, k * 3 + (j - 1.5) * .7, BR_DH + y, .25, .7, .7, (j + (y > 1 ? 1 : 0)) % 2 ? '#e8e4f2' : '#d8402f'); for (const j of [-1.2, 1.2]) boite(b, E + .15, k * 3 + j, BR_DH + 1.2, .16, 2.4, .16, '#3a2f5e'); }
    const B2 = pt(b, E - .5, -11, BR_DH), B3 = pt(b, E + .5, 11, BR_DH + 3.2), f = addB(Math.min(B2.x, B3.x), Math.min(B2.z, B3.z), Math.max(B2.x, B3.x), Math.max(B2.z, B3.z), BR_DH, BR_DH + 3.2); f.bridge = f.guard = true;
  }
  boxes(cadre, { NOWIN: '' });
  const cone = inst(new THREE.ConeGeometry(.34, 1.1, 12), toon(0xff7a1f), BRIDGES.length * 6, 1.18), bague = inst(new THREE.CylinderGeometry(.16, .22, .22, 12), white, BRIDGES.length * 6, 0); let c = 0;
  for (const b of BRIDGES) for (let k = 0; k < 6; k++) { const q = pt(b, BR_END - 4 - 1.2 * Math.abs(k - 2.5), (k - 2.5) * 2.6, BR_DH + .55); cone.set(c, q, Q0, SC.set(1, 1, 1)); bague.set(c++, q.clone().setY(BR_DH + .62), Q0, SC.set(1, 1, 1)); } cone.done(); bague.done();
  const peindre = () => { for (const [cv, t, d] of panneaux) { const x = cv.getContext('2d'); x.lineJoin = 'round'; d(x, cv.width, cv.height); t.needsUpdate = true; } };
  peindre(); Promise.all([document.fonts.load('66px Bangers', 'É').catch(() => {}), document.fonts.load('800 21px Rubik', 'É').catch(() => {})]).then(peindre);
}
