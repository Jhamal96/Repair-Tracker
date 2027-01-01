/* Quick view of one repair ticket, and the step a reopened repair goes back to. */
(function AJDRepairView(){
'use strict';
const STEPS=['pending','in-progress','completed'];
const LABELS={pending:'Checked In','in-progress':'In Repair',completed:'Ready for Pickup',picked_up:'Picked Up',declined:'Repair Declined'};
const closed=job=>!STEPS.includes(job.status);
// Tickets closed before the step was recorded fall back to the usual one.
function reopenStep(job){
 if(STEPS.includes(job.reopen_status))return job.reopen_status;
 return job.status==='declined'?'pending':'completed';
}
const same=(a,b)=>String(a||'').trim().toLowerCase()===String(b||'').trim().toLowerCase();
// The ticket a request already created, so reopening the request never starts a second, empty one.
function ticketFor(request,jobs){
 return jobs.find(j=>same(j.customer_name,request.customer_name)&&same(j.customer_phone,request.customer_phone)&&same(j.make_model,request.make_model)&&same(j.issue,request.issue));
}
function costs(job,paid){
 const cents=n=>Math.round(Number(n||0)*100);
 const parts=(job.parts||[]).filter(p=>p.name||cents(p.cost)).map(p=>[p.name||'Part',cents(p.cost)]);
 const rows=[...parts];
 if(cents(job.labor_cost))rows.push(['Labor',cents(job.labor_cost)]);
 if(cents(job.discount))rows.push(['Discount',-cents(job.discount)]);
 const total=cents(job.amount),rounding=total-rows.reduce((sum,row)=>sum+row[1],0);
 if(rows.length&&rounding>0&&rounding<100)rows.push(['Rounded up',rounding]);
 const summary=[['Total',total]];
 if(cents(job.deposit_amount))summary.push(['Required deposit',cents(job.deposit_amount)]);
 summary.push(['Paid',cents(paid.paid)],['Balance due',cents(paid.balance)]);
 return {rows,summary};
}
const api={reopenStep,ticketFor,costs};
if(typeof module==='object'&&module.exports){module.exports=api;return}
window.AJDRepairView=api;

const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
const usd=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n/100);
const when=at=>{const d=new Date(at);return at&&Number.isFinite(d.getTime())?d.toLocaleString('en-US',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'}):''};
const dialog=el('dialog');dialog.id='repairViewDialog';dialog.setAttribute('aria-labelledby','repairViewName');
document.body.append(dialog);
dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close()});
// Customer details must not stay on screen once the admin session ends.
new MutationObserver(()=>{if(dialog.open&&document.body.classList.contains('admin-locked'))dialog.close()}).observe(document.body,{attributes:true,attributeFilter:['class']});
dialog.addEventListener('close',()=>dialog.replaceChildren());

function list(rows,cls){
 const dl=el('dl',cls);
 for(const [label,value] of rows){
  if(value===''||value===undefined||value===null)continue;
  const row=el('div'),dt=el('dt'),dd=el('dd');dt.append(label);dd.append(value);row.append(dt,dd);dl.append(row);
 }
 return dl;
}
function link(href,text){if(!text)return '';const a=el('a','',text);a.href=href;return a}
function button(label,action,primary){
 const b=el('button',primary?'is-primary':'',label);b.type='button';
 b.addEventListener('click',()=>{dialog.close();action()});return b;
}
api.open=id=>{
 const job=repairs.find(r=>r.id===id);if(!job||document.body.classList.contains('admin-locked'))return;
 const paid=payment(job),money=costs(job,paid);
 const head=el('header'),titles=el('div'),name=el('h2','',job.customer_name),close=el('button','','Close');
 name.id='repairViewName';close.type='button';close.addEventListener('click',()=>dialog.close());
 titles.append(name,el('p','',job.make_model));head.append(titles,close);
 const body=el('div','rv-body');body.tabIndex=0;body.setAttribute('role','region');body.setAttribute('aria-label','Repair details');
 body.append(el('p','rv-issue',job.issue),list([
  ['Status',LABELS[job.status]||job.status],
  ['Repair type',presets.find(p=>p.id===job.repair_type)?.name],
  ['Phone',link('tel:'+String(job.customer_phone).replace(/[^\d+]/g,''),job.customer_phone)],
  ['Email',link('mailto:'+job.customer_email,job.customer_email)],
  ['Invoice',receiptNumber(job)||'Awaiting invoice'],
  ['Ticket',job.id],
  ['Checked in',when(job.created_at)],
  ['Picked up',job.status==='picked_up'?when(job.picked_up_at):'']
 ]));
 if(job.photos?.length){
  const grid=el('ul','rv-photos'),note=el('p','rv-note','Loading photos…');note.setAttribute('role','status');
  body.append(el('h3','','Photos'),note);
  AJDRepairPhotos.signed(job.photos).then(urls=>{
   if(!note.isConnected)return;
   grid.append(...urls.filter(Boolean).map((url,i)=>{
    const li=el('li'),a=el('a'),img=el('img');a.href=url;a.target='_blank';a.rel='noopener noreferrer';
    img.src=url;img.alt='Photo '+(i+1)+' of '+job.make_model;a.append(img);li.append(a);return li;
   }));
   if(grid.children.length)note.replaceWith(grid);else note.textContent='Photos could not load.';
  }).catch(()=>{note.textContent='Photos could not load. Check your connection and open this again.'});
 }
 // Parts come first in the cost rows, in the same order as on the ticket.
 const parts=(job.parts||[]).filter(p=>p.name||Math.round(Number(p.cost||0)*100));
 const partName=(label,i)=>{const href=webLink(parts[i]?.link);if(!href)return label;const a=link(href,label);a.target='_blank';a.rel='noopener noreferrer';return a};
 const amounts=rows=>rows.map(([label,value])=>[label,usd(value)]);
 body.append(el('h3','','Costs and payment'));
 if(money.rows.length)body.append(list(amounts(money.rows).map(([label,value],i)=>[partName(label,i),value]),'rv-money'));
 body.append(list(amounts(money.summary),'rv-money rv-summary'));
 const actions=el('footer');
 if(closed(job))actions.append(button('Reopen Repair',()=>void reopenRepair(id),true));
 actions.append(button('Edit',()=>openEditModal(id),!closed(job)),button('Invoice',()=>openInvoiceModal(id,'invoice')));
 if(paid.paid>0)actions.append(button('Receipt',()=>openInvoiceModal(id,'receipt')));
 dialog.replaceChildren(head,body,actions);
 if(!dialog.open)dialog.showModal();
 close.focus({preventScroll:true});
};
})();
