import {init3d,setInset,markReady,shot,shake3d,toss3d,clearJiao,resetSticks,setOnTube,draw,is3d,CH,shuffle3d,flip3d,resetDeck,setCardFace,shuffleStart,shuffleStop,nudge,pickCard,spreadDeck,chooseCard} from './engine.js';
const $=s=>document.querySelector(s);
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const sleep=ms=>new Promise(r=>setTimeout(r,RM?Math.min(ms,80):ms));
/* ---------- flow ---------- */
const S={step:0,q:'',pick:null};
function steps(){[...$('#steps').children].forEach((li,i)=>{li.className=i<S.step?'done':i===S.step?'on':''})}
function ui(msg,sub,btns){$('#msg').innerHTML=msg;$('#sub').textContent=sub||'';const r=$('#row');r.replaceChildren();
 btns.forEach(b=>{if(b.input){const w=document.createElement('label');w.className='fw';w.innerHTML='<span class="field"><span class="fi"><span class="tag" aria-hidden="true">問</span><input id="q" maxlength="40" placeholder="想問的事（可不填）" aria-label="想問的事" autocomplete="off"><span class="cnt" aria-hidden="true"></span></span></span>';const i=w.querySelector('#q'),c=w.querySelector('.cnt');i.value=S.q;const u=()=>{c.textContent=i.value.length+'/40';c.classList.toggle('full',i.value.length>=40)};i.oninput=u;u();i.onkeydown=ev=>{if(ev.key==='Enter'&&!ev.isComposing)r.querySelector('.go')?.click()};r.append(w);return}
  const e=document.createElement('button');e.type='button';e.className=b.ghost?'ghost':'go';e.innerHTML=(b.ghost?'':'<span class="sh"><i></i></span>')+'<span class="lb"></span>';e.querySelector('.lb').textContent=b.t;e.onclick=b.f;if(b.id)e.dataset.id=b.id;r.append(e)});steps()}
function lock(){$('#row').querySelectorAll('button,input').forEach(b=>b.disabled=true)}
async function throwJiao(){clearJiao();const a=Math.random()<.5,b=Math.random()<.5;await toss3d(a,b);await sleep(200);return a!==b?'聖':a?'笑':'陰'}
const LABEL={'聖':'聖筊','笑':'笑筊','陰':'陰筊'};

async function stepAsk(){if(CH)return cAsk();S.step=0;S.pick=null;clearJiao();resetSticks();shot("home",800)
 ui('先在心裡把問題說清楚。','依照廟裡的習慣：報上名字、住哪裡、想問什麼。打字不是必要的，只是讓結果卡上留個註記。',
 [{input:1},{t:'問好了',f:()=>{S.q=($('#q')?.value||'').trim();stepPermit()}}])}
function stepPermit(r){S.step=1;
 const head=r?`<span class="res">${LABEL[r]}</span>`+(r==='笑'?'神明笑了。':'神明沒有答應。'):'先擲筊，問神明願不願意回答。';
 const sub=r==='笑'?'通常是問題還不夠具體。換句話再說一次，然後再擲。':r==='陰'?'換個問法，或者今天先不問。':'一面亮、一面暗，就是聖筊。';
 ui(head,sub,[{t:r?'再擲一次':'擲筊請示',f:async()=>{lock();const res=await throwJiao();res==='聖'?stepShake(1):stepPermit(res)}},{t:'改問題',ghost:1,f:stepAsk}])}
function stepShake(ok,again){S.step=2;
 ui(ok?'<span class="res">聖筊</span>神明願意回答。':again?`<span class="res">${LABEL[again]}</span>不是第 ${S.pick[0]} 籤。`:'搖籤筒。',
 again?'把籤放回去，重新搖一次。':'想著你的問題，搖到一支籤掉出來。也可以直接點籤筒。',[{t:'搖籤筒',id:'shake',f:shake}])}
async function shake(){lock();clearJiao();await shake3d();S.pick=QIAN[Math.floor(Math.random()*QIAN.length)];S.art=fillCard();stepConfirm()}
function stepConfirm(){S.step=3;
 ui(`掉出來的是第 ${S.pick[0]} 籤。`,'再擲一次筊。聖筊，這支籤就是你的；不是，就放回去重搖。',
 [{t:`擲筊確認第 ${S.pick[0]} 籤`,f:async()=>{lock();const r=await throwJiao();r==='聖'?(await sleep(500),reveal()):stepShake(0,r)}}])}


