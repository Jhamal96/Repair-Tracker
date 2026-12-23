/* Visitors section of the admin dashboard: reads ajd_visit_stats and draws it. */
(function AJDVisitors(){
'use strict';
const RANGES=[[1,'Today'],[7,'7 days'],[30,'30 days'],[90,'90 days']];
const PAGES={store:'Home page',shop:'Shop',request:'Request a repair',track:'Track a repair'};
const DEVICES={phone:'Phones',tablet:'Tablets',computer:'Computers'};
const NS='http://www.w3.org/2000/svg';
const num=n=>Number(n||0).toLocaleString('en-US');
const people=n=>num(n)+(Number(n)===1?' visitor':' visitors');
const opened=n=>num(n)+(Number(n)===1?' page open':' page opens');

function sourceName(host){
 if(host==='direct')return 'Typed in, saved or shared link';
 const known=[[/(^|\.)google\./,'Google'],[/(^|\.)bing\.com$/,'Bing'],[/(^|\.)duckduckgo\.com$/,'DuckDuckGo'],[/(^|\.)yahoo\.com$/,'Yahoo'],[/(^|\.)(facebook|fb)\.com$/,'Facebook'],[/(^|\.)instagram\.com$/,'Instagram'],[/(^|\.)tiktok\.com$/,'TikTok'],[/^(t\.co|x\.com|twitter\.com)$/,'X (Twitter)'],[/(^|\.)(youtube\.com|youtu\.be)$/,'YouTube'],[/(^|\.)nextdoor\.com$/,'Nextdoor'],[/(^|\.)yelp\.com$/,'Yelp']];
 return (known.find(([test])=>test.test(host))||[null,host])[1];
}
// l.facebook.com and m.facebook.com are the same place to a person, so add them up.
function mergeSources(rows){
 const map=new Map();
 for(const row of rows){
  const name=sourceName(row.name),old=map.get(name)||{name,visitors:0,opens:0};
  old.visitors+=row.visitors;old.opens+=row.opens;map.set(name,old);
 }
 return [...map.values()].sort((a,b)=>b.visitors-a.visitors||b.opens-a.opens);
}
function scaleTop(max){
 if(max<=4)return 4;
 const unit=10**Math.floor(Math.log10(max));
 return [1,2,4,6,8,10].map(x=>x*unit).find(x=>x>=max&&Number.isInteger(x/2));
}
// Bucket times arrive as shop-local wall time, so format them without shifting zones.
function when(at,hourly,long){
 const date=new Date(at+'Z');
 return date.toLocaleString('en-US',hourly?{hour:'numeric',timeZone:'UTC'}:long?{weekday:'short',month:'short',day:'numeric',timeZone:'UTC'}:{month:'short',day:'numeric',timeZone:'UTC'});
}
function change(now,before,comparable,days){
 if(!comparable)return '';
 const period=days===1?'yesterday by this time':'the '+days+' days before';
 if(now===before)return 'Same as '+period;
 return num(Math.abs(now-before))+(now>before?' more than ':' fewer than ')+period;
}
const api={sourceName,mergeSources,scaleTop,when,change};
if(typeof module==='object'&&module.exports){module.exports=api;return}

const root=document.getElementById('viewVisitors');
if(!root)return;
let days=7,stats=null,ticket=0;
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
const svg=(tag,attrs)=>{const n=document.createElementNS(NS,tag);for(const k in attrs)n.setAttribute(k,attrs[k]);return n};
const unlocked=()=>!document.body.classList.contains('admin-locked');
const showing=()=>document.body.dataset.activeTab==='visitors'&&unlocked();

const top=el('div','vis-top'),intro=el('div'),ranges=el('div','vis-ranges'),status=el('p','vis-note'),body=el('div','vis-body');
intro.append(status);
status.setAttribute('role','status');
ranges.setAttribute('role','group');ranges.setAttribute('aria-label','Time range');
for(const [value,label] of RANGES){
 const b=el('button','',label);b.type='button';b.dataset.days=value;b.setAttribute('aria-pressed',String(value===days));
 b.addEventListener('click',()=>{days=value;ranges.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));void load()});
 ranges.append(b);
}
top.append(intro,ranges);root.append(top,body);

