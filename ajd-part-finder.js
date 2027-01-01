/* Repair parts: reuse a saved inventory item, or read one from a supplier link, when adding a part to a repair. */
(function(root){
'use strict';
const web=value=>{try{const u=new URL(String(value||''));return /^https?:$/.test(u.protocol)?u.href:''}catch{return ''}};
/** A pasted address, with or without https. Names such as "iPhone 15 Pro" or "A2.5 cable" are searches. */
function asLink(text){
 const value=String(text||'').trim();if(!value||/\s/.test(value))return '';
 if(/^https?:\/\//i.test(value))return web(value);
 return /^([a-z\d-]+\.)+[a-z]{2,}\/\S*$/i.test(value)?web('https://'+value):'';
}
function search(items,text,limit=8){
 const words=String(text||'').toLowerCase().split(/\s+/).filter(Boolean);if(!words.length)return {shown:[],more:0};
 const hits=items.filter(x=>{const all=[x.item_name,x.brand,x.sku,x.compatible_device,x.supplier].join(' ').toLowerCase();return words.every(w=>all.includes(w))});
 return {shown:hits.slice(0,limit),more:Math.max(0,hits.length-limit)};
}
/** What to charge: the saved price, or the cost plus the saved parts markup. */
function charge(cost,price,markup){
 if(Number(price)>0)return Number(price);
 return Math.round(Number(cost||0)*(1+Math.max(0,Number(markup)||0)/100)*100)/100;
}
if(typeof module==='object'&&module.exports){module.exports={asLink,search,charge};return}

const dom=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e};
const usd=(n,currency='USD')=>{try{return new Intl.NumberFormat('en-US',{style:'currency',currency}).format(n)}catch{return '$'+n}};
const host=url=>new URL(url).hostname.replace(/^www\./,'');
let reset=()=>{};
function attach(form,{name,cost,before,after}){
 const box=dom('div',null,'pf'),label=dom('label','Find a saved item or paste a link','lbl'),find=dom('input',null,'field'),note=dom('p',null,'pf-note'),list=dom('ul',null,'pf-list');
 find.type='text';find.maxLength=2000;find.autocomplete='off';find.autocapitalize='none';find.spellcheck=false;find.placeholder='iPhone 15 screen, or supplier.com/item';
 note.setAttribute('role','status');label.append(find);box.append(label,note,list);before.before(box);
 const detail=dom('p',null,'pf-note'),keep=dom('label',null,'pf-save'),tick=dom('input');tick.type='checkbox';keep.append(tick,dom('span','Save for other repairs'));after.after(detail,keep);
 let saved=[],picked=null,run=0,timer=0;
 const say=(text,error)=>{note.hidden=!text;note.textContent=text||'';note.classList.toggle('is-error',Boolean(error))};
 const clear=()=>{list.replaceChildren();list.hidden=true};
 const markup=()=>root.AJDPricing?.rules().Part??40;
 function choose(item){
  picked=item;name.value=item.name.slice(0,160);
  const known=item.cost!==null&&item.cost!==undefined,price=charge(item.cost,item.price,markup());cost.value=price.toFixed(2);
  detail.replaceChildren();
  if(known)detail.append('You pay '+usd(item.cost,item.currency)+'. '+(item.price>0?'Filled in with your store price. ':'Filled in with your '+markup()+'% parts markup. '));
  if(item.link){const a=dom('a','Open on '+host(item.link));a.href=item.link;a.target='_blank';a.rel='noopener noreferrer';detail.append(a)}
  detail.hidden=!detail.childNodes.length;keep.hidden=Boolean(item.saved);tick.checked=!item.saved;
  find.value='';clear();say('');(name.value?cost:name).focus({preventScroll:true});
 }
 function show(items,more){
  clear();
  for(const item of items){
   const li=dom('li'),b=dom('button',item.name);b.type='button';
   b.append(dom('small',[item.cost===null?'No price shown':'Costs '+usd(item.cost,item.currency),item.saved?item.stock+' in stock':'',item.soldOut?'Sold out there':''].filter(Boolean).join(' · ')));
   b.addEventListener('click',()=>choose(item));li.append(b);list.append(li);
  }
  list.hidden=!items.length;if(more)say(more+' more. Keep typing to narrow it down.');
 }
 async function read(url){
  const mine=++run;clear();say('Reading the page…');
  try{
   const {data,error}=await sb.functions.invoke('store-import',{body:{action:'find',url}});
   if(error){let text='';try{text=(await error.context.json()).error}catch{/* No answer from the server. */}throw Error(text||'The page could not be read.')}
   if(mine!==run)return;
   const wanted=root.AJDStoreImport.sameItem('',data.page),items=data.items.map(x=>({name:x.name,cost:x.price,currency:x.currency,link:x.url,soldOut:x.soldOut,raw:x,site:data.site}));
   // A link to one item fills the form; a category page lets you choose.
   const exact=items.find(x=>root.AJDStoreImport.sameItem('',x.link)===wanted)||(items.length===1?items[0]:null);
   if(exact)choose(exact);else{say('Choose an item from '+data.site+'.');show(items)}
  }catch(err){
   if(mine!==run)return;
   choose({name:name.value,cost:null,link:url,site:host(url)});cost.value=cost.value||'0';
   say(err.message.split(/\.\s/)[0].replace(/\.$/,'')+'. The link is kept. Type the name and cost yourself.',true);name.focus({preventScroll:true});
  }
 }
 function look(now){
  clearTimeout(timer);run++;say('');const url=asLink(find.value);
  if(url){clear();timer=setTimeout(()=>void read(url),now?0:600);return}
  const {shown,more}=search(saved,find.value);
  show(shown.map(x=>({name:x.item_name,cost:Number(x.unit_cost),price:Number(x.sale_price),link:web(x.supplier_url),stock:x.quantity,saved:true})),more);
  if(find.value.trim()&&!shown.length)say('No saved item matches. Paste a link, or type the name below.');
 }
 find.addEventListener('input',()=>look(false));
 find.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();look(true)}});
 reset=()=>{
  clearTimeout(timer);run++;picked=null;clear();say('');detail.hidden=true;keep.hidden=false;tick.checked=false;
  if(typeof sb==='undefined'||!sb||!isCloudAdmin){saved=[];return}
  sb.from('ajd_parts_inventory').select('item_name,brand,sku,compatible_device,supplier,supplier_url,unit_cost,sale_price,quantity').eq('archived',false).order('updated_at',{ascending:false}).limit(3000)
   .then(({data,error})=>{if(error)throw error;saved=data||[];if(find.value&&!asLink(find.value))look(false)}).catch(err=>{saved=[];console.warn('Saved items unavailable:',err)});
 };
 return {
  link:()=>picked?.link||'',
  /** Saves a private inventory record for next time. Returns false when the part should wait. */
  async save(part){
   if(keep.hidden||!tick.checked)return true;
   const item={name:part.name,url:part.link,price:picked?.cost??null,currency:picked?.currency||'USD',sku:picked?.raw?.sku,brand:picked?.raw?.brand,description:picked?.raw?.description};
   const row=root.AJDStoreImport.record(item,{type:'Part',condition:'New - Factory Sealed',quantity:0,price:part.cost},picked?.site);
   try{const {error}=await sb.from('ajd_parts_inventory').insert(row);if(error)throw error;return true}
   catch(err){tick.checked=false;say('Could not save it for other repairs: '+err.message+'. Tap Add Part again to add it to this repair only.',true);return false}
  }
 };
}
root.AJDPartFinder={attach,reset:()=>reset()};
})(typeof window==='undefined'?globalThis:window);
