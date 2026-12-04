{
const T=[
 {k:'rock',n:'Rock',e:'🪨',c:'#a3a9b4',def:10},
 {k:'paper',n:'Paper',e:'📄',c:'#d9c48e',def:50},
 {k:'scissors',n:'Scissors',e:'✂️',c:'#ff5a36',def:120},
 {k:'lizard',n:'Lizard',e:'🦎',c:'#5cc46a',def:60},
 {k:'spock',n:'Spock',e:'🖖',c:'#f6c344',def:40},
 {k:'anti',n:'Antimatter',e:'',c:'#8fa8ff',def:0}];
const NT=5,A=5;let antiWin=0.65; // antimatter is only dropped in from the Live count pane
// BEATS[a] = types that a defeats (indices into T)
const R=0,P=1,S=2,L=3,K=4;
const BEATS=[[L,S],[R,K],[P,L],[K,P],[S,R],[]];
const beats=(a,b)=>BEATS[a].includes(b);
const SPEEDS=[1,2,4,8];
const BASE=0.11, MAXV=0.9, STEP=1/120;

const $=id=>document.getElementById(id);
// light/dark and contrast switches, remembered in this browser
{const root=document.documentElement;let saved={};
 try{saved=JSON.parse(localStorage.getItem('rpsls-mode')||'{}')}catch(e){}
 let theme=saved.theme||root.dataset.theme||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'),hc=!!saved.hc;
 const apply=()=>{root.dataset.theme=theme;root.classList.toggle('hc',hc);
  $('themeBtn').textContent=theme==='dark'?'Light mode':'Dark mode';$('hcBtn').setAttribute('aria-pressed',hc);
  try{localStorage.setItem('rpsls-mode',JSON.stringify({theme,hc}))}catch(e){}};
 $('themeBtn').onclick=()=>{theme=theme==='dark'?'light':'dark';apply()};
 $('hcBtn').onclick=()=>{hc=!hc;apply()};
 apply()}
// background bubbles, sparkles and swirls
{const R=Math.random,h=[];
 for(let i=0;i<26;i++){const z=10+R()**2*60;h.push(`<i class="bub" style="width:${z}px;height:${z}px;left:${R()*100}%;top:${100+R()*10}%;--d:${18+R()*22}s;--dl:${-R()*40}s"></i>`)}
 for(let i=0;i<14;i++)h.push(`<i class="spark" style="left:${R()*100}%;top:${R()*90}%;--s:${8+R()*14}px;--dl:${-R()*4}s"></i>`);
 for(let i=0;i<4;i++){const z=160+R()*260;h.push(`<i class="swirl" style="width:${z}px;height:${z}px;left:${R()*90}%;top:${R()*80}%"></i>`)}
 $('bg').innerHTML=h.join('')}
const field=$('field'),cv=$('cv'),ctx=cv.getContext('2d'),hist=$('hist'),hctx=hist.getContext('2d');
let objs=[],rad=0.017,baseRad=0.017,zoom=1,running=false,speedIx=0,simT=0,acc=0,last=0,sprites=[],px=1,history=[],histTick=0,done=false;

$('setup').innerHTML=T.slice(0,NT).map((t,i)=>`<div class="inp"><span class="e" aria-hidden="true">${t.e}</span><label for="in${i}">${t.n}</label><input id="in${i}" type="number" min="0" max="600" step="1" value="${t.def}" inputmode="numeric"></div>`).join('');
$('board').innerHTML=T.map((t,i)=>`<div class="sc${i===A?' am':''}" id="sc${i}"><span class="e" aria-hidden="true">${i===A?'<span class="orb"></span>':t.e}</span><span class="n">${t.n}</span><span class="c" id="c${i}">0</span><span class="b"${i===A?' id="amText"':''}>${i===A?'wins 65% of contacts':'beats '+BEATS[i].map(j=>T[j].e).join(' ')}</span><span class="bar"><i id="b${i}" style="background:${t.c};width:0"></i></span>${i===A?'<label class="amw"><span>Win chance <output id="amOut">65%</output></span><input type="range" id="amWin" min="10" max="100" step="1" value="65" aria-label="Antimatter win chance"></label>':''}</div>`).join('');
$('amWin').addEventListener('input',e=>{antiWin=+e.target.value/100;$('amOut').textContent=e.target.value+'%';$('amText').textContent=`wins ${e.target.value}% of contacts`});
$('speed').innerHTML=SPEEDS.map((s,i)=>`<button type="button" data-i="${i}" aria-pressed="${i===0}">${s}×</button>`).join('');

function readCounts(){return T.slice(0,NT).map((t,i)=>{const v=Math.floor(+$('in'+i).value||0);return Math.max(0,Math.min(600,v))})}

function spawn(){
 const cnt=readCounts(),N=cnt.reduce((a,b)=>a+b,0);
 baseRad=Math.min(0.017,Math.sqrt(0.28/(Math.max(N,1)*Math.PI)))*(field.clientWidth<600?1:0.85); // desktop: slightly smaller emojis;  phones keep the larger size
 rad=baseRad*zoom;
 objs=[];
 cnt.forEach((c,ty)=>{for(let j=0;j<c;j++){
  let x,y,tries=0;
  do{x=rad+Math.random()*(1-2*rad);y=rad+Math.random()*(1-2*rad);tries++}
  while(tries<30&&objs.some(o=>(o.x-x)**2+(o.y-y)**2<4*rad*rad));
  const a=Math.random()*Math.PI*2,s=BASE*zoom*(0.6+Math.random()*0.8);
  objs.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,t:ty,turn:0,flash:0});
 }});
 simT=0;history=[];histTick=0;done=false;
 $('banner').classList.remove('on');
 buildSprites();record();updateBoard();
}

