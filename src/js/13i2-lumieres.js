// ---------- lumières de la ville : ce que donnent lampadaires, vitrines, écrans et phares (lu par ECLF, dans 02-outils) ----------
const LUMI = { cote: ISL * 2 + 60, px: 2048, zone: 380, zpx: 768, lampe: 15, vitrine: 6.5, phare: 24 }; // en mètres : portée d'un lampadaire, d'une vitrine, des phares
const eclK = () => Math.min(1, Math.max(0, (nightAmt - .1) / .42)); // tout s'allume au crépuscule
const lumCam = new THREE.Camera(), lumFond = new THREE.Color();
const lumCible = px => new THREE.WebGLRenderTarget(px, px, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
const LUM_ADD = { transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor };
function lumPeint(cible, sc) { // dessine des taches de lumière dans une image, sans toucher au reste du rendu
  const a = renderer.getClearAlpha(); renderer.getClearColor(lumFond); renderer.setRenderTarget(cible); renderer.setClearColor(0, 1); renderer.clear(); renderer.render(sc, lumCam); renderer.setRenderTarget(null); renderer.setClearColor(lumFond, a);
}
// --- l'image fixe, peinte une fois : { x, z, demi-taille, couleur, bord : 0 pour une tache ronde, sinon largeur du halo autour d'un immeuble }
{
  const L = [], add = (x, z, hx, hz, c, f, bord) => L.push([x, z, hx, hz, c.r * f, c.g * f, c.b * f, bord]);
  const chaud = new THREE.Color('#ffb95e'), boutique = new THREE.Color('#ffb866');
  for (const l of RUE_L) add(l.x + l.nx * 1.5, l.z + l.nz * 1.5, LUMI.lampe, LUMI.lampe, chaud, 1.15, 0);
  for (const b of B) if (b.t && b.min.y < .5) add((b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2, (b.max.x - b.min.x) / 2 + LUMI.vitrine, (b.max.z - b.min.z) / 2 + LUMI.vitrine, boutique, .5, LUMI.vitrine);
  const EC = ['#ff5fa8', '#5fd8ff', '#ffd05a', '#a77bff'].map(c => new THREE.Color(c));
  ECRANS.forEach((e, i) => { if (e.y - e.h / 2 < 26) add(e.x + e.nx * 7, e.z + e.nz * 7, 17, 17, EC[i % 4], .4, 0); });
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = L.length;
  g.setAttribute('ou', new THREE.InstancedBufferAttribute(new Float32Array(L.flatMap(l => l.slice(0, 4))), 4)); g.setAttribute('quoi', new THREE.InstancedBufferAttribute(new Float32Array(L.flatMap(l => l.slice(4))), 4));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...LUM_ADD, uniforms: { k: { value: 2 / LUMI.cote } },
    vertexShader: 'attribute vec4 ou, quoi; uniform float k; varying vec2 v; varying vec4 vO, vQ; void main(){ v=position.xy; vO=ou; vQ=quoi; gl_Position=vec4((ou.xy+position.xy*ou.zw)*k,0.,1.); }',
    fragmentShader: `varying vec2 v; varying vec4 vO, vQ; void main(){ float i;
      if(vQ.w<.5){ float l=length(v); if(l>1.) discard; i=(1.-l*l)*(1.-l*l)/(1.+l*l*5.); }
      else { float d=length(max(abs(v)*vO.zw-(vO.zw-vQ.w),0.))/vQ.w; if(d>1.) discard; i=(1.-d)*(1.-d); }
      gl_FragColor=vec4(vQ.rgb*i*.5,1.); }` })); m.frustumCulled = false;
  const sc = new THREE.Scene(), cible = lumCible(LUMI.px); sc.add(m); lumPeint(cible, sc);
  ECL.eclV.value = cible.texture; ECL.eclP.value.x = 1 / LUMI.cote; g.dispose(); m.material.dispose();
}
// --- l'autre image, repeinte à chaque instant : les faisceaux des véhicules autour du chat
const lumAutos = new THREE.Scene(), lumZone = lumCible(LUMI.zpx); ECL.eclD.value = lumZone.texture; ECL.eclZ.value.z = 1 / LUMI.zone;
const phareG = new THREE.InstancedBufferGeometry(), phareA = nb => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cars.length * nb), nb); a.setUsage(THREE.DynamicDrawUsage); return a; };
const phareOu = phareA(4), phareDim = phareA(4); // x, z, direction (sinus, cosinus) ; largeur, longueur, frein, vélo
phareG.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); phareG.setIndex([0, 1, 2, 0, 2, 3]); phareG.setAttribute('ou', phareOu); phareG.setAttribute('dim', phareDim); phareG.instanceCount = 0;
{
  const m = new THREE.Mesh(phareG, new THREE.ShaderMaterial({ ...LUM_ADD, uniforms: { z: ECL.eclZ },
    vertexShader: `attribute vec4 ou, dim; uniform vec3 z; varying vec2 v; varying vec4 vD; void main(){ vD=dim; v=vec2(position.x*9.,mix(-dim.y*.5-4.,dim.y*.5+${LUMI.phare}.,position.y));
      vec2 w=ou.xy+vec2(ou.w,-ou.z)*v.x+ou.zw*v.y; gl_Position=vec4((w-z.xy)*z.z*2.,0.,1.); }`,
    fragmentShader: `varying vec2 v; varying vec4 vD; void main(){ float s=v.y-vD.y*.5, r=-vD.y*.5-v.y; vec3 c=vec3(0.);
      if(s>0.){ float e=vD.x*.36, a=max(smoothstep(.36,.12,abs(v.x-e)/(s+.8)),smoothstep(.36,.12,abs(v.x+e)/(s+.8))), f=1.-s/${LUMI.phare}.; c=vec3(1.,.9,.68)*a*f*f*smoothstep(-.4,1.6,s)*mix(1.05,.5,vD.w); }
      float q=length(vec2(max(abs(v.x)-vD.x*.3,0.),max(r,0.)))/3.6; if(r>-.6) c+=vec3(1.,.1,.12)*max(0.,1.-q)*max(0.,1.-q)*(.35+.8*vD.z);
      gl_FragColor=vec4(c*.5,1.); }` })); m.frustumCulled = false; lumAutos.add(m);
}
// --- ce qu'on voit dans l'air : faisceaux et éclats. Une seule forme par véhicule (2 cônes, 2 éclats blancs, 2 rouges), une par lampadaire (cône et éclat)
function lumForme(cones, eclats) { // cônes : [x, y, z, axe 'z' | 'y', longueur, rayon début, rayon fin] ; éclats : [x, y, z, taille, genre]
  const P = [], N = [], T = [], I = []; const pt = (p, n, t) => { P.push(...p); N.push(...n); T.push(...t); return P.length / 3 - 1; };
  for (const [x, y, z, ax, L, r0, r1] of cones) { const S = 14, b = P.length / 3; for (let i = 0; i <= S; i++) { const a = i / S * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); for (const t of [0, 1]) { const r = t ? r1 : r0; pt(ax === 'z' ? [x + c * r, y + s * r - t * .5, z + L * t] : [x + c * r, y - L * t, z + s * r], ax === 'z' ? [c, s, 0] : [c, 0, s], [0, t, x, 0]); } if (i < S) { const k = b + i * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } } }
  for (const [x, y, z, taille, genre] of eclats) { const b = P.length / 3; for (const [u, w] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pt([x, y, z], [u, w, 0], [genre, 0, x, taille]); I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('quoi', new THREE.Float32BufferAttribute(T, 4)); g.setIndex(I); return g;
}
const LUM_AIR = auto => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { p: ECL.eclP },
  vertexShader: `${auto ? 'attribute vec4 dim;' : ''} attribute vec4 quoi; uniform vec2 p; varying vec3 vC; varying vec2 v; varying float vG; void main(){ vec3 q=position; vG=quoi.x; v=normal.xy;
    ${auto ? 'q.x+=quoi.z*(dim.x-1.); q.z+=sign(q.z)*dim.y*.5; if(dim.w>.5&&quoi.z<0.) q=vec3(0.,-90.,0.);' : ''}
    mat4 M=modelMatrix*instanceMatrix; vec4 w=M*vec4(q,1.); vec3 c=cameraPosition-w.xyz; float d=length(c); c/=d; float br=smoothstep(900.,150.,d);
    if(quoi.x<.5){ float f=abs(dot(normalize(mat3(M)*normal),c)); vC=vec3(1.,.86,.6)*(1.-quoi.y)*(1.-quoi.y)*f*f*${auto ? '.3' : '.2'}*smoothstep(1.,7.,d)*smoothstep(260.,60.,d); gl_Position=projectionMatrix*viewMatrix*w; }
    else { ${auto ? 'float f=max(0.,dot(normalize(mat3(M)*vec3(0.,0.,quoi.x<1.5?1.:-1.)),c));' : 'float f=.55;'} float t=quoi.w*(.35+.65*f*f)*max(1.,d/55.);
      vC=(quoi.x<1.5?vec3(1.,.9,.68)*(${auto ? '.1+.9*f*f' : '.5'}):vec3(1.,.12,.14)*(.35+.4*f${auto ? '*(1.+dim.z)' : ''}))*br; vec4 e=viewMatrix*vec4(w.xyz+c*.35,1.); e.xy+=normal.xy*t; gl_Position=projectionMatrix*e; }
    vC*=p.y; }`,
  fragmentShader: 'varying vec3 vC; varying vec2 v; varying float vG; void main(){ float i=1.; if(vG>.5){ float l=length(v); if(l>1.) discard; i=(1.-l)*(1.-l)*.75+smoothstep(.3,.2,l)*.6; } gl_FragColor=vec4(vC*i,1.); }' });
