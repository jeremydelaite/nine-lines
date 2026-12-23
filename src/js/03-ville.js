// ---------- city ----------
const BS = 70, RD = 24, P = BS + RD, N = 8;
const EDGE = N * P + BS / 2 + RD, ISL = EDGE + 22; // fin des rues, bord de l'île
const B = [], deco = [];
// trottoirs : une dalle de 25 cm par pâté de maisons, bordure à 8 m du milieu de la rue ; escaliers (rampes) du métro
const CURB = .25, WALK_H = P / 2 - 8, WALKS = [], RAMPS = [];
const vhash = (x, z, k) => { const s = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453; return s - Math.floor(s); };
const addB = (x0, z0, x1, z1, y0, y1, c) => { const b = { min: new V3(x0, y0, z0), max: new V3(x1, y1, z1), c }; B.push(b); return b; };
for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) {
  // deux quartiers d'affaires : le centre et un second au nord-est
  const cx = i * P, cz = j * P, d = Math.hypot(i, j), d2 = Math.hypot(i - 4, j + 4);
  const tall = Math.max(0, 1 - d / 6, .85 * (1 - d2 / 3.5));
  const H = () => 24 + rnd() * 38 + tall * tall * 130 + (rnd() < .12 ? 55 : 0);
  const lots = [];
  const h = BS / 2 - 3;
  if (i === 0 && j === 0) lots.push([cx - 20, cz - 20, cx + 20, cz + 20, 215]);
  else {
    const k = rnd();
    if (k < .3) lots.push([cx - h, cz - h, cx + h, cz + h, H()]);
    else if (k < .62) {
      const sx = rnd() < .5, cut = (rnd() - .5) * 20;
      if (sx) { lots.push([cx - h, cz - h, cx + cut - 3, cz + h, H()], [cx + cut + 3, cz - h, cx + h, cz + h, H()]); }
      else { lots.push([cx - h, cz - h, cx + h, cz + cut - 3, H()], [cx - h, cz + cut + 3, cx + h, cz + h, H()]); }
    } else {
      for (const a of [-1, 1]) for (const b of [-1, 1]) {
        const x0 = a < 0 ? cx - h : cx + 3, x1 = a < 0 ? cx - 3 : cx + h, z0 = b < 0 ? cz - h : cz + 3, z1 = b < 0 ? cz - 3 : cz + h;
        lots.push([x0, z0, x1, z1, H() * .85]);
      }
    }
  }
  // variété (tirage à part) : les grands terrains se découpent en immeubles mitoyens de hauteurs différentes,
  // séparés par une ruelle ; un tiers sont de petits immeubles de 2 à 5 étages, d'autres sont rabotés,
  // et quelques tours fines percent dans les quartiers d'affaires
  const lots2 = [];
  for (const L of lots) {
    const [x0, z0, x1, z1, hh] = L, w = x1 - x0, dpt = z1 - z0;
    if (hh < 215 && Math.max(w, dpt) > 38 && vhash(x0, z0, 5) < .6) {
      const n = Math.max(w, dpt) > 60 ? 3 : 2, ax = w >= dpt;
      for (let k = 0; k < n; k++) {
        const a = k / n, b = (k + 1) / n, g0 = k ? 1.5 : 0, g1 = k < n - 1 ? 1.5 : 0;
        const hk = hh * (.35 + vhash(x0, z0, 6 + k) * .95);
        lots2.push(ax ? [x0 + w * a + g0, z0, x0 + w * b - g1, z1, hk] : [x0, z0 + dpt * a + g0, x1, z0 + dpt * b - g1, hk]);
      }
    } else lots2.push(L);
  }
  for (let [x0, z0, x1, z1, hh] of lots2) {
    if (hh < 215) {
      const r1 = vhash(x0, z0, 1);
      if (r1 < .32) hh = 9 + vhash(x0, z0, 2) * 15;                 // petit immeuble
      else if (r1 < .52) hh *= .5 + vhash(x0, z0, 3) * .3;           // raboté
      else if (r1 > .9 && tall > .35) hh *= 1.3 + vhash(x0, z0, 4) * .3; // tour élancée
      hh = Math.max(9, hh);
    }
    const c = PAL[Math.floor(rnd() * PAL.length)];
    // style de façade (1 brique, 2 panneaux de béton, 3 mur-rideau de verre, 4 classique à pilastres),
    // tiré à part pour ne pas changer la ville : les grandes tours sont plus souvent en verre
    const th = Math.sin(x0 * 12.9898 + z0 * 78.233) * 43758.5453, tr_ = th - Math.floor(th);
    const t = hh > 110 && tr_ < .6 ? 3 : 1 + Math.floor(tr_ * 4) % 4;
    addB(x0, z0, x1, z1, 0, hh, c).t = t;
    const w = Math.min(x1 - x0, z1 - z0);
    if (hh > 70 && w > 22 && rnd() < .6) {
      const ins = 5 + rnd() * 4, top = hh + 14 + rnd() * 40;
      addB(x0 + ins, z0 + ins, x1 - ins, z1 - ins, hh, top, c).t = t;
      if (top > 150) { const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2; deco.push({ min: new V3(mx - .5, top, mz - .5), max: new V3(mx + .5, top + 26, mz + .5), c: new THREE.Color('#2a2250') }); }
    }
  }
}

