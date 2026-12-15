import * as T from './three.bundle.js';
import GLB64 from './models.js';
import {MeshoptDecoder} from './meshopt.js';
const $=s=>document.querySelector(s);
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const D=Math.PI/180;
const pic=$('#pic'),cv=$('#gl');
const sleep=ms=>new Promise(r=>setTimeout(r,RM?Math.min(ms,80):ms));
const ease=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2, easeOut=t=>1-Math.pow(1-t,3);
const b64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer;
const parse=s=>new Promise((res,rej)=>MeshoptDecoder.ready.then(()=>new T.GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parse(b64(s),'',res,rej)));

/* everything is authored in Blender's Z-up space inside group Z */
let R,comp,bloom,scene,cam,Z,water,tube,sticks=[],jiao=[],lights=[],JH=0,ok3d=true,ready=false;
let lanterns=[],neons=[],flames=[],floats=[],atmo=[],dust,clock=new T.Clock();
const zu=(x,y,z)=>new T.Vector3(x,z,-y);
// desktop: the step panel covers the lower part, so these shots aim higher to sit the props lower in view
const SHOTS_D={home:{p:[0,-34,5.6],t:[0,0,4.7]},deal:{p:[0,-13.5,5.3],t:[0,-4.6,3.3]},toss:{p:[0,-16.5,4.9],t:[0,-7.2,1.35]}};
const SHOTS_M={deal:{p:[0,-15,5.5],t:[0,-4.6,2.95]}};
const SHOTS={home:{p:[0,-34,5.4],t:[0,0,3.6]},shake:{p:[0,-19.5,6.2],t:[0,-5.2,3.2]},toss:{p:[0,-16.5,4.4],t:[0,-7.2,.6]},deal:{p:[0,-13.5,4.9],t:[0,-4.6,2.45]}};
const camS={p:new T.Vector3(...SHOTS.home.p),t:new T.Vector3(...SHOTS.home.t)};
const look={px:0,py:0,sx:0,sy:0,drag:0};

/* ---------- tweens run inside the render loop ---------- */
const tweens=new Set();
const FTQ=new URLSearchParams(location.search).get('ft');
function tween(dur,fn){return new Promise(res=>{if(RM||!ok3d||!ready){fn(FTQ&&ready&&dur>1000?+FTQ:1);if(RM)draw();return res()}tweens.add({t0:performance.now(),dur,fn,res})})}

export const CH=/church/.test(location.search);
function envTex(){const c=document.createElement('canvas');c.width=1024;c.height=512;const g=c.getContext('2d');
 const gr=g.createLinearGradient(0,0,0,512);(CH?[[0,'#5a6cff'],[.48,'#2237ff'],[.52,'#9aa8ff'],[.7,'#1a24a8'],[1,'#0a0d3a']]:[[0,'#ff6ab4'],[.48,'#f33c95'],[.52,'#ffa6d6'],[.7,'#c0307a'],[1,'#4a0524']]).forEach(([a,b])=>gr.addColorStop(a,b));
 g.fillStyle=gr;g.fillRect(0,0,1024,512);
 const strip=(x,w,col,y0=120,y1=330)=>{g.fillStyle=col;g.fillRect(x,y0,w,y1-y0)};
 strip(500,26,'#ffffff');strip(430,40,'#ff4fc0');strip(590,34,'#4a63ff');strip(250,60,'#ff9ad0',60,250);strip(780,70,'#6f84ff',80,260);
 const t=new T.CanvasTexture(c);t.mapping=T.EquirectangularReflectionMapping;t.colorSpace=T.SRGBColorSpace;return t}
