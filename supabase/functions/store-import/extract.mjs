// Reads products out of a store page. No network access here, so it can be tested on its own.
const VOID=new Set(['area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr']);
const RAW=new Set(['script','style','textarea','title','noscript','template']);
const IMPLIED={li:['li'],option:['option'],tr:['tr','td','th'],td:['td','th'],th:['td','th'],dt:['dt','dd'],dd:['dt','dd'],p:['p']};
const SCOPES=new Set(['ul','ol','table','tbody','select','dl','div','section','article','main','body']);
const ENTITIES={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',ndash:'–',mdash:'—',rsquo:'’',lsquo:'‘',rdquo:'”',ldquo:'“',hellip:'…',trade:'™',reg:'®',copy:'©',deg:'°',times:'×',pound:'£',euro:'€',yen:'¥',bull:'•',middot:'·'};
export const LIMIT=250,PHOTOS=5;

export function decode(text){
 return String(text??'').replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,(whole,code)=>{
  if(code[0]==='#'){const n=/^#x/i.test(code)?parseInt(code.slice(2),16):parseInt(code.slice(1),10);return n>0&&n<0x110000?String.fromCodePoint(n):whole}
  return ENTITIES[code.toLowerCase()]??whole;
 });
}
const squash=text=>String(text??'').replace(/\s+/g,' ').trim();
/** Turns a description written in HTML into plain paragraphs. */
export function plain(html,max=2500){
 let text=String(html??'');
 if(/&lt;\/?[a-z]/i.test(text))text=decode(text);
 text=text.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi,'').replace(/<li\b[^>]*>/gi,'\n• ').replace(/<br\s*\/?>|<\/(p|div|h\d|ul|ol|tr)>/gi,'\n').replace(/<[^>]+>/g,' ');
 text=decode(text).replace(/[^\S\n]+/g,' ').replace(/ ?\n ?/g,'\n').replace(/\n{3,}/g,'\n\n').trim();
 return text.length>max?text.slice(0,max-1).trimEnd()+'…':text;
}

