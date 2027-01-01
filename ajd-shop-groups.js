(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;else root.AJDShopGroups=api;
})(globalThis,function(){
'use strict';
// Sorts shop products into item types, and reads which phone or tablet an accessory is made for.
// The type comes from the title first, because accessories are often saved under "Phones" or "Other".
const GROUPS=[
 ['devices','Devices for sale'],['chargers','Chargers'],['cables','Cables & adapters'],['power','Power banks'],
 ['glass','Screen protectors'],['cases','Cases'],['holders','Holders & mounts'],['audio','Audio'],
 ['parts','Repair parts'],['other','More accessories']
];
const DEVICE_CATEGORIES=['Phones','Tablets','Smartwatches','Laptops','Desktop Computers','Gaming Consoles'];
const GLASS=/tempered glass|screen protector|privacy glass|glass protector/i;
function accessoryType(title,watch){
 // "Charger with built-in cable" is a charger, "cable with built-in stand" is a cable.
 const t=title.replace(/\bbuilt[- ]in\s+((usb|type)-?\s?c\s+|lightning\s+)?(cable|stand)\b/gi,' ');
 if(GLASS.test(t))return 'glass';
 if(/power\s?bank/i.test(t))return 'power';
 if(/\b(cables?|cords?|adapter cable)\b/i.test(t))return 'cables';
 if(/\b(chargers?|charging (station|stand|pad|dock|block)|power adapter|wall adapter)\b/i.test(t))return 'chargers';
 if(/\b(adapters?|dongle|hub)\b/i.test(t))return 'cables';
 if(/\b(holders?|mounts?|brackets?|stands?)\b/i.test(t))return 'holders';
 if(/\b(headphones?|earbuds?|earphones?|headset|speakers?|airpods)\b/i.test(t))return 'audio';
 if(!watch&&/\b(cases?|covers?|sleeve)\b/i.test(t))return 'cases';
 return '';
}
function typeOf(p){
 const title=String(p.title||''),category=String(p.category||'');
 if(DEVICE_CATEGORIES.includes(category)){
  // A phone sold "with charger" or "case included" is still a phone.
  const main=title.replace(/\b(with|includes?|including|plus free)\b.*$|\bw\/.*$|[+&].*$/i,' ').replace(/\b[\w-]+\s+included\b/gi,' ');
  return accessoryType(main,category==='Smartwatches')||'devices';
 }
 if(category==='Parts')return GLASS.test(title)?'glass':'parts';
 return accessoryType(title,false)||(category==='Audio & Headphones'?'audio':'other');
}
const label=id=>(GROUPS.find(g=>g[0]===id)||['',''])[1];
const tidy=s=>s.toLowerCase().replace(/\+/,'plus').replace(/\s+/g,' ').trim().replace(/(^|\s)[a-z]/g,c=>c.toUpperCase());
function modelsIn(text){
 const found=new Set();
 // "iPhone 18 Pro Max / 17 Pro Max" and "iPhone 16/17 Pro Max" both name two models.
 for(const run of text.matchAll(/\biphone\s+(\d{1,2}(?!\d)(?:\s*(?:pro max|pro|plus|max|mini|e\b))?(?:\s*[\/,&]\s*(?:iphone\s+)?\d{1,2}(?!\d)(?:\s*(?:pro max|pro|plus|max|mini|e\b))?)*)/gi)){
  const parts=run[1].split(/[\/,&]/).map(s=>/(\d+)\s*(.*)/.exec(s.replace(/iphone/i,'').trim())).map(m=>({n:m[1],kind:m[2].trim()}));
  for(let i=parts.length-2;i>=0;i--)if(!parts[i].kind&&parts[i].n!==parts[i+1].n)parts[i].kind=parts[i+1].kind;
  for(const {n,kind} of parts)found.add('iPhone '+n+(!kind?'':/^e$/i.test(kind)?'e':' '+tidy(kind)));
 }
 for(const m of text.matchAll(/\biphone\s+(duo|air|se|xs max|xs|xr|x)\b/gi))found.add('iPhone '+(/^x|^se/i.test(m[1])?m[1].toUpperCase().replace('MAX','Max'):tidy(m[1])));
 for(const m of text.matchAll(/\b(?:galaxy\s+(s\d{1,2}|a\d{2}|note\s?\d{1,2}|z\s?(?:fold|flip)\s?\d)|(s2\d))(?!\d)\s*(ultra\b|plus\b|\+|fe\b)?/gi)){
  const name=tidy((m[1]||m[2]).replace(/([a-z]{3,})(\d)/i,'$1 $2').replace(/^z(?=f)/i,'z ')),kind=m[3]?(/fe/i.test(m[3])?'FE':tidy(m[3])):'';
  found.add('Galaxy '+name+(kind?' '+kind:''));
 }
 return [...found];
}
// The title wins over the description: descriptions are often copied between products.
function madeFor(p){
 if(typeOf(p)==='devices')return [];
 const fromTitle=modelsIn(String(p.title||''));
 return fromTitle.length?fromTitle:modelsIn(String(p.description||''));
}
const byModel=(a,b)=>{
 const apple=Number(b.startsWith('iPhone'))-Number(a.startsWith('iPhone'));
 return apple||b.localeCompare(a,'en',{numeric:true});
};
return {GROUPS,typeOf,label,madeFor,byModel};
});