/* ---------- church flow: 默念 → 主題 → 洗牌 → 翻卡 (no 筊) ---------- */
const TH=['平安','盼望','勇氣','等候','愛'],EN={平安:'PEACE',盼望:'HOPE',勇氣:'COURAGE',等候:'WAIT',愛:'LOVE'};
function chips(sel,onPick){const w=document.createElement('div');w.className='chips';w.setAttribute('role','group');w.setAttribute('aria-label','主題');
 [...TH,'不指定'].forEach(t=>{const b=document.createElement('button');b.type='button';b.className='chip';b.textContent=t;b.setAttribute('aria-pressed',String(t===sel));b.onclick=()=>onPick(t);w.append(b)});return w}
function cAsk(){S.step=0;S.pick=null;S.theme=null;resetDeck();shot('home',800);
 ui('先在心裡把問題說清楚。','不用說給誰聽，想清楚就好。打字不是必要的，只是讓卡上留個註記。',
 [{input:1},{t:'想好了',f:()=>{S.q=($('#q')?.value||'').trim();cTheme()}}])}
function cTheme(){S.step=1;
 ui('想抽哪一類的話？','選一個主題，或交給「不指定」。',[{t:'洗牌',id:'shake',f:cShuffle},{t:'改問題',ghost:1,f:cAsk}]);
 const r=$('#row'),pick=t=>{S.theme=t;r.querySelector('.chips').replaceWith(chips(t,pick))};r.prepend(chips(S.theme||'不指定',pick));
 if(!S.theme)S.theme='不指定'}
async function cShuffle(){S.step=2;
 const pool=S.theme&&S.theme!=='不指定'?VERSES.filter(v=>v[0]===S.theme):VERSES;
 let n=0,busy=false;const NEED=3;
 const meter=document.createElement('div');meter.className='shm';meter.setAttribute('role','progressbar');meter.setAttribute('aria-label','洗牌次數');meter.setAttribute('aria-valuemin','0');meter.setAttribute('aria-valuemax',String(NEED));meter.innerHTML='<i></i>'.repeat(NEED);
 const tick=async()=>{n++;meter.setAttribute('aria-valuenow',String(n));[...meter.children].forEach((x,i)=>x.classList.toggle('on',i<n));
  if(n<NEED){$('#sub').textContent=['再一次。','最後一次。'][n-1];return}
  shuffleStop();lock();$('#msg').textContent='攤開了。';$('#sub').textContent='';
  await spreadDeck(c=>take(c));
  ui('攤開了。','憑直覺，點一張。',[{t:'隨緣抽一張',ghost:1,f:()=>take(null)}])};
 const take=async c=>{lock();S.pick=pool[Math.floor(Math.random()*pool.length)];S.art=cFill();setCardFace(S.pick[0],S.pick[1]);await chooseCard(c);cFlip()};
 const one=async d=>{if(busy||n>=NEED)return;busy=true;await nudge(d);busy=false};
 ui('親手洗牌。','點「洗牌」或在牌堆上左右拖曳，洗三次。',[{t:'洗牌',id:'shake',f:()=>one(Math.random()<.5?-1:1)}]);
 $('#row').prepend(meter);
 await shuffleStart(tick);
 if(!is3d()){/* without 3D the button still counts and the pick is random */}}
