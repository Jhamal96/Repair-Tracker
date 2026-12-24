/* Home section of the admin dashboard: requests waiting for an answer, and today's visitors.
   Requests come from the lists index.html already keeps fresh; visitors come from ajd_visit_stats. */
(function AJDHome(){
'use strict';
const SHOWN=3;
const num=n=>Number(n||0).toLocaleString('en-US');
const usd=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n);

function ago(at,now=Date.now()){
 const time=new Date(at).getTime();
 if(!Number.isFinite(time))return '';
 const minutes=Math.floor((now-time)/60000);
 if(minutes<1)return 'Just now';
 if(minutes<60)return minutes+' min ago';
 if(minutes<1440)return Math.floor(minutes/60)+' hr ago';
 if(minutes<10080){const days=Math.floor(minutes/1440);return days+(days===1?' day ago':' days ago')}
 return new Date(time).toLocaleDateString('en-US',{month:'short',day:'numeric'});
}
function orderSummary(order){
 const lines=order.cart_lines?.length?order.cart_lines:[order];
 const quantity=line=>Number(line.quantity)||1;
 const first=(lines[0].item_title||'Store item')+(quantity(lines[0])>1?' ×'+quantity(lines[0]):'');
 const total=lines.reduce((sum,line)=>sum+Number(line.item_price||0)*quantity(line),0);
 return first+(lines.length>1?' and '+(lines.length-1)+' more':'')+' · '+usd(total);
}
// Ticket requests also ask for a device to be fixed, so they sit with the online repairs.
function waiting({online=[],tickets=[],orders=[]}){
 const pending=list=>list.filter(r=>r.status==='pending');
 const newest=(a,b)=>new Date(b.at)-new Date(a.at);
 return {
  repairs:[
   ...pending(online).map(r=>({id:String(r.id),name:r.customer_name,text:[r.make_model,r.issue].filter(Boolean).join(' · '),at:r.created_at})),
   ...pending(tickets).map(r=>({id:String(r.id),name:r.customerName,text:[r.itemTitle,r.notes].filter(Boolean).join(' · '),at:r.created_at}))
  ].sort(newest),
  purchases:pending(orders).map(o=>({id:String(o.id),name:o.customer_name,text:orderSummary(o),at:o.created_at})).sort(newest)
 };
}
if(typeof module==='object'&&module.exports){module.exports={ago,orderSummary,waiting};return}

const root=document.getElementById('viewHome');
if(!root)return;
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
const unlocked=()=>!document.body.classList.contains('admin-locked');
const showing=()=>document.body.dataset.activeTab==='home'&&unlocked();
const button=(label,action)=>{const b=el('button','home-link',label);b.type='button';b.addEventListener('click',action);return b};
function go(tab){window.switchTab(tab);window.scrollTo(0,0)}
function openRequest(id){
 go('store');
 const card=[...document.querySelectorAll('#viewStore [data-request-id]')].find(n=>n.dataset.requestId===id);
 if(!card)return;
 card.tabIndex=-1;card.scrollIntoView({block:'start'});card.focus({preventScroll:true});
}

const requests=el('div','home-card'),visitors=el('div','home-card');
root.append(requests,visitors);

/* Requests */
const GROUPS=[
 {key:'repairs',title:'Repair requests',feeds:['repairs','tickets'],empty:'No repair requests waiting.'},
 {key:'purchases',title:'Purchase requests',feeds:['orders'],empty:'No purchase requests waiting.'}
];
const seen=new Set();
let settled=false;
for(const group of GROUPS){
 const section=el('section','home-group'),head=el('div','home-head'),title=el('h3','',group.title);
 title.id='home-'+group.key;section.setAttribute('aria-labelledby',title.id);
 group.count=el('span','home-count');group.count.setAttribute('role','status');
 group.body=el('div');head.append(title,group.count);section.append(head,group.body);requests.append(section);
}
function row(item){
 const li=el('li'),b=el('button','home-row'),line=el('span','home-line');b.type='button';b.dataset.id=item.id;
 line.append(el('b','',item.name||'Customer'),el('time','',ago(item.at)));
 b.append(line,el('span','home-text',item.text));
 b.addEventListener('click',()=>openRequest(item.id));
 if(settled&&!seen.has(item.id))b.classList.add('is-new');
 seen.add(item.id);li.append(b);return li;
}
function renderRequests(){
 const all=waiting({online:onlineRepairRequests,tickets:purchaseRequests,orders:storeOrders});
 for(const group of GROUPS){
  const items=all[group.key],states=group.feeds.map(f=>requestFeeds[f]);
  const failed=states.includes('error'),loading=states.includes('loading');
  // Redraw only on a change, so a refresh never drops keyboard focus or a press.
  const drawn=JSON.stringify([failed,loading,items.map(i=>[i,ago(i.at)])]);
  if(drawn===group.drawn)continue;
  group.drawn=drawn;
  const focused=group.body.contains(document.activeElement)?document.activeElement.dataset.id:'';
  group.count.textContent=items.length?num(items.length)+' waiting':'';
  group.body.replaceChildren();
  if(items.length){
   const list=el('ul','home-list');list.append(...items.slice(0,SHOWN).map(row));group.body.append(list);
   items.slice(SHOWN).forEach(i=>seen.add(i.id));
   if(items.length>SHOWN)group.body.append(button('See all '+num(items.length),()=>go('store')));
  }
  if(failed)group.body.append(el('p','home-note',items.length?'This list may be out of date. It could not refresh.':'Could not load these requests. Check your connection.'),button('Try again',()=>void refreshCustomerInbox()));
  else if(!items.length)group.body.append(el('p','home-note',loading?'Loading…':group.empty));
  if(focused)[...group.body.querySelectorAll('[data-id]')].find(n=>n.dataset.id===focused)?.focus({preventScroll:true});
 }
 if(Object.values(requestFeeds).every(s=>s!=='loading'))settled=true;
}

/* Visitors */
let today=null,week=null,ticket=0;
const vHead=el('div','home-head'),vBody=el('div'),vNote=el('p','home-note','Loading…');
vNote.setAttribute('role','status');
vHead.append(el('h3','','Visitors today'));
visitors.append(vHead,vBody,vNote,button('See all visitor details',()=>go('visitors')));
function figure(label,value){const box=el('div');box.append(el('dt','',label),el('dd','',num(value)));return box}
function renderVisitors(){
 vBody.replaceChildren();
 if(!today||!week)return;
 const figures=el('dl','home-figures');
 figures.append(figure('Total',today.visitors),figure('First-time',today.new_visitors),figure('Active now',today.active_now));
 const most=Math.max(1,...week.series.map(d=>d.visitors)),days=el('ol','home-days');
 week.series.forEach((d,i)=>{
  const date=new Date(d.at+'Z'),last=i===week.series.length-1;
  const day=el('li'),bar=el('i'),name=options=>date.toLocaleDateString('en-US',{...options,timeZone:'UTC'});
  bar.style.height=d.visitors/most*88+'px';
  const label=el('span','',last?'Today':name({weekday:'short'}));
  day.append(el('b','',num(d.visitors)),bar,label);
  for(const n of day.children)n.setAttribute('aria-hidden','true');
  day.append(el('span','sr-only',name({weekday:'long',month:'long',day:'numeric'})+': '+num(d.visitors)+(d.visitors===1?' visitor':' visitors')));
  if(last)day.className='is-today';
  days.append(day);
 });
 vBody.append(figures,el('h4','','Last 7 days'),days);
}
async function loadVisitors(){
 if(!showing())return;
 const mine=++ticket;
 try{
  const client=typeof initSupabase==='function'?initSupabase():null;
  if(!client)throw Error('no connection');
  const results=await Promise.all([1,7].map(days=>client.rpc('ajd_visit_stats',{p_days:days})));
  const bad=results.find(r=>r.error);if(bad)throw bad.error;
  if(mine!==ticket||!unlocked())return;
  [today,week]=results.map(r=>r.data);
  vNote.textContent='Your own signed-in devices are not counted.';
  renderVisitors();
 }catch(error){
  if(mine!==ticket)return;
  console.warn('Visitor numbers unavailable',error);
  vNote.textContent=(today?'These numbers may be out of date. ':'')+'Could not load visitor numbers. This page tries again every minute.';
 }
}

let wasShowing=false;
function check(){
 if(!unlocked()&&today){today=week=null;ticket++;vNote.textContent='Loading…';renderVisitors()}
 const now=showing();
 if(now&&!wasShowing){renderRequests();void loadVisitors()}
 wasShowing=now;
}
window.AJDHome={render(){if(showing())renderRequests()}};
new MutationObserver(check).observe(document.body,{attributes:true,attributeFilter:['class','data-active-tab']});
setInterval(()=>{if(document.visibilityState==='visible'&&showing()){renderRequests();void loadVisitors()}},60000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')void loadVisitors()});
check();
})();
