// AJD's Wireless Repairs — reads the products on a store page so an administrator can pick which to import.
// Administrators only. It reads public pages, never signs in anywhere, and writes nothing:
// the browser saves the chosen items with the administrator's own session.
import {blocked,LIMIT,pageItems,shopifyItems,wooItems} from './extract.mjs';
import {privateAddress,publicUrl} from './address.mjs';

const origins=new Set(['https://repair.ajdapp.org','https://repair.ajdapp.com','https://repair.jhamal16.workers.dev','https://www.ajdapp.org']);
const cors=(origin:string|null)=>({
 'cache-control':'no-store','vary':'Origin','x-content-type-options':'nosniff',
 'access-control-allow-origin':origins.has(origin||'')?String(origin):'null',
 'access-control-allow-methods':'POST, OPTIONS',
 'access-control-allow-headers':'authorization,apikey,content-type,x-client-info'
});
class Problem extends Error{
 status:number;
 constructor(message:string,status=422){super(message);this.status=status}
}

async function resolvesPrivately(host:string){
 if(/^[\d.]+$/.test(host)||host.startsWith('['))return privateAddress(host);
 const look=async(type:'A'|'AAAA')=>await Deno.resolveDns(host,type);
 const found=await Promise.allSettled([look('A'),look('AAAA')]);
 return found.some(r=>r.status==='fulfilled'&&r.value.some(ip=>privateAddress(ip)));
}
async function read(address:string,accept:string,max:number):Promise<{url:string,status:number,type:string,bytes:Uint8Array}>{
 let url=publicUrl(address);
 for(let hop=0;hop<6;hop++){
  if(!url||await resolvesPrivately(url.hostname))throw new Problem('That link is not a public website address. Copy it from your browser and try again.',400);
  let reply:Response;
  try{reply=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(15000),headers:{accept,'accept-language':'en-US,en;q=0.9','user-agent':'Mozilla/5.0 (compatible; StoreItemImport/1.0)'}})}
  catch(error){throw new Problem((error as Error)?.name==='TimeoutError'?url.hostname+' took too long to answer. Try again in a minute.':'Could not reach '+url.hostname+'. Check the link for typos.')}
  const to=reply.status>=300&&reply.status<400?reply.headers.get('location'):null;
  if(to){await reply.body?.cancel();let next='';try{next=new URL(to,url).href}catch{/* refused on the next pass */}url=publicUrl(next);continue}
  const chunks:Uint8Array[]=[];let size=0;
  if(reply.body)for await(const chunk of reply.body){size+=chunk.length;if(size>max)throw new Problem('That page is too large to read. Try a category page or a single item.');chunks.push(chunk)}
  const bytes=new Uint8Array(size);let at=0;for(const chunk of chunks){bytes.set(chunk,at);at+=chunk.length}
  return {url:url.href,status:reply.status,type:reply.headers.get('content-type')||'',bytes};
 }
 throw new Problem('That link keeps redirecting. Open it in your browser and copy the final address.');
}
const text=(bytes:Uint8Array)=>new TextDecoder().decode(bytes);
async function json(address:string):Promise<any>{
 try{const page=await read(address,'application/json',8*1024*1024);return page.status===200&&/json/i.test(page.type)?JSON.parse(text(page.bytes)):null}catch{return null}
}