function cFlip(){S.step=3;ui('抽出一張了。','準備好就翻開。',[{t:'翻開',id:'shake',f:async()=>{lock();await flip3d();await sleep(350);cReveal()}}])}
const VC=[
 {g:'平安',base:'#2237ff',ln:'#fbf3e6',acc:'#f33c95',gc:'#2237ff',hole:'#fbf3e6',orn:'signal',pal:['blue','blue','navy','sky','pink','soft','cream','blue']},
 {g:'平安',base:'#2237ff',ln:'#fbf3e6',acc:'#f33c95',gc:'#2237ff',hole:'#fbf3e6',orn:'diamond',pal:['blue','sky','sky','cream','navy','blue','soft','sky']},
 {g:'盼望',base:'#2237ff',ln:'#ffc24a',acc:'#e8141f',gc:'#2237ff',hole:'#fbf3e6',orn:'diamond',pal:['blue','navy','gold','gold','wine','blue','sky','gold']},
 {g:'盼望',base:'#2237ff',ln:'#ff9ad0',acc:'#f33c95',gc:'#f33c95',hole:'#fbf3e6',orn:'signal',pal:['blue','hot','glow','navy','blue','hot','cream','glow']},
 {g:'勇氣',base:'#16208c',ln:'#ffc24a',acc:'#ffc24a',gc:'#16208c',hole:'#fbf3e6',orn:'pixel',pal:['navy','red','gold','navy','blue','gold','wine','navy']},
 {g:'勇氣',base:'#e8141f',ln:'#fbf3e6',acc:'#ffc24a',gc:'#e8141f',hole:'#fbf3e6',orn:'diamond',pal:['red','wine','gold','hot','red','cream','navy','red']},
 {g:'等候',base:'#16208c',ln:'#aab8ff',acc:'#aab8ff',gc:'#16208c',hole:'#fbf3e6',orn:'diamond',pal:['blue','navy','sky','blue','navy','sky','blue','navy']},
 {g:'等候',base:'#16208c',ln:'#f7aace',acc:'#f7aace',gc:'#16208c',hole:'#fbf3e6',orn:'pixel',pal:['navy','blue','soft','sky','navy','soft','blue','navy']},
 {g:'愛',base:'#f33c95',ln:'#fbf3e6',acc:'#2237ff',gc:'#f33c95',hole:'#fbf3e6',orn:'diamond',pal:['hot','glow','pink','soft','cream','hot','blue','glow']},
 {g:'愛',base:'#f33c95',ln:'#ffc24a',acc:'#ffc24a',gc:'#e8141f',hole:'#fbf3e6',orn:'signal',pal:['hot','red','gold','glow','hot','wine','soft','hot']}];

function archUnit(){const n=20,hs=.4,pts=[[0,1],[0,hs]];const a1=Math.acos(.5);for(let i=1;i<=n;i++){const a=a1*i/n;pts.push([1-Math.cos(a),hs-Math.sin(a)/Math.sin(a1)*hs])}for(let i=n-1;i>=0;i--){const a=a1*i/n;pts.push([Math.cos(a),hs-Math.sin(a)/Math.sin(a1)*hs])}pts.push([1,hs],[1,1]);return pts}
const archClip=()=>`polygon(${archUnit().map(([x,y])=>`${(x*100).toFixed(2)}% ${(y*100).toFixed(2)}%`).join(',')})`;
/* A+ stained glass: voronoi cells, grainy two-tone sweep per cell, deep lead lines, one thick lead arch round the hole */
async function glassG(cv,pal,sd){const gen=++artGen;const W=752,H=780,cx=W/2,cy=H*.53;cv.width=W;cv.height=H;const g=cv.getContext('2d');let seed=sd;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 const P=[];for(let i=0;i<70;i++)P.push([rnd()*W,rnd()*H]);for(let i=0;i<40;i++){const a=rnd()*6.28,r=60+rnd()*170;P.push([cx+Math.cos(a)*r,cy+Math.sin(a)*r])}
 const im=g.createImageData(W,H),d=im.data,DP=[10,13,58];
 for(let y=0;y<H;y++){if(y%40===0)await yld();for(let x=0;x<W;x++){let b1=1e9,b2=1e9,k=0;for(let i=0;i<P.length;i++){const dx=x-P[i][0],dy=y-P[i][1],dd=dx*dx+dy*dy;if(dd<b1){b2=b1;b1=dd;k=i}else if(dd<b2)b2=dd}
  let c;if(Math.sqrt(b2)-Math.sqrt(b1)<5)c=DP;else{const c1=C[pal[Math.floor(hsh(k,3)*pal.length)]],c2=C[pal[Math.floor(hsh(k,9)*pal.length)]];const a=hsh(k,5)*6.283,t=((x-P[k][0])*Math.cos(a)+(y-P[k][1])*Math.sin(a))/60*.5+.5;c=hsh(k,7)<.6&&(t+(Math.random()-.5)*(.25+.6*Math.random()))>.62?c2:c1}
  const i=(y*W+x)*4;d[i]=c[0];d[i+1]=c[1];d[i+2]=c[2];d[i+3]=255}}
 await yld();if(gen!==artGen)return;const s=new Uint8ClampedArray(d);for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(Math.random()<.04){const xx=Math.min(W-1,Math.max(0,x+((Math.random()*2-1)*5|0))),yy=Math.min(H-1,Math.max(0,y+((Math.random()*2-1)*5|0)));const i=(y*W+x)*4,j=(yy*W+xx)*4;d[i]=s[j];d[i+1]=s[j+1];d[i+2]=s[j+2]}
 if(gen!==artGen)return;g.putImageData(im,0,0);
 g.strokeStyle=`rgb(${DP})`;g.lineWidth=12;g.beginPath();archUnit().forEach(([x,y],i)=>{const X=cx-142+x*284,Y=208+y*364;i?g.lineTo(X,Y):g.moveTo(X,Y)});g.closePath();g.stroke()}