/** A small, forgiving HTML reader: enough structure to find product cards. */
export function parse(html){
 const root={tag:'#root',attrs:{},children:[],parent:null};let at=root,i=0,broken=0;
 const text=value=>{if(value.trim())at.children.push({text:decode(value),parent:at})};
 while(i<html.length){
  const open=html.indexOf('<',i);
  if(open<0){text(html.slice(i));break}
  if(open>i)text(html.slice(i,open));
  if(html.startsWith('<!--',open)){const end=html.indexOf('-->',open+4);i=end<0?html.length:end+3;continue}
  const tag=/^<(\/?)([a-z][\w:-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/i.exec(html.slice(open,open+(broken<50?20000:500)));
  if(!tag){broken++;const end=/^<[!?]/.test(html.slice(open,open+2))?html.indexOf('>',open):open;if(end===open)text('<');i=end<0?html.length:end+1;continue}
  i=open+tag[0].length;const name=tag[2].toLowerCase();
  if(tag[1]){let n=at;while(n&&n.tag!==name)n=n.parent;if(n&&n!==root)at=n.parent;continue}
  if(IMPLIED[name])for(let n=at;n&&n!==root;n=n.parent){if(IMPLIED[name].includes(n.tag)){at=n.parent;break}if(SCOPES.has(n.tag))break}
  const node={tag:name,attrs:{},children:[],parent:at};
  for(const [,key,,a,b,c] of tag[3].matchAll(/([^\s=\/"'<>]+)(\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g))node.attrs[key.toLowerCase()]??=decode(a??b??c??'');
  at.children.push(node);
  if(RAW.has(name)){
   const end=html.slice(i).search(new RegExp('</'+name+'[\\s>]','i')),stop=end<0?html.length:i+end;
   node.raw=html.slice(i,stop);const close=html.indexOf('>',stop);i=close<0?html.length:close+1;
  }else if(!VOID.has(name)&&!/\/$/.test(tag[3]))at=node;
 }
 return root;
}
function* walk(node){for(const child of node.children||[]){if(child.tag){yield child;yield* walk(child)}}}
const all=(node,test)=>[...walk(node)].filter(test);
const textOf=node=>{let out='';const visit=n=>{if(n.text!==undefined)out+=n.text+' ';else if(!RAW.has(n.tag))n.children.forEach(visit)};visit(node);return squash(out)};
const marks=node=>((node.attrs.class||'')+' '+(node.attrs.id||'')).toLowerCase();

const link=(value,base)=>{
 try{const u=new URL(String(value??'').trim(),base);return String(value??'').trim()&&/^https?:$/.test(u.protocol)?u.href:''}catch{return ''}
};
/** The same product keeps one address, however the link to it was decorated. */
export function sameAddress(value){
 try{
  const u=new URL(value);u.hash='';
  for(const key of [...u.searchParams.keys()])if(/^(utm_|fbclid|gclid|ref$|_pos|_sid|_ss|pr_|srsltid)/i.test(key))u.searchParams.delete(key);
  return u.hostname.replace(/^www\./,'')+u.pathname.replace(/\/+$/,'')+u.search;
 }catch{return ''}
}
/** Reads "$1,299.00", "1.299,00 €" or a number. Returns null when there is no price. */
export function amount(value){
 if(typeof value==='number')return Number.isFinite(value)&&value>=0?Math.round(value*100)/100:null;
 let s=(/\d[\d.,\s]*/.exec(String(value??''))||[''])[0].replace(/\s/g,'').replace(/[.,]+$/,'');
 if(!s)return null;
 if(/,\d{1,2}$/.test(s))s=s.replace(/\./g,'').replace(',','.');
 else s=s.replace(/,/g,'');
 const n=Number(s);return Number.isFinite(n)?Math.round(n*100)/100:null;
}
const PRICE=/(?:US|CA|C|A|AU)?[$£€]\s?\d[\d.,]*|\d[\d.,]*\s?€/;
const CURRENCY=text=>/CA\$|C\$/.test(text)?'CAD':/AU?\$/.test(text)&&!/US\$/.test(text)?'AUD':text.includes('£')?'GBP':text.includes('€')?'EUR':'USD';

function item(raw,base){
 const name=squash(plain(raw.name,1000)).slice(0,240);if(!name)return null;
 const images=[...new Set((raw.images||[]).map(x=>link(x,base)).filter(x=>x&&!/\.svg(\?|$)/i.test(x)))].slice(0,PHOTOS);
 return {name,url:link(raw.url,base)||base,price:raw.price??null,currency:/^[A-Z]{3}$/.test(raw.currency||'')?raw.currency:'USD',
  sku:squash(raw.sku).slice(0,100),brand:squash(decode(raw.brand)).slice(0,100),description:plain(raw.description),images,
  options:raw.options>1?raw.options:0,soldOut:raw.soldOut===true};
}
function unique(list){
 const seen=new Map();
 for(const next of list){
  if(!next)continue;
  const key=sameAddress(next.url)+(next.sameUrl?'|'+next.name.toLowerCase():''),had=seen.get(key);
  if(!had){seen.set(key,next);continue}
  // Two readings of one product: keep the first, fill in what it was missing.
  had.price??=next.price;had.sku||=next.sku;had.brand||=next.brand;had.description||=next.description;if(!had.images.length)had.images=next.images;
 }
 return [...seen.values()].map(({sameUrl:_,...rest})=>rest).slice(0,LIMIT);
}

/* Shopify and WooCommerce publish their catalog as data, which beats reading the page. */
export function shopifyItems(products,origin,currency){
 return unique((Array.isArray(products)?products:[]).map(p=>{
  const variants=Array.isArray(p.variants)?p.variants:[],open=variants.filter(v=>v.available!==false);
  const prices=(open.length?open:variants).map(v=>amount(v.price)).filter(v=>v!==null);
  const first=(open.length?open:variants)[0];
  return item({name:p.title,url:'/products/'+p.handle,price:prices.length?Math.min(...prices):null,currency,sku:first?.sku,brand:p.vendor,description:p.body_html,
   images:(p.images||[]).map(x=>{const src=link(typeof x==='string'?x:x.src,origin);return src?src+(src.includes('?')?'&':'?')+'width=1200':''}),
   options:variants.length,soldOut:variants.length>0&&!open.length},origin);
 }));
}
export function wooItems(products,origin){
 return unique((Array.isArray(products)?products:[]).map(p=>{
  const unit=Number(p.prices?.currency_minor_unit??2),price=Number(p.prices?.price);
  return item({name:p.name,url:p.permalink,price:p.prices?.price&&Number.isFinite(price)?amount(price/10**unit):null,currency:p.prices?.currency_code,sku:p.sku,
   brand:p.brands?.[0]?.name,description:p.short_description||p.description,images:(p.images||[]).map(x=>x.src),options:p.variations?.length||0,soldOut:p.is_in_stock===false},origin);
 }));
}

const list=value=>value===undefined||value===null?[]:Array.isArray(value)?value:[value];
const isType=(node,type)=>list(node?.['@type']).some(t=>String(t).split(/[\/#]/).pop()===type);
function structured(root,base){
 const found=[];
 const offer=node=>{
  const offers=list(node.offers).flatMap(o=>isType(o,'AggregateOffer')&&o.offers?[o,...list(o.offers)]:[o]).filter(o=>o&&typeof o==='object');
  const specs=offers.map(o=>({price:amount(o.price??o.lowPrice??list(o.priceSpecification)[0]?.price),currency:o.priceCurrency??list(o.priceSpecification)[0]?.priceCurrency,out:/OutOfStock|SoldOut|Discontinued/i.test(o.availability||'')})).filter(o=>o.price!==null);
  const open=specs.filter(o=>!o.out),best=(open.length?open:specs).sort((a,b)=>a.price-b.price)[0];
  return {price:best?.price??null,currency:best?.currency,soldOut:specs.length>0&&!open.length,url:offers[0]?.url};
 };
 const visit=(node,depth=0)=>{
  if(!node||typeof node!=='object'||depth>12)return;
  if(Array.isArray(node)){node.forEach(n=>visit(n,depth+1));return}
  if(isType(node,'Product')||isType(node,'ProductGroup')){
   const variants=list(node.hasVariant).filter(v=>v&&typeof v==='object'),own=offer(node),others=variants.map(offer).filter(o=>o.price!==null).sort((a,b)=>a.price-b.price);
   const price=own.price===null?others[0]||own:own,url=node.url||price.url||node['@id'];
   const images=list(node.image??variants[0]?.image).map(x=>typeof x==='string'?x:x?.url||x?.contentUrl);
   const made=item({name:node.name,url:/^#|^https?:\/\/[^/]+\/?#/.test(url||'')?'':url,price:price.price,currency:price.currency,soldOut:price.soldOut,sku:node.sku||node.mpn||variants[0]?.sku,
    brand:typeof node.brand==='string'?node.brand:node.brand?.name,description:node.description,images,options:variants.length},base);
   if(made)found.push({...made,sameUrl:!url});
   return;
  }
  for(const value of Object.values(node))if(value&&typeof value==='object')visit(value,depth+1);
 };
 for(const script of all(root,n=>n.tag==='script'&&/ld\+json/i.test(n.attrs.type||''))){
  const raw=script.raw.replace(/^\s*(?:<!--|\/\/<!\[CDATA\[)|(?:-->|\/\/\]\]>)\s*$/g,'');
  try{visit(JSON.parse(raw))}catch{try{visit(JSON.parse(raw.replace(/[\u0000-\u001f]+/g,' ')))}catch{/* Broken data: the page itself is read next. */}}
 }
 return found;
}
function microdata(root,base){
 return all(root,n=>/schema\.org\/Product\b/i.test(n.attrs.itemtype||'')).map(box=>{
  const prop=name=>all(box,n=>(n.attrs.itemprop||'').split(/\s+/).includes(name)),value=n=>n?(n.attrs.content||n.attrs.href||n.attrs.src||textOf(n)):'';
  const made=item({name:value(prop('name')[0]),url:value(prop('url')[0]),price:amount(value(prop('price')[0]||prop('lowPrice')[0])),currency:value(prop('priceCurrency')[0]),sku:value(prop('sku')[0]),brand:value(prop('brand')[0]),description:value(prop('description')[0]),images:prop('image').map(value)},base);
  return made&&{...made,sameUrl:!prop('url').length};
 });
}
function meta(root,base){
 const get=name=>all(root,n=>n.tag==='meta'&&(n.attrs.property===name||n.attrs.name===name)).map(n=>n.attrs.content).filter(Boolean);
 const price=get('product:price:amount')[0]??get('og:price:amount')[0];
 if(!/product/i.test(get('og:type')[0]||'')&&price===undefined)return [];
 return [item({name:get('og:title')[0],url:get('og:url')[0],price:amount(price),currency:get('product:price:currency')[0]??get('og:price:currency')[0],brand:get('product:brand')[0],description:get('og:description')[0],images:get('og:image')},base)];
}
const photo=(img,base)=>{
 const largest=String(img.attrs['data-srcset']||img.attrs.srcset||'').split(/,\s+/).map(x=>x.trim().split(/\s+/)).filter(x=>x[0]).sort((a,b)=>(parseFloat(b[1])||0)-(parseFloat(a[1])||0))[0]?.[0];
 return [img.attrs['data-src'],img.attrs['data-original'],img.attrs['data-lazy-src'],img.attrs['data-image'],largest,img.attrs.src].map(x=>/^data:/i.test(x||'')?'':link(x,base)).find(x=>x&&!/placeholder|spacer|loading|blank\.|pixel/i.test(x))||'';
};
/** Last resort: a link, a photo and usually a price sitting together is a product card. */
function cards(root,base){
 const origin=new URL(base).hostname.replace(/^www\./,''),skip=new Set(['header','nav','footer','aside','form']);
 const outside=node=>{for(let n=node;n;n=n.parent)if((skip.has(n.tag)&&n.tag!=='form')||/\b(mini-?cart|cart-drawer|mega-?menu|breadcrumbs?)\b/.test(marks(n)))return true;return false};
 const links=box=>(box.tag==='a'?[box]:[]).concat(all(box,n=>n.tag==='a')).filter(a=>{
  const u=link(a.attrs.href,base);if(!u||/^#/.test(a.attrs.href))return false;
  const at=new URL(u);return at.hostname.replace(/^www\./,'')===origin&&at.pathname!=='/'&&sameAddress(u)!==sameAddress(base)&&!/\/(cart|checkout|wishlist|compare|login|account|customer|review)/i.test(at.pathname)});
 const read=box=>{
  const anchors=links(box);if(!anchors.length)return null;
  const pictures=(box.tag==='img'?[box]:[]).concat(all(box,n=>n.tag==='img')),src=pictures.map(x=>photo(x,base)).filter(Boolean);
  if(!src.length)return null;
  const heading=all(box,n=>/^h[1-6]$/.test(n.tag)||/(product|item|card)[\w-]*(name|title)|^(name|title)\b/.test(marks(n))).map(textOf).find(t=>t.length>3&&!PRICE.test(t));
  const named=anchors.map(a=>({a,t:squash(a.attrs.title||textOf(a))})).filter(x=>x.t.length>3&&!PRICE.test(x.t)&&!/^(add to|quick|view|shop|buy|choose|select|compare|sale|new)\b/i.test(x.t)).sort((x,y)=>y.t.length-x.t.length)[0];
  const name=heading||named?.t||pictures.map(x=>squash(x.attrs.alt)).find(t=>t.length>3);
  if(!name||name.length>240)return null;
  const target=(named?.a||anchors[0]).attrs.href;
  const old=n=>{for(let x=n;x&&x!==box.parent;x=x.parent)if(['del','s','strike'].includes(x.tag)||/\b(old|was|compare|regular|list|msrp|strike)/.test(marks(x).replace(/[_]+/g,' ')))return true;return false};
  const prices=[];
  const visit=n=>{if(n.text!==undefined)return;if(RAW.has(n.tag))return;const t=textOf(n);if(!PRICE.test(t))return;const inner=n.children.filter(c=>c.tag&&PRICE.test(textOf(c)));if(inner.length)inner.forEach(visit);else prices.push({old:old(n),text:PRICE.exec(t)[0]})};
  visit(box);
  const price=prices.find(p=>!p.old)||prices[0],whole=textOf(box);
  return item({name,url:target,price:price?amount(price.text):null,currency:price?CURRENCY(price.text):'USD',images:[src[0]],soldOut:/\b(sold out|out of stock)\b/i.test(whole)},base);
 };
 const found=[];
 // Climb from each price to the smallest box that also holds a photo and a link.
 for(const node of walk(root)){
  if(RAW.has(node.tag)||!node.children.some(c=>c.text!==undefined&&/[$£€]/.test(c.text))||!PRICE.test(textOf(node))||outside(node))continue;
  for(let box=node,up=0;box.parent&&up<9&&!['body','main','#root'].includes(box.tag);box=box.parent,up++){const made=read(box);if(made){found.push(made);break}}
 }
 // Trade sites hide some or all prices until you sign in, so also read repeated product boxes.
 const priced=new Set(found.map(x=>x.url)),boxes=[];
 const groups=new Map();
 for(const node of walk(root)){
  if(!/product|\bitem\b|\bcard\b/.test(marks(node))||outside(node))continue;
  const key=node.tag+'|'+(node.attrs.class||'').split(/\s+/)[0];
  if(!groups.has(node.parent))groups.set(node.parent,new Map());
  const kinds=groups.get(node.parent);kinds.set(key,[...(kinds.get(key)||[]),node]);
 }
 for(const kinds of groups.values())for(const same of kinds.values())if(same.length>2){const made=same.map(read).filter(Boolean);if(new Set(made.map(x=>x.url)).size>2&&(priced.size<2||made.some(x=>priced.has(x.url))))boxes.push(...made)}
 return [...boxes,...found];
}
export function siteName(root,base){
 const named=all(root,n=>n.tag==='meta'&&n.attrs.property==='og:site_name')[0]?.attrs.content;
 return squash(named).slice(0,160)||new URL(base).hostname.replace(/^www\./,'');
}
export function nextPage(root,base){
 const hit=all(root,n=>(n.tag==='link'||n.tag==='a')&&/(^|\s)next(\s|$)/i.test(n.attrs.rel||''))[0]
  ||all(root,n=>n.tag==='a'&&(/\bnext\b/.test(marks(n))||/^next( page)?\b/i.test(n.attrs['aria-label']||n.attrs.title||''))&&!/disabled/.test(marks(n)))[0];
 const url=link(hit?.attrs.href,base);
 return url&&new URL(url).origin===new URL(base).origin&&url.split('#')[0]!==base.split('#')[0]?url:'';
}
export function pageItems(html,base){
 const root=parse(html);
 const known=[...structured(root,base),...microdata(root,base)].filter(Boolean);
 const described=known.length?known:meta(root,base).filter(Boolean);
 return {items:unique([...described,...cards(root,base)]),site:siteName(root,base),next:nextPage(root,base)};
}
/** A store that answers, but builds its page in the browser or asks for a human first. */
export const blocked=html=>/cf-challenge|challenge-platform|captcha-delivery|px-captcha|Just a moment\.\.\.|Robot Check|Access Denied/i.test(String(html).slice(0,60000));