// parc central : 2 × 2 pâtés au sud-ouest du centre, sans immeubles (le tirage des autres pâtés ne change pas)
const PARK = { x0: -3 * P - BS / 2, x1: -2 * P + BS / 2, z0: P - BS / 2, z1: 2 * P + BS / 2 };
PARK.cx = (PARK.x0 + PARK.x1) / 2; PARK.cz = (PARK.z0 + PARK.z1) / 2;
const inPark = (x, z, m = 0) => x > PARK.x0 - m && x < PARK.x1 + m && z > PARK.z0 - m && z < PARK.z1 + m;
for (const L of [B, deco]) for (let k = L.length - 1; k >= 0; k--) { const b = L[k]; if (inPark((b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2)) L.splice(k, 1); }
// chantier (13g-chantier.js) : un pâté vidé de ses immeubles, où l'on bâtit une tour au pied d'une grue
const SITE = { x: 7 * P, z: 2 * P }; // en périphérie, près du bord est de l’île
const inSite = (x, z, m = 0) => Math.abs(x - SITE.x) < BS / 2 + m && Math.abs(z - SITE.z) < BS / 2 + m;
for (const L of [B, deco]) for (let k = L.length - 1; k >= 0; k--) { const b = L[k]; if (inSite((b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2)) L.splice(k, 1); }
// Miaou Square : le carrefour des grands écrans, au nord-est du départ, entre quatre angles de 70 à 108 m de haut (images : 03a3)
// [façade tournée vers x, vers z, milieu le long de la façade, hauteur du milieu, largeur, hauteur, publicité]
const SQUARE = { x: P * 1.5, z: -P / 2 }, SQ_R = 15; // SQ_R : du milieu de la rue aux façades
const ECRANS = [
  [1, 0, -74, 25, 20, 30, 'film'], [1, 0, -74, 52, 20, 20, 'fm'], [1, 0, -17.5, 16, 27, 13.5, 'square'], [1, 0, -17.5, 42, 22, 33, 'mode'], [1, 0, -109, 20, 28, 14, 'burger'],
  [0, 1, 116, 23, 18, 27, 'parfum'], [0, 1, 116, 48, 18, 18, 'lune'], [0, 1, 166, 13.5, 18, 9, 'soda'], [0, 1, 166, 34, 18, 27, 'hotel'], [0, 1, 94, 23, 16, 24, 'assur'], [0, 1, 188, 17, 16, 8, 'metro'],
  [0, -1, 111.5, 17, 27, 13.5, 'pattes'], [0, -1, 111.5, 34, 26, 13, 'vols'], [0, -1, 166, 24, 18, 27, 'lait'], [0, -1, 166, 49, 18, 18, 'poil'], [0, -1, 188, 15, 16, 8, 'laine'],
  [-1, 0, -79, 17, 28, 14, 'banque'], [-1, 0, -79, 40, 26, 26, 'souris'], [-1, 0, -20, 27, 22, 33, 'griffe'], [-1, 0, 15, 19, 28, 14, 'lac'],
].map(([nx, nz, u, y, w, h, pub]) => ({ nx, nz, u, y, w, h, pub, x: nx ? SQUARE.x - nx * SQ_R : u, z: nz ? SQUARE.z - nz * SQ_R : u }));
// la place au milieu du carrefour, façon rond-point : des marches rondes [rayon, hauteur] autour d'une fontaine (04w), que les véhicules contournent
const PLACE_M = [[5.2, .3], [4.5, .6], [3.8, .9]];
const placeH = (x, z) => { const d = Math.hypot(x - SQUARE.x, z - SQUARE.z); let h = 0; if (d < 5.2) for (const [r, y] of PLACE_M) if (d < r) h = y; return h; };
// ce point est-il sous un écran ? (ni clim, ni balcon, ni enseigne à cet endroit)
const sousEcran = (x, y, z, m = 1.5) => ECRANS.some(e => Math.abs(y - e.y) < e.h / 2 + m && (e.nx ? Math.abs(x - e.x) < 2.5 && Math.abs(z - e.u) < e.w / 2 + m : Math.abs(z - e.z) < 2.5 && Math.abs(x - e.u) < e.w / 2 + m));
// jour / nuit : luminosité générale et part de nuit (fenêtres allumées, néons), réglées par le cycle (03b-ville-vivante.js)
const lumU = { value: 1 }, nightU = { value: .35 };

const BV = `attribute float btype; varying vec3 vN; varying vec3 vW; varying vec3 vC; varying float vF; varying vec2 vHb; varying float vT; varying vec2 vBC;
void main(){ vT=btype; vBC=instanceMatrix[3].xz; vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); vW=w.xyz;
 vN=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal); vC=vec3(1.);
 #ifdef USE_INSTANCING_COLOR
 vC=instanceColor;
 #endif
 float sy=length(instanceMatrix[1].xyz); vHb=vec2((position.y+.5)*sy,sy); // hauteur au-dessus du pied de la boîte, et sa hauteur
 vec4 mv=viewMatrix*w; vF=-mv.z; gl_Position=projectionMatrix*mv; }`;
const BF = `uniform vec3 sunDir, sunC, skyC; uniform vec3 fogCol; uniform float fogNear, fogFar, lum, night;
varying vec3 vN; varying vec3 vW; varying vec3 vC; varying float vF; varying vec2 vHb; varying float vT; varying vec2 vBC;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
${FOGF}${ECLF}
void main(){ vec3 n=normalize(vN); float l=dot(n,sunDir);
 // aplats BD : trois tons nets, teintés chaud côté soleil et froid (couleur du ciel) côté ombre
 float band=l>.45?1.18:(l>-.05?.86:.62);
 vec3 warm=mix(vec3(1.),sunC*1.2,.6), cool=mix(vec3(1.),normalize(skyC+.001)*1.55,.4);
 vec3 c=vC*band*lum*mix(cool,warm,l>.45?1.:(l>-.05?.45:0.));
 #ifdef NOWIN
 if(false){
 #else
 if(abs(n.y)<.5){
 #endif
  // pied des façades assombri (rue, toit du voisin) : la lumière du ciel y arrive moins
  c*=mix(.6,1.,smoothstep(0.,min(16.,vHb.y*.5+.5),vHb.x));
  float u=abs(n.x)>.5?vW.z:vW.x;
  if(vT<.5){ // petits volumes du décor : fenêtres simples
  vec2 g=vec2(u/3.6,vW.y/4.6); vec2 f=fract(g); vec2 id=floor(g);
  float win=step(.12,f.x)*step(f.x,.88)*step(.16,f.y)*step(f.y,.8)*step(4.,vW.y)*step((id.y+.8)*4.6+.3,vW.y-vHb.x+vHb.y); // (jamais de fenêtre coupée par le toit)
  float r=h(id+n.xz*17.+floor(vW.xz/60.)*3.);
  float lit=step(mix(.93,.42,night),r);
  vec3 lc=mix(vec3(1.,.8,.4),vec3(.45,.95,1.),step(.9,h(id*1.7+3.)));
  vec3 glass=mix(c*.5,vec3(.62,.78,.95)*lum*.75,(1.-night)*.55);
  c=mix(c,mix(glass,lc*1.1,lit),win);
  } else {
  int ty=int(vT+.5)-1; // 0 brique, 1 béton, 2 verre, 3 classique
  float near=1.-smoothstep(70.,190.,vF);        // les détails fins s'effacent au loin (pas de scintillement)
  float yb=vHb.x, fh=4.6, cw=ty==2?2.4:3.6;
  vec2 g=vec2(u/cw,vW.y/fh); vec2 f=fract(g); vec2 id=floor(g);
  vec4 Rw = ty==0?vec4(.2,.8,.2,.78):ty==1?vec4(.08,.92,.24,.78):ty==2?vec4(.03,.97,.05,.95):vec4(.17,.83,.17,.8);
  vec3 wall=c;
  if(ty==0){ // brique : rangs décalés, joints clairs
   vec2 bq=vec2(u/.95+step(.5,fract(vW.y/1.))*.5,vW.y/.5); vec2 bf=fract(bq);
   wall*=mix(1.,.84,max(step(bf.y,.13),step(bf.x,.05))*near)*(.95+.1*h(floor(bq))*near);
  } else if(ty==1){ // béton : joints des panneaux, bandeau sous les fenêtres
   vec2 pf=fract(vec2(u/1.8,vW.y/2.3)); wall*=mix(1.,.86,max(step(pf.x,.035),step(pf.y,.035))*near);
   if(f.y<Rw.z&&f.y>.1) wall*=1.08;
  } else if(ty==3){ // classique : pilastres tous les 3 modules, bandeaux entre étages
   if(fract(u/(cw*3.))<.07) wall*=1.14;
   if(f.y<.07) wall*=1.12;
  }
  if(ty!=2&&ty!=3&&f.y<.05) wall*=.82;           // dalle entre deux étages
  float topd=vHb.y-yb;                           // corniche au sommet de chaque volume
  if(topd<1.3) wall=topd<.4?wall*1.3:wall*.72;
  c=wall;
  bool ground=vW.y-yb<.5&&vW.y<fh;               // rez-de-chaussée d'un immeuble posé dans la rue
  if(ground){
   // vitrines : grandes baies, porte, auvent à rayures, bandeau d'enseigne
   float sw=7.2, su=fract(u/sw), sid=floor(u/sw), yy=vW.y; float hs=h(vec2(sid,7.)+vBC*.31);
   vec3 awC=hs<.25?vec3(.92,.28,.32):hs<.5?vec3(.15,.72,.7):hs<.75?vec3(1.,.78,.25):vec3(.95,.45,.72);
   float shopW=step(.05,su)*step(su,.95)*step(.45,yy)*step(yy,3.25);
   float door=step(.43,su)*step(su,.57)*step(yy,3.);
   float slit=step(mix(.7,.15,night),h(vec2(sid,3.)+vBC));
   vec3 shopIn=mix(vec3(.3,.5,.7)*lum*.8,mix(vec3(1.,.85,.55),awC*1.3,.25),max(slit*night,.0));
   shopIn=mix(shopIn,vec3(1.),step(1.,su*2.4+yy*.18)*step(su*2.4+yy*.18,1.08)*(1.-night)*.5); // reflet
   c=mix(c,shopIn,shopW);
   c=mix(c,vec3(.12,.08,.2),door*shopW);
   if(yy>3.35&&yy<4.05) c=mix(awC*lum,vec3(.97,.95,.92)*lum,step(.5,fract(su*9.)))*(yy<3.5?.75:1.);
   if(yy>=4.05) c=vec3(.12,.08,.2); // (les enseignes sont posées dessus : 03a, 03b)
  } else if(vW.y>4.&&(id.y+Rw.w+.045)*fh<vW.y+topd-1.3){ // la rangée du haut n'existe que si elle tient entière sous la corniche
   float inW=step(Rw.x,f.x)*step(f.x,Rw.y)*step(Rw.z,f.y)*step(f.y,Rw.w);
   float fr=ty==2?.02:.045;
   float inF=step(Rw.x-fr,f.x)*step(f.x,Rw.y+fr)*step(Rw.z-fr,f.y)*step(f.y,Rw.w+fr)-inW;
   float sill=step(Rw.x-.07,f.x)*step(f.x,Rw.y+.07)*step(Rw.z-fr-.07,f.y)*step(f.y,Rw.z-fr);
   float wu=(f.x-Rw.x)/(Rw.y-Rw.x), wv=(f.y-Rw.z)/(Rw.w-Rw.z);
   float r=h(id+n.xz*17.+vBC*.137);
   float lit=step(mix(.93,.42,night),r);
   vec3 lc=mix(vec3(1.,.8,.4),vec3(.45,.95,1.),step(.9,h(id*1.7+3.)))*(.8+.35*h(id+9.1)); // intérieurs plus ou moins éclairés
   vec3 sky=mix(vec3(.55,.72,.92),vec3(.88,.92,1.),wv);
   vec3 glass=mix(c*.45,sky*lum*.8,(1.-night)*.6);
   if(ty==2) glass=mix(glass*.9,vec3(.35,.55,.85)*lum,.35*(1.-night)); // verre teinté
   vec3 win=mix(glass,lc*1.1,lit);
   // stores à moitié baissés derrière certaines vitres
   float blind=step(h(id*3.7+1.),.3)*step(1.-h(id*5.1)*.7,wv);
   win=mix(win,mix(vec3(.86,.8,.7)*lum*.75,lc*.85,lit)*(.9+.1*step(.5,fract(wv*14.))),blind);
   // reflet façon BD : deux traits en diagonale sur la vitre, le jour
   float s1=wu+wv; float shine=(step(1.2,s1)*step(s1,1.3)+step(1.4,s1)*step(s1,1.45))*(1.-lit)*(1.-blind);
   win=mix(win,vec3(1.),shine*(1.-night*.8)*.5*near);
   // croisillons
   float mull=ty==2?0.:ty==1?step(abs(wu-.5),.025):max(step(abs(wu-.5),.03),step(abs(wv-.64),.035));
   vec3 frameC=ty==2?vec3(.16,.2,.32)*lum:ty==1?vec3(.1,.08,.16):vec3(.92,.9,.85)*lum*.92;
   win=mix(win,frameC,mull*near);
   c=mix(c,win,inW);
   c=mix(c,frameC,inF*mix(.6,1.,near));
   if(ty!=2) c=mix(c,mix(wall*1.3,vec3(.88,.86,.82)*lum,.5),sill);
  }
  }
 } else if(n.y>.5){ c=vC*lum*mix(.62,.8,max(sunDir.y,0.))*warm; }
 c+=(vC*.5+.08)*eclaire(vW,n)*(1.-min(1.,max(c.r,max(c.g,c.b))));
 gl_FragColor=vec4(fogMix(c,fogCol,fogNear,fogFar,vF,vW),1.); }`;
// contour d'encre : une boîte un peu plus grande (t en tout), vue de l'intérieur. À moins de 22 m de la caméra il s'amincit avec la
// distance : sinon, de près, il se voyait comme une planche noire détachée du mur, et en rasant une façade on en voyait l'envers
const OV = `varying float vF; varying vec3 vW; void main(){ mat4 m=modelMatrix*instanceMatrix;
 vec3 s=vec3(length(m[0].xyz),length(m[1].xyz),length(m[2].xyz)); float t=min(.9,min(s.x,min(s.y,s.z))/3.); // (t : même règle que dans boxes)
 vec3 r=cameraPosition-m[3].xyz, l=vec3(dot(r,m[0].xyz),dot(r,m[1].xyz),dot(r,m[2].xyz))/s;
 float d=length(max(abs(l)-(s-t)*.5,0.)); // distance de la caméra à la vraie boîte
 vec4 w=m*vec4(position*(s-t+min(t,d*.04))/s,1.); vW=w.xyz; vec4 mv=viewMatrix*w; vF=-mv.z; gl_Position=projectionMatrix*mv; }`;
const OF = `uniform vec3 ink; uniform vec3 fogCol; uniform float fogNear, fogFar; varying float vF; varying vec3 vW;
${FOGF}
void main(){ gl_FragColor=vec4(fogMix(ink,fogCol,fogNear,fogFar,vF,vW),1.); }`;
const fogU = { fogCol: { value: FOG }, fogNear: { value: FN }, fogFar: { value: FF }, lum: lumU, night: nightU, ...ECL, fogSun: { value: SUN }, fogGlow: { value: GLOW } };
const box = new THREE.BoxGeometry(1, 1, 1);
const inkU = { value: new THREE.Color('#140a26') };
// pose une liste de boîtes {pos, size, q, c} en deux InstancedMesh : remplissage + contour noir
function boxes(list, defines, fog = fogU, outline = true) {
  let geo = box;
  if (list.some(b => b.t)) { // style de façade par instance (0 : simple)
    geo = box.clone(); geo.setAttribute('btype', new THREE.InstancedBufferAttribute(new Float32Array(list.map(b => b.t || 0)), 1));
  }
  const bm = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ uniforms: { sunDir: { value: SUN }, sunC: { value: SUNC }, skyC: { value: TOP }, ...fog }, vertexShader: BV, fragmentShader: BF, defines }), list.length);
  const om = outline && new THREE.InstancedMesh(box, new THREE.ShaderMaterial({ uniforms: { ink: inkU, ...fog }, vertexShader: OV, fragmentShader: OF, side: THREE.BackSide }), list.length);
  const M = new THREE.Matrix4();
  list.forEach((b, k) => {
    M.compose(b.pos, b.q, b.size); bm.setMatrixAt(k, M); bm.setColorAt(k, b.c);
    if (!om) return;
    const t = Math.min(.9, Math.min(b.size.x, b.size.y, b.size.z) * .5);
    M.compose(b.pos, b.q, b.size.clone().addScalar(t)); om.setMatrixAt(k, M);
  });
  bm.frustumCulled = false; scene.add(bm);
  if (om) { om.frustumCulled = false; scene.add(om); }
  return bm;
}
const Q0 = new THREE.Quaternion();
const cityBM = boxes(B.concat(deco).map(b => ({ pos: b.min.clone().add(b.max).multiplyScalar(.5), size: b.max.clone().sub(b.min), q: Q0, c: b.c, t: b.t || 0 })));

