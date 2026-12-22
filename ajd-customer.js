/* AJD customer pages: shared Apple-style glass nav and device light/dark.
   Load in <head> without defer. The nav is built once the body exists. */
(function(){
  'use strict';
  var root=document.documentElement;
  var mq=window.matchMedia?matchMedia('(prefers-color-scheme: dark)'):null;
  function theme(){var d=mq?mq.matches:true;root.classList.toggle('dark',d);root.classList.remove('ultra-dark');root.style.colorScheme=d?'dark':'light'}
  theme();if(mq&&mq.addEventListener)mq.addEventListener('change',theme);
  root.classList.add('ajd-cx');

  function build(){
    if(document.querySelector('.ajd-cx-nav'))return;
    var here=location.pathname.replace(/\.html$/,'').replace(/\/$/,'')||'/';
    var links=[['/shop','Shop'],['/request','Request a repair'],['/track','Track a repair']];
    var nav=document.createElement('nav');nav.className='ajd-cx-nav no-print';nav.setAttribute('aria-label','Main');
    nav.innerHTML='<div class="ajd-cx-wrap"><a class="ajd-cx-brand" href="/store"><img src="/ajd-logo.svg?v=20261024-logo2" alt="" width="26" height="26"><span>AJD\'s Wireless Repairs</span></a>'+
      '<ul>'+links.map(function(l){return '<li><a href="'+l[0]+'"'+(here===l[0]?' aria-current="page"':'')+'>'+l[1]+'</a></li>'}).join('')+'</ul>'+
      '<div class="ajd-cx-right"><span class="ajd-cx-slot"></span><a class="ajd-cx-call" href="tel:7867341852" data-shop-tel>Call us</a></div></div>'+
      '<div class="ajd-cx-tabs">'+links.map(function(l){return '<a href="'+l[0]+'"'+(here===l[0]?' aria-current="page"':'')+'>'+l[1].replace(' a repair','')+'</a>'}).join('')+'</div>';
    var slot=nav.querySelector('.ajd-cx-slot');
    ['#cartHeaderButton','#installStoreButton','.ajd-track-export-buttons'].forEach(function(s){var el=document.querySelector(s);if(el)slot.appendChild(el)});
    document.body.insertBefore(nav,document.body.firstChild);
  }
  if(document.body)build();else document.addEventListener('DOMContentLoaded',build);
})();