function buildSprites(){
 const W=field.clientWidth;px=Math.min(window.devicePixelRatio||1,2);
 const size=Math.max(4,Math.round(rad*2.3*W*px));
 sprites=T.map(t=>{const c=document.createElement('canvas');c.width=c.height=size+4;const g=c.getContext('2d');
  g.textAlign='center';g.textBaseline='middle';g.font=`${Math.round(size*0.86)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
  if(t.k==='anti'){const m=c.width/2,gr=g.createRadialGradient(m*0.85,m*0.8,0,m,m,m);
   gr.addColorStop(0,'#ffffff');gr.addColorStop(0.25,'#e6edff');gr.addColorStop(0.5,'#93aaff');gr.addColorStop(0.75,'#2f45e0');gr.addColorStop(1,'rgba(20,30,160,0)');
   g.fillStyle=gr;g.beginPath();g.arc(m,m,m,0,7);g.fill();return c}
  g.fillText(t.e,c.width/2,c.height/2+size*0.06);return c});
}

function resize(){
 const W=field.clientWidth;px=Math.min(window.devicePixelRatio||1,2);
 cv.width=W*px;cv.height=W*px;
 hist.width=hist.clientWidth*px;hist.height=hist.clientHeight*px;
 buildSprites();draw();drawHist();
}
const ro=new ResizeObserver(resize);ro.observe(field);ro.observe(hist);

function step(dt){
 const n=objs.length;
 for(const o of objs){
  // gentle wander: heading drifts smoothly, speed relaxes back toward cruising speed
  o.turn+= (Math.random()-0.5)*6*dt - o.turn*2*dt;
  const ca=Math.cos(o.turn*dt),sa=Math.sin(o.turn*dt);
  const vx=o.vx*ca-o.vy*sa,vy=o.vx*sa+o.vy*ca;
  let sp=Math.hypot(vx,vy)||1e-6;
  const target=sp+(BASE*zoom-sp)*Math.min(1,0.9*dt);
  const ns=Math.min(MAXV*zoom,target);
  o.vx=vx/sp*ns;o.vy=vy/sp*ns;
  o.x+=o.vx*dt;o.y+=o.vy*dt;
  if(o.x<rad){o.x=rad;o.vx=Math.abs(o.vx)}else if(o.x>1-rad){o.x=1-rad;o.vx=-Math.abs(o.vx)}
  if(o.y<rad){o.y=rad;o.vy=Math.abs(o.vy)}else if(o.y>1-rad){o.y=1-rad;o.vy=-Math.abs(o.vy)}
  if(o.flash>0)o.flash-=dt;
 }
 // spatial hash collisions
 const cs=rad*2,gn=Math.ceil(1/cs),grid=new Map();
 for(let i=0;i<n;i++){const o=objs[i],k=Math.floor(o.x/cs)+Math.floor(o.y/cs)*gn;let b=grid.get(k);if(!b)grid.set(k,b=[]);b.push(i)}
 const d2=4*rad*rad;
 for(let i=0;i<n;i++){
  const a=objs[i],gx=Math.floor(a.x/cs),gy=Math.floor(a.y/cs);
  for(let ox=-1;ox<=1;ox++)for(let oy=-1;oy<=1;oy++){
   const b=grid.get(gx+ox+(gy+oy)*gn);if(!b)continue;
   for(const j of b){if(j<=i)continue;const o=objs[j];
    let dx=o.x-a.x,dy=o.y-a.y,dd=dx*dx+dy*dy;if(dd>=d2)continue;
    const d=Math.sqrt(dd)||1e-6,nx=dx/d,ny=dy/d,ov=(2*rad-d)/2;
    a.x-=nx*ov;a.y-=ny*ov;o.x+=nx*ov;o.y+=ny*ov;
    if(a.t!==o.t){
     let w,l;
     if(a.t===A||o.t===A){const am=a.t===A?a:o,ot=am===a?o:a;[w,l]=Math.random()<antiWin?[am,ot]:[ot,am]}
     else [w,l]=beats(a.t,o.t)?[a,o]:[o,a];
     l.t=w.t;l.flash=0.35;
     // winner loses momentum and heads off in a random direction
     const ang=Math.random()*Math.PI*2,s=Math.hypot(w.vx,w.vy)*0.4;
     w.vx=Math.cos(ang)*s;w.vy=Math.sin(ang)*s;
     // loser is knocked away along the contact line
     const ls=Math.hypot(l.vx,l.vy),sg=l===o?1:-1;
     l.vx=nx*sg*ls;l.vy=ny*sg*ls;
    }else{
     // same tribe: simple elastic bounce
     const rv=(o.vx-a.vx)*nx+(o.vy-a.vy)*ny;
     if(rv<0){a.vx+=rv*nx;a.vy+=rv*ny;o.vx-=rv*nx;o.vy-=rv*ny}
    }
   }
  }
 }
}

function draw(){
 const W=cv.width,r=rad*W;ctx.clearRect(0,0,W,W);
 ctx.strokeStyle='#ffffff0d';ctx.lineWidth=px;
 const gs=Math.max(0.025,0.1*zoom);for(let i=1;i*gs<1;i++){const p=Math.round(i*gs*W)+0.5;ctx.beginPath();ctx.moveTo(p,0);ctx.lineTo(p,W);ctx.moveTo(0,p);ctx.lineTo(W,p);ctx.stroke()}
 for(const o of objs){
  const x=o.x*W,y=o.y*W;
  if(o.flash>0){ctx.globalAlpha=Math.min(1,o.flash*3);ctx.fillStyle=T[o.t].c;ctx.beginPath();ctx.arc(x,y,r*(1.6-o.flash),0,7);ctx.fill();ctx.globalAlpha=1}
  const sp=sprites[o.t];if(!sp)continue;const s=sp.width;
  ctx.drawImage(sp,x-s/2,y-s/2);
 }
 if(drag.on){ctx.strokeStyle='#ffffff55';ctx.lineWidth=2*px;ctx.beginPath();ctx.arc(drag.x*W,drag.y*W,TURB_R*W,0,7);ctx.stroke()}
}

function counts(){const c=T.map(()=>0);for(const o of objs)c[o.t]++;return c}
function record(){history.push(counts());if(history.length>400){history=history.filter((_,i)=>i%2===0)}}
function updateBoard(){
 const c=counts(),N=objs.length;
 c.forEach((v,i)=>{$('c'+i).textContent=v;$('b'+i).style.width=(N?v/N*100:0)+'%';$('sc'+i).classList.toggle('out',v===0)});
 $('total').textContent=N;
 $('hud').textContent=`${simT.toFixed(1)} s · ${SPEEDS[speedIx]}×${running?'':' · paused'}`;
 const alive=c.filter(v=>v>0).length;
 if(!done&&N===0){$('bannerText').innerHTML='The arena is empty<small>Add some objects and press Start</small>';$('banner').classList.add('on')}
 else if(!done&&alive===1&&simT>0){done=true;const w=c.findIndex(v=>v>0);
  $('bannerText').innerHTML=`${T[w].e} ${T[w].n} ${w===A?'consumes':'takes'} the field<small>All ${N} objects in ${simT.toFixed(1)} s</small>`;$('banner').classList.add('on');
  running=false;$('pause').textContent='Resume'}
 else if(alive!==1&&N>0)$('banner').classList.remove('on');
}
function drawHist(){
 const W=hist.width,H=hist.height,N=objs.length;hctx.clearRect(0,0,W,H);
 if(history.length<2||!N)return;
 T.forEach((t,ti)=>{hctx.strokeStyle=t.c;hctx.lineWidth=2*px;hctx.beginPath();
  history.forEach((h,i)=>{const x=i/(history.length-1)*W,y=H-3*px-(h[ti]/N)*(H-6*px);i?hctx.lineTo(x,y):hctx.moveTo(x,y)});hctx.stroke()});
}

// click-and-drag turbulence
const TURB_R=0.12,drag={on:false,x:0,y:0};
function fpos(e){const b=field.getBoundingClientRect();return[(e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height]}
field.addEventListener('pointerdown',e=>{field.setPointerCapture(e.pointerId);[drag.x,drag.y]=fpos(e);drag.on=true;drag.t=performance.now()});
field.addEventListener('pointermove',e=>{if(!drag.on)return;const[x,y]=fpos(e),now=performance.now(),dt=Math.max(8,now-drag.t)/1000;
 const mvx=(x-drag.x)/dt,mvy=(y-drag.y)/dt;
 for(const o of objs){const dx=o.x-x,dy=o.y-y,d=Math.hypot(dx,dy);if(d>TURB_R)continue;const f=(1-d/TURB_R)*0.35*zoom;
  // push along the drag, plus a little swirl and jitter
  o.vx+=mvx*f*0.25-dy*f*2+(Math.random()-0.5)*f*0.6;o.vy+=mvy*f*0.25+dx*f*2+(Math.random()-0.5)*f*0.6;o.turn+=(Math.random()-0.5)*8*f}
 drag.x=x;drag.y=y;drag.t=now;if(!running)draw()});
const endDrag=()=>{drag.on=false;if(!running)draw()};
field.addEventListener('pointerup',endDrag);field.addEventListener('pointercancel',endDrag);

function loop(now){
 const dt=Math.min(0.05,(now-(last||now))/1000);last=now;
 if(running){acc+=dt*SPEEDS[speedIx];let k=0;while(acc>=STEP&&k<80){step(STEP);simT+=STEP;acc-=STEP;k++;if(++histTick%30===0)record()}if(k===80)acc=0;updateBoard();drawHist()}
 draw();requestAnimationFrame(loop);
}

function setRunning(v){running=v;$('pause').textContent=v?'Pause':'Resume';updateBoard()}
$('start').onclick=()=>{spawn();$('start').textContent='Restart';setRunning(true)};
$('pause').onclick=()=>{if(done)return;if(!objs.length&&!running){$('start').click();return}setRunning(!running)};
$('preset').onclick=()=>T.slice(0,NT).forEach((t,i)=>$('in'+i).value=t.def);
$('rand').onclick=()=>T.slice(0,NT).forEach((t,i)=>$('in'+i).value=Math.random()<0.15?0:Math.floor(Math.random()*120));
$('speed').onclick=e=>{const b=e.target.closest('button');if(!b)return;setSpeed(+b.dataset.i)};
function setSpeed(i){speedIx=i;document.querySelectorAll('#speed button').forEach((b,j)=>b.setAttribute('aria-pressed',j===i));updateBoard()}
document.addEventListener('keydown',e=>{if(e.target.tagName==='INPUT'||e.target.tagName==='BUTTON'&&e.key===' ')return;
 if(e.key===' '){e.preventDefault();$('pause').click()}else if(e.key==='f'||e.key==='F')setSpeed((speedIx+1)%SPEEDS.length)});
$('setup').addEventListener('submit',e=>{e.preventDefault();$('start').click()});

spawn();setRunning(false);$('pause').textContent='Play';requestAnimationFrame(loop);

// drag a type whose count is 0 from the Live count pane into the arena to add one object
let ghost=null;
$('board').addEventListener('pointerdown',e=>{
 const h=e.target.closest('.sc.out .e');if(!h)return;e.preventDefault();
 const ty=+h.parentElement.id.slice(2);
 ghost=document.createElement('div');ghost.className='ghost';if(ty===A)ghost.innerHTML='<span class="orb"></span>';else ghost.textContent=T[ty].e;ghost.dataset.t=ty;document.body.appendChild(ghost);
 moveGhost(e);
});
function moveGhost(e){if(ghost){ghost.style.left=e.clientX+'px';ghost.style.top=e.clientY+'px'}}
addEventListener('pointermove',moveGhost);
addEventListener('pointerup',e=>{
 if(!ghost)return;const ty=+ghost.dataset.t;ghost.remove();ghost=null;
 const[x,y]=fpos(e);if(x<0||x>1||y<0||y>1)return;
 const a=Math.random()*Math.PI*2;
 objs.push({x:Math.min(1-rad,Math.max(rad,x)),y:Math.min(1-rad,Math.max(rad,y)),vx:Math.cos(a)*BASE*zoom,vy:Math.sin(a)*BASE*zoom,t:ty,turn:0,flash:0.5});
 $('banner').classList.remove('on');
 if(done){done=false;setRunning(true)}
 updateBoard();draw();
});
addEventListener('pointercancel',()=>{if(ghost){ghost.remove();ghost=null}});

// emoji size slider: smaller emojis move proportionally slower and the grid gets finer, so it reads as zooming out
$('zoom').addEventListener('input',e=>{
 const z=+e.target.value/100,k=z/zoom;zoom=z;$('zoomOut').textContent=e.target.value+'%';
 rad=baseRad*zoom;for(const o of objs){o.vx*=k;o.vy*=k;o.x=Math.min(1-rad,Math.max(rad,o.x));o.y=Math.min(1-rad,Math.max(rad,o.y))}
 buildSprites();draw();
});
window.__rpsls={T,BEATS,beats,step,get objs(){return objs},spawn,counts};
}