// ---------- façades : clims sous les fenêtres, balcons empilés sur les immeubles classiques ----------
// calés sur la grille des fenêtres du shader (modules de 3,6 m, étages de 4,6 m) ; tirage à part pour ne pas changer la ville
{
  let sd = 991; const fr = () => { sd = sd + 0x6D2B79F5 | 0; let t = Math.imul(sd ^ sd >>> 15, 1 | sd); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const att = [], CW = 3.6, FH = 4.6, AC = new THREE.Color('#d8d4e8'), RAIL = new THREE.Color('#2a2250'), WZ = .2;
  for (const b of B) {
    const t = b.t; if (!t || t === 3 || att.length > 7000) continue; // pas de clims sur le verre
    const top = b.max.y, f0 = b.min.y < .5 ? 1 : Math.ceil(b.min.y / FH), f1 = Math.min(Math.floor((top - 1.4) / FH) - 1, 32);
    for (const [ax, s] of [['x', 1], ['x', -1], ['z', 1], ['z', -1]]) {
      const along = ax === 'x' ? 'z' : 'x', face = s > 0 ? b.max[ax] : b.min[ax];
      const u0 = b.min[along] + 1.2, u1 = b.max[along] - 1.2;
      for (let id = Math.ceil(u0 / CW - .5); (id + .5) * CW < u1; id++) {
        const u = (id + .5) * CW, stack = t === 4 && fr() < .14, stackTop = f0 + 2 + Math.floor(fr() * 12);
        for (let fl = f0; fl <= f1; fl++) {
          const yw = fl * FH + WZ * FH; // bas de la fenêtre
          const at = (out, y, su, sy, so, c) => {
            const pos = new V3(); pos[ax] = face + s * out; pos[along] = u; pos.y = y;
            const size = new V3(); size[ax] = so; size[along] = su; size.y = sy;
            if (!sousEcran(pos.x, pos.y, pos.z)) att.push({ pos, size, q: Q0, c });
          };
          if (stack && fl <= stackTop) { // balcon : dalle + garde-corps
            at(.55, yw - .12, CW * .86, .26, 1.1, b.c.clone().multiplyScalar(.8));
            at(1.06, yw + .38, CW * .86, .8, .08, RAIL);
          } else if (fr() < (t === 2 ? .02 : .04)) at(.36, yw - .5, 1.3, .8, .72, AC); // clim sous la fenêtre
        }
      }
    }
  }
  boxes(att, { NOWIN: '' });
}

// ---------- île, quais, ponts (décor sans fenêtres) ----------
const props = [];
const prop = (pos, size, c, q = Q0) => props.push({ pos, size, q, c: new THREE.Color(c) });
prop(new V3(0, -3.05, 0), new V3(ISL * 2, 6, ISL * 2), '#3a2d63'); // bloc de l'île, son haut juste sous le sol
const BRIDGES = [
  [new V3(1, 0, 0), new V3(0, 0, 1), -2.5 * P],
  [new V3(0, 0, -1), new V3(1, 0, 0), 1.5 * P],
  [new V3(-1, 0, 0), new V3(0, 0, 1), 3.5 * P],
  [new V3(0, 0, 1), new V3(1, 0, 0), -4.5 * P]
];
const X1 = new V3(1, 0, 0);
// ponts suspendus, d'une rive à l'autre : une rampe sur piles monte du quai jusqu'au tablier, à 24 au-dessus de l'eau (les bateaux
// tournent entre les ponts), deux pylônes sur leurs piles de pierre, câbles porteurs ancrés dans un massif sur chaque rive, suspentes,
// poutre en treillis sous le tablier. Chaussée, lampadaires et panneaux : 03b3. Tangibles jusqu'à la barrière (pont fermé, au ras de la
// rive d'en face) : on y court, on grimpe aux pylônes, on y accroche la laine. On peut tomber du tablier : PLOUF.
const BR_DH = 24, BR_RAMP = 150, BR_END = 640, BR_LOIN = 1400, BR_PYL = [180, 480], BR_HAUT = 92; // BR_HAUT : sommet des pylônes
const brH = s => s < BR_RAMP ? BR_DH * Math.max(0, s) / BR_RAMP : BR_DH; // hauteur du dessus du tablier
// câble porteur : travées de rive légèrement creusées, grande courbe au milieu
const brCable = s => { const [a, b] = BR_PYL, h = BR_HAUT - 2, bas = 31, m = (a + b) / 2; if (s >= a && s <= b) return bas + (h - bas) * ((s - m) / (b - m)) ** 2;
  const u = s < a ? s / a : (BR_END + 20 - s) / (BR_END + 20 - b), pied = s < a ? 5 : BR_DH + 3; return pied + (h - pied) * u - 26 * u * (1 - u); };
const BR_ZAX = new V3(0, 0, 1), fins = []; // fins : pièces minces (garde-corps, treillis lointain), sans trait d'encre
for (const [u, w, o] of BRIDGES) {
  const at = (s, l, y) => new V3().addScaledVector(u, ISL + s).addScaledVector(w, o + l).setY(y);
  const q = new THREE.Quaternion().setFromUnitVectors(X1, u), ROUGE = '#d2492f', SOMBRE = '#a83a2c', PIERRE = '#a79dc2', PIERRE2 = '#c3bada', POUTRE = '#4a3f7a';
  const box = (s0, s1, l0, l1, y0, y1) => { const a = at(s0, l0, y0), b = at(s1, l1, y1); const bb = addB(Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z), Math.min(y0, y1), Math.max(y0, y1), new THREE.Color('#3d3566')); bb.bridge = true; return bb; };
  const barre = (a, b, ep, c, fin, la = ep) => { const d = b.clone().sub(a), L = d.length(); (fin ? fins : props).push({ pos: a.clone().add(b).multiplyScalar(.5), size: new V3(L, ep, la), q: new THREE.Quaternion().setFromUnitVectors(X1, d.normalize()), c: new THREE.Color(c) }); };
  // --- rampe (dessin incliné + rampe de marche) puis tablier plat
  const ang = Math.atan2(BR_DH, BR_RAMP), qr = q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(BR_ZAX, ang)), rl = Math.hypot(BR_RAMP, BR_DH), L1 = BR_LOIN - BR_RAMP, mi = (BR_LOIN + BR_RAMP) / 2;
  prop(at(BR_RAMP / 2, 0, BR_DH / 2 - .6), new V3(rl, 1.2, 22), '#3d3566', qr);
  prop(at(mi, 0, BR_DH - .6), new V3(L1, 1.2, 22), '#3d3566', q);
  for (const l of [-10.9, 10.9]) { prop(at(BR_RAMP / 2, l, BR_DH / 2 - 1), new V3(rl, 2.2, .7), ROUGE, qr); prop(at(mi, l, BR_DH - 1), new V3(L1, 2.2, .7), ROUGE, q); } // longerons
  const a0 = at(0, -11, 0), a1 = at(BR_RAMP, 11, 0), ua = Math.abs(u.x) > .5 ? 'x' : 'z';
  RAMPS.push({ x0: Math.min(a0.x, a1.x), x1: Math.max(a0.x, a1.x), z0: Math.min(a0.z, a1.z), z1: Math.max(a0.z, a1.z), ax: ua, uLo: at(0, 0, 0)[ua], uHi: at(BR_RAMP, 0, 0)[ua], hLo: 0, hHi: BR_DH });
  box(BR_RAMP - .5, BR_END + 4, -11, 11, BR_DH - 6.2, BR_DH).guard = true; // pas de saut en arrivant en haut de la rampe
  for (const l of [-11.2, 11.2]) box(BR_RAMP, BR_END, l - .25, l + .25, BR_DH, BR_DH + 1.3).guard = true;
  // --- garde-corps ajourés : trois lisses et des potelets
  for (const l of [-11, 11]) {
    for (const [y, e] of [[1.25, .16], [.85, .07], [.45, .07]]) { barre(at(0, l, y), at(BR_RAMP, l, BR_DH + y), e, ROUGE, true); barre(at(BR_RAMP, l, BR_DH + y), at(BR_LOIN, l, BR_DH + y), e, ROUGE, true); }
    for (let s = 0; s <= 720; s += 3) fins.push({ pos: at(s, l, brH(s) + .62), size: new V3(.14, 1.25, .14), q: Q0, c: new THREE.Color(ROUGE) });
  }
  // --- poutre en treillis sous le tablier plat
  for (const l of [-10.4, 10.4]) {
    prop(at((BR_RAMP + BR_END) / 2, l, BR_DH - 5.8), new V3(BR_END - BR_RAMP, .7, .7), SOMBRE, q);
    for (let s = BR_RAMP, k = 0; s <= BR_END; s += 10, k++) { prop(at(s, l, BR_DH - 3.8), new V3(.5, 3.8, .5), SOMBRE, q); if (s < BR_END) barre(at(s, l, k % 2 ? BR_DH - 2 : BR_DH - 5.6), at(s + 10, l, k % 2 ? BR_DH - 5.6 : BR_DH - 2), .45, SOMBRE); }
  }
  for (let s = BR_RAMP; s <= BR_END; s += 20) prop(at(s, 0, BR_DH - 5.8), new V3(.6, .6, 20.8), SOMBRE, q);
  // --- culée et massifs d'ancrage sur le quai (le câble y plonge), puis sur la rive d'en face
  prop(at(9, 0, -2.6), new V3(18, 5, 24.5), PIERRE, q);
  for (const l of [-14.2, 14.2]) {
    prop(at(6, l, 1), new V3(15, 13, 5.2), PIERRE, q); prop(at(4.5, l, 8.1), new V3(9, 1.4, 5.8), PIERRE2, q); prop(at(6, l, -4), new V3(17, 5, 6.4), PIERRE2, q);
    box(-1.5, 13.5, l - 2.6, l + 2.6, -6, 7.5); box(0, 9, l - 2.9, l + 2.9, 7.4, 8.8);
    prop(at(BR_END + 24, l, BR_DH / 2 + 1), new V3(20, BR_DH + 10, 6), PIERRE, q);
  }
  // --- piles de la rampe, puis du viaduc sur l'autre rive : deux fûts et un chevêtre
  for (const s0 of [36, 66, 96, 126, 150, BR_END, 700, 780, 860, 940, 1020, 1100, 1180, 1260, 1340]) {
    const h = brH(s0) - (s0 === 150 || s0 === BR_END ? 6.2 : 1.6), e = s0 < 60 ? 1 : 2.2;
    prop(at(s0, 0, h - e / 2), new V3(3, e, 21), PIERRE2, q);
    for (const l of [-7.5, 7.5]) { prop(at(s0, l, (h - e - 7) / 2), new V3(2.4, h - e + 7, 3), PIERRE, q); prop(at(s0, l, -1.6), new V3(4.2, 2.6, 4.8), PIERRE2, q); if (s0 < BR_END) box(s0 - 1.2, s0 + 1.2, l - 1.5, l + 1.5, -6, h); }
  }
  // --- pylônes (tangibles : on y grimpe) : pile de pierre, jambes nervurées, bagues, traverses, croix sous le tablier
  for (const T of BR_PYL) {
    prop(at(T, 0, -2.5), new V3(9, 7, 34), PIERRE, q); box(T - 4.5, T + 4.5, -17, 17, -6, 1);
    for (const l of [-13, 13]) {
      prop(at(T, l, 2.6), new V3(8, 3.2, 8), PIERRE2, q); box(T - 4, T + 4, l - 4, l + 4, 1, 4.2);
      prop(at(T, l, BR_HAUT / 2), new V3(5, BR_HAUT, 5), ROUGE, q); box(T - 2.5, T + 2.5, l - 2.5, l + 2.5, -2, BR_HAUT);
      for (const k of [-1.35, 1.35]) { prop(at(T, l + k, BR_HAUT / 2 + 2), new V3(5.24, BR_HAUT - 8, .8), SOMBRE, q); prop(at(T + k, l, BR_HAUT / 2 + 2), new V3(.8, BR_HAUT - 8, 5.24), SOMBRE, q); } // nervures
      for (const y of [15, 47, 70]) prop(at(T, l, y), new V3(5.5, 1.3, 5.5), ROUGE, q);
      prop(at(T, l, BR_HAUT + .5), new V3(6.2, 1.4, 6.2), ROUGE, q); prop(at(T, l, BR_HAUT + 1.9), new V3(3.4, 1.8, 3.4), SOMBRE, q); box(T - 3.1, T + 3.1, l - 3.1, l + 3.1, BR_HAUT - .2, BR_HAUT + 1.2);
    }
    for (const [y, h] of [[52, 4], [BR_HAUT - 6, 6], [71, 3]]) { // traverses, avec leurs goussets
      prop(at(T, 0, y), new V3(4, h, 22), ROUGE, q); prop(at(T, 0, y), new V3(4.24, h * .4, 21), SOMBRE, q); box(T - 2, T + 2, -15.5, 15.5, y - h / 2, y + h / 2);
      for (const l of [-1, 1]) barre(at(T, l * 10.6, y - h / 2 - 3.2), at(T, l * 7, y - h / 2 + .2), 1.1, ROUGE, false, 3);
    }
    for (const k of [-1, 1]) barre(at(T, -10.8 * k, 3.6), at(T, 10.8 * k, BR_DH - 7), 1.3, ROUGE); prop(at(T, 0, BR_DH - 7.2), new V3(4, 1.8, 22), ROUGE, q); // croix
  }
  // --- câbles porteurs et suspentes
  const S1 = BR_END + 20;
  for (const l of [-12.4, 12.4]) for (let s = 0; s < S1; s += 10) {
    barre(at(s, l, brCable(s)), at(s + 10.3, l, brCable(s + 10.3)), .75, ROUGE);
    const dh = brH(s) - .4, hh = brCable(s) - dh;
    if (s > 10 && hh > 1.5 && !BR_PYL.some(T => Math.abs(T - s) < 6)) { fins.push({ pos: at(s, l, dh + hh / 2), size: new V3(.17, hh, .17), q: Q0, c: new THREE.Color('#e6b9b0') }); prop(at(s, l * .955, dh), new V3(.9, .7, 1.7), SOMBRE, q); }
    // point d'accroche pour la laine : une boîte invisible autour du câble (on la traverse, la caméra l'ignore)
    if (s % 20 === 0) { const y0 = Math.min(brCable(s), brCable(s + 20)) - 1.2, y1 = Math.max(brCable(s), brCable(s + 20)) + 1.2, c = box(s, s + 20, l - 1.2, l + 1.2, y0, y1); c.noCol = true; c.cable = true; }
  }
}
boxes(fins, { NOWIN: '' }, fogU, false);
const propBM = boxes(props, { NOWIN: '' });