function cFill(vi){const [th,ref,txt,gd]=S.pick,c=$('#card'),opts=VC.filter(v=>v.g===th),v=opts[vi??Math.floor(Math.random()*opts.length)];c.classList.add('ch');
 for(const k of ['base','ln','acc','gc','hole'])c.style.setProperty('--'+k,v[k]);
 const r=$('#cR');r.textContent=th;r.classList.toggle('two',th.length>1);
 c.querySelector('.oa').innerHTML=ORN.diamond;c.querySelector('.ob').innerHTML=ORN.diamond;
 const ho=c.querySelector('.hole');ho.classList.add('arch');ho.style.setProperty('--clip',archClip());
 const no=VERSES.indexOf(S.pick)+1;$('#cN').textContent='經文卡';$('#cNo').textContent='NO.'+String(no).padStart(2,'0');
 $('#cG').textContent=ref;$('#cY').textContent=EN[th];
 $('#cP').replaceChildren(...txt.split(/(?<=[；。！？])/).filter(Boolean).map(l=>{const s=document.createElement('span');s.textContent=l;return s}));
 $('#cT').textContent=gd;
 $('#cA').textContent=S.q?`問　${S.q}`:'問　沒說出口的那件事';
 const d=new Date();$('#cD').textContent=`${d.getFullYear()}.${String(d.getMonth()+1).padStart(2,'0')}.${String(d.getDate()).padStart(2,'0')}`;
 return glassG($('#cArt'),v.pal,11+VC.indexOf(v)*37)}
async function cReveal(){S.step=4;steps();await (S.art||cFill());S.art=null;
 ui(`這張是給你的：<span class="res">${S.pick[0]}</span>`,'',[{t:'再看一次經文卡',f:()=>$('#dlg').showModal()},{t:'再問一件事',ghost:1,f:cAsk}]);$('#dlg').showModal()}

/* ---------- R6 card ---------- */
const C={hot:[243,60,149],glow:[255,154,208],deep:[42,6,20],ink:[22,14,20],blue:[34,55,255],navy:[22,30,140],pink:[243,60,149],soft:[247,170,206],red:[232,20,31],gold:[255,194,74],wine:[74,5,36],cream:[251,243,230],sky:[170,184,255]};
const ORN={
 jiao:'<svg viewBox="0 0 96 22"><g fill="currentColor"><path d="M10 3C18 3 30 8 34 19C26 13 18 11 10 11Z"/><path d="M86 3C78 3 66 8 62 19C70 13 78 11 86 11Z"/></g><g stroke="var(--acc)" stroke-width="1.4"><path d="M13 6.5h13M13 9h8M83 6.5H70M83 9h-8"/></g><g fill="var(--acc)"><rect x="44" y="9" width="2.6" height="2.6"/><rect x="47.8" y="9" width="2.6" height="2.6"/><rect x="45.9" y="12.6" width="2.6" height="2.6"/><rect x="45.9" y="5.4" width="2.6" height="2.6"/></g></svg>',
 pixel:'<svg viewBox="0 0 96 22"><g fill="currentColor"><path d="M44 4h8v4h4v6h-4v4h-8v-4h-4V8h4z"/><path d="M22 8h4v2h2v2h-2v2h-4v-2h-2v-2h2zM70 8h4v2h2v2h-2v2h-4v-2h-2v-2h2z"/></g><g fill="var(--acc)"><rect x="46.5" y="9.5" width="3" height="3"/><rect x="8" y="10" width="2" height="2"/><rect x="14" y="10" width="2" height="2"/><rect x="80" y="10" width="2" height="2"/><rect x="86" y="10" width="2" height="2"/></g></svg>',
 signal:'<svg viewBox="0 0 96 22"><circle cx="48" cy="11" r="3.4" fill="var(--acc)"/><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M40 5a9 9 0 0 0 0 12M34 2a14 14 0 0 0 0 18M56 5a9 9 0 0 1 0 12M62 2a14 14 0 0 1 0 18"/></g><g stroke="currentColor" stroke-width="1"><path d="M6 11h20M70 11h20" stroke-dasharray="2 2"/></g></svg>',
 diamond:'<svg viewBox="0 0 96 22"><g fill="currentColor"><path d="M48 3l7 8-7 8-7-8z"/><path d="M32 7l4 4-4 4-4-4zM64 7l4 4-4 4-4-4z"/></g><path d="M48 8l2.6 3-2.6 3-2.6-3z" fill="var(--acc)"/><g stroke="currentColor" stroke-width="1"><path d="M4 11h20M72 11h20"/></g></svg>'};