async function shopify(page:URL,html:string){
 if(!/cdn\.shopify\.com|Shopify\.theme|myshopify\.com/i.test(html))return null;
 const currency=/Shopify\.currency\s*=\s*\{[^}]*"active"\s*:\s*"([A-Z]{3})"/.exec(html)?.[1];
 const one=/\/products\/([^/?#]+)/.exec(page.pathname)?.[1];
 if(one){const data=await json(page.origin+'/products/'+one+'.json');return data?.product?{items:shopifyItems([data.product],page.origin,currency),next:''}:null}
 const folder=/^(?:\/[a-z]{2}(?:-[a-z]{2})?)?\/collections\/([^/?#]+)/i.exec(page.pathname)?.[1];
 // Search results and filtered pages are read from the page, so the list matches what was on screen.
 if((!folder&&page.pathname.replace(/\/[a-z]{2}(-[a-z]{2})?\/?$/i,'/')!=='/')||[...page.searchParams.keys()].some(k=>/^(filter|q$|sort_by$)/.test(k)))return null;
 const number=Math.max(1,Math.min(200,Number(page.searchParams.get('page'))||1));
 const data=await json(page.origin+(folder?'/collections/'+folder:'')+'/products.json?limit='+LIMIT+'&page='+number);
 if(!data?.products?.length)return null;
 const next=new URL(page);next.searchParams.set('page',String(number+1));
 return {items:shopifyItems(data.products,page.origin,currency),next:data.products.length===LIMIT?next.href:''};
}
async function woo(page:URL,html:string){
 if(!/woocommerce/i.test(html)||!/^\/(shop\/?)?$/.test(page.pathname)||page.searchParams.has('s'))return null;
 const number=Math.max(1,Math.min(200,Number(page.searchParams.get('import_page'))||1));
 const data=await json(page.origin+'/wp-json/wc/store/v1/products?per_page=100&page='+number);
 if(!Array.isArray(data)||!data.length)return null;
 const next=new URL(page);next.searchParams.set('import_page',String(number+1));
 return {items:wooItems(data,page.origin),next:data.length===100?next.href:''};
}
async function find(address:string){
 const page=await read(address,'text/html,application/xhtml+xml',6*1024*1024),html=text(page.bytes),url=new URL(page.url);
 if(page.status===404||page.status===410)throw new Problem('That page does not exist on '+url.hostname+'. Check the link.');
 if([401,403,429,503].includes(page.status)||(blocked(html)&&html.length<60000))throw new Problem(url.hostname+' does not let other apps read its pages. Use Add Item for products from this site, or try another supplier.');
 if(page.status>=400)throw new Problem(url.hostname+' answered with an error ('+page.status+'). Try again later.');
 if(!/html/i.test(page.type))throw new Problem('That link opens a file, not a store page. Use the address of a category or an item.');
 const basic=pageItems(html,page.url),store=await shopify(url,html)||await woo(url,html);
 const result=store?.items.length?store:basic;
 if(!result.items.length)throw new Problem('No items found on that page. Try the address of one category or one item. Some sites only show items after you sign in.');
 return {site:basic.site,page:page.url,items:result.items,next:result.next};
}

Deno.serve(async(req:Request)=>{
 const origin=req.headers.get('origin');
 const respond=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{...cors(origin),'content-type':'application/json'}});
 if(origin&&!origins.has(origin))return respond({error:'Origin not allowed'},403);
 if(req.method==='OPTIONS')return respond({ok:true});
 if(req.method!=='POST')return respond({error:'Method not allowed'},405);
 const jwt=req.headers.get('authorization')||'',base=Deno.env.get('SUPABASE_URL');
 const publishable=Deno.env.get('SUPABASE_ANON_KEY')||Deno.env.get('SUPABASE_PUBLISHABLE_KEY');
 if(!base||!publishable||!jwt.startsWith('Bearer '))return respond({error:'Sign in again to import items.'},401);
 try{
  const admin=await fetch(base+'/rest/v1/rpc/ajd_is_admin',{method:'POST',headers:{authorization:jwt,apikey:publishable,'content-type':'application/json'},body:'{}',signal:AbortSignal.timeout(7000)});
  if(!admin.ok||(await admin.json())!==true)return respond({error:'Administrator access required'},403);
  const body=await req.json().catch(()=>null);
  if(typeof body?.url!=='string')return respond({error:'Paste a link first.'},400);
  if(body.action==='photo'){
   const image=await read(body.url,'image/webp,image/jpeg,image/png;q=0.9',12*1024*1024);
   if(image.status!==200||!/^image\/(?!svg)/i.test(image.type))throw new Problem('That photo could not be copied.');
   return new Response(image.bytes,{headers:{...cors(origin),'content-type':'application/octet-stream'}});
  }
  if(body.action==='find')return respond(await find(body.url));
  return respond({error:'Unknown action'},400);
 }catch(error){
  if(error instanceof Problem)return respond({error:error.message},error.status);
  console.error('store-import failed',(error as Error)?.message);
  return respond({error:'The page could not be read. Try again in a minute.'},500);
 }
});
