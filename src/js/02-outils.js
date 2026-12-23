// ---------- palette ----------
const FOG = new THREE.Color('#b0559a'), TOP = new THREE.Color('#1d1450');
const SUN = new V3(-0.55, 0.32, -0.75).normalize();
const PAL = ['#4a3aa8', '#6b3fa0', '#2f5f9e', '#8a2f7a', '#2c7a8c', '#5b4bc4', '#3b2f7a', '#a8457f', '#35488f'].map(c => new THREE.Color(c));
const FN = 200, FF = 950;
scene.fog = new THREE.Fog(FOG, FN, FF);
// lueur du soleil dans la brume et couleur de la lumière directe (suivies par le cycle jour/nuit)
const GLOW = new THREE.Color(1, .55, .3), SUNC = new THREE.Color('#ffc9a0');
// brume « atmosphérique » commune à tous les shaders : légère de près, épaisse au loin (courbe exponentielle),
// moins dense en hauteur (les cimes se détachent), et réchauffée dans la direction du soleil
const FOGF = `uniform vec3 fogSun, fogGlow;
float fogF(float near,float far,float d,float y){ float s=near*.3; float x=max(d-s,0.)/(far-s);
 return (1.-exp(-x*x*3.5))*mix(1.,.75,smoothstep(25.,280.,y)); }
vec3 fogMix(vec3 c,vec3 fc,float near,float far,float d,vec3 w){ vec3 vd=normalize(w-cameraPosition);
 vec3 col=fc+fogGlow*pow(max(dot(vd,fogSun),0.),5.)*.5; return mix(c,col,fogF(near,far,d,w.y)); }`;
// même courbe pour les matériaux de three (héros, arbres, voitures…), pour qu'ils se fondent pareil
// liseré de lumière BD sur les matériaux cartoon : le bord des formes s'éclaire de la couleur du ciel (brume),
// net comme un aplat ; il suit donc tout seul le jour, le crépuscule et la nuit
THREE.ShaderChunk.output_fragment = `#if defined( TOON ) && defined( USE_FOG )
{ float rimF = 1.0 - clamp( dot( normalize( normal ), normalize( vViewPosition ) ), 0.0, 1.0 );
  outgoingLight += ( fogColor * 0.9 + 0.06 ) * smoothstep( 0.62, 0.8, rimF ) * 0.38; }
#endif
` + THREE.ShaderChunk.output_fragment;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
 float fs=fogNear*.3; float fx=max(vFogDepth-fs,0.)/(fogFar-fs);
 gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,1.-exp(-fx*fx*3.5));
#endif`;

// ---------- éclairage de la ville ----------
// La lumière des lampadaires, vitrines, écrans et phares est peinte dans deux images vues du ciel (13i2-lumieres.js) : une fixe pour
// toute la ville, une petite autour du chat pour les phares. Chaque surface y lit combien de lumière elle reçoit, et de quel côté.
// Quel que soit le nombre de lampes, le coût est le même.
const ECL = { eclV: { value: null }, eclD: { value: null }, eclP: { value: new THREE.Vector2(1e-4, 0) }, eclZ: { value: new V3(0, 0, .01) } }; // eclP : 1 / côté de l'image fixe, force ; eclZ : centre et 1 / côté de l'autre
const ECLF = `uniform sampler2D eclV, eclD; uniform vec2 eclP; uniform vec3 eclZ;
vec3 eclA(vec2 q, float hv, float hd){ vec2 u=(q-eclZ.xy)*eclZ.z; vec2 b=step(abs(u),vec2(.49));
 vec3 a=texture2D(eclV,q*eclP.x+.5).rgb*2.*hv+texture2D(eclD,u+.5).rgb*2.*hd*b.x*b.y; return a*1.2/(1.+.45*a); }
vec3 eclaire(vec3 w, vec3 n){ if(eclP.y<.01||w.y>16.) return vec3(0.);
 float hv=1.-smoothstep(5.,16.,w.y), hd=1.-smoothstep(1.2,5.,w.y); vec2 q=w.xz+n.xz*1.2; vec3 a=eclA(q,hv,hd);
 if(n.y>.95) return a*eclP.y;
 float l=dot(a,vec3(.4)); vec2 g=vec2(dot(eclA(q+vec2(2.,0.),hv,hd),vec3(.4))-l,dot(eclA(q+vec2(0.,2.),hv,hd),vec3(.4))-l)/(l+.04);
 float t=dot(n,normalize(vec3(g.x*1.6,.5,g.y*1.6))); // d'où vient la lumière : d'en haut, et du côté le plus clair
 return a*eclP.y*(.5+.3*smoothstep(-.1,.02,t)+.4*smoothstep(.5,.6,t)); }
`;
// tous les matériaux cartoon la reçoivent, y compris ceux qui ont leur propre retouche du shader
THREE.ShaderChunk.gradientmap_pars_fragment += '\n' + ECLF;
THREE.ShaderChunk.output_fragment = `#ifdef TOON
{ mat3 vI = mat3(viewMatrix); outgoingLight += (diffuseColor.rgb * 1.35 + .04) * eclaire(cameraPosition - vViewPosition * vI, normalize(normal * vI)); }
#endif
` + THREE.ShaderChunk.output_fragment;
Object.defineProperty(THREE.MeshToonMaterial.prototype, 'onBeforeCompile', {
  get() { return this._retouche || (s => { Object.assign(s.uniforms, ECL); }); },
  set(f) { const g = (s, r) => { f.call(this, s, r); Object.assign(s.uniforms, ECL); }; g.toString = () => f.toString(); this._retouche = g; },
});

// ---------- seeded random ----------
let seed = 7;
const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