const V=[
 {g:'大吉',base:'#2237ff',ln:'#ffc24a',acc:'#e8141f',gc:'#2237ff',hole:'#fbf3e6',orn:'jiao',pal:['blue','navy','gold','gold','wine','blue','sky','gold']},
 {g:'大吉',base:'#2237ff',ln:'#ff9ad0',acc:'#f33c95',gc:'#f33c95',hole:'#fbf3e6',orn:'jiao',pal:['blue','hot','glow','navy','blue','hot','cream','glow']},
 {g:'吉',base:'#2237ff',ln:'#fbf3e6',acc:'#f33c95',gc:'#2237ff',hole:'#fbf3e6',orn:'signal',pal:['blue','blue','navy','sky','pink','soft','cream','blue']},
 {g:'吉',base:'#2237ff',ln:'#fbf3e6',acc:'#f33c95',gc:'#2237ff',hole:'#fbf3e6',orn:'jiao',pal:['blue','sky','sky','cream','navy','blue','soft','sky']},
 {g:'中',base:'#2237ff',ln:'#aab8ff',acc:'#aab8ff',gc:'#16208c',hole:'#fbf3e6',orn:'diamond',pal:['blue','navy','sky','blue','navy','sky','blue','navy']},
 {g:'中',base:'#16208c',ln:'#f7aace',acc:'#f7aace',gc:'#16208c',hole:'#fbf3e6',orn:'pixel',pal:['navy','blue','soft','sky','navy','soft','blue','navy']},
 {g:'中下',base:'#16208c',ln:'#aab8ff',acc:'#a0566c',gc:'#16208c',hole:'#e7e3ee',orn:'signal',pal:['navy','navy','wine','sky','blue','navy','wine','sky']},
 {g:'中下',base:'#16208c',ln:'#e7e3ee',acc:'#aab8ff',gc:'#16208c',hole:'#e7e3ee',orn:'diamond',pal:['navy','sky','navy','cream','navy','blue','sky','navy']},
 {g:'凶',base:'#0e1450',ln:'#aab8ff',acc:'#aab8ff',gc:'#aab8ff',hole:'#160e14',orn:'jiao',pal:['navy','ink','ink','sky','navy','blue','ink','navy']},
 {g:'凶',base:'#0e1450',ln:'#e8141f',acc:'#e8141f',gc:'#fbf3e6',hole:'#4a0524',orn:'signal',pal:['navy','wine','ink','wine','navy','red','ink','navy']}];
const yld=()=>new Promise(r=>setTimeout(r,0));let artGen=0;
const hsh=(a,b)=>{let h=(a*73856093)^(b*19349663);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296};
async function drawArt(cv,pal,o={}){const gen=++artGen;const W=752,H=780;cv.width=W;cv.height=H;const g=cv.getContext('2d'),im=g.createImageData(W,H),d=im.data;
 const cx=W/2,cy=H*(o.cy||.5),r0=W*.165,q=o.q||1.32,n=o.n||16;
 for(let y=0;y<H;y++){if(y%60===0)await yld();for(let x=0;x<W;x++){const dx=x-cx,dy=y-cy,r=Math.hypot(dx,dy),a=Math.atan2(dy,dx);
  const ring=Math.floor(Math.log(Math.max(r,1)/r0)/Math.log(q)),f=(a+Math.PI)/(2*Math.PI)*n+(o.noOffset?0:(ring%2)*.5)+(o.twist||0)*ring,seg=Math.floor(f),t=f-seg;
  if(o.solid&&ring%o.solid===1){const c=C.navy,i=(y*W+x)*4;d[i]=c[0];d[i+1]=c[1];d[i+2]=c[2];d[i+3]=255;continue}
  const h=hsh(ring+7,seg+11),c1=C[pal[Math.floor(h*pal.length)]],c2=C[pal[Math.floor(hsh(ring+3,seg+5)*pal.length)]];
  let c=h<.35&&(t+(Math.random()-.5)*(.25+.6*Math.random()))>.62?c2:c1;const i=(y*W+x)*4;d[i]=c[0];d[i+1]=c[1];d[i+2]=c[2];d[i+3]=255}}
 if(gen===artGen)g.putImageData(im,0,0)}
