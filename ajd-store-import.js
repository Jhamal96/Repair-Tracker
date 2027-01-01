/* Import store items from a link: read a supplier page, choose items, add them to inventory and the store. */
(function(root){
'use strict';
const cents=n=>Math.round(n*100)/100;
function sell(cost,markup){return cost===null||cost===undefined?null:cents(cost*(1+Math.max(0,Number(markup)||0)/100))}
/** One product keeps one address, so an item that was imported before is recognized. */
function address(value){
 try{
  const u=new URL(value);
  for(const key of [...u.searchParams.keys()])if(/^(utm_|fbclid|gclid|ref$|_pos|_sid|_ss|pr_|srsltid)/i.test(key))u.searchParams.delete(key);
  return (u.hostname.replace(/^www\./,'')+u.pathname.replace(/\/+$/,'')+u.search).toLowerCase();
 }catch{return ''}
}
const sameItem=(name,url)=>address(url)+'|'+String(name||'').trim().toLowerCase();
function record(item,choice,site){
 return {item_name:item.name,item_type:choice.type,sku:item.sku||'',brand:item.brand||'',compatible_device:'',quantity:choice.quantity,reorder_point:2,
  unit_cost:item.price??0,sale_price:choice.price,condition:choice.condition,supplier:String(site||'').slice(0,160),supplier_url:item.url.length<=2000?item.url:'',
  storage_location:'',public_description:item.description||'',notes:item.currency!=='USD'&&item.price!==null?'Cost is in '+item.currency+', as listed by the supplier.':''};
}
function photoType(bytes){
 const at=(i,...v)=>v.every((x,k)=>bytes[i+k]===x);
 if(at(0,0xff,0xd8,0xff))return 'image/jpeg';
 if(at(0,0x89,0x50,0x4e,0x47))return 'image/png';
 if(at(0,0x52,0x49,0x46,0x46)&&at(8,0x57,0x45,0x42,0x50))return 'image/webp';
 return '';
}
if(typeof module==='object'&&module.exports){module.exports={sell,address,sameItem,record,photoType};return}

const $=id=>document.getElementById(id);
const dom=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined&&text!==null)e.textContent=String(text);if(cls)e.className=cls;return e};
const cash=(n,currency='USD')=>{try{return new Intl.NumberFormat('en-US',{style:'currency',currency}).format(n)}catch{return '$'+n}};
const plural=(n,word)=>n+' '+word+(n===1?'':'s');
let api=null,rows=[],site='',next='',working=false,run=0;

function say(text,error){const e=$('importStatus');e.hidden=!text;e.textContent=text||'';e.classList.toggle('is-error',Boolean(error))}
async function ask(body){
 const {data,error}=await api.sb.functions.invoke('store-import',{body});
 if(!error)return data;
 let detail='';try{detail=(await error.context.json()).error}catch{/* No answer from the server. */}
 throw Error(detail||'The import service did not answer. Check your connection and try again.');
}
const chosen=()=>rows.filter(r=>r.on&&!r.added);
const markup=()=>$('importMarkup').value;
const known=()=>new Set(api.records().filter(r=>r.supplier_url).map(r=>sameItem(r.item_name,r.supplier_url)));