// ---------- villes lointaines sur les côtes d'en face (décor, inaccessibles) ----------
// leur propre brume, plus longue : on les voit en silhouettes délavées au lieu de disparaître
const FAR_IN = ISL + 650, FAR_OUT = 2750;
const fogFar = { fogCol: { value: FOG }, fogNear: { value: 650 }, fogFar: { value: 3100 }, lum: lumU, night: nightU, fogSun: { value: SUN }, fogGlow: { value: GLOW } };
const far = [];
{
  seed = 2024;
  const C = 64;
  for (let x = -FAR_OUT; x <= FAR_OUT; x += C) for (let z = -FAR_OUT; z <= FAR_OUT; z += C) {
    const e = Math.max(Math.abs(x), Math.abs(z)), r = Math.hypot(x, z);
    if (e < FAR_IN || r > FAR_OUT || rnd() > .6) continue;
    const pos = new V3(x, 0, z);
    if (BRIDGES.some(([u, w, o]) => Math.abs(pos.dot(w) - o) < 45 && pos.dot(u) > 0)) continue; // les ponts arrivent dans une avenue
    // plus haut vers le cœur de chaque côte, plus bas près de l'eau
    const k = Math.min(1, (e - FAR_IN) / 700);
    const h = 18 + rnd() * 50 + k * rnd() * 110 + (rnd() < .05 ? 120 : 0);
    const w = 26 + rnd() * 30, d = 26 + rnd() * 30;
    far.push({ pos: pos.setY(h / 2), size: new V3(w, h, d), q: Q0, c: PAL[Math.floor(rnd() * PAL.length)] });
  }
  // un quai sombre sous chaque rive pour qu'elles ne flottent pas sur l'eau
  for (const s of [-1, 1]) {
    far.push({ pos: new V3(s * (FAR_IN + 1000), -1, 0), size: new V3(2000 + 60, 2.2, FAR_OUT * 2), q: Q0, c: new THREE.Color('#2a2050') });
    far.push({ pos: new V3(0, -1, s * (FAR_IN + 1000)), size: new V3(FAR_OUT * 2, 2.2, 2000 + 60), q: Q0, c: new THREE.Color('#2a2050') });
  }
}
const farBM = boxes(far, undefined, fogFar, false);