const CN='〇一二三四五六七八九';
const num=n=>n<10?CN[n]:n===10?'十':(n>=20?CN[Math.floor(n/10)]:'')+'十'+(n%10?CN[n%10]:'');
const PY={甲:'JIA',乙:'YI',丙:'BING',丁:'DING',戊:'WU',己:'JI',庚:'GENG',辛:'XIN',壬:'REN',癸:'GUI',子:'ZI',丑:'CHOU',寅:'YIN',卯:'MAO',辰:'CHEN',巳:'SI',午:'WU',未:'WEI',申:'SHEN',酉:'YOU',戌:'XU',亥:'HAI'};
function fillCard(vi){const [n,gz,g,L]=S.pick,c=$('#card'),opts=V.filter(v=>v.g===g),v=opts[vi??Math.floor(Math.random()*opts.length)]||V[0];S.variant=V.indexOf(v);
 for(const k of ['base','ln','acc','gc','hole'])c.style.setProperty('--'+k,v[k]);
 const r=$('#cR');r.textContent=g;r.classList.toggle('two',g.length>1);
 c.querySelector('.oa').innerHTML=ORN[v.orn];c.querySelector('.ob').innerHTML=ORN[v.orn];
 $('#cN').textContent=`第${num(n)}籤`;$('#cNo').textContent='NO.'+String(n).padStart(2,'0');
 $('#cG').textContent=gz;$('#cY').textContent=[...gz].map(x=>PY[x]).join(' ');
 $('#cP').replaceChildren(...L.map(l=>{const s=document.createElement('span');s.textContent=l;return s}));
 $('#cA').textContent=S.q?`問　${S.q}`:'問　沒說出口的那件事';
 const d=new Date();$('#cD').textContent=`${d.getFullYear()}.${String(d.getMonth()+1).padStart(2,'0')}.${String(d.getDate()).padStart(2,'0')}`;
 return drawArt($('#cArt'),v.pal,{q:1.3,n:24,noOffset:1})}
async function reveal(){S.step=4;steps();await (S.art||fillCard());S.art=null;
 ui(`<span class="res">聖筊</span>第 ${S.pick[0]} 籤是你的。`,'',[{t:'再看一次籤詩',f:()=>$('#dlg').showModal()},{t:'再問一件事',ghost:1,f:stepAsk}]);$('#dlg').showModal()}
function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('on');setTimeout(()=>e.classList.remove('on'),1800)}
$('#copy').onclick=async()=>{let txt;if(CH){const [th,ref,v,gd]=S.pick;txt=`${th}｜${ref}\n${v}\n${gd}\n${S.q?'問：'+S.q+'\n':''}— 福波 FU-WAVE`}else{const [n,gz,g,L]=S.pick;txt=`第${n}籤 ${gz}・${g}\n${L.join('\n')}\n${S.q?'問：'+S.q+'\n':''}— 福波 FU-WAVE`}
 try{await navigator.clipboard.writeText(txt);toast('已複製')}catch(e){const t=document.createElement('textarea');t.value=txt;document.body.append(t);t.select();let ok=false;try{ok=document.execCommand('copy')}catch(_){}t.remove();toast(ok?'已複製':'無法複製，請截圖')}};
