/* Repair request: "where do I find my model number?" pop-up.
   Follows #custDeviceType. Drawings are original and use the page's light/dark colours. */
(function(){
  'use strict';
  /* ---------- Drawing helpers (each picture is 260 x 170) ---------- */
  function svg(label,body){return '<svg viewBox="0 0 260 170" role="img" aria-label="'+label+'">'+body+'</svg>'}
  function text(x,y,s,o){o=o||{};return '<text x="'+x+'" y="'+y+'" font-size="'+(o.size||9)+'" font-weight="'+(o.bold?700:500)+'" text-anchor="'+(o.anchor||'start')+'" class="'+(o.cls||'mh-ink')+'">'+s+'</text>'}
  function ring(x,y,w,h){return '<rect class="mh-ring" x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="7"/>'}
  function rows(x,y,w,list,hit){return list.map(function(r,i){var ry=y+i*22;return '<rect x="'+x+'" y="'+ry+'" width="'+w+'" height="19" rx="5" class="mh-row"/>'+text(x+7,ry+12.5,r[0],{size:8})+text(x+w-7,ry+12.5,r[1],{size:8,anchor:'end',cls:'mh-soft'})}).join('')+(hit==null?'':ring(x-3,y+hit*22-3,w+6,25))}
  function settings(label,title,list,hit,tablet){
    var x=tablet?28:62,w=tablet?204:136;
    return svg(label,'<rect x="'+x+'" y="6" width="'+w+'" height="190" rx="'+(tablet?14:20)+'" class="mh-body"/><rect x="'+(x+6)+'" y="12" width="'+(w-12)+'" height="184" rx="'+(tablet?9:15)+'" class="mh-screen"/>'+
      text(130,36,title,{size:11,bold:1,anchor:'middle'})+rows(x+11,48,w-22,list,hit));
  }
  function back(label,tablet){
    var x=tablet?50:85,w=tablet?160:90;
    return svg(label,'<rect x="'+x+'" y="-40" width="'+w+'" height="196" rx="18" class="mh-body"/>'+
      '<rect x="'+(130-32)+'" y="122" width="64" height="3" rx="1.5" class="mh-line"/>'+text(130,138,'Model A1234',{size:8,bold:1,anchor:'middle'})+ring(95,127,70,18));
  }
  function port(label){return svg(label,
      '<rect x="40" y="-60" width="180" height="150" rx="30" class="mh-body"/><rect x="50" y="-60" width="160" height="136" rx="22" class="mh-screen"/>'+
      '<rect x="112" y="80" width="36" height="7" rx="3.5" class="mh-dark"/><path d="M112 88 66 112M148 88l46 24" class="mh-guide"/>'+
      '<rect x="60" y="110" width="140" height="46" rx="23" class="mh-dark"/>'+text(130,130,'A1234',{size:12,bold:1,anchor:'middle',cls:'mh-white'})+
      '<rect x="92" y="140" width="76" height="7" rx="3.5" class="mh-line"/>'+ring(102,115,56,21))}
  function sim(label){return svg(label,
      '<rect x="22" y="-30" width="96" height="190" rx="20" class="mh-body"/><rect x="29" y="-30" width="82" height="183" rx="14" class="mh-screen"/>'+
      '<rect x="115" y="56" width="6" height="42" rx="3" class="mh-dark"/><path d="M121 58l28-16M121 96l28 32" class="mh-guide"/>'+
      '<rect x="149" y="36" width="92" height="98" rx="16" class="mh-dark"/>'+text(195,66,'A1234',{size:13,bold:1,anchor:'middle',cls:'mh-white'})+
      '<rect x="164" y="84" width="62" height="34" rx="5" class="mh-line"/>'+text(195,104,'SIM slot',{size:8,anchor:'middle',cls:'mh-white'})+ring(168,51,54,22))}
  function win(label,title,list,hit,mac){return svg(label,
      '<rect x="14" y="10" width="232" height="150" rx="11" class="mh-body"/><rect x="18" y="32" width="224" height="124" rx="7" class="mh-screen"/>'+
      (mac?'<circle cx="27" cy="21" r="3.5" fill="#ff5f57"/><circle cx="38" cy="21" r="3.5" fill="#febc2e"/><circle cx="49" cy="21" r="3.5" fill="#28c840"/>':'<path d="M196 21h7M212 18h6v6h-6zM227 18l6 6M233 18l-6 6" class="mh-edge"/>')+
      text(130,24.5,title,{size:9,bold:1,anchor:'middle'})+rows(30,46,200,list,hit))}
  function under(label,line){return svg(label,
      '<rect x="24" y="16" width="212" height="136" rx="15" class="mh-body"/><circle cx="40" cy="32" r="5" class="mh-line"/><circle cx="220" cy="32" r="5" class="mh-line"/><circle cx="40" cy="136" r="5" class="mh-line"/><circle cx="220" cy="136" r="5" class="mh-line"/>'+
      '<rect x="72" y="58" width="116" height="48" rx="6" class="mh-screen"/>'+text(130,77,line,{size:9,bold:1,anchor:'middle'})+'<rect x="88" y="88" width="84" height="3" rx="1.5" class="mh-line"/><rect x="98" y="95" width="64" height="3" rx="1.5" class="mh-line"/>'+ring(66,52,128,60))}
  function tower(label){return svg(label,
      '<rect x="78" y="6" width="104" height="158" rx="10" class="mh-body"/><circle cx="108" cy="36" r="17" class="mh-line"/><circle cx="108" cy="36" r="5" class="mh-dark"/>'+
      '<rect x="138" y="20" width="30" height="7" rx="2" class="mh-dark"/><rect x="138" y="32" width="30" height="7" rx="2" class="mh-dark"/><rect x="138" y="44" width="30" height="7" rx="2" class="mh-dark"/>'+
      '<rect x="90" y="80" width="80" height="38" rx="5" class="mh-screen"/>'+text(130,96,'Model: ABC-123',{size:8,bold:1,anchor:'middle'})+'<rect x="102" y="104" width="56" height="3" rx="1.5" class="mh-line"/>'+ring(84,74,92,50))}
  function box(label){return svg(label,
      '<path d="M48 52 130 22l82 30v82l-82 30-82-30z" class="mh-body"/><path d="M48 52l82 30 82-30M130 82v82" class="mh-edge"/>'+
      '<g transform="translate(142 92) skewY(-20)"><rect x="0" y="10" width="58" height="34" rx="4" class="mh-screen"/>'+text(29,24,'Model',{size:8,bold:1,anchor:'middle'})+'<rect x="8" y="30" width="42" height="7" class="mh-dark"/>'+ring(-5,5,68,44)+'</g>')}

  /* ---------- What to show for each device ---------- */
  var HELP={
    'iPhone':{ex:'e.g. iPhone 14 Pro Max',num:'e.g. A1234',steps:[
      ['If it turns on','Open Settings, tap General, then About. Tap Model Number until it starts with the letter A.',settings('Settings screen with Model Number highlighted','About',[['Name','iPhone'],['Model Name','iPhone'],['Model Number','A1234'],['Serial Number','•••••']],2)],
      ['iPhone 8 or newer that won\'t turn on','Take out the SIM tray and look inside the slot with a bright light.',sim('Model number inside the SIM slot')],
      ['No SIM tray','Look inside the charging port with a bright light, on the side nearest the screen.',port('Model number inside the charging port')],
      ['iPhone 7 or older','It\'s printed in small letters on the back.',back('Model number on the back of the phone')]]},
    'iPad':{ex:'e.g. iPad Air (5th generation)',num:'e.g. A1234',steps:[
      ['If it turns on','Open Settings, tap General, then About. Tap Model Number until it starts with the letter A.',settings('iPad Settings screen with Model Number highlighted','About',[['Name','iPad'],['Model Name','iPad'],['Model Number','A1234'],['Serial Number','•••••']],2,1)],
      ['If it won\'t turn on','Look for small print near the bottom of the back.',back('Model number on the back of the iPad',1)],
      ['Nothing on the back?','Look inside the charging port with a bright light.',port('Model number inside the charging port')]]},
    'Samsung phone or tablet':{ex:'e.g. Galaxy S23 Ultra',num:'e.g. SM-S000',steps:[
      ['If it turns on','Open Settings, scroll to the bottom, then tap About phone or About tablet.',settings('Samsung settings with model number highlighted','About phone',[['Phone number','•••••'],['Model name','Galaxy'],['Model number','SM-S000'],['Serial number','•••••']],2)],
      ['If it won\'t turn on','Check the label on the original box, or leave the number blank.',box('Model number on the box label')]]},
    'Other phone or tablet':{ex:'e.g. Google Pixel 8',num:'Leave blank if unsure',steps:[
      ['If it turns on','Open Settings and look for About phone, About tablet or About device.',settings('Settings screen with the model row highlighted','About device',[['Device name','My phone'],['Model','ABC-123'],['Serial number','•••••'],['Software','•••••']],1)],
      ['If it won\'t turn on','Check the label on the original box, or leave the number blank.',box('Model number on the box label')]]},
    'Mac':{ex:'e.g. MacBook Air M2 13-inch',num:'Leave blank if unsure',steps:[
      ['If it turns on','Click the Apple menu in the top left corner, then About This Mac. The model name is at the top.',win('About This Mac window with the model name highlighted','About This Mac',[['MacBook Air','13-inch'],['Chip','•••••'],['Memory','•••••'],['Serial number','•••••']],0,1)],
      ['If it won\'t start','Find the serial number in small print underneath and enter it at checkcoverage.apple.com to see your model.',under('Small print underneath the Mac','Serial •••••')]]},
    'Windows laptop':{ex:'e.g. HP Pavilion 15',num:'e.g. the System Model',steps:[
      ['If it turns on','Click Start, type System Information and open it. Look for System Model.',win('System Information window with System Model highlighted','System Information',[['System Name','•••••'],['Manufacturer','•••••'],['System Model','ABC-123'],['System Type','•••••']],2)],
      ['If it won\'t turn on','Turn it over and look for a sticker that says Model.',under('Model sticker on the bottom of a laptop','Model: ABC-123')]]},
    'Desktop PC':{ex:'e.g. Dell Inspiron desktop',num:'e.g. the System Model',steps:[
      ['If it turns on','Click Start, type System Information and open it. Look for System Model.',win('System Information window with System Model highlighted','System Information',[['System Name','•••••'],['Manufacturer','•••••'],['System Model','ABC-123'],['System Type','•••••']],2)],
      ['If it won\'t turn on','Look for a sticker on the back that says Model.',tower('Model sticker on the back of a desktop')]]},
    'Something else':{ex:'What is it, and who makes it?',num:'Leave blank if unsure',steps:[
      ['Check the label','Look for a sticker on the back or bottom, or on the original box. If you can\'t find one, leave this blank and tell us what you have.',box('Model number on the box label')]]}
  };

  function init(){
    var type=document.getElementById('custDeviceType'),btn=document.getElementById('modelHelpBtn'),model=document.getElementById('custModel'),num=document.getElementById('custModelNumber');
    if(!type||!btn||!model||!num)return;
    /* Lives on <body>: a blurred glass card would otherwise trap its position. */
    var shade=document.createElement('div');shade.className='ajd-mh-shade';shade.hidden=true;
    var pop=document.createElement('div');pop.className='ajd-mh';pop.id='modelHelp';pop.hidden=true;pop.tabIndex=-1;
    pop.setAttribute('role','dialog');pop.setAttribute('aria-labelledby','modelHelpTitle');
    document.body.appendChild(shade);document.body.appendChild(pop);
    var pinned=false,timer=0;
    var small=function(){return innerWidth<=760};

    function fill(){
      var h=HELP[type.value];
      pop.innerHTML='<div class="ajd-mh-head"><strong id="modelHelpTitle">'+(h?'Find your model number':'Choose your device first')+'</strong><button type="button" class="ajd-mh-x" aria-label="Close">✕</button></div>'+
        (h?'<p class="ajd-mh-dev">'+type.value+'</p><div class="ajd-mh-steps">'+h.steps.map(function(s){return '<figure>'+s[2]+'<figcaption><b>'+s[0]+'</b>'+s[1]+'</figcaption></figure>'}).join('')+'</div><p class="ajd-mh-foot">Can\'t find it? Leave it blank. We\'ll work it out with you.</p>'
          :'<p class="ajd-mh-foot">Pick your device from the list and we\'ll show you where to look.</p>');
      pop.querySelector('.ajd-mh-x').onclick=function(){close(true)};
    }
    function place(){
      if(small()){pop.style.left=pop.style.top='';return}
      var r=btn.getBoundingClientRect(),w=pop.offsetWidth,hh=pop.offsetHeight,x=r.right+12;
      if(x+w>innerWidth-12)x=Math.max(12,r.left-w-12);
      pop.style.left=x+'px';pop.style.top=Math.max(64,Math.min(r.top+r.height/2-hh/2,innerHeight-hh-12))+'px';
    }
    function open(pin){
      clearTimeout(timer);if(pin)pinned=true;
      if(pop.hidden){fill();pop.hidden=false}
      shade.hidden=!(pinned&&small());place();btn.setAttribute('aria-expanded','true');
      if(pin)pop.focus({preventScroll:true});
    }
    function close(back){clearTimeout(timer);pinned=false;pop.hidden=true;shade.hidden=true;btn.setAttribute('aria-expanded','false');if(back)btn.focus({preventScroll:true})}
    function later(){clearTimeout(timer);if(!pinned)timer=setTimeout(function(){close(false)},220)}
    function mouse(fn){return function(e){if(e.pointerType==='mouse'&&!small())fn()}}

    btn.addEventListener('click',function(){pinned?close(true):open(true)});
    btn.addEventListener('pointerenter',mouse(function(){open(false)}));
    btn.addEventListener('pointerleave',mouse(later));
    pop.addEventListener('pointerenter',mouse(function(){clearTimeout(timer)}));
    pop.addEventListener('pointerleave',mouse(later));
    shade.addEventListener('click',function(){close(true)});
    document.addEventListener('pointerdown',function(e){if(!pop.hidden&&!pop.contains(e.target)&&!btn.contains(e.target)&&e.target!==shade)close(false)});
    document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!pop.hidden)close(true)});
    window.addEventListener('scroll',function(){if(!pop.hidden)place()},{passive:true});
    /* Phones resize when the address bar slides away, so stay open and re-place. */
    window.addEventListener('resize',function(){if(!pop.hidden){shade.hidden=!(pinned&&small());place()}});

    function hints(){var h=HELP[type.value];model.placeholder=h?h.ex:'Choose your device first';num.placeholder=h?h.num:'Leave blank if unsure'}
    type.addEventListener('change',hints);
    type.form.addEventListener('reset',function(){setTimeout(hints,0)});
    hints();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
