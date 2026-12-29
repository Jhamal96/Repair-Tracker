/* AJD loading screen: a phone with cracked glass that mends while the page loads.
   Rubbing the glass mends it faster. It never holds the page back unless someone is
   in the middle of rubbing, and it always leaves on its own. */
(root=>{
'use strict';

/* The crack is a web of points on rings around the impact. Each point heals from 0 to 1. */
const SPOKES=13,RINGS=[0,.045,.1,.175,.275,.4,.56,.76,1];
function crack(w,h,x,y,random=Math.random){
 const reach=Math.hypot(Math.max(x,w-x),Math.max(y,h-y))*1.06,turn=random()*Math.PI,points=[],lines=[],shards=[];
 for(let s=0;s<SPOKES;s++){
  const base=turn+(s+(random()-.5)*.62)/SPOKES*Math.PI*2;let bend=0;
  RINGS.forEach((ring,r)=>{
   bend+=(random()-.5)*.13;
   const d=ring*reach*(r?1+(random()-.5)*.2:1);
   points.push({x:x+Math.cos(base+bend)*d,y:y+Math.sin(base+bend)*d,d,heal:0});
  });
 }
 const at=(s,r)=>(s%SPOKES)*RINGS.length+r;
 const kink=(a,b)=>{const p=points[a],q=points[b],off=(random()-.5)*.16;
  return {x:(p.x+q.x)/2-(q.y-p.y)*off,y:(p.y+q.y)/2+(q.x-p.x)*off}};
 for(let s=0;s<SPOKES;s++){
  const ends=random()<.45?RINGS.length-1-Math.floor(random()*3):RINGS.length-1;
  for(let r=0;r<RINGS.length-1;r++){
   if(r<ends)lines.push({a:at(s,r),b:at(s,r+1),mid:kink(at(s,r),at(s,r+1)),width:1.5-r*.12});
   if(r&&random()<.95-r*.12)lines.push({a:at(s,r),b:at(s+1,r),mid:kink(at(s,r),at(s+1,r)),width:.8});
   if(r<6&&random()<.6-r*.05)shards.push({p:[at(s,r),at(s,r+1),at(s+1,r+1),at(s+1,r)],tint:.04+random()*.13});
  }
 }
 return {points,lines,shards,reach};
}
/* Mend everything near a stroke of the finger, from one position to the next. */
function rub(web,from,to,radius,strength){
 const dx=to.x-from.x,dy=to.y-from.y,len=dx*dx+dy*dy;let touched=false;
 for(const p of web.points){
  if(p.heal>=1)continue;
  const t=len?Math.max(0,Math.min(1,((p.x-from.x)*dx+(p.y-from.y)*dy)/len)):0;
  const d=Math.hypot(p.x-from.x-dx*t,p.y-from.y-dy*t);
  if(d<radius){p.heal=Math.min(1,p.heal+strength*(1.25-d/radius));touched=true}
 }
 return touched;
}
/* Left alone, the glass mends from its edges in towards the impact. */
function mend(web,amount){
 let left=0;
 for(const p of web.points)if(p.heal<1)left=Math.max(left,p.d);
 for(const p of web.points)if(p.heal<1&&p.d>=left-web.reach*.16)p.heal=Math.min(1,p.heal+amount);
}
const mended=(web,w,h)=>web.points.every(p=>p.heal>=1||p.x<-4||p.y<-4||p.x>w+4||p.y>h+4);

if(typeof module!=='undefined'&&module.exports){module.exports={crack,rub,mend,mended};return}

const doc=root.document,html=doc.documentElement;
try{
 if(root.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 // Desktop apps from before this screen show their own opening first.
 if(/Electron\//i.test(navigator.userAgent)&&!root.ajdIntro?.siteLoading)return;
 if(doc.referrer&&new URL(doc.referrer).origin===location.origin)return;
}catch{return}

const css=`
.ajd-loading{--bg:#f4f5f8;--ink:#191b20;--muted:#59616e;--edge:#8c929d;--w:min(196px,27vh);position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:34px;overflow:hidden;color:var(--ink);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;text-align:center;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;perspective:900px;animation:ajd-loading-failsafe 1ms 20s forwards}
html.dark .ajd-loading{--bg:#101113;--ink:#f6f6f8;--muted:#b0b4bf;--edge:#5b606b}
html.ultra-dark .ajd-loading{--bg:#000}
.ajd-loading-phone{position:relative;flex:none;width:var(--w);aspect-ratio:.485;will-change:transform}
.ajd-loading-surround{position:absolute;inset:4px;border-radius:calc(var(--w)*.15);box-shadow:0 0 0 max(100vw,100vh) var(--bg)}
.ajd-loading-body{position:absolute;inset:0;border-radius:calc(var(--w)*.17);border:2px solid var(--edge);background:#05070d;background-clip:padding-box;will-change:transform}
.ajd-loading-body::after{content:"";position:absolute;right:-5px;top:27%;width:3px;height:13%;border-radius:0 2px 2px 0;background:var(--edge)}
.ajd-loading-screen{position:absolute;inset:5px;border-radius:calc(var(--w)*.135);overflow:hidden;background:#070f20;cursor:grab}
.ajd-loading-lit{position:absolute;inset:0;background:#0c1635;opacity:0;transition:opacity .25s cubic-bezier(.23,1,.32,1)}
.ajd-loading-screen svg{position:absolute;left:50%;top:50%;width:58%;transform:translate(-50%,-50%) scale(.95);opacity:.38;transition:opacity .25s cubic-bezier(.23,1,.32,1),transform .3s cubic-bezier(.23,1,.32,1)}
.ajd-loading-screen canvas{position:absolute;inset:0;width:100%;height:100%}
.ajd-loading.is-fixed .ajd-loading-lit{opacity:1}
.ajd-loading.is-fixed .ajd-loading-screen svg{opacity:1;transform:translate(-50%,-50%)}
.ajd-loading-words{position:relative;padding:0 24px;transition:opacity .14s}
.ajd-loading-name{font-size:22px;font-weight:700;letter-spacing:-.025em;line-height:1.2}
.ajd-loading-hint{margin-top:6px;min-height:21px;font-size:15px;line-height:1.4;color:var(--muted)}
.ajd-loading.is-solid{background:var(--bg)}
.ajd-loading.is-leaving{pointer-events:none}
.ajd-loading.is-leaving .ajd-loading-words{opacity:0}
@keyframes ajd-loading-failsafe{to{visibility:hidden}}
@media(max-height:440px){.ajd-loading{gap:16px}}
@media print{.ajd-loading{display:none!important}}`;

const style=doc.createElement('style');style.textContent=css;doc.head.append(style);
const view=doc.createElement('div');view.className='ajd-loading is-solid';view.setAttribute('aria-hidden','true');
view.innerHTML=`<div class="ajd-loading-phone"><div class="ajd-loading-surround" hidden></div><div class="ajd-loading-body"><div class="ajd-loading-screen"><div class="ajd-loading-lit"></div><svg viewBox="9 8 27 27" fill="none" stroke="#559FFE" stroke-linecap="round" stroke-linejoin="round"><circle cx="22.5" cy="21.5" r="12.3" stroke-width="1.6"/><path d="M15 28h4.5M18.3 28L23.2 15.5M19.5 23h7.5M18.2 16.1Q21 14 23.2 15.5M23.2 15.5C25.4 20.3 28 26.2 32.2 29" stroke-width="1.7"/></svg><canvas></canvas></div></div></div><div class="ajd-loading-words"><div class="ajd-loading-name">AJD’s Wireless Repairs</div><div class="ajd-loading-hint">Rub the glass to fix it</div></div>`;
html.append(view);
const $=name=>view.querySelector('.ajd-loading-'+name);
const phone=$('phone'),body=$('body'),screen=$('screen'),hint=$('hint'),canvas=view.querySelector('canvas'),pen=canvas.getContext('2d');

let w=0,h=0,web=null,start=performance.now(),last=start,readyAt=0,fixedAt=0,rubbedAt=-1e9,down=false,finger=null,glow=0,tilt={x:0,y:0},aim={x:0,y:0},leaving=false,helped=false;
function size(){
 const nw=screen.clientWidth,nh=screen.clientHeight;if(!nw||(nw===w&&nh===h))return;
 const scale=Math.min(root.devicePixelRatio||1,3);
 if(web)for(const p of [...web.points,...web.lines.map(l=>l.mid)]){p.x*=nw/w;p.y*=nh/h}
 w=nw;h=nh;canvas.width=w*scale;canvas.height=h*scale;pen.setTransform(scale,0,0,scale,0,0);
 if(!web)web=crack(w,h,w*(.6+Math.random()*.16),h*(.24+Math.random()*.1));
}
/* A page is ready once it is parsed and is no longer checking who is signed in. */
function ready(){
 if(doc.readyState==='loading'||!doc.body)return false;
 if(doc.body.classList.contains('admin-auth-checking'))return false;
 const gate=doc.getElementById('accessBlock');if(!gate||gate.hidden)return true;
 return !/restoring/i.test(doc.getElementById('accessTitle')?.textContent||'');
}
const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
function stroke(points,color,width){
 pen.strokeStyle=color;pen.lineWidth=width;pen.beginPath();pen.moveTo(points[0].x,points[0].y);
 for(const p of points.slice(1))pen.lineTo(p.x,p.y);pen.stroke();
}
function draw(){
 pen.clearRect(0,0,w,h);pen.lineCap='round';
 if(glow>.01&&finger){
  const g=pen.createRadialGradient(finger.x,finger.y,0,finger.x,finger.y,w*.42);
  g.addColorStop(0,`rgba(85,159,254,${.34*glow})`);g.addColorStop(1,'rgba(85,159,254,0)');
  pen.fillStyle=g;pen.fillRect(0,0,w,h);
 }
 for(const s of web.shards){
  const left=1-Math.max(...s.p.map(i=>web.points[i].heal));if(left<=0)continue;
  pen.fillStyle=`rgba(205,224,255,${s.tint*left})`;pen.beginPath();
  s.p.forEach((i,n)=>pen[n?'lineTo':'moveTo'](web.points[i].x,web.points[i].y));pen.fill();
 }
 for(const l of web.lines){
  // A crack draws back from whichever end has mended.
  const a=web.points[l.a],b=web.points[l.b],from=a.heal,to=1-b.heal;if(from>=to)continue;
  const spot=t=>t<.5?mix(a,l.mid,t*2):mix(l.mid,b,t*2-1);
  const path=[spot(from),...(from<.5&&to>.5?[l.mid]:[]),spot(to)];
  stroke(path.map(p=>({x:p.x+.9,y:p.y+1.1})),'rgba(0,0,0,.6)',l.width+.5);
  stroke(path,'rgba(226,236,255,.86)',l.width);
 }
}
function say(text){if(hint.textContent!==text)hint.textContent=text}
function frame(now){
 if(!view.isConnected)return;
 const dt=Math.min(50,now-last)/1000,age=now-start;last=now;
 size();
 if(!web){root.requestAnimationFrame(frame);return}
 if(!readyAt&&(ready()||age>9000))readyAt=now;
 const busy=down||now-rubbedAt<700,late=readyAt&&now-readyAt>6000;
 if(!busy||late){
  // Slow while waiting on the page, quick once there is nothing left to wait for.
  if(readyAt&&age>650)mend(web,dt*34);
  else if(!helped&&age>350)mend(web,dt*2.4);
 }
 glow+=((busy&&finger?1:0)-glow)*Math.min(1,dt*12);
 tilt=mix(tilt,leaving?{x:0,y:0}:aim,Math.min(1,dt*9));
 body.style.transform=`rotateX(${tilt.y}deg) rotateY(${tilt.x}deg)`;
 const done=mended(web,w,h);
 if(done&&!fixedAt){fixedAt=now;view.classList.add('is-fixed');if(helped)try{navigator.vibrate?.(12)}catch{}}
 if(fixedAt)say(readyAt?'Good as new':'Good as new. Tap to crack it again');
 else if(age>5000&&!readyAt&&!helped)say('Still loading. Rub the glass to fix it');
 draw();
 if(fixedAt&&readyAt&&now-Math.max(fixedAt,readyAt)>300&&(!down||late)){leave();return}
 root.requestAnimationFrame(frame);
}
/* The mended phone opens up into the page behind it. */
function leave(){
 leaving=true;view.classList.add('is-leaving');
 const gone=()=>{view.remove();style.remove();root.removeEventListener('keydown',key)};
 root.setTimeout(gone,900);
 const box=screen.getBoundingClientRect(),cx=box.left+box.width/2,cy=box.top+box.height/2;
 const scale=1.25*Math.max(2*Math.max(cx,root.innerWidth-cx)/w,2*Math.max(cy,root.innerHeight-cy)/h);
 body.style.transform='none';body.style.background='none';
 $('surround').hidden=false;view.classList.remove('is-solid');
 screen.animate([{opacity:1},{opacity:0}],{duration:240,easing:'cubic-bezier(.23,1,.32,1)',fill:'forwards'});
 phone.animate([{transform:'scale(1)'},{transform:`scale(${scale})`}],{duration:520,easing:'cubic-bezier(.77,0,.175,1)',fill:'forwards'}).finished.then(gone,gone);
}
function spot(event){
 const box=screen.getBoundingClientRect();
 return {x:(event.clientX-box.left)/box.width*w,y:(event.clientY-box.top)/box.height*h};
}
function move(event){
 if(leaving||!web)return;
 const to=spot(event),inside=to.x>-20&&to.y>-20&&to.x<w+20&&to.y<h+20;
 const hover=event.pointerType==='mouse',limit=9;
 if(hover||down)aim={x:Math.max(-limit,Math.min(limit,(to.x/w-.5)*limit)),y:Math.max(-limit,Math.min(limit,(.5-to.y/h)*limit))};
 if((hover||down)&&inside){
  if(rub(web,finger||to,to,w*.24,.5)){rubbedAt=performance.now();helped=true}
  finger=to;
 }else finger=null;
}
view.addEventListener('pointerdown',event=>{
 if(leaving||!web)return;
 down=true;finger=null;const downAt=spot(event);
 const inside=downAt.x>=0&&downAt.y>=0&&downAt.x<=w&&downAt.y<=h;
 if(fixedAt&&!readyAt&&inside){
  web=crack(w,h,downAt.x,downAt.y);fixedAt=0;helped=true;rubbedAt=performance.now();
  view.classList.remove('is-fixed');say('Rub the glass to fix it');return;
 }
 move(event);
});
view.addEventListener('pointermove',move);
const release=event=>{down=false;if(event.pointerType!=='mouse'){finger=null;aim={x:0,y:0}}};
view.addEventListener('pointerup',release);view.addEventListener('pointercancel',release);
view.addEventListener('pointerleave',()=>{finger=null;aim={x:0,y:0}});
function key(event){if(event.key==='Escape'&&!leaving){leaving=true;view.remove();style.remove();root.removeEventListener('keydown',key)}}
root.addEventListener('keydown',key);
root.requestAnimationFrame(frame);
})(globalThis);