function refresh(){
 const picked=chosen(),shown=rows.filter(r=>!r.li.hidden&&!r.added),button=$('importAdd');
 button.disabled=working||!picked.length;
 if(!working)button.textContent=picked.length?'Add '+plural(picked.length,'item')+($('importPublish').checked?' to store':' privately'):'Choose items to add';
 const everything=shown.length>0&&shown.every(r=>r.on);
 $('importAll').textContent=everything?'Clear selection':'Select all';$('importAll').disabled=working||!shown.length;
}
function paint(row){
 row.li.classList.toggle('is-on',row.on&&!row.added);row.box.checked=row.on||row.added;row.box.disabled=working||row.added;
 row.edit.hidden=!row.on||row.added;row.price.disabled=working;
 row.state.textContent=row.added?'Already added':row.item.soldOut?'Sold out there':'';
}
function reprice(row){if(!row.typed){const value=sell(row.item.price,markup());row.price.value=value===null?'':value.toFixed(2)}}
function build(item){
 const li=dom('li',null,'imp-row'),label=dom('label',null,'imp-pick'),box=dom('input'),frame=dom('span',null,'imp-photo'),words=dom('span',null,'imp-words');
 box.type='checkbox';
 if(item.images[0]){const img=dom('img');img.src=item.images[0];img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';img.onerror=()=>img.remove();frame.append(img)}
 const facts=[item.price===null?'No price shown':(item.options?'Their price from ':'Their price ')+cash(item.price,item.currency),item.options?item.options+' options':'',item.sku?'SKU '+item.sku:''].filter(Boolean).join(' · ');
 const state=dom('span',null,'imp-state');words.append(dom('b',item.name),dom('small',facts),state);label.append(box,frame,words);
 const edit=dom('label','Your price','imp-price'),price=dom('input');price.type='number';price.inputMode='decimal';price.min='0';price.max='999999999.99';price.step='0.01';price.setAttribute('aria-label','Your price for '+item.name);edit.append(price);
 const view=dom('a','View','imp-view');view.href=item.url;view.target='_blank';view.rel='noopener noreferrer';view.setAttribute('aria-label','Open '+item.name+' on their site');
 li.append(label,view,edit);
 const row={item,li,box,state,edit,price,on:false,added:false,typed:false};
 box.addEventListener('change',()=>{row.on=box.checked;paint(row);refresh()});
 price.addEventListener('input',()=>{row.typed=price.value!=='';price.removeAttribute('aria-invalid')});
 return row;
}
function filter(){const q=$('importSearch').value.trim().toLowerCase();for(const r of rows)r.li.hidden=Boolean(q)&&!(r.item.name+' '+r.item.sku+' '+r.item.brand).toLowerCase().includes(q);refresh()}
function show(data,more){
 if(!more){rows=[];$('importList').replaceChildren();$('importSearch').value=''}
 const have=known(),listed=new Set(rows.map(r=>sameItem(r.item.name,r.item.url)));let fresh=0;
 for(const item of data.items){
  const key=sameItem(item.name,item.url);if(listed.has(key))continue;listed.add(key);fresh++;
  const row=build(item);row.added=have.has(key);reprice(row);paint(row);rows.push(row);$('importList').append(row.li);
 }
 site=data.site;next=fresh?data.next:'';$('importMore').hidden=!next;$('importResults').hidden=false;
 const foreign=data.items.find(i=>i.currency!=='USD'&&i.price!==null)?.currency;
 say((more?(fresh?plural(fresh,'more item')+' loaded':'No more items')+'. '+rows.length+' in the list.':'Found '+plural(rows.length,'item')+' on '+site+'.')+(foreign?' Prices there are in '+foreign+'; check yours before adding.':''));
 if(rows.length===1&&!rows[0].added){rows[0].on=true;paint(rows[0])}
 filter();
}
function lock(on){
 working=on;for(const id of ['importUrl','importFind','importMore','importType','importCondition','importMarkup','importQuantity','importPublish','importClose'])$(id).disabled=on;
 rows.forEach(paint);refresh();
}
async function find(url,more){
 if(working||!api.isAdmin())return;
 const mine=run;lock(true);say(more?'Loading the next page…':'Reading the page…');
 if(!more)$('importResults').hidden=true;
 try{const data=await ask({action:'find',url});if(mine===run)show(data,more)}
 catch(err){if(mine===run)say(err.message,true)}
 finally{if(mine===run)lock(false)}
}
/** Photos are copied into the shop's own storage, so they keep working if the supplier changes its site. */
async function copyPhoto(url,id){
 const blob=await ask({action:'photo',url}),bytes=new Uint8Array(await blob.arrayBuffer());
 let type=photoType(bytes),body=bytes;
 if(!type||bytes.length>5*1024*1024){
  const picture=await createImageBitmap(new Blob([bytes])),scale=Math.min(1,1600/Math.max(picture.width,picture.height)),canvas=document.createElement('canvas');
  canvas.width=Math.round(picture.width*scale);canvas.height=Math.round(picture.height*scale);
  const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(picture,0,0,canvas.width,canvas.height);
  body=await new Promise(done=>canvas.toBlob(done,'image/jpeg',.88));type='image/jpeg';if(!body)throw Error('Photo could not be converted.');
 }
 const file=new File([body],'photo',{type});api.allowedPhoto(file);
 return api.uploadPhoto({file},id);
}
function settings(){
 const quantity=Number($('importQuantity').value);
 if($('importQuantity').value===''||!Number.isSafeInteger(quantity)||quantity<0||quantity>1000000){$('importQuantity').focus();throw Error('In stock must be a whole number, 0 or more.')}
 return {quantity,type:$('importType').value,condition:$('importCondition').value};
}
async function add(){
 if(working||!api.isAdmin())return;
 const picked=chosen(),publish=$('importPublish').checked;let choice;
 if(!picked.length)return;
 try{
  choice=settings();
  for(const row of picked){
   const price=Number(row.price.value),bad=row.price.value===''||!Number.isFinite(price)||price<0||price>999999999.99||(publish&&price===0);
   if(bad){$('importSearch').value='';filter();row.price.setAttribute('aria-invalid','true');row.price.focus();throw Error('Enter your price for “'+row.item.name+'”.')}
  }
 }catch(err){say(err.message,true);return}
 const mine=run;lock(true);let added=0,lostPhotos=0,hidden=0;const failed=[];
 for(const [index,row] of picked.entries()){
  if(mine!==run)return;
  $('importAdd').textContent='Adding '+(index+1)+' of '+picked.length+'…';say('Adding '+row.item.name+'…');
  try{
   const id=crypto.randomUUID(),results=await Promise.allSettled(row.item.images.map(url=>copyPhoto(url,id)));
   const photos=results.filter(r=>r.status==='fulfilled').map(r=>r.value);if(row.item.images.length&&!photos.length)lostPhotos++;
   if(mine!==run)return;
   const {error}=await api.sb.from('ajd_parts_inventory').insert({...record(row.item,{...choice,price:cents(Number(row.price.value))},site),id,image_url:photos[0]||'',image_urls:photos});
   if(error)throw error;
   row.added=true;row.on=false;added++;paint(row);
   if(publish){const {error:problem}=await api.sb.rpc('ajd_inventory_publish',{p_inventory_id:id});if(problem)hidden++}
  }catch(err){failed.push(row.item.name+': '+err.message)}
 }
 if(mine!==run)return;
 await api.reload();if(mine!==run)return;
 lock(false);
 const notes=[added?plural(added,'item')+' added'+(publish&&added>hidden?' to your store':' to your inventory')+'.':'Nothing was added.'];
 if(hidden)notes.push(plural(hidden,'item')+' saved privately because publishing failed. Use Publish to Store below.');
 if(lostPhotos)notes.push(plural(lostPhotos,'item')+' came without a photo. Add one with Edit.');
 if(failed.length)notes.push('Not added: '+failed.slice(0,3).join('; ')+(failed.length>3?' and '+(failed.length-3)+' more':'')+'. Still selected, so you can try again.');
 say(notes.join(' '),failed.length>0||hidden>0);$('importStatus').scrollIntoView({block:'center'});
}
function open(){$('importPanel').hidden=false;$('importOpen').setAttribute('aria-expanded','true');$('importPanel').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});$('importUrl').focus({preventScroll:true})}
function close(){if(working)return;$('importPanel').hidden=true;$('importOpen').setAttribute('aria-expanded','false');$('importOpen').focus({preventScroll:true})}
function reset(){
 if(!api)return;
 run++;rows=[];next='';site='';working=false;$('importList').replaceChildren();$('importResults').hidden=true;$('importPanel').hidden=true;$('importForm').reset();say('');lock(false);
}
function openFromAddress(){if(location.hash==='#import')open()}
function mount(options){
 api=options;
 for(const option of $('condition').options)$('importCondition').append(new Option(option.textContent,option.value));
 const preset=()=>{$('importMarkup').value=root.AJDPricing?.rules()[$('importType').value]??40;rows.forEach(reprice)};preset();
 $('importOpen').addEventListener('click',()=>$('importPanel').hidden?open():close());
 $('importClose').addEventListener('click',close);
 $('importForm').addEventListener('submit',event=>{event.preventDefault();void find($('importUrl').value.trim(),false)});
 $('importMore').addEventListener('click',()=>void find(next,true));
 $('importType').addEventListener('change',preset);
 $('importMarkup').addEventListener('input',()=>rows.forEach(reprice));
 $('importSearch').addEventListener('input',filter);
 $('importPublish').addEventListener('change',refresh);
 $('importAll').addEventListener('click',()=>{const shown=rows.filter(r=>!r.li.hidden&&!r.added),on=!shown.every(r=>r.on);shown.forEach(r=>{r.on=on;paint(r)});refresh()});
 $('importAdd').addEventListener('click',()=>void add());
 window.addEventListener('hashchange',()=>{if(api.isAdmin())openFromAddress()});
 window.addEventListener('beforeunload',event=>{if(working&&!$('importResults').hidden)event.preventDefault()});
}
root.AJDStoreImport={mount,reset,openFromAddress,sell,sameItem,record};
})(typeof window==='undefined'?globalThis:window);
