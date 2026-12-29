/* Private photos of a customer's device, picked on the check-in and edit forms. */
(function AJDRepairPhotos(){
'use strict';
const BUCKET='repair-photos',MAX=10,EDGE=1600;
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};

// Phone photos are far larger than needed to show damage. Smaller files also upload on weak signal.
async function shrink(file){
 const url=URL.createObjectURL(file);
 try{
  const img=new Image();img.src=url;await img.decode();
  const scale=Math.min(1,EDGE/Math.max(img.naturalWidth,img.naturalHeight)),canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
  const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(img,0,0,canvas.width,canvas.height);
  const blob=await new Promise(done=>canvas.toBlob(done,'image/jpeg',.82));
  if(!blob)throw Error('empty');
  return blob;
 }finally{URL.revokeObjectURL(url)}
}
async function signed(paths){
 if(!paths?.length)return [];
 const {data,error}=await initSupabase().storage.from(BUCKET).createSignedUrls(paths,3600);
 if(error)throw error;
 return paths.map(path=>data.find(row=>row.path===path)?.signedUrl||'');
}
// Best effort: a leftover private file is harmless, a failed save is not.
async function remove(paths){
 if(!paths?.length||!isCloudAdmin)return;
 const {error}=await initSupabase().storage.from(BUCKET).remove(paths);
 if(error)console.warn('Repair photos could not be removed',error);
}

function picker(root,id){
 let items=[],dropped=[],session=0,preparing=Promise.resolve();
 root.className='rp';
 const label=el('p','lbl','Photos (optional)'),grid=el('ul','rp-grid'),add=el('label','rp-add','Add photos'),input=el('input','sr-only'),status=el('p','mini');
 label.id=id+'PhotosLabel';root.setAttribute('role','group');root.setAttribute('aria-labelledby',label.id);
 input.type='file';input.accept='image/*';input.multiple=true;input.id=id+'PhotosInput';
 status.setAttribute('role','status');add.prepend(input);root.append(label,grid,add,status);
 const say=(text,error)=>{status.textContent=text;status.classList.toggle('rp-error',Boolean(error))};
 function render(){
  grid.replaceChildren(...items.map((item,i)=>{
   const li=el('li'),img=el('img'),drop=el('button','','Remove');
   img.alt='Photo '+(i+1);if(item.src)img.src=item.src;
   drop.type='button';drop.setAttribute('aria-label','Remove photo '+(i+1));
   drop.addEventListener('click',()=>{
    if(item.saved)dropped.push(item.path);else{URL.revokeObjectURL(item.src);if(item.path)void remove([item.path])}
    items=items.filter(other=>other!==item);say('');render();input.focus({preventScroll:true});
   });
   li.append(img,drop);return li;
  }));
  grid.hidden=!items.length;add.hidden=items.length>=MAX;
 }
 input.addEventListener('change',()=>{
  const files=[...input.files],mine=session;input.value='';
  if(files.length)preparing=preparing.then(()=>prepare(files,mine));
 });
 async function prepare(files,mine){
  if(mine!==session)return;
  const room=MAX-items.length,failed=[];
  say('Preparing photos…');
  for(const file of files.slice(0,room)){
   try{
    const blob=await shrink(file);if(mine!==session)return;
    items.push({blob,src:URL.createObjectURL(blob)});render();
   }catch{if(mine!==session)return;failed.push(file.name)}
  }
  if(failed.length)say('Could not read '+failed.join(', ')+'. Use a JPG, PNG or WebP photo.',true);
  else say(files.length>room?'A ticket holds up to '+MAX+' photos, so the rest were left out.':'');
 }
 function reset(paths=[]){
  const mine=++session;
  for(const item of items)if(item.blob)URL.revokeObjectURL(item.src);
  dropped=[];items=paths.map(path=>({path,saved:true}));say('');render();
  if(paths.length)signed(paths).then(urls=>{
   if(mine!==session)return;
   paths.forEach((path,i)=>{const item=items.find(it=>it.path===path);if(item)item.src=urls[i]});render();
  }).catch(()=>{if(mine===session)say('Saved photos could not load. They are still on the ticket.',true)});
 }
 // Returns the paths to save on the ticket. Photos already sent are not sent again on a retry.
 async function upload(){
  // Saving right after picking must not leave a photo behind.
  await preparing;
  const waiting=items.filter(item=>!item.path);
  if(waiting.length){
   root.inert=true;
   try{
    for(const [i,item] of waiting.entries()){
     say('Uploading photo '+(i+1)+' of '+waiting.length+'…');
     const path=crypto.randomUUID()+'.jpg';
     const {error}=await initSupabase().storage.from(BUCKET).upload(path,item.blob,{contentType:'image/jpeg'});
     if(error)throw error;
     item.path=path;
    }
    say('');
   }catch(error){
    say('Photos did not upload, so the ticket was not saved. Try again, or remove the photos to save without them.',true);
    root.scrollIntoView({block:'center'});console.warn('Repair photo upload failed',error);return null;
   }finally{root.inert=false}
  }
  return items.map(item=>item.path);
 }
 render();
 return {reset,upload,dropped:()=>[...dropped]};
}
window.AJDRepairPhotos={signed,remove,intake:picker(document.getElementById('intakePhotos'),'intake'),edit:picker(document.getElementById('editPhotos'),'edit')};
})();
