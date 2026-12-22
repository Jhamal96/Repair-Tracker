/* Repair request: "where do I find my model number?" pop-up.
   Follows #custDeviceType. Drawings are original and use the page's light/dark colours. */
(function(){
  'use strict';
  /* ---------- Drawing helpers (each picture is 260 x 170) ---------- */
  function svg(label,body){return '<svg viewBox="0 0 260 170" role="img" aria-label="'+label+'">'+body+'</svg>'}
  function text(x,y,s,o){o=o||{};return '<text x="'+x+'" y="'+y+'" font-size="'+(o.size||9)+'" font-weight="'+(o.bold?700:500)+'" text-anchor="'+(o.anchor||'start')+'" class="'+(o.cls||'mh-ink')+'">'+s+'</text>'}
  function ring(x,y,w,h){return '<rect class="mh-ring" x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="7"/>'}
  function rows(x,y,w,list,hit){return list.map(function(r,i){var ry=y+i*22;return '<rect x="'+x+'" y="'+ry+'" width="'+w+'" height="19" rx="5" class="mh-row"/>'+text(x+7,ry+12.5,r[0],{size:8})+text(x+w-7,ry+12.5,r[1],{size:8,anchor:'end',cls:'mh-soft'})}).join('')+(hit==null?'':ring(x-3,y+hit*22-3,w+6,25))}
  function lens(x,y,r){return '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" class="mh-dark"/><circle cx="'+x+'" cy="'+y+'" r="'+(r*.42)+'" class="mh-line"/>'}
  function lenses(list,r){return list.map(function(c){return lens(c[0],c[1],r)}).join('')}
  function plate(x,y,w,h,r){return '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" class="mh-plate"/>'}
  /* Camera layouts, drawn from the top left corner of the phone's back (phone is 74 wide). */
  var CAMERAS={
    one:function(x,y){return lens(x+16,y+17,7)},
    two:function(x,y){return plate(x+7,y+8,18,36,9)+lenses([[x+16,y+18],[x+16,y+34]],6)},
    wide2:function(x,y){return plate(x+7,y+8,36,18,9)+lenses([[x+17,y+17],[x+33,y+17]],6)},
    square2:function(x,y){return plate(x+6,y+7,36,37,10)+lenses([[x+16,y+17],[x+16,y+34]],7)},
    diagonal2:function(x,y){return plate(x+6,y+7,36,37,10)+lenses([[x+16,y+17],[x+32,y+34]],7)},
    three:function(x,y){return plate(x+6,y+7,38,39,11)+lenses([[x+16,y+17],[x+16,y+36],[x+34,y+26]],7)},
    bar1:function(x,y){return plate(x+5,y+8,64,20,10)+lens(x+17,y+18,7)},
    bar3:function(x,y){return plate(x+4,y+7,66,38,12)+lenses([[x+15,y+17],[x+15,y+35],[x+32,y+26]],7)},
    column3:function(x,y){return lenses([[x+16,y+17],[x+16,y+33],[x+16,y+49]],6)},
    ultra:function(x,y){return lenses([[x+15,y+16],[x+15,y+32],[x+15,y+48]],6)+lenses([[x+31,y+22],[x+31,y+36]],4)},
    row3:function(x,y){return plate(x+12,y+14,50,17,8)+lenses([[x+23,y+22.5],[x+37,y+22.5],[x+51,y+22.5]],5.5)},
    visor:function(x,y){return '<rect x="'+x+'" y="'+(y+20)+'" width="74" height="19" class="mh-dark"/>'+lenses([[x+16,y+29.5],[x+32,y+29.5]],5.5).replace(/mh-dark/g,'mh-plate')},
    pill:function(x,y){return plate(x+6,y+18,62,20,10)+lenses([[x+18,y+28],[x+34,y+28]],6)}
  };
  /* Front details. (x,y) is the screen's top left corner, w and h its size. */
  function face(style,x,y,w,h){var c=x+w/2;
    if(style==='notch')return '<path d="M'+(c-16)+' '+y+'h32v4a5 5 0 0 1-5 5h-22a5 5 0 0 1-5-5z" class="mh-dark"/>';
    if(style==='island')return '<rect x="'+(c-11)+'" y="'+(y+5)+'" width="22" height="7" rx="3.5" class="mh-dark"/>';
    if(style==='hole')return '<circle cx="'+c+'" cy="'+(y+8)+'" r="3" class="mh-dark"/>';
    return ''}
  function phoneFront(style,x,y,w,h){var home=style==='home',t=home?15:4,bt=home?19:4;
    return '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="12" class="mh-body"/><rect x="'+(x+4)+'" y="'+(y+t)+'" width="'+(w-8)+'" height="'+(h-t-bt)+'" rx="'+(home?2:9)+'" class="mh-screen"/>'+
      (home?'<circle cx="'+(x+w/2)+'" cy="'+(y+h-9.5)+'" r="6.5" class="mh-ringline"/><rect x="'+(x+w/2-8)+'" y="'+(y+6)+'" width="16" height="3" rx="1.5" class="mh-dark"/>':face(style,x+4,y+t,w-8,h-t-bt))}
  /* The customer's phone, back and front, so they can recognise it. */
  function portrait(name,look){var b;
    if(look.fold==='book')b='<rect x="20" y="14" width="74" height="144" rx="8" class="mh-body"/>'+CAMERAS[look.cam](20,14)+'<rect x="118" y="14" width="124" height="144" rx="8" class="mh-body"/><rect x="122" y="18" width="116" height="136" rx="5" class="mh-screen"/><path d="M180 18v136" class="mh-edge"/>';
    else if(look.fold==='flip')b='<rect x="34" y="50" width="78" height="72" rx="10" class="mh-body"/><rect x="38" y="54" width="70" height="62" rx="7" class="mh-dark"/>'+lenses([[52,68],[70,68]],6).replace(/mh-dark/g,'mh-plate')+phoneFront('hole',150,10,70,150)+'<path d="M150 85h70" class="mh-edge"/>';
    else b='<rect x="44" y="10" width="74" height="150" rx="'+(look.cam==='ultra'?5:13)+'" class="mh-body"/>'+CAMERAS[look.cam](44,10)+phoneFront(look.face,142,10,74,150);
    return svg('Drawing of the back and front of '+name,b)}

  function settings(label,title,list,hit,tablet,style){
    var x=tablet?28:62,w=tablet?204:136;
    return svg(label,'<rect x="'+x+'" y="6" width="'+w+'" height="190" rx="'+(tablet?14:20)+'" class="mh-body"/><rect x="'+(x+6)+'" y="12" width="'+(w-12)+'" height="184" rx="'+(tablet?9:15)+'" class="mh-screen"/>'+
      (tablet?'':face(style,x+6,12,w-12,184))+text(130,37,title,{size:11,bold:1,anchor:'middle'})+rows(x+11,48,w-22,list,hit));
  }
  function back(label,tablet){
    var x=tablet?50:85,w=tablet?160:90;
    return svg(label,'<rect x="'+x+'" y="-40" width="'+w+'" height="196" rx="18" class="mh-body"/>'+
      '<rect x="98" y="122" width="64" height="3" rx="1.5" class="mh-line"/>'+text(130,138,'Model A1234',{size:8,bold:1,anchor:'middle'})+ring(95,127,70,18));
  }
  function port(label){return svg(label,
      '<rect x="40" y="-60" width="180" height="150" rx="30" class="mh-body"/><rect x="50" y="-60" width="160" height="136" rx="22" class="mh-screen"/>'+
      '<rect x="112" y="80" width="36" height="7" rx="3.5" class="mh-dark"/><path d="M112 88 66 112M148 88l46 24" class="mh-guide"/>'+
      '<rect x="60" y="110" width="140" height="46" rx="23" class="mh-dark"/>'+text(130,130,'A1234',{size:12,bold:1,anchor:'middle',cls:'mh-white'})+
      '<rect x="92" y="140" width="76" height="7" rx="3.5" class="mh-line"/>'+ring(102,115,56,21))}
  /* side: which edge the SIM tray is on when you look at the screen */
  function sim(label,side,style){var L=side==='left',px=L?142:22,sx=L?139:115,dx=L?19:149,c=dx+46;
    return svg(label,phoneFront(style||'none',px,-34,96,194)+
      '<rect x="'+sx+'" y="56" width="6" height="42" rx="3" class="mh-dark"/><path d="'+(L?'M139 58l-28-16M139 96l-28 32':'M121 58l28-16M121 96l28 32')+'" class="mh-guide"/>'+
      '<rect x="'+dx+'" y="36" width="92" height="98" rx="16" class="mh-dark"/>'+text(c,66,'A1234',{size:13,bold:1,anchor:'middle',cls:'mh-white'})+
      '<rect x="'+(c-31)+'" y="84" width="62" height="34" rx="5" class="mh-line"/>'+text(c,104,'SIM slot',{size:8,anchor:'middle',cls:'mh-white'})+ring(c-27,51,54,22))}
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

  /* ---------- Makes and model suggestions ---------- */
  var PC=['Dell','HP','Lenovo','ASUS','Acer'];
  var MAKES={'Phone':['Apple','Samsung','Google','Motorola','OnePlus','LG','Other'],'Tablet':['Apple','Samsung','Amazon','Google','Lenovo','Microsoft','Other'],
    'Laptop':['Apple'].concat(PC,['Microsoft','Other']),'Desktop computer':['Apple'].concat(PC,['Custom built','Other']),'Something else':[]};
  function list(prefix,names){return names.split('|').map(function(n){return prefix+n})}
  var MODELS={
    'Phone/Apple':list('iPhone ','Duo|18 Pro Max|18 Pro|17e|17 Pro Max|17 Pro|17|Air|16e|16 Pro Max|16 Pro|16 Plus|16|15 Pro Max|15 Pro|15 Plus|15|14 Pro Max|14 Pro|14 Plus|14|SE (3rd generation)|13 Pro Max|13 Pro|13|13 mini|12 Pro Max|12 Pro|12|12 mini|SE (2nd generation)|11 Pro Max|11 Pro|11|XS Max|XS|XR|X|8 Plus|8|7 Plus|7|6s Plus|6s|6 Plus|6|SE (1st generation)|5s|5c|5'),
    'Phone/Samsung':list('Galaxy ','S26 Ultra|S26+|S26|S25 Ultra|S25+|S25|S25 Edge|S25 FE|S24 Ultra|S24+|S24|S24 FE|S23 Ultra|S23+|S23|S23 FE|S22 Ultra|S22+|S22|S21 Ultra|S21+|S21|S21 FE|S20 Ultra|S20+|S20|S20 FE|Z Fold 8 Ultra|Z Fold 8|Z Fold 7|Z Fold 6|Z Fold 5|Z Fold 4|Z Flip 8|Z Flip 7|Z Flip 6|Z Flip 5|Z Flip 4|Note 20 Ultra|Note 20|Note 10+|Note 10|S10+|S10|S9|A57|A56|A55|A54|A36|A35|A26|A25|A17|A16|A15|A14|A13'),
    'Phone/Google':list('Pixel ','11 Pro XL|11 Pro|11|10 Pro XL|10 Pro|10|10a|9 Pro Fold|9 Pro XL|9 Pro|9|9a|8 Pro|8|8a|7 Pro|7|7a|6 Pro|6|6a|5a|5|4a|4 XL|4'),
    'Tablet/Apple':list('iPad ','Pro 13-inch (M5)|Pro 11-inch (M5)|Pro 13-inch (M4)|Pro 11-inch (M4)|Pro 12.9-inch (6th generation)|Pro 11-inch (4th generation)|Pro 12.9-inch (5th generation)|Pro 11-inch (3rd generation)|Air 13-inch (M4)|Air 11-inch (M4)|Air 13-inch (M3)|Air 11-inch (M3)|Air 13-inch (M2)|Air 11-inch (M2)|Air (5th generation)|Air (4th generation)|Air (3rd generation)|mini (A20 Pro)|mini (A17 Pro)|mini (6th generation)|mini (5th generation)|(A16)|(10th generation)|(9th generation)|(8th generation)|(7th generation)|(6th generation)|(5th generation)|Pro 12.9-inch (4th generation)|Pro 11-inch (2nd generation)|Pro 12.9-inch (3rd generation)|Pro 11-inch (2018)|Pro 12.9-inch (2nd generation)|Pro (10.5-inch)|Pro (9.7-inch)|Pro (12.9-inch)|Air 2|Air|mini 4|mini 3|mini 2|mini|(4th generation)|(3rd generation)|2'),
    'Phone/Motorola':list('','Razr Ultra (2026)|Razr Plus (2026)|Razr (2026)|Razr Ultra (2025)|Razr Plus (2025)|Razr (2025)|Razr Plus (2024)|Razr (2024)|Edge 2026|Edge 2025|Edge 2024|Edge 2023|Edge 2022|Moto G Stylus 5G (2026)|Moto G Power (2026)|Moto G Play (2026)|Moto G (2026)|Moto G Stylus 5G (2025)|Moto G Power (2025)|Moto G (2025)|Moto G Stylus 5G (2024)|Moto G Power 5G (2024)|Moto G Play (2024)|Moto G 5G (2024)|Moto G Stylus 5G (2023)|Moto G Power 5G (2023)|Moto G 5G (2023)'),
    'Phone/OnePlus':list('OnePlus ','15|13|13R|12|12R|Open|11|10 Pro|10T|9 Pro|9|8 Pro|8T|8|Nord N30|Nord N300|Nord N200|Nord N20|Nord N10'),
    'Phone/LG':list('','Velvet|Wing|V60 ThinQ|V50 ThinQ|V40 ThinQ|G8 ThinQ|G7 ThinQ|K51|Stylo 6|Stylo 5|Stylo 4'),
    'Tablet/Samsung':list('Galaxy Tab ','S12 Ultra|S12+|S11 Ultra|S11|S10 Ultra|S10+|S10 FE+|S10 FE|S10 Lite|S9 Ultra|S9+|S9|S9 FE|S8 Ultra|S8+|S8|S7+|S7|S7 FE|S6 Lite|A11+|A11|A9+|A9|A8|A7 Lite|A7'),
    'Tablet/Amazon':list('Fire ','Max 11|HD 10|HD 10 Kids|HD 8|HD 8 Plus|HD 8 Kids|7|7 Kids'),
    'Tablet/Google':['Pixel Tablet'],
    'Tablet/Lenovo':list('','Idea Tab|Idea Tab Pro|Tab P12|Tab P11|Tab M11|Tab M10|Tab M9|Tab M8|Yoga Tab'),
    'Tablet/Microsoft':list('Surface ','Pro 12-inch|Pro 11th Edition|Pro 10|Pro 9|Pro 8|Pro 7+|Pro 7|Pro 6|Pro X|Go 4|Go 3|Go 2|Go'),
    'Laptop/Apple':list('MacBook ','Neo|Air 15-inch|Air 13-inch|Pro 16-inch|Pro 14-inch|Pro 13-inch|Pro 15-inch|12-inch'),
    'Laptop/Dell':list('','Inspiron 14|Inspiron 15|Inspiron 16|XPS 13|XPS 14|XPS 15|XPS 16|XPS 17|Latitude|Vostro|Precision|G15|G16|Alienware|Dell Plus|Dell Pro|Chromebook'),
    'Laptop/HP':list('','HP 14|HP 15|HP 17|Pavilion|Pavilion x360|Envy|Envy x360|Spectre x360|OmniBook|OMEN|Victus|EliteBook|ProBook|ZBook|Stream|Chromebook'),
    'Laptop/Lenovo':list('','IdeaPad 1|IdeaPad 3|IdeaPad 5|IdeaPad Slim|IdeaPad Flex|IdeaPad Gaming|Yoga|ThinkPad|ThinkBook|Legion|LOQ|Chromebook'),
    'Laptop/ASUS':list('','Vivobook|Zenbook|ROG Strix|ROG Zephyrus|ROG Flow|TUF Gaming|ExpertBook|ProArt|Chromebook'),
    'Laptop/Acer':list('','Aspire 3|Aspire 5|Aspire Go|Swift|Spin|Nitro|Predator|TravelMate|Chromebook'),
    'Laptop/Microsoft':list('Surface ','Laptop 13-inch|Laptop 7th Edition|Laptop 6|Laptop 5|Laptop 4|Laptop 3|Laptop Go 3|Laptop Go 2|Laptop Go|Laptop Studio 2|Laptop Studio|Book 3|Book 2|Book'),
    'Desktop computer/Apple':list('','iMac 24-inch|iMac 27-inch|iMac 21.5-inch|Mac mini|Mac Studio|Mac Pro'),
    'Desktop computer/Dell':list('','Inspiron|XPS|OptiPlex|Vostro|Precision|Alienware|Dell Tower|All-in-One'),
    'Desktop computer/HP':list('','Pavilion|Envy|OMEN|Victus|EliteDesk|ProDesk|Z Workstation|All-in-One'),
    'Desktop computer/Lenovo':list('','IdeaCentre|ThinkCentre|ThinkStation|Legion|LOQ|Yoga All-in-One'),
    'Desktop computer/ASUS':list('','ROG|TUF Gaming|ExpertCenter|ProArt|All-in-One'),
    'Desktop computer/Acer':list('','Aspire|Nitro|Predator|Veriton|All-in-One')
  };

  /* ---------- Which phone is it? Returns how it looks, plus where an iPhone hides its number ---------- */
  function iphone(name){
    var n=name.toLowerCase().replace(/apple|iphone/g,' ').replace(/\bten\b/,'x').replace(/\s+/g,' ').trim(),pro=/\bpro\b/.test(n),plus=/plus|\+/.test(n),g;
    if(/^duo\b/.test(n))return {cam:'wide2',fold:'book',where:'port'};
    if(/^air\b/.test(n))return {cam:'bar1',face:'island',where:'port'};
    if(/^se\b/.test(n))return /1st|first|2016/.test(n)?{cam:'one',face:'home',where:'back'}:/[23](nd|rd)|second|third|202\d/.test(n)?{cam:'one',face:'home',where:'sim',side:'right'}:null;
    if((g=/^x(r|s)?\b/.exec(n)))return {cam:g[1]==='r'?'one':'two',face:'notch',where:'sim',side:'right'};
    if(!(g=/^(\d{1,2})\s?(e|s|c)?(?=\s|$|\+|pro|plus|mini)/.exec(n)))return null;
    var num=+g[1];
    if(num<5||num===9||num===10||num>18)return null;
    if(num<=7)return {cam:num===7&&plus?'wide2':'one',face:'home',where:'back'};
    if(num===8)return {cam:plus?'wide2':'one',face:'home',where:'sim',side:'right'};
    if(num===11)return {cam:pro?'three':'square2',face:'notch',where:'sim',side:'right'};
    if(num<=13)return {cam:pro?'three':num===13?'diagonal2':'square2',face:'notch',where:'sim',side:'left'};
    if(num===18&&!pro)return null;
    return {cam:g[2]==='e'?'one':pro?(num>=17?'bar3':'three'):num>=16?'two':'diagonal2',face:g[2]==='e'||(num===14&&!pro)?'notch':'island',where:'port'};
  }
  function android(make,name){var n=name.toLowerCase(),g;
    if(make==='Samsung'){
      if(/fold/.test(n))return {cam:'column3',fold:'book'};
      if(/flip/.test(n))return {fold:'flip'};
      if((g=/\bs\s?(\d{1,2})/.exec(n))&&+g[1]>=8)return +g[1]<=10?{cam:'row3',face:'hole'}:+g[1]>=20?{cam:/ultra/.test(n)&&+g[1]>=22?'ultra':'column3',face:'hole'}:null;
      return /note\s?\d|\ba\s?\d{2}\b/.test(n)?{cam:'column3',face:'hole'}:null;
    }
    if(make==='Google'&&(g=/(?:pixel|^)\s*(\d{1,2})/.exec(n))){
      if(/fold/.test(n))return {cam:'wide2',fold:'book'};
      return +g[1]>11?null:+g[1]>=9?{cam:/\da/.test(n)?'wide2':'pill',face:'hole'}:+g[1]>=6?{cam:'visor',face:'hole'}:null;
    }
    return make==='Motorola'&&/razr/.test(n)?{fold:'flip'}:null;
  }

  /* ---------- Steps for the chosen device. Each step: [heading, words, picture] ---------- */
  var ON='If it turns on',OFF='If it won\'t turn on';
  function about(where,title,rowsList,hit,tablet,style){return [ON,where,settings('Settings screen with the model highlighted',title,rowsList,hit,tablet,style)]}
  function onBox(extra){return [OFF,(extra||'Check the label on the original box')+', or leave the number blank.',box('Model on the box label')]}
  function help(type,make,name){
    var phone=type==='Phone',tablet=type==='Tablet',look,steps,short;
    if(phone&&make==='Apple'){
      look=iphone(name);
      steps=[about('Open Settings, tap General, then About. Tap Model Number until it starts with the letter A.','About',[['Name','iPhone'],['Model Name','iPhone'],['Model Number','A1234'],['Serial Number','•••••']],2,0,look?look.face:'none')];
      var simStep=function(h,side,style){return [h,'Take out the SIM tray'+(side?' on the '+side+' side':'')+' and look inside the slot with a bright light. It\'s on the side nearest the screen.',sim('Model number inside the SIM slot',side,style)]},
        portStep=function(h){return [h,'Look inside the charging port with a bright light, on the side nearest the screen.',port('Model number inside the charging port')]},
        backStep=function(h){return [h,'It\'s printed in small letters on the back, near the bottom.',back('Model number on the back of the phone')]};
      if(!look)steps.push(simStep('iPhone 8 or newer that won\'t turn on'),portStep('No SIM tray'),backStep('iPhone 7 or older'));
      else if(look.where==='back'){steps.push(backStep(OFF));short='for small print near the bottom of the back'}
      else if(look.where==='sim'){steps.push(simStep(OFF,look.side,look.face));short='inside the SIM slot on the '+look.side+' side'}
      else{steps.push(portStep(OFF));short='inside the charging port';if(!look.fold&&look.cam!=='bar1')steps.push(simStep('Has a SIM tray? (bought outside the US)','left',look.face))}
    }else if(phone){
      look=android(make,name);
      var way={Samsung:'Open Settings, scroll to the bottom, then tap About phone.',Google:'Open Settings, tap About phone, then scroll to Model.',Motorola:'Open Settings, tap About phone, then Device details or Model & hardware.'}[make]||'Open Settings and look for About phone or About device.';
      steps=[about(way,'About phone',make==='Samsung'?[['Phone number','•••••'],['Model name','Galaxy'],['Model number','SM-S000'],['Serial number','•••••']]:[['Device name','My phone'],['Phone number','•••••'],['Model','ABC-123'],['Serial number','•••••']],2,0,'hole'),onBox()];
      short='on the original box label';
    }else if(tablet&&make==='Apple'){
      steps=[about('Open Settings, tap General, then About. Tap Model Number until it starts with the letter A.','About',[['Name','iPad'],['Model Name','iPad'],['Model Number','A1234'],['Serial Number','•••••']],2,1),
        [OFF,'Look for small print near the bottom of the back.',back('Model number on the back of the iPad',1)],['Nothing on the back?','Look inside the charging port with a bright light, on the side nearest the screen.',port('Model number inside the charging port')]];
      short='on the back, or inside the charging port';
    }else if(tablet&&make!=='Microsoft'){
      steps=[about({Amazon:'Open Settings, tap Device Options, then look for Device Model or About Fire Tablet.',Samsung:'Open Settings, scroll to the bottom, then tap About tablet.',Google:'Open Settings, tap About tablet, then Model.'}[make]||'Open Settings and look for About tablet or About device.',make==='Amazon'?'Device Options':'About tablet',[['Device name','My tablet'],['Storage','•••••'],[make==='Amazon'?'Device Model':'Model','ABC-123'],['Serial number','•••••']],2,1),
        onBox(make==='Amazon'?'Check your devices list at amazon.com/mydevices, or the original box':'')];
      short=make==='Amazon'?'at amazon.com/mydevices, or on the box':'on the original box label';
    }else if(make==='Apple'){
      steps=[[ON,'Click the Apple menu in the top left corner, then About This Mac. The model name is at the top.',win('About This Mac window with the model name highlighted','About This Mac',[[type==='Laptop'?'MacBook Air':'iMac',type==='Laptop'?'13-inch':'24-inch'],['Chip','•••••'],['Memory','•••••'],['Serial number','•••••']],0,1)],
        ['If it won\'t start','Find the serial number in small print underneath and enter it at checkcoverage.apple.com to see your model.',under('Small print underneath the Mac','Serial •••••')]];
      short='use the serial number printed underneath';
    }else if(type==='Something else'){
      steps=[['Check the label','Look for a sticker on the back or bottom, or on the original box. If you can\'t find one, leave this blank and tell us what you have.',box('Model on the box label')]];
    }else{
      var surface=make==='Microsoft';
      steps=[[ON,(make==='HP'&&type==='Laptop'?'Press Fn and Esc together, or click':'Click')+' Start, type System Information and open it. Look for System Model.',win('System Information window with System Model highlighted','System Information',[['System Name','•••••'],['Manufacturer','•••••'],['System Model','ABC-123'],['System Type','•••••']],2)],
        surface?[OFF,'On another device, sign in at account.microsoft.com/devices and pick your Surface.',win('Microsoft account devices list with the Surface highlighted','Your devices',[['Surface','Model'],['Info & support','•••••'],['Serial number','•••••']],0)]:
        type==='Laptop'?[OFF,'Turn it over and look for a sticker that says Model.',under('Model sticker on the bottom of a laptop','Model: ABC-123')]:[OFF,'Look for a sticker on the back that says Model.',tower('Model sticker on the back of a desktop')]];
      if(make==='Custom built')steps=[['Built from parts?','There\'s no model number to find. Leave this blank and tell us any parts you know.',tower('A custom built desktop').replace(/<text[\s\S]*?<\/text>/,'')]];
      else short=surface?'at account.microsoft.com/devices':type==='Laptop'?'on the sticker underneath':'on the sticker on the back';
    }
    return {steps:steps,look:look,short:short,on:make==='Custom built'||type==='Something else'?'':type==='Phone'||tablet&&make!=='Microsoft'?'in Settings':make==='Apple'?'in About This Mac':'in System Information'};
  }

  function init(){
    var $=function(id){return document.getElementById(id)},type=$('custDeviceType'),make=$('custMake'),makeBox=$('custMakeBox'),btn=$('modelHelpBtn'),model=$('custModel'),num=$('custModelNumber'),pick=$('custModelPick'),pickBox=$('custModelPickBox'),typeBox=$('custModelBox'),card=$('modelCard');
    if(!type||!make||!btn||!model||!pick||!num)return;
    /* Lives on <body>: a blurred glass card would otherwise trap its position. */
    var shade=document.createElement('div');shade.className='ajd-mh-shade';shade.hidden=true;
    var pop=document.createElement('div');pop.className='ajd-mh';pop.id='modelHelp';pop.hidden=true;pop.tabIndex=-1;
    pop.setAttribute('role','dialog');pop.setAttribute('aria-labelledby','modelHelpTitle');
    document.body.appendChild(shade);document.body.appendChild(pop);
    var pinned=false,timer=0;
    var small=function(){return innerWidth<=760};

    var needsMake=function(){return !!(MAKES[type.value]||[]).length};
    var known=function(){return !!type.value&&(!needsMake()||!!make.value)};
    /* textContent keeps whatever the customer typed from being read as HTML */
    function title(){return [make.value==='Other'||!needsMake()?'':make.value,model.value.trim()].filter(Boolean).join(' ')||type.value}
    function fill(){
      var h=known()&&help(type.value,make.value,model.value),nm=h&&h.look?'your '+(make.value==='Apple'?'iPhone':'phone'):'';
      pop.innerHTML='<div class="ajd-mh-head"><strong id="modelHelpTitle">'+(h?'Find your model number':'Choose your device first')+'</strong><button type="button" class="ajd-mh-x" aria-label="Close">✕</button></div>'+
        (h?'<p class="ajd-mh-dev"></p><div class="ajd-mh-steps">'+(h.look?'<figure>'+portrait(nm,h.look)+'<figcaption>Yours should look something like this.</figcaption></figure>':'')+h.steps.map(function(s){return '<figure>'+s[2]+'<figcaption><b>'+s[0]+'</b>'+s[1]+'</figcaption></figure>'}).join('')+'</div><p class="ajd-mh-foot">Can\'t find it? Leave it blank. We\'ll work it out with you.</p>'
          :'<p class="ajd-mh-foot">Pick your device and make, and we\'ll show you where to look.</p>');
      if(h)pop.querySelector('.ajd-mh-dev').textContent=title();
      pop.querySelector('.ajd-mh-x').onclick=function(){close(true)};
    }
    /* Small card under the fields: the customer's phone and where its number is. */
    function preview(){
      var h=known()&&model.value.trim().length>1&&help(type.value,make.value,model.value);
      card.hidden=!(h&&h.short);if(card.hidden)return;
      card.innerHTML=(h.look?portrait('your phone',h.look):h.steps[h.steps.length>1?1:0][2])+'<span><b></b><span>If it turns on, it\'s '+h.on+'. If not, '+(/^use/.test(h.short)?h.short:'look '+h.short)+'.</span><em>Show me where</em></span>';
      card.querySelector('b').textContent=title();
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
    card.addEventListener('click',function(){close(false);open(true)});
    btn.addEventListener('pointerenter',mouse(function(){open(false)}));
    btn.addEventListener('pointerleave',mouse(later));
    pop.addEventListener('pointerenter',mouse(function(){clearTimeout(timer)}));
    pop.addEventListener('pointerleave',mouse(later));
    shade.addEventListener('click',function(){close(true)});
    document.addEventListener('pointerdown',function(e){if(!pop.hidden&&!pop.contains(e.target)&&!btn.contains(e.target)&&!card.contains(e.target)&&e.target!==shade)close(false)});
    document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!pop.hidden)close(true)});
    window.addEventListener('scroll',function(){if(!pop.hidden)place()},{passive:true});
    /* Phones resize when the address bar slides away, so stay open and re-place. */
    window.addEventListener('resize',function(){if(!pop.hidden){shade.hidden=!(pinned&&small());place()}});

    var OTHER='__other';
    function options(){make.innerHTML='<option value="">Choose the make</option>'+(MAKES[type.value]||[]).map(function(m){return '<option>'+m+'</option>'}).join('')}
    function hints(){
      var key=type.value+'/'+make.value,off=!!type.value&&!needsMake();
      makeBox.hidden=off;make.required=!off;make.disabled=!type.value;
      /* Makes with a list get a dropdown; the text box shows only when it is needed. */
      var found=MODELS[key]||[],lists=found.length>0||!known()&&!off;
      if(pick.dataset.key!==key){
        pick.dataset.key=key;pick.innerHTML='<option value="">'+(found.length?'Choose your model':'Choose the make first')+'</option>'+(found.length?'<option value="'+OTHER+'">My model isn\'t listed</option>':'')+found.map(function(n){return '<option>'+n+'</option>'}).join('');
      }
      pick.disabled=!found.length;pick.required=lists;pickBox.hidden=!lists;
      var typing=!lists||pick.value===OTHER;
      typeBox.hidden=!typing;model.required=typing;
      model.placeholder=(off?'What is it?':'Type the model name');
      num.placeholder=make.value==='Apple'&&/Phone|Tablet/.test(type.value)?'e.g. A1234':'Leave blank if unsure';
      preview();
    }
    type.addEventListener('change',function(){options();model.value='';hints()});
    make.addEventListener('change',function(){model.value='';hints()});
    pick.addEventListener('change',function(){
      var other=pick.value===OTHER;model.value=other?'':pick.value;hints();if(other)model.focus();
    });
    model.addEventListener('input',preview);
    type.form.addEventListener('reset',function(){setTimeout(function(){options();hints()},0)});
    options();
    hints();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