function dotTex(){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),gr=g.createRadialGradient(32,32,0,32,32,32);
 gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.3,'rgba(255,200,230,.6)');gr.addColorStop(1,'rgba(255,120,190,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);return new T.CanvasTexture(c)}

const screenMat=new T.ShaderMaterial({uniforms:{t:{value:0}},
 vertexShader:'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'varying vec3 p;uniform float t;void main(){float s=.5+.5*sin(p.y*46.+t*6.);vec3 a=vec3(.95,.12,.5),b=vec3(1.,.72,.9);gl_FragColor=vec4(mix(a,b,s*s),1.);}'});

/* water: planar reflection, wind ripples, plus rings where you tap */
const WaterShader={uniforms:{color:{value:null},tDiffuse:{value:null},textureMatrix:{value:null},time:{value:0},rip:{value:[0,1,2,3].map(()=>new T.Vector3(0,0,-99))}},
 vertexShader:`uniform mat4 textureMatrix;varying vec4 vUv;varying vec2 vP;
 #include <common>
 void main(){vUv=textureMatrix*vec4(position,1.);vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform vec3 color;uniform sampler2D tDiffuse;uniform float time;uniform vec3 rip[4];varying vec4 vUv;varying vec2 vP;
 void main(){vec2 p=vP;
  vec2 d=vec2(sin(p.y*2.3+time*1.1)*.6+sin(p.x*.6+p.y*4.1-time*1.7)*.4, cos(p.y*3.1-time*.9)*.5)*.0035;
  float ring=0.;
  for(int i=0;i<4;i++){float age=time-rip[i].z;if(age>0.&&age<4.){float r=length(p-rip[i].xy);float w=sin(r*7.-age*9.)*exp(-abs(r-age*1.3)*2.2)*(1.-age/4.);d+=normalize(p-rip[i].xy+1e-4)*w*.045;ring+=max(w,0.)*.5;}}
  vec4 uv=vUv;uv.xy+=d*uv.w;
  vec3 base=texture2DProj(tDiffuse,uv).rgb;
  float band=smoothstep(.55,1.,sin(p.y*9.+sin(p.x*.8+time)*2.+time*.6))*.025;
  vec3 col=mix(color,base,.82)+${CH?'vec3(.6,.7,1.)':'vec3(1.,.45,.75)'}*(band+ring*.35);
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`};

/* ---------- quality tiers: 2 high (desktop) · 1 mid (phones/tablets) · 0 low (weak phones) ---------- */
const TIERS=[{dpr:1,shadow:512,refl:[256,128],dust:90,floats:22,bloom:false},{dpr:1.25,shadow:1024,refl:[512,256],dust:160,floats:34,bloom:true},{dpr:1.5,shadow:2048,refl:[1024,512],dust:260,floats:46,bloom:true}];
function pickTier(){const qp=new URLSearchParams(location.search).get('q');if(qp!==null&&TIERS[+qp])return +qp;
 const coarse=matchMedia('(pointer:coarse)').matches,small=Math.min(screen.width,screen.height)<820;
 const mem=navigator.deviceMemory||8,cpu=navigator.hardwareConcurrency||8;
 if((coarse||small)&&(mem<=3||cpu<=4))return 0;if(coarse||small)return 1;if(mem<=4||cpu<=4)return 1;return 2}
let tier=pickTier(),useComp=TIERS[tier].bloom;
export function quality(){return tier}
function applyTier(t){tier=t;const q=TIERS[t];R.setPixelRatio(Math.min(devicePixelRatio,q.dpr));useComp=q.bloom;if(bloom)bloom.enabled=q.bloom;
 if(water)water.getRenderTarget().setSize(q.refl[0],q.refl[1]);resize()}
export async function init3d(){
 try{R=new T.WebGLRenderer({canvas:cv,antialias:tier>0,powerPreference:tier>0?'high-performance':'default'})}catch(e){ok3d=false;return}
 R.outputColorSpace=T.SRGBColorSpace;R.toneMapping=T.NoToneMapping;R.shadowMap.enabled=true;R.shadowMap.type=tier>0?T.PCFSoftShadowMap:T.PCFShadowMap;
 R.setPixelRatio(Math.min(devicePixelRatio,TIERS[tier].dpr));
 scene=new T.Scene();const BG=CH?0x2237ff:0x6a0838;if(CH)document.documentElement.classList.add('church');scene.background=new T.Color(BG);scene.fog=new T.Fog(BG,45,110);
 Z=new T.Group();Z.rotation.x=-Math.PI/2;scene.add(Z);
 const pm=new T.PMREMGenerator(R);scene.environment=pm.fromEquirectangular(envTex()).texture;scene.environmentIntensity=1.1;
 cam=new T.PerspectiveCamera(30,2,.1,300);
 const key=new T.DirectionalLight(0xffd6ea,1.3);key.position.set(-6,-12,16);key.target.position.set(0,-3,0);Z.add(key,key.target);
 key.castShadow=true;Object.assign(key.shadow.camera,{left:-16,right:16,top:16,bottom:-16,near:1,far:70});key.shadow.mapSize.set(TIERS[tier].shadow,TIERS[tier].shadow);key.shadow.bias=-.0004;key.shadow.normalBias=.02;
 Z.add(new T.HemisphereLight(0xff8cc8,0x5a0a30,1.0));
 const pinkL=new T.DirectionalLight(0xff4fc0,1.2);pinkL.position.set(-9,-9,7);Z.add(pinkL);
 const fill=new T.DirectionalLight(0x5a70ff,1.3);fill.position.set(10,-6,5);Z.add(fill);
 const altarL=new T.PointLight(0xffc27a,2,9,1.5);altarL.position.set(0,-3.4,5.2);Z.add(altarL);
 // temple
 const tg=await parse((await import(CH?'./church3d.js':'./temple3d.js')).default);Z.add(tg.scene);
 // brand on the temple plaque: FU-WAVE logo (from the page's own SVG) replaces the old 求籤 text
 {const src=document.querySelectorAll('.top svg path');if(src.length){const c=document.createElement('canvas');c.width=1024;c.height=672;const x=c.getContext('2d');
  x.scale(1024/1030,672/675);x.translate(-110,-290);x.fillStyle='#ffc24a';src.forEach(p=>x.fill(new Path2D(p.getAttribute('d')),'evenodd'));
  const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=4;
  const pl=new T.Mesh(new T.PlaneGeometry(1.26,.82),new T.MeshBasicMaterial({map:tx,transparent:true,color:new T.Color(1.25,1.15,1.05)}));
  pl.rotation.x=Math.PI/2;pl.position.set(0,-1.88,4.85);if(!CH)Z.add(pl);
  tg.scene.traverse(o=>{if(o.isMesh&&/^Text/.test(o.name)&&Math.abs(o.position.z-4.85)<.2)o.visible=false})}}
 tg.scene.traverse(o=>{if(!o.isMesh)return;o.castShadow=o.receiveShadow=true;const n=o.name.replace(/\.?\d{3}$/,''),m=o.material;
  if(n==='lantern'){o.material=m.clone();o.material.emissive.setRGB(1,.06,.03);o.material.emissiveIntensity=2.4;lanterns.push(o);o.userData.ph=Math.random()*6;o.castShadow=false}
  if(m&&m.name==='chrome'){m.metalness=1;m.roughness=.08;m.color.setRGB(.92,.92,.96)}
  if(m&&/^neon/.test(m.name)){const pk=/pink/.test(m.name);o.material=new T.MeshBasicMaterial({color:/glow/.test(m.name)?new T.Color(1.6,.75,1.2):pk?new T.Color(1.5,.3,.75):new T.Color(.35,.5,2.2)});o.userData.base=o.material.color.clone();o.userData.ph=Math.random()*6;o.castShadow=false;neons.push(o)}
  if(n==='flame'){flames.push(o);o.castShadow=false;o.material=new T.MeshBasicMaterial({color:new T.Color(1.6,1.1,.5)})}
  if(m&&m.name==='gold'){m.metalness=1;m.roughness=.25}
  if(m&&m.name==='lacquer'){m.roughness=.22}});
 // water
 const sz=new T.Vector2();R.getSize(sz);
 water=new T.Reflector(new T.PlaneGeometry(180,100),{shader:WaterShader,color:new T.Color(CH?0x080c3c:0x3a0322),textureWidth:TIERS[tier].refl[0],textureHeight:TIERS[tier].refl[1],clipBias:.003});
 water.position.set(0,15,-.1);Z.add(water);
 // floating lights
 const fg=new T.SphereGeometry(.13,12,8),fm=new T.MeshBasicMaterial({color:new T.Color(2.6,.9,.3)});
 let sd=11;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;
 for(let i=0;i<TIERS[tier].floats;i++){let x,y;do{x=(rnd()-.5)*50;y=-18+rnd()*34}while((Math.abs(x)<9&&y>-11&&y<5)||(Math.abs(x)>9.5&&Math.abs(x)<15&&y>.3&&y<6.5));
  const m=new T.Mesh(fg,fm);m.scale.set(1,1,.4);m.position.set(x,y,-.08);m.userData={x,y,ph:rnd()*6,sp:.1+rnd()*.25};Z.add(m);floats.push(m)}
 // drifting sparks
 const N=TIERS[tier].dust,pos=new Float32Array(N*3),sp=new Float32Array(N);for(let i=0;i<N;i++){pos[i*3]=(rnd()-.5)*34;pos[i*3+1]=-16+rnd()*22;pos[i*3+2]=rnd()*12;sp[i]=.15+rnd()*.4}
 const pg=new T.BufferGeometry();pg.setAttribute('position',new T.BufferAttribute(pos,3));
 dust=new T.Points(pg,new T.PointsMaterial({size:.16,map:dotTex(),color:0xffc4e6,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:true}));dust.userData.sp=sp;Z.add(dust);
 // atmosphere: temple = incense smoke curling up off the altar (向煙問); church = shafts of light falling on it (向光問)
 {scene.updateMatrixWorld(true);
  if(!CH){const tx=[0,1,2].map(v=>{const c=document.createElement('canvas');c.width=128;c.height=256;const x=c.getContext('2d'),ph=v*2.1;
    for(const k of[0,1])for(let i=0;i<90;i++){const y=250-i*2.6,w=12+i*.3,a=.06*Math.sin(Math.PI*i/90)*(k?.6:1),px=64+Math.sin(i*.07+ph+k*2.4)*(10+i*.16)+Math.sin(i*.17+ph*2)*4;
     const g=x.createRadialGradient(px,y,0,px,y,w);g.addColorStop(0,`rgba(255,255,255,${a})`);g.addColorStop(.6,`rgba(255,255,255,${a*.35})`);g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(px-w,y-w,w*2,w*2)}
    const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t});
   const src=[];const v=new T.Vector3();flames.forEach(f=>{f.getWorldPosition(v);Z.worldToLocal(v);if(!src.some(q=>q.distanceTo(v)<.6))src.push(v.clone())});
   if(!src.length)src.push(new T.Vector3(-1.2,-4.6,2),new T.Vector3(1.2,-4.6,2));
   const n=tier?30:16;for(let i=0;i<n;i++){const m=new T.SpriteMaterial({map:tx[i%3],color:new T.Color(1,.93,.97),transparent:true,depthWrite:false,opacity:0,fog:true});
    const sp=new T.Sprite(m);Z.add(sp);atmo.push({sp,o:src[i%src.length],age:rnd()*9,life:8+rnd()*4,sw:rnd()*6,rot:(rnd()-.5)*.3})}}
  else{const c=document.createElement('canvas');c.width=64;c.height=256;const x=c.getContext('2d');
   const h=x.createLinearGradient(0,0,64,0);h.addColorStop(0,'rgba(255,255,255,0)');h.addColorStop(.5,'#fff');h.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=h;x.fillRect(0,0,64,256);
   x.globalCompositeOperation='destination-in';const g=x.createLinearGradient(0,0,0,256);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(.3,'rgba(0,0,0,.8)');g.addColorStop(.85,'rgba(0,0,0,.45)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,64,256);
   const tx=new T.CanvasTexture(c),cols=[new T.Color(1,.94,.86),new T.Color(.6,.68,1),new T.Color(1,.72,.88)];
   // holy light from straight behind the church: rays fan out around the spire toward the viewer
   const bt=new T.CanvasTexture((()=>{const k=document.createElement('canvas');k.width=64;k.height=256;const q=k.getContext('2d');const hh=q.createLinearGradient(0,0,64,0);hh.addColorStop(0,'rgba(255,255,255,0)');hh.addColorStop(.5,'#fff');hh.addColorStop(1,'rgba(255,255,255,0)');q.fillStyle=hh;q.fillRect(0,0,64,256);
    q.globalCompositeOperation='destination-in';const vv=q.createLinearGradient(0,0,0,256);vv.addColorStop(0,'rgba(0,0,0,1)');vv.addColorStop(.4,'rgba(0,0,0,.55)');vv.addColorStop(1,'rgba(0,0,0,0)');q.fillStyle=vv;q.fillRect(0,0,64,256);return k})());
   const C0=new T.Vector3(...([0,4,5.6])),N=21;
   for(let i=0;i<N;i++){const ph=(-1+2*i/(N-1))*1.8+(rnd()-.5)*.06,L=22+rnd()*10,w=.6+rnd()*1.6,m=new T.MeshBasicMaterial({map:bt,color:cols[i%3],transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.2,fog:false,side:T.DoubleSide});
    const p=new T.Mesh(new T.PlaneGeometry(w,L),m);p.geometry.translate(0,-L/2,0);p.rotation.x=-Math.PI/2;
    const piv=new T.Group();piv.position.copy(C0);piv.rotation.y=ph;piv.add(p);Z.add(piv);atmo.push({m,b:.13+rnd()*.13,ph:rnd()*6})}
   const core=new T.Mesh(new T.PlaneGeometry(16,16),new T.MeshBasicMaterial({map:dotTex(),color:new T.Color(.8,.8,1),transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.5,fog:false}));core.rotation.x=Math.PI/2;core.position.copy(C0);Z.add(core);atmo.push({m:core.material,b:.28,ph:0})}}
 // tube, sticks, moon blocks
 const gl=await parse(GLB64);let body,jm;gl.scene.traverse(o=>{if(o.name==='tubebody')body=o;if(o.name==='jiao')jm=o});
 tube=new T.Group();tube.position.set(0,-4.6,1.83);tube.scale.setScalar(.72);Z.add(tube);body.position.set(0,0,.95);tube.add(body);
 body.traverse(o=>{if(o.isMesh&&o.material.name==='embred')o.visible=false});
 {const c=document.createElement('canvas');c.width=264;c.height=356;const x=c.getContext('2d');
  const paint=()=>{x.fillStyle='#ffc24a';x.fillRect(0,0,264,356);x.fillStyle='#2a0314';x.fillRect(10,10,244,336);
   x.strokeStyle='#ffc24a';x.lineWidth=3;x.strokeRect(20,20,224,316);
   x.fillStyle='#ffc24a';[[20,20],[244,20],[20,336],[244,336]].forEach(([a,b])=>{x.save();x.translate(a,b);x.rotate(Math.PI/4);x.fillRect(-6,-6,12,12);x.restore()});
   x.fillStyle='#ff9ad0';x.font='900 128px "Noto Serif TC",serif';x.textAlign='center';x.textBaseline='middle';x.fillText('籤',132,180);lt.needsUpdate=true};
  const lt=new T.CanvasTexture(c);lt.colorSpace=T.SRGBColorSpace;lt.anisotropy=4;paint();
  document.fonts&&document.fonts.load('900 128px "Noto Serif TC"','籤').then(paint).catch(()=>{});
  const lb=new T.Mesh(new T.PlaneGeometry(.7,.944),new T.MeshBasicMaterial({map:lt,color:new T.Color(1.15,1.1,1.1)}));
  lb.rotation.x=Math.PI/2;lb.position.set(0,-.665,.01);body.add(lb)}
 body.traverse(o=>{if(o.isMesh){o.castShadow=true;if(/chrome/.test(o.material.name)){o.material.metalness=1;o.material.roughness=.07}}});
 if(CH){tube.visible=false;buildDeck()}
 const red=new T.MeshStandardMaterial({color:0xd8002a,roughness:.4}),gold=new T.MeshStandardMaterial({color:0xffc24a,metalness:1,roughness:.22});
 let seed=7;const r2=()=>(seed=(seed*16807)%2147483647)/2147483647;
 for(let i=0;i<22;i++){const a=r2()*Math.PI*2,r=r2()*.42,h=.9+r2()*.6,L=h+1.4;
  const s=new T.Group();const m=new T.Mesh(new T.BoxGeometry(.09,.03,L),red);m.castShadow=true;s.add(m);
  const tp=new T.Mesh(new T.BoxGeometry(.094,.034,.18),gold);tp.position.z=L/2-.08;s.add(tp);
  s.position.set(Math.cos(a)*r,Math.sin(a)*r,1.1+h/2);s.rotation.set((r2()-.5)*.24,(r2()-.5)*.24,r2()*3);
  s.userData={home:s.position.clone(),rot:s.rotation.clone(),L};tube.add(s);sticks.push(s)}
 jm.position.set(0,0,0);const bb=new T.Box3().setFromObject(jm),c=bb.getCenter(new T.Vector3());const S=.52;JH=(bb.max.z-bb.min.z)/2*S;
 for(let i=0;i<2;i++){const g=new T.Group(),m=jm.clone(true);m.position.sub(c);g.add(m);g.scale.setScalar(S);
  m.traverse(o=>{if(o.isMesh){o.castShadow=true;if(/screen/.test(o.material.name))o.material=screenMat;else{o.material=o.material.clone();o.material.color.set(0x4a4258);o.material.metalness=1;o.material.roughness=.1}}});
  g.visible=false;Z.add(g);jiao.push(g);const L=new T.PointLight(0xff3fa4,0,2.6,1.6);Z.add(L);lights.push(L)}
 // post
 comp=new T.EffectComposer(R);comp.addPass(new T.RenderPass(scene,cam));
 bloom=new T.UnrealBloomPass(new T.Vector2(512,256),.55,.45,.82);bloom.enabled=useComp;comp.addPass(bloom);comp.addPass(new T.OutputPass());
 new ResizeObserver(resize).observe(pic);resize();if(cam.aspect>=1){camS.p.set(...SHOTS_D.home.p);camS.t.set(...SHOTS_D.home.t)}bindInput();ready=true;
 {const q=new URLSearchParams(location.search),SL=q.get('slice');if(q.get('pose')==='shake'){camS.p.set(...SHOTS.shake.p);camS.t.set(...SHOTS.shake.t);tube.position.y-=.7;tube.position.z+=.75;tube.rotation.x=.55;sticks.forEach((s,i)=>s.position.z=s.userData.home.z+(i%3)*.04)}if(SL){const [a,b]=SL.split(',').map(Number);Z.updateMatrixWorld(true);R.clippingPlanes=[new T.Plane(new T.Vector3(0,1,0),-a),new T.Plane(new T.Vector3(0,-1,0),b)].map(p=>p.applyMatrix4(Z.matrixWorld));const bc=new T.Color(q.get('bgk')==='1'?0xffffff:0x000000);scene.background=bc;scene.fog.color=bc}}
 new IntersectionObserver(e=>{vis=e[0].isIntersecting;if(vis)loop()}).observe(pic);
 document.addEventListener('visibilitychange',()=>{fw.last=0;if(!document.hidden)loop()});
 loop();
}
let vis=true,raf=0;
export function pause3d(){vis=false;if(raf){cancelAnimationFrame(raf);raf=0}}
let inset=0;export function setInset(px){inset=px;if(ready)resize()}
function resize(){const W=pic.clientWidth,H=pic.clientHeight;R.setSize(W,H,false);comp.setSize(W,H);
 const a=W/H;cam.aspect=a;cam.fov=Math.min(62,Math.max(26,2*Math.atan(Math.tan(28*D)/a)/D));
 if(inset>0)cam.setViewOffset(W,H,0,Math.min(inset*(a<1?.25:1),H*.3),W,H);else cam.clearViewOffset();cam.updateProjectionMatrix();draw()}
function placeCam(){const az=look.sx*.11+look.drag,el=-look.sy*.05;
 const t=camS.t,v=camS.p.clone().sub(t);const ca=Math.cos(az),sa=Math.sin(az);v.set(v.x*ca-v.y*sa,v.x*sa+v.y*ca,v.z+el*v.length());
 const a=cam.aspect;if(a<1.3)v.multiplyScalar(Math.min(1,Math.max(.62,a/1.3*.75+.25)*(CH?1:1.35)));const p=t.clone().add(v);cam.position.copy(zu(p.x,p.y,p.z));cam.up.set(0,1,0);cam.lookAt(zu(t.x,t.y,t.z))}
export function draw(){if(!ok3d||!ready)return;placeCam();if(useComp)comp.render();else R.render(scene,cam)}
/* frame-time watchdog: if the scene runs under ~30fps for 2s, drop one tier (never back up) */
const fw={n:0,sum:0,last:0};
function watch(now){if(RM||tier===0)return;if(fw.last){const dt=now-fw.last;if(dt<250){fw.sum+=dt;fw.n++}}fw.last=now;
 if(fw.sum>2000){if(fw.sum/fw.n>34)applyTier(tier-1);fw.n=0;fw.sum=0}}
function loop(){if(raf||!ready)return;raf=requestAnimationFrame(tick)}
function tick(now){raf=0;watch(now);const t=clock.getElapsedTime();
 for(const o of tweens){const k=Math.min(1,(now-o.t0)/o.dur);o.fn(k);if(k>=1){tweens.delete(o);o.res()}}
 if(!RM){look.sx+=(look.px-look.sx)*.05;look.sy+=(look.py-look.sy)*.05;if(!dragging)look.drag*=.985;
  water.material.uniforms.time.value=t;screenMat.uniforms.t.value=t;
  floats.forEach(m=>{const u=m.userData;m.position.z=-.08+Math.sin(t*1.3+u.ph)*.035;m.position.x=u.x+Math.sin(t*u.sp+u.ph)*.6});
  lanterns.forEach(m=>{const u=m.userData;u.boost=(u.boost||0)*.96;m.material.emissiveIntensity=2.2+Math.sin(t*3+u.ph)*.25+Math.sin(t*11.3+u.ph)*.12+u.boost});
  neons.forEach(m=>{const u=m.userData;u.boost=(u.boost||0)*.94;const k=.85+Math.sin(t*2.2+u.ph)*.15+u.boost;m.material.color.copy(u.base).multiplyScalar(k)});
  flames.forEach((m,i)=>{m.scale.z=1.8+Math.sin(t*17+i*3)*.25+Math.sin(t*29+i)*.12});
  const dt=Math.min(.05,t-(look.lt||t));look.lt=t;
  atmo.forEach(a=>{if(a.sp){a.age+=dt;if(a.age>a.life){a.age=0;a.sw=Math.random()*6}const u=a.age/a.life,m=a.sp.material;
    a.sp.position.set(a.o.x+Math.sin(a.sw+u*5)*(.15+u*.7),a.o.y+Math.cos(a.sw+u*4)*.25,a.o.z+.2+u*4.2);const sc=.7+u*3.2;a.sp.scale.set(sc*(.6+u*.5),sc,1);
    m.rotation=a.rot+Math.sin(a.sw+u*3)*.25;m.opacity=Math.min(1,u*5)*Math.pow(1-u,1.6)}
   else a.m.opacity=a.b*(.65+.35*Math.sin(t*.5+a.ph))});
  const P=dust.geometry.attributes.position,sp=dust.userData.sp;for(let i=0;i<sp.length;i++){let z=P.array[i*3+2]+sp[i]*.012;if(z>12)z=0;P.array[i*3+2]=z;P.array[i*3]+=Math.sin(t*.5+i)*.003}P.needsUpdate=true}
 water.material.uniforms.time.value=t;
 draw();if(vis&&!document.hidden&&(!RM||tweens.size))loop()}

/* ---------- input: hover parallax, horizontal drag, tap water / lanterns / tube ---------- */
let dragging=false;const ray=new T.Raycaster();
export let onTube=()=>{};export function setOnTube(f){onTube=f}
function bindInput(){let x0=0,y0=0,d0=0,moved=false;
 cv.addEventListener('pointermove',e=>{const r=cv.getBoundingClientRect();look.px=((e.clientX-r.left)/r.width-.5)*2;look.py=((e.clientY-r.top)/r.height-.5)*2;
  if(dragging&&shufMode){const dx=e.clientX-x0;if(Math.abs(dx)>60){moved=true;x0=e.clientX;nudge(Math.sign(dx))}return}
  if(pickMode){ray.setFromCamera(new T.Vector2(look.px,-look.py),cam);const h=ray.intersectObjects(cards,true)[0];let c=h?h.object:null;while(c&&!cards.includes(c))c=c.parent;cardHover(c);cv.style.cursor=c?'pointer':''}
  if(dragging){const dx=e.clientX-x0;if(Math.abs(dx)>6)moved=true;look.drag=Math.max(-1.3,Math.min(1.3,d0-dx/r.width*2.6))}});
 cv.addEventListener('pointerleave',()=>{look.px=look.py=0});
 cv.addEventListener('pointerdown',e=>{dragging=true;moved=false;x0=e.clientX;y0=e.clientY;d0=look.drag});
 addEventListener('pointerup',e=>{if(!dragging)return;dragging=false;if(!moved&&e.target===cv)tap(e)});
 if(RM)loop()}
function tap(e){const r=cv.getBoundingClientRect();ray.setFromCamera(new T.Vector2(((e.clientX-r.left)/r.width)*2-1,-((e.clientY-r.top)/r.height)*2+1),cam);
 if(pickMode){const h=ray.intersectObjects(cards,true)[0];let c=h?h.object:null;while(c&&!cards.includes(c))c=c.parent;if(c&&pickCb){pickCb(c);return}}
 if(ray.intersectObject(CH?deckG:tube,true).length)return onTube();
 const nh=ray.intersectObjects(neons,false);if(nh.length){const P=nh[0].object.position;neons.forEach(o=>{if(o.position.distanceTo(P)<2.5)o.userData.boost=1.6});loop();return}
 const lh=ray.intersectObjects(lanterns,false);if(lh.length){lh[0].object.userData.boost=6;loop();return}
 const wh=ray.intersectObject(water,false);if(wh.length){const p=water.worldToLocal(wh[0].point.clone()),u=water.material.uniforms;
  const slot=u.rip.value.reduce((a,v,i,arr)=>v.z<arr[a].z?i:a,0);u.rip.value[slot].set(p.x,p.y,clock.getElapsedTime());loop()}}

/* ---------- camera moves ---------- */
export function shot(name,dur=900){const s=(cam&&cam.aspect>=1&&SHOTS_D[name])||(cam&&cam.aspect<1&&SHOTS_M[name])||SHOTS[name],p0=camS.p.clone(),t0=camS.t.clone(),p1=new T.Vector3(...s.p),t1=new T.Vector3(...s.t);
 pic.classList.toggle('zoomed',name!=='home');return tween(dur,k=>{const e=ease(k);camS.p.lerpVectors(p0,p1,e);camS.t.lerpVectors(t0,t1,e)})}

/* ---------- shake ---------- */
let fallen=null;
export function resetSticks(){if(fallen){tube.add(fallen);fallen.position.copy(fallen.userData.home);fallen.rotation.copy(fallen.userData.rot);fallen.scale.set(1,1,1);fallen=null}}
export async function shake3d(){if(!ok3d)return;await whenReady();resetSticks();
 await shot('shake',800);
 const k=sticks[Math.floor(Math.random()*sticks.length)],ph=sticks.map(()=>Math.random()*6);
 const T0=tube.position.clone();
 await tween(1900,t=>{const amp=Math.min(1,t*4)*(t>.9?(1-t)*10:1),lf=ease(Math.min(1,t*3));tube.position.set(T0.x,T0.y-.7*lf,T0.z+.75*lf);
  tube.rotation.x=.55*ease(Math.min(1,t*2.2))+Math.sin(t*70)*.07*amp;tube.rotation.y=Math.sin(t*53)*.05*amp;
  sticks.forEach((s,i)=>{s.position.z=s.userData.home.z+Math.abs(Math.sin(t*60+ph[i]))*.08*amp});
  k.position.z=k.userData.home.z+easeOut(Math.max(0,(t-.2)/.8))*1.75});
 tube.updateMatrixWorld(true);const W0=k.matrixWorld.clone().premultiply(Z.matrixWorld.clone().invert());
 Z.add(k);W0.decompose(k.position,k.quaternion,k.scale);fallen=k;
 const p0=k.position.clone(),q0=k.quaternion.clone(),p1=new T.Vector3((Math.random()<.5?-1:1)*(1.7+Math.random()*.6),-6.1,.5+.02);
 const q1=new T.Quaternion().setFromEuler(new T.Euler(0,Math.PI/2,(Math.random()-.5)*.8,'ZYX'));
 const back=tween(700,t=>{const lf=1-ease(t);tube.position.set(T0.x,T0.y-.7*lf,T0.z+.75*lf);tube.rotation.x=.55*(1-ease(t));tube.rotation.y=0;sticks.forEach(s=>{if(s!==k)s.position.z=s.userData.home.z})});
 await tween(650,t=>{k.position.lerpVectors(p0,p1,t);k.position.z=p0.z+(p1.z-p0.z)*t*t+Math.sin(t*Math.PI)*.5;k.quaternion.slerpQuaternions(q0,q1,easeOut(t))});
 await tween(260,t=>{k.position.z=p1.z+Math.sin(t*Math.PI)*.12*(1-t)});await back}

/* ---------- throw ---------- */
const ROLL=.45;
export async function toss3d(la,lb){if(!ok3d)return;await whenReady();
 await shot('toss',700);
 const land=[[-.6,-7.55],[.62,-7.9]],res=[la,lb];
 const one=(g,i)=>{lights[i].intensity=0;g.visible=true;const lit=res[i],th=lit?Math.PI:0,spins=3+Math.floor(Math.random()*2),yawF=(Math.random()-.5)*1.2+(i?.3:-.3),yaw0=yawF+(Math.random()<.5?-1:1)*(2+Math.random()*2);
  const p0=new T.Vector3(land[i][0]*.4,-11.5,-.6),p1=new T.Vector3(land[i][0],land[i][1],.5+JH),dur=1150+i*140;
  const qa=new T.Quaternion(),qb=new T.Quaternion(),ax=new T.Vector3(1,0,0),az=new T.Vector3(0,0,1);
  const set=(th,yaw,roll=0)=>{qa.setFromAxisAngle(az,yaw);qb.setFromAxisAngle(ax,th+roll);g.quaternion.copy(qa).multiply(qb)};
  return tween(dur,t=>{g.position.lerpVectors(p0,p1,t);g.position.z=p0.z+(p1.z-p0.z)*t+Math.sin(t*Math.PI)*3.4;
    set(th-spins*Math.PI*2*Math.pow(1-t,1.15),yawF+(yaw0-yawF)*Math.pow(1-t,1.6))})
   .then(()=>tween(lit?1100:420,t=>{g.position.z=p1.z+Math.abs(Math.sin(t*Math.PI*(lit?2:1)))*.14*(1-t);set(th,yawF,lit?ROLL*(1-Math.exp(-t*5))+Math.sin(t*22)*.32*Math.exp(-t*4):0)}))};
 await Promise.all(jiao.map(one));
 res.forEach((l,i)=>{if(l){const L=lights[i];L.position.set(jiao[i].position.x,jiao[i].position.y-.2,.95);tween(500,t=>L.intensity=1.6*t)}})}
export function clearJiao(){jiao.forEach(g=>g.visible=false);lights.forEach(l=>l.intensity=0);draw()}
let readyRes;const readyP=new Promise(r=>readyRes=r);
export const whenReady=()=>readyP;
export function markReady(){readyRes()}
/* ---------- church: deck of scripture cards ---------- */
let deckG,cards=[],picked=null,frontTex,frontCv;const CW=.62,CHh=.9,CT=.018;
function cardBack(){const c=document.createElement('canvas');c.width=256;c.height=372;const g=c.getContext('2d');
 g.fillStyle='#2237ff';g.fillRect(0,0,256,372);g.strokeStyle='#ffc24a';g.lineWidth=4;g.strokeRect(10,10,236,352);g.lineWidth=2;g.strokeRect(20,20,216,332);
 const cx=128,cy=186;const cols=['#f33c95','#ff9ad0','#fbf3e6','#16208c'];
 for(let k=0;k<4;k++){const r1=30+k*20,r2=r1+14;for(let i=0;i<16;i++){g.beginPath();const a0=(i+(k%2)*.5)/16*Math.PI*2+.04,a1=(i+1+(k%2)*.5)/16*Math.PI*2-.04;g.arc(cx,cy,r2,a0,a1);g.arc(cx,cy,r1,a1,a0,true);g.closePath();g.fillStyle=cols[(i+k)%cols.length];g.fill()}}
 g.fillStyle='#ffc24a';g.beginPath();g.arc(cx,cy,18,0,Math.PI*2);g.fill();
 [[20,20],[236,20],[20,352],[236,352]].forEach(([a,b])=>{g.save();g.translate(a,b);g.rotate(Math.PI/4);g.fillRect(-6,-6,12,12);g.restore()});
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
export function setCardFace(word,ref){if(!frontCv)return;const g=frontCv.getContext('2d');g.setTransform(-1,0,0,-1,256,372);
 g.fillStyle='#fbf3e6';g.fillRect(0,0,256,372);g.fillStyle='#2237ff';g.fillRect(10,10,236,352);g.fillStyle='#fbf3e6';g.fillRect(20,20,216,332);
 g.fillStyle='#2237ff';g.beginPath();g.arc(128,160,70,0,Math.PI*2);g.fill();
 g.fillStyle='#fbf3e6';g.font=`900 ${word.length>1?54:84}px "Noto Serif TC",serif`;g.textAlign='center';g.textBaseline='middle';
 if(word.length>1){g.fillText(word[0],128,132);g.fillText(word[1],128,190)}else g.fillText(word,128,164);
 g.fillStyle='#16208c';g.font='700 22px "Noto Serif TC",serif';g.fillText(ref,128,290);frontTex.needsUpdate=true}
let faceMats,backMats;
function buildDeck(){deckG=new T.Group();deckG.position.set(0,-4.6,1.87);Z.add(deckG);
 const back=new T.MeshStandardMaterial({map:cardBack(),roughness:.35,metalness:.1});
 frontCv=document.createElement('canvas');frontCv.width=256;frontCv.height=372;frontTex=new T.CanvasTexture(frontCv);frontTex.colorSpace=T.SRGBColorSpace;
 const front=new T.MeshBasicMaterial({map:frontTex}),edge=new T.MeshStandardMaterial({color:0xffc24a,metalness:1,roughness:.2});
 setCardFace('','');
 // chrome stand
 const st=new T.Mesh(new T.BoxGeometry(.9,.36,.12),new T.MeshStandardMaterial({color:0xdddde6,metalness:1,roughness:.08}));st.position.set(0,0,.06);st.castShadow=true;deckG.add(st);
 for(let i=0;i<9;i++){const p=new T.Group(),geo=new T.BoxGeometry(CW,CT,CHh);
  // box face order +x,-x,+y,-y,+z,-z : -y faces the camera (back), +y is the face
  const m=new T.Mesh(geo,[edge,edge,front,back,edge,edge]);m.position.z=CHh/2;m.castShadow=true;p.add(m);
  p.position.set(0,.12-i*.028,.12);p.rotation.y=(Math.sin(i*2.1)*.03);p.userData={home:p.position.clone(),ry:p.rotation.y};deckG.add(p);cards.push(p)}
 // the frontmost card carries the face texture only when picked; others show back on both sides
 faceMats=[edge,edge,front,back,edge,edge];backMats=[edge,edge,back,back,edge,edge];
 cards.forEach((p,i)=>{if(i)p.children[0].material=backMats})}
export function resetDeck(){if(!deckG)return;cards.forEach((p,i)=>{p.userData.home.y=.12-i*.028;p.children[0].material=i?backMats:faceMats;p.position.copy(p.userData.home);p.rotation.set(0,p.userData.ry,0);p.scale.setScalar(1)});picked=null;draw()}
let shufMode=false,shufCb=null,nudging=false,pickMode=false,pickCb=null,hoverCard=null;
export function shuffleStart(cb){shufMode=true;shufCb=cb;pickMode=false;resetDeck();return shot('deal',800)}
export function shuffleStop(){shufMode=false;shufCb=null}
const sstep=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
// one big riffle shuffle: cut into two halves that swing apart, arch, then rain back interleaved in a new order
export async function nudge(dir=1){if(!ok3d||!CH||!cards.length){if(shufCb)shufCb();return}if(nudging)return;nudging=true;const n=cards.length;
 const ord=[...Array(n).keys()].sort(()=>Math.random()-.5),from=cards.map(p=>p.userData.home.y),side=cards.map((p,i)=>(from[i]>.12-(n/2)*.028)?-dir:dir);
 cards.forEach((p,i)=>{p.userData.ny=.12-ord[i]*.028});
 await tween(1150,t=>{cards.forEach((p,i)=>{const h=p.userData.home,s=side[i],k=ord[i]/(n-1);
  const out=sstep(0,.32,t)*(1-sstep(.42+k*.3,.62+k*.3,t));          // halves apart, then each card drops back in its turn
  const arch=Math.sin(Math.PI*sstep(.3,.55,t))*(1-sstep(.55+k*.25,.75+k*.25,t));
  p.position.set(h.x+s*.95*out,from[i]+(p.userData.ny-from[i])*sstep(.4,.9,t),h.z+.55*out+.25*arch);
  p.rotation.set(0,p.userData.ry-s*(.55*out+.35*arch),0)})});
 cards.forEach(p=>{p.userData.home.y=p.userData.ny});nudging=false;if(shufCb)shufCb()}
// fan the deck out like a hand of cards so one can be picked
export async function spreadDeck(cb){if(!ok3d||!CH||!cards.length)return;shufMode=false;pickMode=true;pickCb=cb;const n=cards.length;
 const sorted=[...cards].sort((a,b)=>b.userData.home.y-a.userData.home.y);
 sorted.forEach((p,i)=>{const o=(i-(n-1)/2)/((n-1)/2);p.userData.fan={x:o*1.25,y:.1-i*.03,z:-.22*o*o+.25,r:-o*.6,o}});
 await tween(900,t=>{const e=sstep(0,1,t);cards.forEach(p=>{const h=p.userData.home,f=p.userData.fan;p.position.set(h.x+(f.x-h.x)*e,h.y+(f.y-h.y)*e,h.z+(f.z+.06-h.z)*e);p.rotation.set(0,p.userData.ry+(f.r-p.userData.ry)*e,0)})})}
function cardHover(c){if(hoverCard===c)return;hoverCard=c;cards.forEach(p=>{const f=p.userData.fan;if(!f)return;const up=p===c?.22:0;p.position.set(f.x,f.y-(p===c?.15:0),f.z+.06+up)});draw()}
export async function chooseCard(c){if(!ok3d||!cards.length)return;pickMode=false;hoverCard=null;picked=c||cards[Math.floor(Math.random()*cards.length)];
 cards.forEach(p=>{p.children[0].material=p===picked?faceMats:backMats});
 const p0=picked.position.clone(),r0=picked.rotation.y,others=cards.filter(p=>p!==picked).map(p=>[p,p.position.clone(),p.rotation.y]),h=picked.userData.home;
 await tween(750,t=>{const e=t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;picked.position.set(p0.x*(1-e),p0.y-2.2*e,p0.z+(.85+h.z-p0.z)*e);picked.rotation.set(0,r0*(1-e),0);picked.scale.setScalar(1+.7*e);
  others.forEach(([p,a,r])=>{p.position.set(a.x*(1-e),a.y,a.z+(p.userData.home.z-a.z)*e);p.rotation.set(0,r*(1-e),0)})})}
export async function pickCard(){return chooseCard(null)}
export async function shuffle3d(){if(!ok3d||!CH)return;await whenReady();resetDeck();shot('shake',700);
 const n=cards.length;
 for(let pass=0;pass<2;pass++){
  await tween(520,t=>{const e=Math.sin(t*Math.PI);cards.forEach((p,i)=>{const a=(i-(n-1)/2)/(n-1)*1.5*e*(pass?-1:1);p.rotation.set(0,p.userData.ry+a,0);p.position.z=p.userData.home.z+e*.08*Math.abs(i-(n-1)/2)})});}
 // one card rises toward the camera, back still facing out
 picked=cards[0];const h=picked.userData.home;
 await tween(650,t=>{const e=t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;picked.position.set(h.x,h.y-2.2*e,h.z+1.15*e);picked.rotation.set(0,0,0);picked.scale.setScalar(1+.7*e)})}
export async function flip3d(){if(!ok3d||!picked)return;
 await tween(700,t=>{const e=t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;picked.rotation.set(0,0,Math.PI*e)});draw()}

export const is3d=()=>ok3d;
