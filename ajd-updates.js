/* App updates: the "App updates" section in Settings, and the notice shown when a newer version is out.
   The Android and desktop workflows publish each build to GitHub Releases with its version in the title. */
(function(root,factory){
 const api=factory(root);
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root?.document){
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',api.start);else api.start();
 }
})(typeof window==='object'?window:null,function(root){
'use strict';
const REPO='Jhamal96/Repair-Tracker';
const APPS={
 admin:{tag:'android-latest',file:'AJD-Wireless-Repairs-Admin.apk',label:'Android app'},
 store:{tag:'store-android-latest',file:'AJD-Wireless-Repairs-Store.apk',label:'Android store app'},
 win32:{tag:'desktop-latest',file:'AJD-Wireless-Repairs-Windows-Setup.exe',label:'Windows app'},
 darwin:{tag:'desktop-latest',file:'AJD-Wireless-Repairs-macOS.dmg',label:'Mac app'}
};
const FOUND_KEY='ajd_update_found_v1',LATER_KEY='ajd_update_later_v1';
const FRESH_MS=6*60*60*1000,PAGE_MS=30*60*1000;

/* Which app is this? `installs` means it can replace itself; older apps and the Mac app cannot. */
function detect(win=root){
 const ua=win.navigator.userAgent||'',bridge=win.AJDNativeUpdate;
 if(bridge?.install)return {id:bridge.channel()==='store'?'store':'admin',version:bridge.version(),installs:true};
 const android=/AJD-Android-App\/([\d.]+)/.exec(ua);
 if(android)return {id:'admin',version:android[1],installs:false,replace:true};
 const desktop=win.ajdDesktop;
 if(desktop?.installUpdate)return {id:desktop.platform==='darwin'?'darwin':'win32',version:desktop.version,installs:desktop.platform==='win32'};
 if(/Electron\//.test(ua))return {id:/Macintosh/.test(ua)?'darwin':'win32',version:'1.0.0',installs:false};
 return null;
}
function newer(candidate,installed){
 const a=String(candidate).split('.').map(Number),b=String(installed).split('.').map(Number);
 for(let i=0;i<3;i++){const x=a[i]||0,y=b[i]||0;if(x!==y)return x>y}
 return false;
}
function readRelease(id,data){
 const app=APPS[id],version=/\b\d+\.\d+\.\d+\b/.exec(data?.name||'')?.[0];
 const asset=data?.assets?.find(item=>item.name===app.file);
 if(!version||!asset)return null;
 return {
  version,released:asset.updated_at,
  notes:String(data.body||'').split('\n').map(line=>/^\s*[-*]\s+(.+)/.exec(line)?.[1].trim()).filter(Boolean).slice(0,8),
  url:'https://github.com/'+REPO+'/releases/download/'+app.tag+'/'+app.file
 };
}
const store={
 get(key){try{return JSON.parse(root.localStorage.getItem(key))}catch{return null}},
 set(key,value){try{root.localStorage.setItem(key,JSON.stringify(value))}catch{}}
};
/* Resolves to {at,latest}. Throws when the newest version cannot be read. */
async function lookUp(id,force){
 const saved=store.get(FOUND_KEY);
 if(!force&&saved?.id===id&&saved.latest&&Date.now()-saved.at<FRESH_MS)return saved;
 const response=await root.fetch('https://api.github.com/repos/'+REPO+'/releases/tags/'+APPS[id].tag,
  {headers:{Accept:'application/vnd.github+json'},cache:'no-store',signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw Error('Release lookup returned '+response.status);
 const latest=readRelease(id,await response.json());
 if(!latest)throw Error('The release has no version');
 const found={id,at:Date.now(),latest};store.set(FOUND_KEY,found);
 return found;
}

/* The website itself: compare this page with the copy on the server. */
let opened=null,pageCheckedAt=0;
async function readPage(){
 const response=await root.fetch(root.location.pathname,{cache:'no-store',signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw Error('Page returned '+response.status);
 return response.text();
}
async function pageChanged(){
 const now=await readPage();pageCheckedAt=Date.now();
 if(opened===null)opened=now;
 return now!==opened;
}

const node=(tag,className,text)=>{const x=document.createElement(tag);if(className)x.className=className;if(text!==undefined)x.textContent=text;return x};
const day=value=>new Date(value).toLocaleDateString([],{month:'short',day:'numeric',year:'numeric'});
const moment=value=>{
 const at=new Date(value),time=at.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
 return (at.toDateString()===new Date().toDateString()?'Today':day(at))+', '+time;
};

let app=null,installing=false;const listeners=new Set();
function announce(status){
 installing=status.state==='downloading';
 for(const listener of listeners)listener(status);
}
function describe({state,percent,message}){
 if(state==='downloading')return percent?'Downloading, '+percent+'% done':'Starting the download';
 if(state==='permission')return 'Android needs your permission first. Turn on “Allow from this source”, then come back here.';
 if(state==='installing')return app.id==='win32'?'Installing. The app will close and open again.':'Android will ask you to confirm. Tap Update, then open the app again.';
 return message||'The update did not install. Try again.';
}
function install(){
 if(installing)return;
 announce({state:'downloading',percent:0});
 if(root.AJDNativeUpdate?.install)root.AJDNativeUpdate.install();else root.ajdDesktop.installUpdate();
}

function startSettings(section){
 const $=id=>document.getElementById(id);
 const status=$('updateStatus'),check=$('updateCheck'),apply=$('updateApply'),bar=$('updateProgress'),notes=$('updateNotes');
 let latest=null;
 const say=(text,tone='')=>{status.textContent=text;status.dataset.tone=tone};
 const facts=rows=>$('updateFacts').replaceChildren(...rows.map(([name,value])=>{const row=node('div');row.append(node('dt','',name),node('dd','',value));return row}));
 function show(found){
  latest=found.latest;
  const ready=newer(latest.version,app.version);
  facts([[APPS[app.id].label,app.version],['Newest version',latest.version+', released '+day(latest.released)],['Last checked',moment(found.at)]]);
  notes.hidden=!ready||!latest.notes.length;
  $('updateNotesList').replaceChildren(...latest.notes.map(text=>node('li','',text)));
  $('updateReplace').hidden=!ready||!app.replace;
  apply.hidden=!ready;
  if(ready){
   apply.textContent=app.installs?'Update now':'Download '+latest.version;
   if(!app.installs)apply.href=latest.url;
   check.classList.remove('primary');
   say('Version '+latest.version+' is ready.'+(app.installs||app.replace?'':' Download it, then open the file to replace this app.'));
  }else{check.classList.add('primary');say('You have the newest version.','good')}
 }
 async function run(force){
  check.disabled=true;check.textContent='Checking…';
  try{
   if(app)show(await lookUp(app.id,force));
   else{
    const changed=await pageChanged();
    facts([['This device','Website'],['Last checked',moment(Date.now())]]);
    apply.hidden=!changed;apply.textContent='Reload';check.classList.toggle('primary',!changed);
    say(changed?'A newer version of the website is ready.':'You have the newest version. The website updates itself each time you open it.',changed?'':'good');
   }
  }catch(error){
   console.warn('Update check failed',error);
   say('Could not check for updates. Check your connection and try again.','bad');
  }finally{check.disabled=false;check.textContent='Check for updates'}
 }
 if(app)facts([[APPS[app.id].label,app.version]]);
 check.addEventListener('click',()=>{void run(true)});
 apply.addEventListener('click',event=>{
  if(!app){event.preventDefault();root.location.reload();return}
  if(app.installs){event.preventDefault();install()}
 });
 apply.addEventListener('keydown',event=>{if(event.key===' '){event.preventDefault();apply.click()}});
 listeners.add(update=>{
  const loading=update.state==='downloading';
  bar.hidden=!loading;bar.value=update.percent||0;
  apply.setAttribute('aria-disabled',String(loading));check.disabled=loading;
  say(describe(update),update.state==='error'?'bad':'');
 });
 document.addEventListener('ajd-admin-ready',()=>{
  if(root.location.hash==='#updates')section.scrollIntoView();
  void run(false);
 },{once:true});
}

/* The notice sits in the page, above the content, so it never covers work in progress. */
function startNotice(main){
 let bar=null,shown='';
 function notice(kind,text,label,act,later){
  if(shown===kind)return;
  bar?.remove();shown=kind;
  bar=node('aside','ajd-update-notice');bar.setAttribute('aria-label','Update');
  const message=node('p','',text);message.setAttribute('role','status');
  const go=node('button','is-primary',label),skip=node('button','','Later');
  go.type=skip.type='button';
  go.addEventListener('click',()=>act(message));
  skip.addEventListener('click',()=>{later?.();bar.remove();bar=null;shown=''});
  bar.append(message,go,skip);
  const tabs=main.querySelector('#deskTabs');
  if(tabs)tabs.after(bar);else main.prepend(bar);
  bar.busy=on=>{go.disabled=on;skip.disabled=on};
  bar.message=message;
 }
 listeners.add(update=>{
  if(!bar||shown!=='app')return;
  bar.message.textContent=describe(update);bar.busy(update.state==='downloading');
 });
 async function checkApp(){
  if(!app||installing)return;
  try{
   const {latest}=await lookUp(app.id,false);
   if(!newer(latest.version,app.version)||store.get(LATER_KEY)===latest.version)return;
   notice('app','Version '+latest.version+' of the app is ready.',app.installs?'Update now':'See how',
    ()=>{if(app.installs)install();else root.location.href='/settings#updates'},
    ()=>store.set(LATER_KEY,latest.version));
  }catch(error){console.warn('Update check failed',error)}
 }
 async function checkPage(){
  try{
   if(await pageChanged()&&shown!=='app')notice('page','A newer version of this page is ready.','Reload',()=>root.location.reload(),()=>{opened=null});
  }catch(error){console.warn('Page check failed',error)}
 }
 void checkApp();void checkPage();
 document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState!=='visible')return;
  void checkApp();
  if(Date.now()-pageCheckedAt>PAGE_MS)void checkPage();
 });
}

function start(){
 app=detect();
 root.addEventListener('ajd-update-status',event=>announce(event.detail));
 root.ajdDesktop?.onUpdateStatus?.(announce);
 const section=document.getElementById('updates');
 if(section){startSettings(section);return}
 // Customer pages only speak up inside the store app. The dashboard speaks up everywhere.
 const main=document.querySelector('main'),dashboard=Boolean(document.getElementById('deskTabs'));
 if(main&&(dashboard?app?.id!=='store':app?.id==='store'))startNotice(main);
}
return {detect,newer,readRelease,start};
});