// mer
const water = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), new THREE.ShaderMaterial({
  uniforms: { ...fogU, time: { value: 0 } },
  vertexShader: `varying vec3 vW; varying float vF; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vec4 mv=viewMatrix*w; vF=-mv.z; gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `uniform vec3 fogCol; uniform float fogNear, fogFar, time, lum, night; varying vec3 vW; varying float vF;
  ${FOGF}
  float hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  void main(){
   vec2 p=vW.xz; float t=time;
   // vaguelettes : trois trains d'ondes croisés donnent la normale (pas de géométrie, tout dans le shader)
   float a1=p.x*.045+p.y*.02+t*.9, a2=p.y*.055-p.x*.025-t*.7, a3=(p.x+p.y)*.13+t*1.9;
   vec3 n=normalize(vec3(cos(a1)*.09+cos(a3)*.035, 1., cos(a2)*.1+cos(a3)*.035));
   vec3 V=normalize(cameraPosition-vW);
   float fres=pow(1.-max(dot(n,V),0.),4.);
   // profondeur : plus sombre au large ; le ciel s'y reflète surtout en rasant (Fresnel)
   vec3 deep=mix(vec3(.08,.06,.24),vec3(.04,.26,.5),(1.-night)*.85)*lum;
   vec3 skyR=mix(vec3(.3,.55,.85),vec3(.2,.18,.45),night)*lum;
   vec3 c=mix(deep,skyR,clamp(.06+fres*.9,0.,.65));
   // aplats BD : deux tons selon la pente des vagues
   c*=mix(.9,1.07,step(0.,sin(a1)+sin(a2)*.8));
   // crêtes : traits clairs qui dérivent
   float w=sin(p.x*.035+t*.7)*sin(p.y*.045-t*.5);
   float st=step(.94,fract(p.y*.07+w*.7+sin(p.x*.011+t*.2)*2.));
   c=mix(c,mix(vec3(1.,.75,.78),vec3(.85,.92,1.),1.-night),st*.22);
   // éclat du soleil : un reflet net, découpé (style BD), qui scintille
   vec3 R=reflect(-V,n); float g=max(dot(R,normalize(fogSun)),0.);
   c+=vec3(1.,.93,.78)*step(.993,g)*(.7+.3*sin(t*9.+p.x))*(1.-night*.85);
   // écume le long des quais de l'île (et des berges du bassin : rien, il est à l'intérieur)
   float e=max(abs(vW.x),abs(vW.z))-${ISL.toFixed(1)};
   if(e>0.){
    float fm=step(.55,fract(e*.16-t*.45+sin(p.x*.06+p.y*.05)*.35))*(1.-smoothstep(2.,16.,e));
    c=mix(c,vec3(.95,.97,1.)*lum,max(fm*.55,1.-smoothstep(0.,2.5,e)));
    // la nuit : les lumières de la ville se reflètent en traînées qui ondulent près du rivage
    float col=floor(p.x*.22)+floor(p.y*.22)*7.;
    float lit=step(.78,hh(vec2(col,3.)))*step(.45,fract(e*.35+sin(t*2.+col)*.2));
    c+=mix(vec3(1.,.72,.35),vec3(.4,.9,1.),step(.85,hh(vec2(col,9.))))*lit*night*.4*(1.-smoothstep(5.,90.,e));
   }
   gl_FragColor=vec4(fogMix(c,fogCol,fogNear,fogFar,vF,vW),1.); }`
}));
water.rotation.x = -Math.PI / 2; water.position.y = -2;
scene.add(water);

// sol de l'île : rues, trottoirs, promenade au bord de l'eau
// slab : le même dessin, posé sur le dessus des dalles de trottoir (pavés, bordure claire) ; flancs = pierre de bordure
const groundMatOf = slab => new THREE.ShaderMaterial({
  uniforms: { ...fogU },
  vertexShader: `varying vec3 vW; varying float vF; varying float vNy; void main(){ vec4 w=modelMatrix*${slab ? 'instanceMatrix*' : ''}vec4(position,1.); vW=w.xyz; vNy=normal.y; vec4 mv=viewMatrix*w; vF=-mv.z; gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `uniform vec3 fogCol; uniform float fogNear, fogFar, lum, night; varying vec3 vW; varying float vF; varying float vNy;
  ${FOGF}${ECLF}
  void main(){ float P=${P}.,S=${BS}.; vec2 q=mod(vW.xz+S*.5,P); bool bx=q.x<S, bz=q.y<S; vec3 c;
   if(bx&&bz){ c=vec3(.36,.28,.5); if(q.x<1.2||q.x>S-1.2||q.y<1.2||q.y>S-1.2) c=vec3(.12,.08,.2); }
   else { c=vec3(.17,.13,.27); vec2 r=q-S-${RD / 2}.;
    if(!bx&&bz&&abs(r.x)<.3&&fract(vW.z/9.)<.5) c=vec3(1.,.82,.3);
    if(bx&&!bz&&abs(r.y)<.3&&fract(vW.x/9.)<.5) c=vec3(1.,.82,.3);
    if(!bx&&!bz){ float s=(abs(r.x)>8.)?fract(vW.z/2.):fract(vW.x/2.); if((abs(r.x)>8.||abs(r.y)>8.)&&s<.5) c=vec3(.85,.8,.95); }
   }
   ${slab ? `if(vNy<.5){ c=vec3(.6,.56,.72); if(vW.y<.06) c=vec3(.12,.08,.2); }
   else { vec2 qb=mod(vW.xz+${WALK_H.toFixed(1)},P); float eb=min(min(qb.x,qb.y),min(${(2 * WALK_H).toFixed(1)}-qb.x,${(2 * WALK_H).toFixed(1)}-qb.y));
    vec2 g=fract(vW.xz/2.6); c=vec3(.42,.35,.56); if(g.x<.035||g.y<.035) c=vec3(.34,.27,.47);
    if(eb<.65) c=vec3(.68,.64,.8); if(eb<.1) c=vec3(.12,.08,.2); }` : ''}
   if(vW.x>${PARK.x0.toFixed(1)}&&vW.x<${PARK.x1.toFixed(1)}&&vW.z>${PARK.z0.toFixed(1)}&&vW.z<${PARK.z1.toFixed(1)}){
    vec2 cc=vW.xz-vec2(${PARK.cx.toFixed(1)},${PARK.cz.toFixed(1)}); float r=length(cc);
    float g=fract(sin(dot(floor(vW.xz*.6),vec2(12.9,78.2)))*437.5);
    c=vec3(.3,.56,.42)*(.92+.1*g);                                                 // pelouse
    if(abs(r-34.)<2.4||(r>36.&&abs(abs(cc.x)-abs(cc.y))<1.8)) c=vec3(.88,.76,.6);  // allées : un cercle et deux diagonales
    float m=min(min(vW.x-(${PARK.x0.toFixed(1)}),${PARK.x1.toFixed(1)}-vW.x),min(vW.z-(${PARK.z0.toFixed(1)}),${PARK.z1.toFixed(1)}-vW.z));
    if(m<2.5) c=vec3(.2,.4,.32); if(m<.8) c=vec3(.12,.08,.2);                     // haie et bordure
   }
   float e=max(abs(vW.x),abs(vW.z));
   if(e>${EDGE.toFixed(1)}){ c=vec3(.42,.32,.55); vec2 t=fract(vW.xz/3.); if(t.x<.06||t.y<.06) c*=.85; }
   if(e>${(ISL - 1.6).toFixed(1)}) c=vec3(.12,.08,.2);
   if(e>${(ISL - 1).toFixed(1)}) c=vec3(1.,.82,.3);
   vec3 k=mix(c,vec3(dot(c,vec3(.33))),.6); c=c*lum+(k*(1.15-.8*k)+.06)*eclaire(vW,vec3(0.,1.,0.));
   gl_FragColor=vec4(fogMix(c,fogCol,fogNear,fogFar,vF,vW),1.); }`
});
const ground = new THREE.Mesh(new THREE.PlaneGeometry(ISL * 2, ISL * 2), groundMatOf(false));
ground.rotation.x = -Math.PI / 2;
scene.add(ground);
// dalles de trottoir : tangibles (on monte la bordure sans sauter, voir floorStep) ; le parc garde sa pelouse, entourée d'un trottoir
{
  const addWalk = (x0, z0, x1, z1) => { const b = addB(x0, z0, x1, z1, 0, CURB); b.walk = true; WALKS.push(b); };
  for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) {
    const cx = i * P, cz = j * P;
    if (cx > PARK.x0 && cx < PARK.x1 && cz > PARK.z0 && cz < PARK.z1) continue;
    addWalk(cx - WALK_H, cz - WALK_H, cx + WALK_H, cz + WALK_H);
  }
  const k = WALK_H - BS / 2;
  addWalk(PARK.x0 - k, PARK.z0 - k, PARK.x1 + k, PARK.z0); addWalk(PARK.x0 - k, PARK.z1, PARK.x1 + k, PARK.z1 + k);
  addWalk(PARK.x0 - k, PARK.z0, PARK.x0, PARK.z1); addWalk(PARK.x1, PARK.z0, PARK.x1 + k, PARK.z1);
}
const walkM = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), groundMatOf(true), WALKS.length); walkM.frustumCulled = false;
WALKS.forEach((b, i) => walkM.setMatrixAt(i, new THREE.Matrix4().compose(new V3().addVectors(b.min, b.max).multiplyScalar(.5), new THREE.Quaternion(), new V3().subVectors(b.max, b.min))));
scene.add(walkM);
const floorY = (x, z) => WALKS.some(b => x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z) ? CURB : placeH(x, z);

