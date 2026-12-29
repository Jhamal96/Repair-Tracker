/* AJD's Wireless Repairs • unified admin drawer, no extra dependencies */
// The AJD Android app up to 1.1 returns nothing from a picker that allows several files, so every
// photo or PDF chosen there was lost. Ask that app for one file at a time.
if(/AJD-Android-App\/1\.[01]\./.test(navigator.userAgent))document.addEventListener('click',event=>{
  if(event.target instanceof HTMLInputElement&&event.target.type==='file')event.target.multiple=false;
},true);
(function(){
  'use strict';
  const isMain=Boolean(document.getElementById('tabBtnHome'));
  const currentPage=document.body.dataset.page||'';
  const PAGE_TABS=new Set(['home','repairs','history','invoices','store','inventory','visitors']);
  const LABELS={home:'Home',repairs:'Repairs',todo:'To-do List',history:'Repair History',invoices:'Invoices & Receipts',store:'Customer Requests',inventory:'Store Management',visitors:'Website Visitors',parts:'Inventory Tracker',expenses:'Business Expenses',plans:'Planned Purchases',links:'Manage Links',editor:'Link Editor',sync:'Cloud Synchronization',settings:'Settings'};
  const sections=[
    {name:'Repairs',items:[
      {id:'home',icon:'',label:'Home',description:'New requests and today’s visitors',tab:'home'},
      {id:'repairs',icon:'💻',label:'Repairs',description:'Active repair tickets',tab:'repairs'},
      {id:'todo',icon:'☑',label:'To-do List',description:'Shop reminders, follow-ups & daily tasks',url:'/todo'},
      {id:'history',icon:'🗂️',label:'Repair History',description:'Picked-up & declined repairs; reopen anytime',tab:'history'},
      {id:'invoices',icon:'🧾',label:'Invoices & Receipts',description:'Send invoices and record payments',tab:'invoices'},
      {id:'store',icon:'📥',label:'Customer Requests',description:'New inquiries and orders',tab:'store'}
    ]},
    {name:'Business & inventory',items:[
      {id:'parts',icon:'📦',label:'Inventory Tracker',description:'Parts, accessories & stock alerts',url:'/inventory'},
      {id:'inventory',icon:'🛍️',label:'Store Management',description:'Products, prices and stock',tab:'inventory'},
      {id:'visitors',icon:'📈',label:'Website Visitors',description:'How many people open your site',tab:'visitors'},
      {id:'expenses',icon:'💼',label:'Business Expenses',description:'Track spending and export',url:'/expenses'},
      {id:'plans',icon:'🛒',label:'Planned Purchases',description:'Shopping wish list and budget',url:'/planned-purchases'}
    ]},
    {name:'Admin & settings',items:[
      {id:'links',icon:'🔗',label:'Manage Links',description:'View, organize & remove shortcuts',url:'/links'},
      {id:'editor',icon:'✎',label:'Link Editor',description:'Add or edit a shortcut',url:'/link-editor'},
      {id:'sync',icon:'☁️',label:'Cloud Synchronization',description:'Monitor & publish pending updates',url:'/cloud-sync'},
      {id:'settings',icon:'⚙️',label:'Settings',description:'Business contact, labor, theme',url:'/settings'},
       {id:'notifications',icon:'🔔',label:'Notifications',description:'Email, SMS, app push and alerts',url:'/settings#notifications'},
      {id:'updates',icon:'',label:'Check for Updates',description:'See your app version and get the newest one',url:'/settings#updates'},
      {id:'downloads',icon:'⬇️',label:'Download App',description:'Windows, Mac, Android, iPhone & iPad',url:'/download'},
      {id:'account',icon:'👤',label:'Account Settings',description:'Email and password security',url:'/settings#account'},
      {id:'install',icon:'📲',label:'Install Admin App',description:'Put the app on your home screen',action:'install',installedOnly:true},
      {id:'backup',icon:'⬇️',label:'Export Backup',description:'Save a local copy of your data',action:'backup',mainOnly:true},
      {id:'signout',icon:'↪️',label:'Sign Out',description:'Lock your admin dashboard',action:'signout',mainOnly:true}
    ]},
    {name:'Customer pages',items:[
      {id:'storefront',icon:'🏪',label:'Public Storefront',description:'View the customer store',url:'/store'},
      {id:'request',icon:'🔧',label:'Request a Repair',description:'Customer service form',url:'/request'},
      {id:'tracking',icon:'📦',label:'Track a Repair',description:'Customer ticket lookup',url:'/track'}
    ]}
  ];
  let drawer,backdrop,toggle,search,contextText,quickPanel,quickButton,previousFocus=null,currentSection=isMain?'home':(LABELS[currentPage]?currentPage:'plans'),lastHandledHash='';
  const $=id=>document.getElementById(id);
  function make(tag,cls,text){
    const n=document.createElement(tag);
    if(cls)n.className=cls;
    if(text!==undefined)n.textContent=text;
    return n;
  }
  function setInstalled(){
    if(window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true||navigator.userAgent.includes('AJD-Android-App')){
      document.documentElement.classList.add('ajd-installed');
    }
  }
  const paths={
    home:'M3 11l9-8 9 8M5 9.5V20h14V9.5M10 20v-6h4v6',
    repairs:'M8 2h8q2 0 2 2v16q0 2-2 2H8q-2 0-2-2V4q0-2 2-2M11 18h2',
    todo:'M20 11v9H4V4h11M9 10l3 3 9-9',
    history:'M3 5v5h5M3 10a9 9 0 1 1 2 8M12 7v6l3 2',
    invoices:'M5 3h14v18l-3-2-4 2-4-2-3 2zM9 8h6M9 12h4',
    store:'M3 13l3-9h12l3 9v7H3zM3 13h5l2 3h4l2-3h5',
    parts:'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5',
    inventory:'M3 10l2-6h14l2 6q-2 4-6 1-3 3-6 0-4 3-6-1M5 13v7h14v-7M10 20v-5h4v5',
    expenses:'M3 5h18v14H3zM3 10h18M7 15h3',
    visitors:'M4 20V11M10 20V4M16 20v-7M21 20H3',
    plans:'M2 4h3l3 12h11l3-9H6M10 20h.2M18 20h.2',
    links:'M10 14l4-4M8 10l-3 3a4 4 0 0 0 6 6l3-3M16 14l3-3a4 4 0 0 0-6-6l-3 3',
    editor:'M4 16L17 3l4 4-13 13-5 1zM14 6l4 4',
    sync:'M20 4v6h-6M20 10a8 8 0 0 0-15-2M4 20v-6h6M4 14a8 8 0 0 0 15 2',
    settings:'M4 7h4m5 0h7M4 17h8m5 0h3M8 7a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M12 17a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0',
    notifications:'M4 17h16l-2-4V9a6 6 0 1 0-12 0v4zM10 20q2 3 4 0',
    updates:'M20 4v6h-6M20 10a8 8 0 1 0 0 5M12 8v5l3 2',
    downloads:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
    account:'M8 8a4 4 0 1 0 8 0 4 4 0 1 0-8 0M4 21a8 6 0 0 1 16 0',
    install:'M4 4h16v16H4zM7 12h10M12 7v10',
    backup:'M12 15V3M7 8l5-5 5 5M4 14v6h16v-6',
    signout:'M10 4H4v16h6M9 12h12m-5-5 5 5-5 5',
    request:'M5 3h14v18H5zM8 12h8M12 8v8',
    search:'M17 10a7 7 0 1 0-14 0 7 7 0 1 0 14 0M15 15l6 6'
  };
  paths.storefront=paths.inventory;paths.tracking=paths.search;
  function lineIcon(key){
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
    for(const [k,v] of Object.entries({width:21,height:21,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':1.7,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(k,v);
    path.setAttribute('d',paths[key]||paths.links);svg.append(path);return svg;
  }
  function isDrawerOpen(){return document.body.classList.contains('ajd-menu-open')}
  function setDrawer(open,restoreFocus=true){
    if(!drawer)return;
    if(open&&isMain&&document.body.classList.contains('admin-locked'))return;
    if(open){
      previousFocus=document.activeElement;
      search.value='';filterMenu();drawer.querySelector('.ajd-drawer-scroll').scrollTop=0;
      window.AJDCloudHealth?.closePanel();
      closeLegacyPanels();
      document.body.classList.add('ajd-menu-open');
      drawer.setAttribute('aria-hidden','false');
      toggle.setAttribute('aria-expanded','true');
      window.requestAnimationFrame(()=>{$('ajdMenuClose').focus({preventScroll:true})});
    }else{
      document.body.classList.remove('ajd-menu-open');
      drawer.setAttribute('aria-hidden','true');
      toggle.setAttribute('aria-expanded','false');
      if(restoreFocus&&previousFocus&&typeof previousFocus.focus==='function')previousFocus.focus({preventScroll:true});
    }
  }
  function closeLegacyPanels(){
    for(const id of ['settingsDropdownMenu','navLinksDropdownMenu']){
      const panel=$(id);
      if(panel)panel.classList.add('hidden');
    }
  }
  function activeSection(section){
    if(LABELS[section])currentSection=section;
    if(!drawer)return;
    drawer.querySelectorAll('.ajd-menu-item[data-ajd-id]').forEach(item=>{
      const match=item.dataset.ajdId===currentSection;
      item.classList.toggle('is-active',match);
      if(match)item.setAttribute('aria-current','page');
      else item.removeAttribute('aria-current');
    });
    if(contextText)contextText.textContent=LABELS[currentSection]||'Admin Dashboard';
  }
  function selectedTab(tab){
    if(!PAGE_TABS.has(tab)||!isMain)return;
    window.switchTab(tab);
    window.scrollTo(0,0);
    activeSection(tab);
    if(location.hash!=='#'+tab)history.replaceState(null,'',location.pathname+location.search+'#'+tab);
    setDrawer(false,false);
  }
  function launchLegacy(kind){
    if(!isMain){
      window.location.href='/#'+kind;
      return;
    }
    if(document.body.classList.contains('admin-locked'))return;
    closeLegacyPanels();
    if(['links','settings','sync','account'].includes(kind)){
      window.location.href=({links:'/links',settings:'/settings',sync:'/cloud-sync',account:'/settings#account'})[kind];
    }else if(kind==='install'){
      if(typeof window.installAdminApp==='function')window.installAdminApp();
    }else if(kind==='backup'){
      if(typeof window.exportBackup==='function')window.exportBackup();
    }else if(kind==='signout'){
      if(typeof window.signOutAdmin==='function')window.signOutAdmin();
    }
  }
  function handleItem(item){
    setDrawer(false,false);
    if(item.tab){
      if(isMain)selectedTab(item.tab);
      else window.location.href='/#'+item.tab;
    }else if(item.url){
      window.location.href=item.url;
    }else if(item.action){
      window.requestAnimationFrame(()=>launchLegacy(item.action));
    }
  }
  function filterMenu(){
    const term=search.value.trim().toLocaleLowerCase();
    let total=0;
    drawer.querySelectorAll('.ajd-menu-section').forEach(section=>{
      let count=0;
      section.querySelectorAll('.ajd-menu-item').forEach(node=>{
        const match=(node.dataset.ajdSearch||'').includes(term);
        node.hidden=!match;if(match)count++;
      });
      section.hidden=!count;total+=count;
    });
    $('ajdMenuEmpty').hidden=total>0;
  }
  function handleHash(){
    if(!isMain||document.body.classList.contains('admin-locked'))return;
    const hash=decodeURIComponent(location.hash.slice(1)||'');
    if(!hash||hash===lastHandledHash)return;
    lastHandledHash=hash;
    if(PAGE_TABS.has(hash))selectedTab(hash);
    else if(['links','settings','sync','account'].includes(hash))launchLegacy(hash);
  }
  function mountShopNavigation(){
    const content=$('appContent');
    if(isMain||!content||$('deskTabs'))return;
    const nav=make('nav');nav.id='deskTabs';nav.setAttribute('aria-label','Shop sections');
    for(const [tab,label] of [['home','Home'],['repairs','Repairs'],['store','Requests'],['invoices','Invoices'],['history','History'],['inventory','Store']]){
      const link=make('a');link.href='/#'+tab;link.append(lineIcon(tab),label);
      nav.append(link);
    }
    content.prepend(nav);
  }
  function inject(){
    mountShopNavigation();
    // The menu lives at the start of the actual header row, outside the brand.
    // This keeps it flush-left on both the dashboard and secondary admin pages.
    const headerRow=isMain?
      document.querySelector('header .max-w-7xl'):
      document.querySelector('header .top');
    if(!headerRow)return;
    headerRow.closest('header').classList.add('ajd-compact-header');
    setInstalled();
    toggle=make('button','ajd-menu-button');
    toggle.id='ajdMenuToggle';
    toggle.type='button';
    toggle.setAttribute('aria-label','Open navigation menu');
    toggle.setAttribute('aria-controls','ajdMenuDrawer');
    toggle.setAttribute('aria-expanded','false');
    const hamburger=make('span','ajd-hamburger');
    hamburger.setAttribute('aria-hidden','true');
    hamburger.append(make('i'),make('i'),make('i'));
    toggle.append(hamburger,make('span','ajd-menu-text-label','Menu'));
    headerRow.prepend(toggle);
    const right=isMain?document.querySelector('header .max-w-7xl > div:nth-of-type(2)'):make('div');
    right.classList.add('ajd-header-actions');
    if(!isMain)headerRow.append(right);
    contextText=isMain?headerRow.querySelector('h1 + p'):headerRow.querySelector('.brand .sub');
    // Replace cramped dropdown controls with a dedicated quick-links icon in
    // the far-right header position. Keep legacy DOM only for old data handlers.
    if(isMain){
      for(const id of ['navLinksDropdownMenu','settingsDropdownMenu']){
        const legacy=$(id)?.parentElement;
        if(legacy)legacy.classList.add('ajd-legacy-control-hidden');
      }
    }
    const quickTarget=right;
    window.AJDCloudHealth?.mount(quickTarget);
    const quickWrap=make('div','ajd-quick-links-wrap');
    quickWrap.id='ajdQuickLinks';
    quickButton=make('button','ajd-quick-links-button');
    quickButton.id='ajdQuickLinksButton';
    quickButton.type='button';
    quickButton.setAttribute('aria-label','Open saved quick links');
    quickButton.setAttribute('aria-controls','ajdQuickLinksPanel');
    quickButton.setAttribute('aria-expanded','false');
    quickButton.title='Quick Links';
    const quickSVG=document.createElementNS('http://www.w3.org/2000/svg','svg');
    quickSVG.setAttribute('viewBox','0 0 24 24');quickSVG.setAttribute('width','21');quickSVG.setAttribute('height','21');
    quickSVG.setAttribute('fill','none');quickSVG.setAttribute('stroke','currentColor');
    quickSVG.setAttribute('stroke-width','2.25');quickSVG.setAttribute('stroke-linecap','round');quickSVG.setAttribute('stroke-linejoin','round');
    quickSVG.setAttribute('aria-hidden','true');
    const quickPath=document.createElementNS('http://www.w3.org/2000/svg','path');
    quickPath.setAttribute('d','M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 1 0-7.07-7.07l-1.72 1.71 M14 11a5 5 0 0 0-7.07 0l-3 3a5 5 0 1 0 7.07 7.07l1.71-1.71');
    quickSVG.appendChild(quickPath);quickButton.appendChild(quickSVG);
    quickPanel=make('div','ajd-quick-links-panel');
    quickPanel.id='ajdQuickLinksPanel';quickPanel.hidden=true;
    quickPanel.setAttribute('role','region');quickPanel.setAttribute('aria-label','Your saved quick links');
    const safeQuickUrl=value=>{
      const raw=String(value||'').trim();
      if(!raw||raw.startsWith('//')||/[\u0000-\u001f\u007f]/.test(raw))return '';
      if(/^\/(?!\/)[a-z0-9_./?&=%+#-]*$/i.test(raw))return raw;
      try{
        const u=new URL(raw);
        if(['https:','http:'].includes(u.protocol))return u.href;
        if(u.protocol==='tel:'||u.protocol==='mailto:')return raw;
      }catch(_){}
      return '';
    };
    const drawQuickLinks=()=>{
      quickPanel.replaceChildren();
      const heading=make('div','ajd-quick-links-header','Quick links');quickPanel.appendChild(heading);
      let saved=[];
      try{const parsed=JSON.parse(localStorage.getItem('ajd_managed_links_v1')||'[]');if(Array.isArray(parsed))saved=parsed}catch(_){}
      if(!saved.length)saved=[
        {label:'Customer Storefront',url:'/store',icon:'🏪'},
        {label:'Repair Tracking',url:'/track',icon:'📦'},
        {label:'Request Repair',url:'/request',icon:'🔧'}
      ];
      let shown=0;
      for(const link of saved){
        const href=safeQuickUrl(link.url);
        if(!href)continue;
        const a=make('a','ajd-quick-links-item');
        a.href=href;a.target=href.startsWith('tel:')||href.startsWith('mailto:')?'_self':'_blank';
        if(a.target==='_blank')a.rel='noopener noreferrer';
        a.append(make('span','ajd-quick-icon',link.icon||'🔗'),make('span','',link.label||href));
        quickPanel.append(a);shown++;
      }
      if(!shown)quickPanel.appendChild(make('p','ajd-quick-links-empty','No saved quick links yet.'));
      const actions=make('div','ajd-quick-links-actions');
      const manage=make('a','','Manage Links');manage.href='/links';
      const create=make('a','','＋ Add Link');create.href='/link-editor';
      actions.append(manage,create);quickPanel.append(actions);
    };
    const toggleQuick=visible=>{
      quickPanel.hidden=!visible;
      quickButton.setAttribute('aria-expanded',String(visible));
      if(visible){drawQuickLinks();if(isDrawerOpen())setDrawer(false,false);}
    };
    quickButton.addEventListener('click',event=>{
      window.AJDCloudHealth?.closePanel();
      event.stopPropagation();toggleQuick(quickPanel.hidden);
    });
    document.addEventListener('click',event=>{
      if(!quickWrap.contains(event.target)&&!quickPanel.hidden)toggleQuick(false);
    });
    document.addEventListener('keydown',event=>{
      if(event.key==='Escape'&&!quickPanel.hidden){toggleQuick(false);quickButton.focus();event.stopPropagation();}
    });
    quickWrap.append(quickButton,quickPanel);
    quickTarget?.appendChild(quickWrap);
    backdrop=make('div');backdrop.id='ajdMenuBackdrop';backdrop.setAttribute('aria-hidden','true');
    drawer=make('aside');
    drawer.id='ajdMenuDrawer';
    drawer.setAttribute('role','dialog');
    drawer.setAttribute('aria-label','AJD admin navigation');
    drawer.setAttribute('aria-modal','true');
    drawer.setAttribute('aria-hidden','true');
    drawer.tabIndex=-1;
    const head=make('div','ajd-drawer-head');
    const brand=make('div','ajd-drawer-brand');
    const logo=make('img','ajd-drawer-logo');
    logo.src='/ajd-logo.svg?v=20261024-logo2';
    logo.alt="AJD's Wireless Repairs logo";
    logo.width=45;logo.height=45;logo.decoding='async';
    const brandCopy=make('div');
    brandCopy.append(make('strong','',"AJD's Wireless Repairs"),make('p','','Admin menu'));
    const close=make('button','ajd-drawer-close');
    close.id='ajdMenuClose';close.type='button';close.setAttribute('aria-label','Close navigation menu');
    const closeIcon=document.createElementNS('http://www.w3.org/2000/svg','svg');
    closeIcon.setAttribute('viewBox','0 0 24 24');
    closeIcon.setAttribute('width','20');
    closeIcon.setAttribute('height','20');
    closeIcon.setAttribute('fill','none');
    closeIcon.setAttribute('stroke','currentColor');
    closeIcon.setAttribute('stroke-width','2.6');
    closeIcon.setAttribute('stroke-linecap','round');
    closeIcon.setAttribute('aria-hidden','true');
    const closePath=document.createElementNS('http://www.w3.org/2000/svg','path');
    closePath.setAttribute('d','M6 6L18 18M18 6L6 18');
    closeIcon.appendChild(closePath);
    close.appendChild(closeIcon);
    brand.append(logo,brandCopy,close);
    const searchWrap=make('label','ajd-drawer-search');
    searchWrap.append(lineIcon('search'));
    search=make('input');
    search.id='ajdMenuSearch';search.type='search';search.autocomplete='off';
    search.placeholder='Search tools and pages…';search.setAttribute('aria-label','Search menu options');
    searchWrap.appendChild(search);
    head.append(brand,searchWrap);
    const scroll=make('nav','ajd-drawer-scroll');
    scroll.setAttribute('aria-label','Dashboard sections');
    for(const group of sections){
      const section=make('section','ajd-menu-section');
      section.append(make('div','ajd-menu-label',group.name));
      for(const item of group.items){
        if(item.mainOnly&&!isMain)continue;
        const node=make('button','ajd-menu-item');
        node.type='button';
        node.dataset.ajdId=item.id;
        node.dataset.ajdSearch=(item.label+' '+item.description+' '+group.name).toLocaleLowerCase();
        if(item.installedOnly)node.setAttribute('data-ajd-install','');
        const icon=make('span','ajd-menu-icon');icon.append(lineIcon(item.id));node.append(icon);
        const copy=make('span','ajd-menu-text');
        copy.append(make('b','',item.label),make('small','',item.description));
        node.append(copy,make('span','ajd-menu-chevron','›'));
        node.addEventListener('click',()=>handleItem(item));
        section.append(node);
      }
      scroll.appendChild(section);
    }
    const empty=make('p','ajd-menu-empty','No matching pages or tools.');
    empty.id='ajdMenuEmpty';empty.hidden=true;scroll.appendChild(empty);
    const bottom=make('div','ajd-drawer-bottom');
    bottom.append(make('div','ajd-drawer-secure','Protected Admin Workspace'),make('p','',"AJD's Wireless Repairs • Secure Supabase access"));
    drawer.append(head,scroll,bottom);
    document.body.append(backdrop,drawer);
    toggle.addEventListener('click',()=>setDrawer(!isDrawerOpen()));
    close.addEventListener('click',()=>setDrawer(false));
    backdrop.addEventListener('click',()=>setDrawer(false));
    search.addEventListener('input',filterMenu);
    document.addEventListener('keydown',event=>{
      if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='k'){
        event.preventDefault();if(!isDrawerOpen())setDrawer(true);window.requestAnimationFrame(()=>search.focus());return;
      }
      if(!isDrawerOpen())return;
      if(event.key==='Escape'){event.preventDefault();setDrawer(false);return}
      if(event.key==='Tab'){
        const candidates=[...drawer.querySelectorAll('button:not([hidden]):not(:disabled),input:not([hidden])')].filter(el=>el.getClientRects().length);
        if(!candidates.length)return;
        const first=candidates[0],last=candidates[candidates.length-1];
        if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus()}
        else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}
      }
    });
    if(window.matchMedia){
      try{window.matchMedia('(display-mode: standalone)').addEventListener('change',e=>{
        document.documentElement.classList.toggle('ajd-installed',e.matches||navigator.standalone===true||navigator.userAgent.includes('AJD-Android-App'));
      })}catch(_){}
    }
    activeSection(currentSection);
    if(isMain){
      const prev=window.switchTab;
      if(typeof prev==='function'){
        window.switchTab=function(tab){const result=prev.apply(this,arguments);activeSection(tab);return result};
      }
      const observer=new MutationObserver(()=>{
        if(document.body.classList.contains('admin-locked')){
          if(isDrawerOpen())setDrawer(false,false);
          closeLegacyPanels();
        }else handleHash();
      });
      observer.observe(document.body,{attributes:true,attributeFilter:['class']});
      window.addEventListener('hashchange',()=>{lastHandledHash='';handleHash()});
      handleHash();
    }
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',inject);
  else inject();
})();