// web fonts for the exported card: Google Fonts CSS can't be read cross-origin by the snapshot library,
// so fetch it, keep only the @font-face slices whose unicode-range covers the card's characters, inline them.
let fontCssCache={};
async function cardFontCss(card){const text=card.innerText+'0123456789NO.:—';if(fontCssCache[text])return fontCssCache[text];
 const link=document.querySelector('link[rel=stylesheet][href*="fonts.googleapis"]');if(!link)return '';
 const css=await (await fetch(link.href)).text(),cps=[...new Set([...text].map(c=>c.codePointAt(0)))];
 const hit=r=>r.split(',').some(p=>{const [x,y]=p.trim().replace(/^U\+/i,'').split('-');if(x.includes('?')){const a=parseInt(x.replace(/\?/g,'0'),16),b=parseInt(x.replace(/\?/g,'f'),16);return cps.some(c=>c>=a&&c<=b)}const a=parseInt(x,16),b=y?parseInt(y,16):a;return cps.some(c=>c>=a&&c<=b)});
 const blocks=(css.match(/@font-face\s*\{[^}]*\}/g)||[]).filter(b=>{const u=/unicode-range:\s*([^;}]+)/.exec(b);return !u||hit(u[1])});
 const toData=async u=>{const bl=await (await fetch(u)).blob();return await new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(bl)})};
 const out=await Promise.all(blocks.map(async b=>{const m=/url\(([^)]+)\)/.exec(b);if(!m)return b;const u=m[1].replace(/['"]/g,'');try{return b.replace(m[1],toData?await toData(u):u)}catch(e){return ''}}));
 return fontCssCache[text]=out.join('\n')}
let DL=null;try{if(window.claude&&claude.use)claude.use('downloads').then(d=>{DL=d}).catch(()=>{})}catch(e){}
$('#imgv').addEventListener('click',e=>{if(e.target.tagName!=='IMG')$('#imgv').close()});
$('#save').onclick=async()=>{const b=$('#save');if(b.disabled)return;b.disabled=true;toast(CH?'經文卡生成中⋯':'籤卡生成中⋯');
 try{const {domToBlob}=await import('./ms.js');await document.fonts.ready;const card=$('#card');
  let cssText='';try{cssText=await cardFontCss(card)}catch(e){}
  const blob=await domToBlob(card,{scale:Math.max(2,Math.ceil(1080/card.offsetWidth)),type:'image/png',font:cssText?{cssText}:undefined});
  const name=`FU-WAVE-${CH?'verse':'qian'}-${new Date().toISOString().slice(0,10)}.png`,file=new File([blob],name,{type:'image/png'});
  const show=()=>{const v=$('#imgv'),im=v.querySelector('img');if(im.src)URL.revokeObjectURL(im.src);im.src=URL.createObjectURL(blob);v.showModal()};
  let done=false;
  if(DL){try{await DL.save({filename:name,data:blob});toast('已下載');done=true}catch(e){if(e&&e.code==='declined'){toast('已取消');done=true}else if(e&&e.code==='rate_limited'){toast('請稍候再試');done=true}}}
  if(!done&&/iPhone|iPad|Android|Mobi/.test(navigator.userAgent)&&navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file],title:'福波 FU-WAVE'});toast('已存下');done=true}catch(e){if(e&&e.name==='AbortError'){toast('已取消');done=true}}}
  if(!done){if(window.top!==window)show();else{const u=URL.createObjectURL(blob),l=document.createElement('a');l.href=u;l.download=name;document.body.append(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(u),5000);toast('已下載')}}
 }catch(e){console.error(e);toast('無法產生圖片，請直接截圖')}
 b.disabled=false};
$('#again').onclick=()=>{$('#dlg').close();stepAsk()};
$('#dlg').addEventListener('click',e=>{if(e.target===$('#dlg'))$('#dlg').close()});
setOnTube(()=>{const b=$('#row [data-id="shake"]:not(:disabled)');if(b)b.click()});
if(CH){$('#steps').innerHTML='<li>默念</li><li>主題</li><li>洗牌</li><li>翻卡</li>';document.title='福波 FU-WAVE｜向光問';$('.load span').textContent='燈明，長廊將啟';$('.hint').textContent='左右拖曳轉看 · 點水面起漣漪 · 點牌堆洗牌';$('#copy .lb').textContent='複製經文';$('#save .lb').textContent='下載經文卡';$('#cT').textContent=''}
($('#'+(CH?'scC':'scT'))).setAttribute('aria-current','page');
stepAsk();
new ResizeObserver(()=>setInset($('#panel').offsetHeight*.42)).observe($('#panel'));
init3d().then(()=>{document.body.classList.add('on3d');markReady();document.dispatchEvent(new Event('ready3d'))}).catch(e=>{console.error(e);$('.load').textContent='這台裝置無法顯示 3D，流程仍可使用。';markReady()});