function tile(label,value,note){
 const card=el('div','vis-card vis-tile');card.append(el('span','',label),el('strong','',num(value)));
 if(note)card.append(el('small','',note));
 return card;
}
function chart(data){
 const hourly=data.days===1,rows=data.series,card=el('div','vis-card');
 card.append(el('h3','',hourly?'Visitors by hour today':'Visitors by day'));
 const plot=el('div','vis-plot'),tip=el('div','vis-tip');tip.hidden=true;
 card.append(plot);
 const width=Math.max(260,root.clientWidth-40),height=220,left=34,bottom=26,topPad=8;
 const high=scaleTop(Math.max(...rows.map(r=>r.visitors))),band=(width-left)/rows.length,plotH=height-bottom-topPad;
 const y=v=>topPad+plotH*(1-v/high);
 const picture=svg('svg',{viewBox:`0 0 ${width} ${height}`,role:'group','aria-label':'Visitors over time. The same numbers are in the table below.'});
 for(const v of [0,high/2,high]){
  picture.append(svg('line',{class:'vis-grid',x1:left,x2:width,y1:y(v),y2:y(v)}));
  const t=svg('text',{class:'vis-axis',x:left-8,y:y(v)+4,'text-anchor':'end'});t.textContent=num(v);picture.append(t);
 }
 const every=Math.ceil(rows.length/Math.max(2,Math.floor((width-left)/62)));
 rows.forEach((row,i)=>{
  const x=left+band*i,w=Math.max(1,Math.min(24,band-2)),bx=x+(band-w)/2,by=y(row.visitors),h=y(0)-by,r=Math.min(4,w/2,h);
  const g=svg('g',{class:'vis-slot'}),label=when(row.at,hourly,true);
  const hit=svg('rect',{class:'vis-hit',x,y:topPad,width:band,height:plotH,tabindex:row.opens?0:-1,role:'img','aria-label':`${label}: ${people(row.visitors)}, ${opened(row.opens)}`});
  g.append(hit);
  if(row.visitors)g.append(svg('path',{class:'vis-bar','pointer-events':'none',d:`M${bx} ${y(0)}V${by+r}Q${bx} ${by} ${bx+r} ${by}H${bx+w-r}Q${bx+w} ${by} ${bx+w} ${by+r}V${y(0)}Z`}));
  const show=()=>{
   tip.replaceChildren(el('div','',label),el('strong','',people(row.visitors)),el('div','',opened(row.opens)));tip.hidden=false;
   const scale=plot.clientWidth/width,half=tip.offsetWidth/2;
   tip.style.left=Math.max(0,Math.min(plot.clientWidth-half*2,(x+band/2)*scale-half))+'px';
   tip.style.top=Math.max(-14,by-tip.offsetHeight-8)+'px';
  };
  hit.addEventListener('pointerenter',show);hit.addEventListener('focus',show);
  hit.addEventListener('pointerleave',()=>{tip.hidden=true});hit.addEventListener('blur',()=>{tip.hidden=true});
  picture.append(g);
  if((rows.length-1-i)%every===0){
   const last=i===rows.length-1&&band<50,t=svg('text',{class:'vis-axis',x:last?width:x+band/2,y:height-6,'text-anchor':last?'end':'middle'});
   t.textContent=when(row.at,hourly);picture.append(t);
  }
 });
 plot.append(picture,tip);
 const details=el('details'),table=el('table'),head=el('thead'),hr=el('tr'),tb=el('tbody'),scroll=el('div','vis-scroll');
 for(const t of [hourly?'Hour':'Day','Visitors','Page opens']){const th=el('th','',t);th.scope='col';hr.append(th)}
 head.append(hr);
 for(const row of [...rows].reverse()){
  const tr=el('tr'),th=el('th','',when(row.at,hourly,true));th.scope='row';
  tr.append(th,el('td','',num(row.visitors)),el('td','',num(row.opens)));tb.append(tr);
 }
 table.append(head,tb);scroll.append(table);details.append(el('summary','','See the numbers'),scroll);card.append(details);
 return card;
}
function list(title,rows,names){
 const card=el('div','vis-card');card.append(el('h3','',title));
 const most=Math.max(1,...rows.map(r=>r.visitors));
 for(const row of rows){
  const item=el('div','vis-row'),line=el('div'),bar=el('i');
  line.append(el('b','',names?names[row.name]||row.name:row.name),el('em','',num(row.visitors)));
  bar.style.width=row.visitors/most*100+'%';bar.setAttribute('aria-hidden','true');
  item.append(line,bar,el('small','',opened(row.opens)));card.append(item);
 }
 if(!rows.length)card.append(el('p','vis-note','Nothing to show for these dates.'));
 return card;
}
function render(){
 if(!stats)return;
 const s=stats,openDetails=body.querySelector('details')?.open;
 body.replaceChildren();
 if(!s.first_visit_at){
  status.textContent='Counting is on. Your own signed-in devices are left out.';
  const card=el('div','vis-card');card.append(el('h3','','No visitors yet'),el('p','vis-note','The first customer to open your home page, shop, repair request or tracking page will show up here.'));
  body.append(card);return;
 }
 const since=new Date(s.first_visit_at).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'America/New_York'});
 status.textContent='Customer pages only, counted since '+since+'. Your own signed-in devices are left out.';
 const tiles=el('div','vis-tiles');
 tiles.append(
  tile('Visitors',s.visitors,change(s.visitors,s.previous_visitors,s.comparable,s.days)),
  tile('Page opens',s.opens,change(s.opens,s.previous_opens,s.comparable,s.days)),
  tile('First-time visitors',s.new_visitors,s.visitors>s.new_visitors?num(s.visitors-s.new_visitors)+' had visited before':''),
  tile('Active now',s.active_now,'Opened a page in the last 5 minutes'));
 const lists=el('div','vis-lists');
 lists.append(list('Pages they opened',s.pages,PAGES),list('Where they came from',mergeSources(s.sources)),list('What they used',s.devices,DEVICES));
 body.append(tiles,chart(s),lists);
 if(openDetails)body.querySelector('details').open=true;
}
async function load(){
 if(!showing())return;
 const mine=++ticket;body.setAttribute('aria-busy','true');
 if(!stats)status.textContent='Loading your visitor numbers…';
 try{
  const client=typeof initSupabase==='function'?initSupabase():null;
  if(!client)throw Error('no connection');
  const {data,error}=await client.rpc('ajd_visit_stats',{p_days:days});
  if(error)throw error;
  if(mine!==ticket||!unlocked())return;
  stats=data;render();
 }catch(error){
  if(mine!==ticket)return;
  console.warn('Visitor numbers unavailable',error);
  status.textContent=(stats?'These numbers may be out of date. ':'')+'Could not load visitor numbers. Check your connection; this page tries again every minute.';
 }finally{if(mine===ticket)body.removeAttribute('aria-busy')}
}
let wasShowing=false;
function check(){
 // Remember this device as the shop's, so it stays out of the count even after signing out.
 if(typeof isCloudAdmin!=='undefined'&&isCloudAdmin===true)try{localStorage.setItem('ajd_shop_device','1')}catch{}
 if(!unlocked()&&stats){stats=null;body.replaceChildren()}
 const now=showing();
 if(now&&!wasShowing)void load();
 wasShowing=now;
}
new MutationObserver(check).observe(document.body,{attributes:true,attributeFilter:['class','data-active-tab']});
setInterval(()=>{if(document.visibilityState==='visible')void load()},60000);
let resized=null,lastWidth=0;
addEventListener('resize',()=>{clearTimeout(resized);resized=setTimeout(()=>{if(showing()&&root.clientWidth!==lastWidth){lastWidth=root.clientWidth;render()}},150)});
check();
})();
