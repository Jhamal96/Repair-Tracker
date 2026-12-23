/* AJD customer pages: counts one anonymous page open for the admin Visitors section.
   Sends a random browser id, the page, where the visitor came from and the device type. Nothing personal. */
(function(){
  'use strict';
  try{
    // Branch previews share the live database, so only the real site counts.
    if(location.hostname!=='repair.ajdapp.org'||navigator.webdriver)return;
    // Signed-in admins and shop devices are not customers.
    if(localStorage.getItem('ajd_shop_device')==='1'||localStorage.getItem('sb-vxpufrahrnwmtgltjstd-auth-token'))return;
    var page=location.pathname.replace(/\.html$/,'').replace(/^\/|\/$/g,'');
    if(['store','shop','request','track'].indexOf(page)<0)return;
    // store.html is about to redirect old product links to /shop, which counts itself.
    if(page==='store'&&(/[?&]product=/.test(location.search)||location.hash))return;

    var visitor=localStorage.getItem('ajd_visitor_id');
    if(!/^[0-9a-f-]{36}$/.test(visitor||'')){visitor=crypto.randomUUID();localStorage.setItem('ajd_visitor_id',visitor)}

    var source='direct';
    try{
      if(document.referrer){
        var host=new URL(document.referrer).hostname.toLowerCase().replace(/^www\./,'');
        source=host===location.hostname?'internal':/^[a-z0-9.-]{1,80}$/.test(host)?host:'direct';
      }
    }catch(e){}
    var ua=navigator.userAgent;
    var device=/iPad|Tablet/i.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1)||(/Android/i.test(ua)&&!/Mobile/i.test(ua))?'tablet':/Mobi|iPhone|Android/i.test(ua)?'phone':'computer';

    var send=function(){
      fetch('https://vxpufrahrnwmtgltjstd.supabase.co/rest/v1/rpc/ajd_record_visit',{
        method:'POST',keepalive:true,
        headers:{'Content-Type':'application/json',apikey:'sb_publishable_tRjMtsoo9aT-6n7dzj9p-w_HsUqJ520'},
        body:JSON.stringify({p_visitor:visitor,p_page:page,p_source:source,p_device:device})
      }).catch(function(){});
    };
    // A page preloaded in the background is not an open until someone sees it.
    if(document.visibilityState==='visible')send();
    else document.addEventListener('visibilitychange',function seen(){
      if(document.visibilityState!=='visible')return;
      document.removeEventListener('visibilitychange',seen);send();
    });
  }catch(e){/* Counting must never get in a customer's way. */}
})();
