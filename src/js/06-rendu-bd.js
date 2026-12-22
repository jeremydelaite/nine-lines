// ---------- post (comic shader) ----------
const rt = new THREE.WebGLRenderTarget(2, 2, { samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); // mipmaps : servent au halo
const postMat = new THREE.ShaderMaterial({
  uniforms: { tD: { value: rt.texture }, res: { value: new THREE.Vector2(1, 1) }, spd: { value: 0 }, time: { value: 0 }, hurt: { value: 0 }, blur: { value: 0 }, bloom: { value: .2 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
  fragmentShader: `uniform sampler2D tD; uniform vec2 res; uniform float spd,time,hurt,blur,bloom; varying vec2 vUv;
  float hh(float n){return fract(sin(n)*43758.5453);}
  void main(){ vec2 d=vUv-.5; float ca=.0015+spd*.006;
   vec3 c=vec3(texture2D(tD,vUv+d*ca).r,texture2D(tD,vUv).g,texture2D(tD,vUv-d*ca).b);
   // flou radial de vitesse : le centre reste net, les bords filent vers l'extérieur
   if(blur>.01){ float bl=blur*.022*smoothstep(.2,.6,length(d)); vec3 acc=c;
    for(int i=1;i<6;i++){ acc+=texture2D(tD,vUv-d*bl*float(i)).rgb; } c=acc/6.; }
   // halo : l'image floutée (niveaux de mipmap) ajoutée selon sa brillance → fenêtres, néons et ciel lumineux rayonnent
   vec3 b1=texture2D(tD,vUv,3.5).rgb, b2=texture2D(tD,vUv,5.5).rgb; vec3 bw=b1*.55+b2*.45;
   c+=bw*bw*bloom*1.7;
   // étalonnage : ombres un peu bleutées, lumières chaudes, contraste doux en S, couleurs un peu plus vives
   float L0=dot(c,vec3(.299,.587,.114));
   c=mix(c,c*vec3(.9,.94,1.1),(1.-smoothstep(0.,.45,L0))*.6);
   c=mix(c,c*vec3(1.07,1.,.9),smoothstep(.45,1.,L0)*.6);
   c=clamp(c,0.,1.); c=mix(c,c*c*(3.-2.*c),.25);
   c=mix(vec3(dot(c,vec3(.299,.587,.114))),c,1.1);
   float l=dot(c,vec3(.299,.587,.114));
   float cs=max(3.,res.y/170.); vec2 q=mat2(.7071,-.7071,.7071,.7071)*(vUv*res)/cs;
   float dd=length(fract(q)-.5); float rad=clamp((.6-l)*.95,0.,.55);
   c*=1.-(1.-smoothstep(rad-.07,rad,dd))*.2; // trame BD, discrète
   float a=atan(d.y,d.x); float id=floor(a*55.);
   float ln=step(.9-spd*.1,hh(id*3.1+floor(time*16.)))*smoothstep(.36-spd*.1,.62,length(d))*min(1.,spd*1.6);
   c=mix(c,vec3(1.,.98,.92),ln*.62); // traits de vitesse BD, bien visibles aussi la nuit
   c*=1.-dot(d,d)*.45;
   // choc : voile rougeâtre qui part des bords de l'écran (aucun dégât, juste la sensation)
   float hv=hurt*(.35+.65*smoothstep(.12,.7,length(d)));
   c=mix(c,vec3(.85,.08,.16)+c*.25,hv*.7);
   gl_FragColor=vec4(c,1.); }`
});
const postScene = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat));

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(DPR); renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  rt.setSize(Math.floor(w * DPR), Math.floor(h * DPR)); postMat.uniforms.res.value.set(w * DPR, h * DPR);
}
addEventListener('resize', resize); resize();