// sky
const sky = new THREE.Mesh(new THREE.SphereGeometry(3000, 32, 16), new THREE.ShaderMaterial({
  uniforms: { top: { value: TOP }, hor: { value: FOG }, sun: { value: SUN }, stars: { value: 1 }, sunCol: { value: new THREE.Color(1, .88, .6) }, glow: { value: GLOW } }, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: `varying vec3 vD; void main(){ vD=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform vec3 top,hor,sun,sunCol,glow; uniform float stars; varying vec3 vD;
  void main(){ vec3 d=normalize(vD); float y=d.y; vec3 c=mix(hor,top,smoothstep(-.02,.5,y));
   float s=max(dot(d,sun),0.); c+=glow*pow(s,10.)*.7; c=mix(c,sunCol,smoothstep(.996,.998,s));
   vec3 g=floor(d*260.); float st=fract(sin(dot(g,vec3(12.9,78.2,37.7)))*43758.5); c+=step(.9975,st)*smoothstep(.25,.6,y)*.8*stars;
   gl_FragColor=vec4(c,1.); }`
}));
scene.add(sky);

// lights + toon material
const hemi = new THREE.HemisphereLight(0xa89cff, 0x4a2050, 0.85); scene.add(hemi);
const dl = new THREE.DirectionalLight(0xffc9a0, 1.5); dl.position.copy(SUN).multiplyScalar(100); scene.add(dl);
const grad = new THREE.DataTexture(new Uint8Array([70, 70, 70, 255, 160, 160, 160, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
const toon = c => new THREE.MeshToonMaterial({ color: c, gradientMap: grad });
const inkMat = new THREE.MeshBasicMaterial({ color: 0x140a26, side: THREE.BackSide });
const withInk = (mesh, s = 1.12) => { const o = new THREE.Mesh(mesh.geometry, inkMat); o.scale.setScalar(s); mesh.add(o); return mesh; };

