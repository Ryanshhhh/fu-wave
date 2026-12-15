// Entry gate: two light-doors on a dark lake. Pick one, the camera walks through, the chosen scene loads behind.
import * as T from './three.bundle.js';
let fly = () => {};
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const qs = new URLSearchParams(location.search);
const boot = () => import('./app.js');
if (qs.get('scene')) {
  boot();
  // back to the entrance: the scene folds into a door, then the gate plays the walk-out
  // switching temple <-> church: the target scene's colour slides over, then slides off once the new scene is ready
  const swv = document.querySelector('.swv'), html = document.documentElement;
  const dress = k => { swv.classList.toggle('c', k === 'c'); swv.querySelector('p').textContent = k === 'c' ? '燈明，長廊將啟' : '煙起，殿門將開' };
  let sw = null; try { sw = sessionStorage.getItem('fw-sw'); sessionStorage.removeItem('fw-sw') } catch (_) { }
  if (sw && swv) { dress(sw); html.classList.add('sw-in'); const done = () => requestAnimationFrame(() => html.classList.add('sw-done')); document.addEventListener('ready3d', done, { once: true }); setTimeout(done, 20000) }
  ['scT', 'scC'].forEach(id => { const a = document.getElementById(id); if (!a || !swv) return; a.addEventListener('click', e => {
    e.preventDefault(); if (a.getAttribute('aria-current') === 'page') return;
    const k = id === 'scC' ? 'c' : 't'; try { sessionStorage.setItem('fw-sw', k) } catch (_) { }
    dress(k); import('./engine.js').then(m => m.pause3d && m.pause3d()).catch(() => { });
    html.classList.add('sw-out'); setTimeout(() => location.href = a.href, RM ? 0 : 580) }) });
  const bk = document.getElementById('scG');
  if (bk) bk.addEventListener('click', e => {
    e.preventDefault(); try { sessionStorage.setItem('fw-back', /church/.test(qs.get('scene')) ? 'c' : 't') } catch (_) { }
    import('./engine.js').then(m => m.pause3d && m.pause3d()).catch(() => { });
    document.documentElement.classList.add('leaving'); setTimeout(() => location.href = '?', RM ? 0 : 650);
  });
}
else gate();

