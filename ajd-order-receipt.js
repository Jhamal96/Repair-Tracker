/* Payment receipts for store orders: one set of numbers for the invoice, the receipt preview and the receipt PDF. */
(function(root,factory){
const api=factory();
if(typeof module==='object'&&module.exports)module.exports=api;else root.AJDOrderReceipt=api;
})(typeof self!=='undefined'?self:this,function(){
'use strict';
const WIDTH=37; // characters across an 80 mm receipt
const escapeHTML=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=cents=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(cents/100);
const cents=value=>Math.max(0,Math.round((Number(value)||0)*100));
const reference=order=>String(order.id||'').slice(0,8).toUpperCase();
// All amounts are whole cents.
function totals(details){
 const subtotal=details.lines.reduce((sum,line)=>sum+cents(line.price)*line.quantity,0);
 const asked=details.discountType==='percent'?Math.round(subtotal*(Number(details.discount)||0)/100):cents(details.discount);
 const discount=Math.min(subtotal,Math.max(0,asked)),total=subtotal-discount;
 const paid=Math.min(total,cents(details.payment?.amount));
 return {subtotal,discount,total,paid,balance:total-paid};
}
// Keep edited prices, but follow the order when an item is later marked sold out or back in stock.
function currentLines(saved,ordered){
 const rest=[...(saved||[])];
 return ordered.map(line=>{
  const title=line.item_title,quantity=Number(line.quantity)||1;
  const found=rest.findIndex(old=>old.title===title&&old.quantity===quantity);
  return found<0?{title,price:Number(line.item_price)||0,quantity}:rest.splice(found,1)[0];
 });
}
function model(order,details,config={}){
 const sum=totals(details);
 if(!(sum.paid>0))throw Error('Record a payment before creating a receipt.');
 const [y,m,d]=String(details.payment.date||'').split('-').map(Number);
 const date=y?new Date(y,m-1,d):new Date(NaN);
 return {...sum,number:reference(order),phone:String(config.phone||''),email:String(config.email||''),
  customer:String(order.customer_name||'Customer'),customerPhone:String(order.customer_phone||''),
  method:String(details.payment.method||''),
  date:Number.isFinite(date.getTime())?date.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}):'Not recorded',
  lines:details.lines.map(line=>({title:String(line.title||''),quantity:line.quantity,price:cents(line.price),amount:cents(line.price)*line.quantity})),
  title:sum.balance>0?'DEPOSIT / PAYMENT RECEIPT':'PAYMENT RECEIPT',state:sum.balance>0?'PARTIAL PAYMENT':'PAID IN FULL'};
}
function summary(data){
 return [...(data.discount?[['Subtotal',data.subtotal],['Discount',-data.discount]]:[]),['Total',data.total],
  ['Paid'+(data.method?' ('+data.method+')':''),data.paid],['Balance due',data.balance]];
}
function html(data){
 const e=escapeHTML,row=(label,value,cls='')=>`<div class="receipt-item ${cls}"><span>${e(label)}</span><span class="receipt-right">${e(money(value))}</span></div>`;
 return `<header class="receipt-brand"><div class="receipt-brand-icon" aria-hidden="true"><img src="/ajd-logo.svg?v=20261024-logo2" alt="" width="42" height="42"></div>
  <h2>AJD'S WIRELESS REPAIRS</h2>${data.phone?`<p>Tel: ${e(data.phone)}</p>`:''}${data.email?`<p>${e(data.email)}</p>`:''}</header>
 <div class="receipt-title">${e(data.title)}</div>
 <dl class="receipt-metadata"><dt>ORDER #</dt><dd class="receipt-number">${e(data.number)}</dd><dt>PAID ON</dt><dd>${e(data.date)}</dd>
  <dt>CUSTOMER</dt><dd>${e(data.customer)}</dd>${data.customerPhone?`<dt>PHONE</dt><dd>${e(data.customerPhone)}</dd>`:''}</dl>
 <section class="receipt-section"><h3>ITEMS</h3>${data.lines.map(line=>row(line.title+(line.quantity>1?` (${line.quantity} × ${money(line.price)})`:''),line.amount)).join('')}</section>
 <section class="receipt-section" aria-label="Payment summary"><h3>PAYMENT</h3>${summary(data).map(([label,value])=>row(label,value,label==='Total'?'receipt-grand-total':label==='Balance due'?'receipt-balance':'')).join('')}</section>
 <div class="receipt-chip">${e(data.state)}</div>
 <footer class="receipt-footer"><strong>THANK YOU FOR CHOOSING AJD!</strong><p>Keep this receipt for your records.</p></footer>`;
}
// Label on the left, amount flush right. Long labels wrap above the amount's column.
function pair(label,value){
 const room=WIDTH-value.length-1,words=label.split(/\s+/),lines=[''];
 for(let word of words){
  while(word.length>room){if(lines.at(-1))lines.push('');lines[lines.length-1]=word.slice(0,room);word=word.slice(room);lines.push('')}
  const next=(lines.at(-1)+' '+word).trim();
  if(next.length>room)lines.push(word);else lines[lines.length-1]=next;
 }
 const used=lines.filter(Boolean);
 used[0]=(used[0]||'').padEnd(WIDTH-value.length)+value;
 return used.map(text=>({type:'line',text}));
}
function rows(data){
 const text=(type,value)=>({type,text:value});
 return [text('title',"AJD'S WIRELESS REPAIRS"),...[data.phone,data.email].filter(Boolean).map(value=>text('center',value)),{type:'rule'},
  text('heading',data.title),text('line','ORDER #: '+data.number),text('line','PAID ON: '+data.date),text('line','CUSTOMER: '+data.customer),
  ...(data.customerPhone?[text('line','PHONE: '+data.customerPhone)]:[]),{type:'rule'},text('heading','ITEMS'),
  ...data.lines.flatMap(line=>[...pair(line.title,money(line.amount)),...(line.quantity>1?[text('small',line.quantity+' x '+money(line.price))]:[])]),
  {type:'rule'},text('heading','PAYMENT'),...summary(data).flatMap(([label,value])=>pair(label,money(value))),{type:'rule'},
  text('center',data.state),{type:'gap'},text('center','THANK YOU FOR CHOOSING AJD!'),text('center','Keep this receipt for your records.')];
}
return {totals,currentLines,reference,model,html,rows};
});