const phareM = new THREE.InstancedMesh(lumForme([[.36, .72, .02, 'z', 9, .12, 1.5], [-.36, .72, .02, 'z', 9, .12, 1.5]], [[.36, .72, .05, 1.1, 1], [-.36, .72, .05, 1.1, 1], [.36, .8, -.05, .6, 2], [-.36, .8, -.05, .6, 2]]), LUM_AIR(true), cars.length);
phareM.geometry.setAttribute('dim', phareDim); phareM.instanceMatrix.setUsage(THREE.DynamicDrawUsage); phareM.frustumCulled = false; phareM.renderOrder = 3; scene.add(phareM);
const lampAir = inst(lumForme([[0, 0, 0, 'y', RUE_LH - .4, .3, 3.6]], [[0, -.1, 0, 1.5, 1]]), LUM_AIR(false), RUE_L.length); lampAir.m.renderOrder = 3;
RUE_L.forEach((l, i) => lampAir.set(i, PO.set(l.x + l.nx * 1.45, (l.y ?? CURB) + RUE_LH - .35, l.z + l.nz * 1.45), Q0, SC.set(1, 1, 1))); lampAir.done();
function updateLumieres() {
  const k = eclK(); ECL.eclP.value.y = k; phareM.visible = lampAir.m.visible = k > .01; if (k <= .01) return;
  const c = camera.position, pas = LUMI.zone / LUMI.zpx, X = Math.round(c.x / pas) * pas, Z = Math.round(c.z / pas) * pas; ECL.eclZ.value.x = X; ECL.eclZ.value.y = Z;
  let n = 0; for (const cr of cars) {
    if (!cr.q || Math.abs(cr.x - c.x) > 420 || Math.abs(cr.z - c.z) > 420) continue; const D = cr.dim, q = cr.q;
    phareOu.setXYZW(n, cr.x, cr.z, 2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y)); phareDim.setXYZW(n, D.W, D.L, cr.fr || 0, cr.kind === 'velo' ? 1 : 0);
    phareM.setMatrixAt(n++, M4.compose(PO.set(cr.x, 0, cr.z), q, SC.set(1, 1, 1)));
  }
  phareM.count = phareG.instanceCount = n; phareOu.needsUpdate = phareDim.needsUpdate = phareM.instanceMatrix.needsUpdate = true; lumPeint(lumZone, lumAutos);
}