function gate() {
  const el = document.getElementById('gate');
  el.hidden = false; document.documentElement.classList.add('gating');
  const lg = document.querySelector('.top svg'); if (lg) el.querySelector('.gh').prepend(lg.cloneNode(true));
  const cv = el.querySelector('canvas'), btns = [...el.querySelectorAll('.door')];
  const go = k => {
    if (el.dataset.go) return; el.dataset.go = k;
    history.replaceState(null, '', '?scene=' + (k === 'c' ? 'church' : 'temple'));
    if (k === 'c') document.documentElement.classList.add('church');
    el.classList.add('going', k === 'c' ? 'to-c' : 'to-t'); el.querySelector('.veil p').textContent = k === 'c' ? '燈明，長廊將啟' : '煙起，殿門將開';
    fly(k);
  };
  btns.forEach(b => b.addEventListener('click', () => go(b.dataset.k)));
  let R;
  try { R = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); }
  catch (e) { el.classList.add('flat'); document.documentElement.classList.remove('g-arr'); fly = k => finish(); return; }
  const SMALL = Math.min(innerWidth, innerHeight) < 700; R.setPixelRatio(Math.min(devicePixelRatio, SMALL ? 1.5 : 1.75)); R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
  const S = new T.Scene(), INK = 0x12030b; S.background = new T.Color(INK); S.fog = new T.Fog(INK, 9, 30);
  const cam = new T.PerspectiveCamera(38, 1, .1, 80);
  const comp = new T.EffectComposer(R); comp.addPass(new T.RenderPass(S, cam));
  const bloom = new T.UnrealBloomPass(new T.Vector2(512, 256), .5, .45, .85); comp.addPass(bloom); comp.addPass(new T.OutputPass());

  // water
  const water = new T.Reflector(new T.PlaneGeometry(80, 60), { color: new T.Color(0x2a1020), textureWidth: SMALL ? 256 : 512, textureHeight: SMALL ? 256 : 512, clipBias: .003 });
  water.rotation.x = -Math.PI / 2; S.add(water);
  const sheen = new T.Mesh(new T.PlaneGeometry(80, 60), new T.MeshBasicMaterial({ color: INK, transparent: true, opacity: .42 }));
  sheen.rotation.x = -Math.PI / 2; sheen.position.y = .002; S.add(sheen);

  // portal interior: the scene sliced into depth layers (front platform / hall / back hall / sky) set at real depths
  // behind the opening. Each ray is intersected with every layer plane, so the layers slide against each other
  // when the eye moves, and "push" carries the eye through them one by one.
  const ZL = [.35, 1.05, 1.85, 3.0];
  const pmat = (texs) => new T.ShaderMaterial({
    uniforms: { l0: { value: texs[0] }, l1: { value: texs[1] }, l2: { value: texs[2] }, l3: { value: texs[3] }, t: { value: 0 }, lit: { value: .75 }, push: { value: 0 }, eye: { value: new T.Vector3(0, 2, 9) }, eyeN: { value: new T.Vector3(0, 2, 9) } },
    vertexShader: 'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D l0,l1,l2,l3;uniform float t,lit,push;uniform vec3 eye,eyeN;varying vec3 vP;
      const float W=${W.toFixed(3)},H=${H.toFixed(3)};
      vec4 tap(sampler2D m,vec2 u){if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)return vec4(0.);return texture2D(m,u);}
      void main(){
        vec3 dir=normalize(vP-eye);
        // pushing = moving the eye forward: every layer comes closer by "push"
        vec3 c=vec3(0.);float a=0.;
        for(int i=0;i<4;i++){
          float z=i==0?${ZL[0].toFixed(2)}:i==1?${ZL[1].toFixed(2)}:i==2?${ZL[2].toFixed(2)}:${ZL[3].toFixed(2)};
          float zr=z-push; if(zr<.02)continue;
          vec3 o=vec3(vP.xy,-push);float tt=(-z-o.z)/dir.z;vec3 h=o+dir*tt;
          float E=eyeN.z;vec2 q=eyeN.xy+(h.xy-eyeN.xy)*(E/(E+z));
          vec2 u=vec2(q.x/W+.5,q.y/H);
          vec4 s=i==0?tap(l0,u):i==1?tap(l1,u):i==2?tap(l2,u):texture2D(l3,clamp(u,0.,1.));
          if(i==3)s.a=1.;
          float f=smoothstep(.02,.4,zr);s.a*=f;
          c+=(1.-a)*s.rgb*s.a;a+=(1.-a)*s.a;
        }
        float rim=smoothstep(0.,.1,vP.x+W*.5)*smoothstep(0.,.1,W*.5-vP.x)*smoothstep(0.,.05,vP.y);
        gl_FragColor=vec4(c*lit*mix(.5,1.,rim),1.);}`,
  });
  const neon = c => new T.MeshBasicMaterial({ color: c });
  const PINK = new T.Color(1.35, .22, .62), GLOW = new T.Color(1.25, .55, .9), BLUE = new T.Color(.2, .32, 1.7), GOLD = new T.Color(1.2, .8, .3);
  const chrome = new T.MeshStandardMaterial({ color: 0xeeeef4, metalness: 1, roughness: .12 });
  S.add(new T.HemisphereLight(0xff9ad0, 0x2237ff, .6));
  {const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d');
   const g1 = x.createLinearGradient(0, 0, 512, 0); g1.addColorStop(0, '#f33c95'); g1.addColorStop(.5, '#4a0524'); g1.addColorStop(1, '#2237ff'); x.fillStyle = g1; x.fillRect(0, 0, 512, 256);
   x.fillStyle = 'rgba(18,3,11,.6)'; x.fillRect(0, 150, 512, 106);
   [[240, 14, '#ffffff'], [200, 22, '#ff9ad0'], [300, 20, '#6f84ff'], [120, 30, '#ff4fc0'], [400, 34, '#4a63ff']].forEach(([px, w, col]) => { x.fillStyle = col; x.fillRect(px, 50, w, 90) });
   const et = new T.CanvasTexture(c); et.mapping = T.EquirectangularReflectionMapping; et.colorSpace = T.SRGBColorSpace;
   S.environment = new T.PMREMGenerator(R).fromEquirectangular(et).texture;}
  // coloured haze behind each door (pink left, blue right)
  const hazeTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(.4, 'rgba(255,255,255,.28)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c) })();
  const tube = (pts, r, m) => new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts, false, 'centripetal'), 160, r, 8), m);
  const W = 2.2, H = 3.4, loader = new T.TextureLoader(); let texLoaded = 0;
  const doors = [];
  // door outlines: temple = rectangle, church = lancet arch (R = 1.8 × half-width)
  const outline = (k, o) => {
    const hw = W / 2 + o, pts = [];
    if (k === 't') { const h = H + o; pts.push([-hw, 0], [hw, 0], [hw, h], [-hw, h]); return pts.map(p => new T.Vector2(...p)) }
    const sp = H * .64, R2 = 1.8 * hw, th = Math.acos((R2 - hw) / R2);
    pts.push([-hw, 0], [hw, 0], [hw, sp]);
    for (let i = 1; i <= 20; i++) { const a = th * i / 20; pts.push([hw - R2 + R2 * Math.cos(a), sp + R2 * Math.sin(a)]) }
    for (let i = 1; i <= 20; i++) { const a = Math.PI - th + th * i / 20; pts.push([-hw + R2 + R2 * Math.cos(a), sp + R2 * Math.sin(a)]) }
    return pts.map(p => new T.Vector2(...p));
  };
  const ringGeo = (k, o1, o2, dep) => { const sh = new T.Shape(outline(k, o1)); sh.holes.push(new T.Path(outline(k, o2).reverse())); return new T.ExtrudeGeometry(sh, { depth: dep, bevelEnabled: false, curveSegments: 4 }) };
  const edge = (k, o, z, r, m) => { const p = outline(k, o).map(v => new T.Vector3(v.x, v.y, z)); p.shift(); p.push(new T.Vector3(-(W / 2 + o), 0, z)); return new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(p, false, 'catmullrom', 0), 240, r, 6), m) };
  const apexY = (k, o) => Math.max(...outline(k, o).map(v => v.y));
  function door(k, x) {
    const g = new T.Group(); g.position.x = x; S.add(g);
    const P = k === 't' ? 'gl/t' : 'gl/c', texs = [1, 2, 3, 4].map(i => loader.load(P + i + '.webp', () => { texLoaded++ }, undefined, () => { texLoaded++ }));
    texs.forEach(t => { t.colorSpace = T.SRGBColorSpace; t.minFilter = T.LinearFilter; t.generateMipmaps = false });
    const m = pmat(texs), lines = [], d0 = {};
    const metal = (c, r) => new T.MeshStandardMaterial({ color: c, metalness: 1, roughness: r });
    const mats = k === 't' ? [chrome, metal(0x2237ff, .3), metal(0xffc24a, .25)] : [new T.MeshStandardMaterial({ color: 0xffe3f1, metalness: .2, roughness: .35 }), chrome, metal(0xff9ccb, .3)];
    const neonC = k === 't' ? [PINK, BLUE, GLOW] : [BLUE, GLOW, PINK];
    // three stepped frames, each one smaller and deeper: the doorway itself reads as layers
    const O = [.5, .32, .16, 0];
    for (let j = 0; j < 3; j++) {
      const z = .3 - j * .17, f = new T.Mesh(ringGeo(k, O[j], O[j + 1], .14), mats[j]); f.position.z = z - .14; g.add(f);
      const e = edge(k, O[j + 1] + .012, z + .005, .018, neon(neonC[j])); g.add(e); lines.push(e);
    }
    // crown: temple = gold gourd finial on a neon ring; church = orb on a needle
    const top = apexY(k, O[0]);
    if (k === 't') {
      // two-tier hip roof seen face-on: upturned eaves, blue metal, glow eave line, red ridge, gold gourd on top
      const tier = (y0, a, bw, h, u, dep, z) => {
        const sh = new T.Shape(), N = 24, cv = [];
        for (let i = 0; i <= N; i++) { const x = -a + 2 * a * i / N; cv.push(new T.Vector2(x, y0 + u * Math.pow(Math.abs(x) / a, 3))) }
        sh.moveTo(cv[0].x, cv[0].y); cv.slice(1).forEach(p => sh.lineTo(p.x, p.y));
        sh.lineTo(a - .08, y0 + u + .1); sh.quadraticCurveTo(bw + .25, y0 + h * .55, bw, y0 + h); sh.lineTo(-bw, y0 + h);
        sh.quadraticCurveTo(-bw - .25, y0 + h * .55, -a + .08, y0 + u + .1); sh.closePath();
        const r = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: dep, bevelEnabled: false, curveSegments: 8 }), metal(0x2237ff, .28)); r.position.z = z; g.add(r);
        const el = tube(cv.map(p => new T.Vector3(p.x, p.y + .01, z + dep + .01)), .022, neon(GLOW)); g.add(el); lines.push(el);
        const rd = new T.Mesh(new T.BoxGeometry(2 * bw + .1, .07, dep * .6), new T.MeshStandardMaterial({ color: 0xe8141f, roughness: .4 })); rd.position.set(0, y0 + h + .035, z + dep * .5); g.add(rd);
        for (const s of [-1, 1]) { const tp = new T.Mesh(new T.SphereGeometry(.035, 10, 8), neon(PINK)); tp.position.set(s * a, y0 + u + .02, z + dep + .02); g.add(tp); lines.push(tp) }
        return y0 + h + .07;
      };
      const r1 = tier(top + .02, W / 2 + 1.05, W / 2 - .05, .5, .38, .75, -.35);
      const st = new T.Mesh(new T.BoxGeometry(1.25, .32, .4), metal(0x2237ff, .35)); st.position.set(0, r1 + .16, -.05); g.add(st);
      const sw = new T.Mesh(new T.BoxGeometry(.9, .1, .02), neon(PINK)); sw.position.set(0, r1 + .16, .16); g.add(sw); lines.push(sw);
      const hr = new T.Mesh(new T.TorusGeometry(.62, .018, 8, 64), neon(PINK)); hr.position.set(0, r1 + .55, -.25); g.add(hr); lines.push(hr);
      const hr2 = new T.Mesh(new T.TorusGeometry(.55, .012, 8, 64), neon(GLOW)); hr2.position.copy(hr.position); g.add(hr2); lines.push(hr2);
      const r2 = tier(r1 + .32, 1.2, .5, .34, .24, .5, -.25);
      const g1 = new T.Mesh(new T.SphereGeometry(.12, 20, 14), metal(0xffc24a, .2)); g1.position.set(0, r2 + .11, 0); g.add(g1);
      const g2 = new T.Mesh(new T.SphereGeometry(.08, 20, 14), metal(0xffc24a, .2)); g2.position.set(0, r2 + .29, 0); g.add(g2);
      const g3 = new T.Mesh(new T.ConeGeometry(.03, .14, 10), metal(0xffc24a, .2)); g3.position.set(0, r2 + .42, 0); g.add(g3);
    } else {
      const CR = qs.get('crown') || 'b', gold = metal(0xffc24a, .22);
      if (CR === 'a') { // needle spire with gold crockets, like the church's own spires
        const ped = new T.Mesh(new T.CylinderGeometry(.13, .17, .14, 6), chrome); ped.position.set(0, top + .02, .15); g.add(ped);
        const sp = new T.Mesh(new T.ConeGeometry(.09, 1.15, 6), chrome); sp.position.set(0, top + .66, .15); g.add(sp);
        const nl = new T.Mesh(new T.BoxGeometry(.018, .95, .018), neon(BLUE)); nl.position.set(0, top + .6, .24); g.add(nl); lines.push(nl);
        for (const [y, r] of [[.28, .11], [.55, .085], [.8, .06]]) for (const s2 of [-1, 1]) { const c = new T.Mesh(new T.ConeGeometry(.026, .16, 6), gold); c.position.set(s2 * r, top + y, .15); c.rotation.z = -s2 * .75; g.add(c) }
        const tp = new T.Mesh(new T.SphereGeometry(.035, 12, 8), neon(GLOW)); tp.position.set(0, top + 1.26, .15); g.add(tp); lines.push(tp);
      } else if (CR === 'b') { // sunburst rays from the apex, echoing the lancet window
        const base = new T.Mesh(new T.CircleGeometry(.26, 32, 0, Math.PI), chrome); base.position.set(0, top - .02, .22); g.add(base);
        for (let i = 0; i < 11; i++) { const a = (-62 + i * 12.4) * Math.PI / 180, L = i % 2 ? .55 : .9, c = i % 2 ? BLUE : GLOW;
          const r = new T.Mesh(new T.BoxGeometry(.022, L, .02), neon(c)); r.position.set(Math.sin(a) * (.32 + L / 2), top + Math.cos(a) * (.32 + L / 2), .2); r.rotation.z = -a; g.add(r); lines.push(r) }
        const dot = new T.Mesh(new T.SphereGeometry(.06, 16, 12), neon(PINK)); dot.position.set(0, top + .1, .26); g.add(dot); lines.push(dot);
      } else { // rose window medallion resting on the apex
        const cy = top + .42, z = .24;
        const back = new T.Mesh(new T.CircleGeometry(.4, 48), new T.MeshBasicMaterial({ color: 0x0a0d3a })); back.position.set(0, cy, z - .02); g.add(back);
        const rim = new T.Mesh(new T.TorusGeometry(.42, .04, 10, 64), chrome); rim.position.set(0, cy, z); g.add(rim);
        const r2 = new T.Mesh(new T.TorusGeometry(.3, .014, 8, 64), neon(PINK)); r2.position.set(0, cy, z); g.add(r2); lines.push(r2);
        for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, sp = new T.Mesh(new T.BoxGeometry(.016, .36, .014), neon(GLOW)); sp.position.set(Math.sin(a) * .2, cy + Math.cos(a) * .2, z); sp.rotation.z = -a; g.add(sp); lines.push(sp);
          const pe = new T.Mesh(new T.CircleGeometry(.05, 16), neon(i % 2 ? BLUE : PINK)); pe.position.set(Math.sin(a + Math.PI / 8) * .34, cy + Math.cos(a + Math.PI / 8) * .34, z + .01); g.add(pe); lines.push(pe) }
        const c0 = new T.Mesh(new T.CircleGeometry(.06, 24), neon(BLUE)); c0.position.set(0, cy, z + .01); g.add(c0); lines.push(c0);
        const fin = new T.Mesh(new T.ConeGeometry(.05, .3, 6), gold); fin.position.set(0, cy + .58, z); g.add(fin);
      }
    }
    const pane = new T.Mesh(new T.ShapeGeometry(new T.Shape(outline(k, 0)), 8), m);
    pane.position.z = -.04 - .17 * 2 + .3 - .14; g.add(pane);
    const sill = new T.Mesh(new T.BoxGeometry(W + 1.0, .025, .05), neon(k === 't' ? PINK : BLUE)); sill.position.set(0, .015, .36); g.add(sill); lines.push(sill);
    const hz = new T.Mesh(new T.PlaneGeometry(7, 7), new T.MeshBasicMaterial({ map: hazeTex, color: k === 't' ? new T.Color(.55, .06, .25) : new T.Color(.08, .12, .7), transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }));
    hz.position.set(0, H * .55, -1.6); g.add(hz); d0.hz = hz;
    lines.forEach(l => l.userData.base = l.material.color.clone());
    const d = Object.assign(d0, { k, g, m, lines, pane, hov: 0, x }); pane.userData.d = d; doors.push(d); return d;
  }
  door('t', -1.75); door('c', 1.75);

  // ── atmosphere: 向煙問 = incense smoke curling up the temple door; 向光問 = light pouring out of the church door
  let sd2 = 11; const r2n = () => (sd2 = (sd2 * 16807) % 2147483647) / 2147483647;
  const wispTex = v => { const c = document.createElement('canvas'); c.width = 128; c.height = 256; const x = c.getContext('2d'), ph = v * 2.1;
    for (const k of [0, 1]) for (let i = 0; i < 90; i++) { const y = 250 - i * 2.6, w = 12 + i * .3, a = .028 * Math.sin(Math.PI * i / 90) * (k ? .6 : 1);
      const px = 64 + Math.sin(i * .07 + ph + k * 2.4) * (10 + i * .16) + Math.sin(i * .17 + ph * 2) * 4;
      const g = x.createRadialGradient(px, y, 0, px, y, w); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(.6, `rgba(255,255,255,${a * .35})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(px - w, y - w, w * 2, w * 2) }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t };
  const wisps = [0, 1, 2].map(wispTex);
  const smoke = [], dT = doors[0], dC = doors[1];
  {
    // no props: smoke simply drifts out of the dark around the temple door — low rising wisps plus slow mist bands
    for (let i = 0; i < 40; i++) {
      const m = new T.SpriteMaterial({ map: wisps[i % 3], color: new T.Color(1, .8, .92), transparent: true, depthWrite: false, opacity: 0, fog: false });
      const sp = new T.Sprite(m); dT.g.add(sp);
      const side = i % 2 ? 1 : -1, o = new T.Vector3(side * (.7 + r2n() * 1.7), r2n() * .4, -.6 + r2n() * 1.6);
      smoke.push({ sp, o, age: r2n() * 9, life: 8 + r2n() * 5, sw: r2n() * 6, dir: side, rot: (r2n() - .5) * .3 });
    }
    const mistTex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
      for (let i = 0; i < 50; i++) { const px = 50 + r2n() * 156, py = 64 + (r2n() - .5) * 26, w = 14 + r2n() * 20, g = x.createRadialGradient(px, py, 0, px, py, w); g.addColorStop(0, 'rgba(255,255,255,.07)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(px - w, py - w, w * 2, w * 2) }
      x.globalCompositeOperation = 'destination-in'; x.translate(128, 64); x.scale(1, .5); const e = x.createRadialGradient(0, 0, 0, 0, 0, 128); e.addColorStop(0, '#000'); e.addColorStop(.6, 'rgba(0,0,0,.7)'); e.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = e; x.fillRect(-128, -128, 256, 256);
      const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t })();
    for (let i = 0; i < 9; i++) {
      const m = new T.SpriteMaterial({ map: mistTex, color: new T.Color(1, .78, .9), transparent: true, depthWrite: false, opacity: 0, fog: false });
      const sp = new T.Sprite(m); dT.g.add(sp); sp.scale.set(3 + r2n() * 2, 1.2 + r2n() * .6, 1);
      smoke.push({ sp, mist: 1, y: .2 + r2n() * 1.6, z: -.4 + r2n() * 1.6, x0: (r2n() - .5) * 5, sp0: (.08 + r2n() * .1) * (i % 2 ? 1 : -1), ph: r2n() * 6 });
    }
  }
  const rays = [], motes = [];
  {
    const g = dC.g;
    // shaft texture: soft-edged column, bright where it leaves the door
    const shaft = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const x = c.getContext('2d');
      const h = x.createLinearGradient(0, 0, 64, 0); h.addColorStop(0, 'rgba(255,255,255,0)'); h.addColorStop(.5, 'rgba(255,255,255,1)'); h.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = h; x.fillRect(0, 0, 64, 256);
      x.globalCompositeOperation = 'destination-in'; const v = x.createLinearGradient(0, 0, 0, 256); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(.25, 'rgba(0,0,0,.8)'); v.addColorStop(1, 'rgba(0,0,0,.15)'); x.fillStyle = v; x.fillRect(0, 0, 64, 256);
      return new T.CanvasTexture(c) })();
    const top = apexY('c', 0);
    // holy light from straight behind the door: rays fan out around its silhouette toward the viewer
    const beam = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const x = c.getContext('2d');
      const h = x.createLinearGradient(0, 0, 64, 0); h.addColorStop(0, 'rgba(255,255,255,0)'); h.addColorStop(.5, '#fff'); h.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = h; x.fillRect(0, 0, 64, 256);
      x.globalCompositeOperation = 'destination-in'; const v = x.createLinearGradient(0, 0, 0, 256); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(.6, 'rgba(0,0,0,.45)'); v.addColorStop(1, 'rgba(0,0,0,1)'); x.fillStyle = v; x.fillRect(0, 0, 64, 256);
      return new T.CanvasTexture(c) })();
    const cols = [new T.Color(1, .94, .86), new T.Color(.55, .62, 1), new T.Color(1, .7, .86)], NR = 23;
    for (let i = 0; i < NR; i++) {
      const ph = (-1 + 2 * i / (NR - 1)) * 1.35 + (r2n() - .5) * .06, L = 2.2 + r2n() * 3, w = .12 + r2n() * .3;
      const m = new T.MeshBasicMaterial({ map: beam, color: cols[i % 3], transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0, fog: false, side: T.DoubleSide });
      const p = new T.Mesh(new T.PlaneGeometry(w, L), m); p.geometry.translate(0, L / 2, 0);
      p.position.set(0, H * .62, -1.1); p.rotation.z = ph; g.add(p); rays.push({ m, b: .1 + r2n() * .12, ph: r2n() * 6 });
    }
    const core = new T.Mesh(new T.PlaneGeometry(4.5, 4.5), new T.MeshBasicMaterial({ map: hazeTex, color: new T.Color(.9, .85, 1.1), transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: .5, fog: false }));
    core.position.set(0, H * .62, -1.15); g.add(core); rays.push({ m: core.material, b: .45, ph: 0 });
    // the door's own light spilling forward over the water
    const sh = new T.Shape(); sh.moveTo(-W / 2, 0); sh.lineTo(W / 2, 0); sh.lineTo(W * 1.25, 3.4); sh.lineTo(-W * 1.25, 3.4); sh.closePath();
    const sg = new T.ShapeGeometry(sh); const pa = sg.attributes.position, uv = new Float32Array(pa.count * 2); for (let i = 0; i < pa.count; i++) { uv[i * 2] = .5 + pa.getX(i) / (W * 2.5); uv[i * 2 + 1] = 1 - pa.getY(i) / 3.4 } sg.setAttribute('uv', new T.BufferAttribute(uv, 2));
    const spill = new T.Mesh(sg, new T.MeshBasicMaterial({ map: shaft, color: new T.Color(.6, .66, 1), transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: .32, fog: false }));
    spill.rotation.x = -Math.PI / 2; spill.position.set(0, .012, .3); g.add(spill); rays.push({ m: spill.material, b: .3, ph: 0, spill: 1 });
    // motes drifting up through the light
    const N = 70, pos = new Float32Array(N * 3); for (let i = 0; i < N; i++) { pos[i * 3] = (r2n() - .5) * 2.6; pos[i * 3 + 1] = r2n() * (top + 3); pos[i * 3 + 2] = .3 + r2n() * 1.2 }
    const mg = new T.BufferGeometry(); mg.setAttribute('position', new T.BufferAttribute(pos, 3));
    const mp = new T.Points(mg, new T.PointsMaterial({ size: .05, map: hazeTex, color: new T.Color(1.1, 1, 1.2), transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: .8 }));
    g.add(mp); motes.push(mp); mp.userData.top = top + 3;
  }
  function atmos(dt, t) {
    const hT = Math.max(0, dT.hov), hC = Math.max(0, dC.hov);
    smoke.forEach(s => {
      if (s.mist) { s.x0 += dt * s.sp0; if (s.x0 > 2.6) s.x0 = -2.6; if (s.x0 < -2.6) s.x0 = 2.6; s.sp.position.set(s.x0, s.y + Math.sin(t * .3 + s.ph) * .12, s.z);
        s.sp.material.opacity = (1 - Math.pow(Math.abs(s.x0) / 2.6, 3)) * (.35 + .15 * Math.sin(t * .4 + s.ph)) * (1 + hT * .5); return }
      s.age += dt * (1 + hT * .6); if (s.age > s.life) { s.age = 0; s.life = 7 + r2n() * 4; s.sw = r2n() * 6 }
      const u = s.age / s.life, m = s.sp.material;
      if (u < 0) { m.opacity = 0; return }
      const rise = u * (3 + hT * .8), curl = Math.sin(s.sw + u * 5) * (.12 + u * .5);
      s.sp.position.set(s.o.x + curl - s.dir * u * u * .9, s.o.y + .05 + rise, s.o.z + Math.cos(s.sw + u * 4) * .15 - u * .4);
      const sc = .35 + u * 1.7; s.sp.scale.set(sc * (.6 + u * .5), sc, 1); m.rotation = s.rot + Math.sin(s.sw + u * 3) * .25;
      m.opacity = Math.min(1, u * 5) * Math.pow(1 - u, 1.6) * (.42 + hT * .3);
    });
    rays.forEach(r => { r.m.opacity = r.spill ? (.22 + hC * .2) * (.92 + .08 * Math.sin(t * 1.3)) : Math.max(0, r.b * (.7 + .3 * Math.sin(t * .6 + r.ph)) * (1 + hC * 1.2)) });
    motes.forEach(mp => { const P = mp.geometry.attributes.position; for (let i = 0; i < P.count; i++) { let y = P.array[i * 3 + 1] + dt * (.12 + (i % 5) * .03) * (1 + hC); if (y > mp.userData.top) y = 0; P.array[i * 3 + 1] = y; P.array[i * 3] += Math.sin(t * .7 + i) * .0015 } P.needsUpdate = true; mp.material.opacity = .55 + hC * .45 });
  }

  // floating lights + sparks
  const fl = [], fg = new T.SphereGeometry(.035, 10, 8), fm = new T.MeshBasicMaterial({ color: GOLD });
  let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 46; i++) { const m = new T.Mesh(fg, fm); m.scale.y = .4; m.position.set((rnd() - .5) * 16, .02, -6 + rnd() * 10); if (Math.abs(m.position.x) < 3.4 && m.position.z > -1 && m.position.z < 1.2) m.position.z += 2.2; m.userData.ph = rnd() * 6; S.add(m); fl.push(m) }
  const N = 260, pos = new Float32Array(N * 3); for (let i = 0; i < N; i++) { pos[i * 3] = (rnd() - .5) * 14; pos[i * 3 + 1] = rnd() * 6; pos[i * 3 + 2] = -6 + rnd() * 9 }
  const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pos, 3));
  const dt = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return new T.CanvasTexture(c) })();
  const dust = new T.Points(pg, new T.PointsMaterial({ size: .06, map: dt, color: 0xffc4e6, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); S.add(dust);

  // layout
  const base = new T.Vector3(), look = new T.Vector3(0, 2.05, 0); let dist = 9;
  function size() {
    const w = innerWidth, h = innerHeight; R.setSize(w, h, false); comp.setSize(w, h); cam.aspect = w / h;
    const port = cam.aspect < .9;
    doors[0].g.position.x = port ? -1.12 : -1.9; doors[1].g.position.x = port ? 1.12 : 1.9;
    const s = port ? .5 : .82; doors.forEach(d => d.g.scale.setScalar(s));
    const fitW = port ? 5.2 : 8.2, fitH = port ? 6.6 : 7.4, vf = T.MathUtils.degToRad(cam.fov) / 2;
    dist = Math.max(fitH / 2 / Math.tan(vf), fitW / 2 / (Math.tan(vf) * cam.aspect)) + .4;
    look.y = port ? 1.55 : 2.2; base.set(0, look.y + .2, dist); cam.updateProjectionMatrix(); place();
  }
  const ptr = new T.Vector2(), aim = new T.Vector2(), ray = new T.Raycaster(); let hover = null;
  addEventListener('pointermove', e => {
    ptr.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(ptr, cam); const hit = ray.intersectObjects(doors.map(d => d.pane))[0];
    hover = hit ? hit.object.userData.d : null; cv.style.cursor = hover ? 'pointer' : '';
  });
  cv.addEventListener('click', () => { if (hover) go(hover.k) });
  btns.forEach(b => { b.addEventListener('pointerenter', () => hover = doors.find(d => d.k === b.dataset.k)); b.addEventListener('focus', () => hover = doors.find(d => d.k === b.dataset.k)); b.addEventListener('pointerleave', () => hover = null); b.addEventListener('blur', () => hover = null) });
  const lean = new T.Vector3(), leanTo = new T.Vector3();
  function place() {
    leanTo.set(0, 0, 0); if (hover) { leanTo.set(hover.g.position.x * .45, -.1, -dist * .16) }
    lean.lerp(leanTo, RM ? 1 : .05);
    cam.position.set(base.x + aim.x * 1.1 + lean.x, base.y + aim.y * .5 + lean.y, base.z + lean.z); cam.lookAt(look.x + lean.x * .5, look.y, look.z) }

  // label positions follow the doors
  const v = new T.Vector3();
  function labels() { doors.forEach((d, i) => { v.set(0, -.05, 0); d.g.localToWorld(v); v.project(cam); btns[i].style.left = ((v.x + 1) / 2 * 100) + '%'; btns[i].style.top = ((1 - v.y) / 2 * 100) + '%' }) }

  let arr = 0, arrK = null; try { const b = sessionStorage.getItem('fw-back'); if (b) { sessionStorage.removeItem('fw-back'); if (!RM) { arr = 1; arrK = b; el.classList.add('arriving') } } } catch (_) { }
  // the page opens under an ink cover (set in <head>); lift it once the first real frame is on screen
  let shown = false; const reveal = () => { if (shown) return; shown = true; requestAnimationFrame(() => document.documentElement.classList.remove('g-arr')) };
  setTimeout(reveal, 6000);
  let flyT = -1, flyK = null; const from = new T.Vector3(), to = new T.Vector3(), lfrom = new T.Vector3(), lto = new T.Vector3();
  const FLY1 = 1.1, FLY2 = 1.3;
  fly = k => {
    flyK = doors.find(d => d.k === k); hover = flyK; from.copy(cam.position); lfrom.set(look.x + lean.x * .5, look.y, look.z);
    const c = new T.Vector3(0, H * .5, 0); flyK.g.localToWorld(c); lto.copy(c);
    const fill = H * flyK.g.scale.y * .5 / Math.tan(T.MathUtils.degToRad(cam.fov) / 2) * (cam.aspect < .65 ? .55 : .8);
    to.set(c.x, c.y, c.z + fill);
    flyT = 0; if (RM) flyT = 2; if (!qs.has('dry')) boot().catch(() => {});
    document.addEventListener('ready3d', () => setTimeout(finish, RM ? 0 : 350), { once: true });
  };
  let fin = false;
  function finish() { if (fin) return; fin = true; el.classList.add('gone'); document.documentElement.classList.remove('gating'); setTimeout(() => { el.remove(); try { R.dispose() } catch (e) { } }, 900) }
  // if the scene never reports ready (no WebGL there), still hand over
  addEventListener('error', () => { if (el.dataset.go) setTimeout(finish, 1500) });

  const clk = new T.Clock(); let t = 0;
  function loop() {
    if (fin) return; requestAnimationFrame(loop); if (document.hidden) return;
    const dtc = Math.min(clk.getDelta(), .05); t += dtc;
    if (!RM) aim.lerp(ptr, .04);
    doors.forEach(d => {
      const on = hover === d ? 1 : hover ? -1 : 0; d.hov += (on - d.hov) * .08;
      d.m.uniforms.t.value = t; if (d !== flyK) { d.m.uniforms.lit.value = .75 + d.hov * .3 }
      const pulse = .85 + .15 * Math.sin(t * 2.2 + d.x);
      d.lines.forEach(l => l.material.color.copy(l.userData.base).multiplyScalar(pulse * (1 + d.hov * .45)));
      d.hz.material.opacity = .75 + d.hov * .25; d.g.position.z = d.hov * .15; d.g.position.y = RM ? 0 : Math.sin(t * .8 + d.x) * .03;
    });
    fl.forEach(m => { m.position.y = .02 + Math.sin(t * 1.3 + m.userData.ph) * .01 });
    if (!RM) dust.rotation.y = Math.sin(t * .05) * .1;
    atmos(RM ? 0 : dtc, t);
    if (flyT >= 0 && flyT < 2) {
      flyT = qs.has('ft') ? +qs.get('ft') : Math.min(2, flyT + dtc / (flyT < 1 ? FLY1 : FLY2));
      if (flyT <= 1) { const e = flyT * flyT * (3 - 2 * flyT); cam.position.lerpVectors(from, to, e); look.lerpVectors(lfrom, lto, e); cam.lookAt(look); }
      else { const u = flyT - 1, e = u * u * u, es = u * u * (3 - 2 * u); cam.position.copy(to); cam.position.z = T.MathUtils.lerp(to.z, lto.z + .2, es); look.copy(lto); cam.lookAt(look); flyK.m.uniforms.push.value = e * 2.6; flyK.m.uniforms.lit.value = 1 + u * .25; bloom.strength = .5 + u * .9 }
      if (flyT > 1.82) el.classList.add('inside');
    } else if (flyT < 0) {
      place();
      if (arr > 0) {
        const d = doors.find(q => q.k === arrK); if (texLoaded >= 8) arr = Math.max(0, arr - dtc / 1.6); const e = arr * arr * (3 - 2 * arr);
        const c = new T.Vector3(0, H * .5, 0); d.g.localToWorld(c);
        const near = c.clone(); near.z += .25;
        cam.position.lerp(near, e); const lk = new T.Vector3(look.x + lean.x * .5, look.y, look.z).lerp(c, e); cam.lookAt(lk);
        d.m.uniforms.push.value = e * e * 2.6; el.classList.toggle('arriving', arr > 0);
      }
    }
    doors.forEach(d => { v.copy(cam.position); d.g.worldToLocal(v); v.z -= d.pane.position.z; d.m.uniforms.eye.value.copy(v) });
    labels(); comp.render();
    if (!shown && (!arrK || texLoaded >= 8)) reveal();
  }
  const setN = () => doors.forEach(d => { v.copy(base); d.g.worldToLocal(v); v.z -= d.pane.position.z; d.m.uniforms.eyeN.value.copy(v) });
  size(); setN(); addEventListener('resize', () => { size(); setN() }); loop();
}
