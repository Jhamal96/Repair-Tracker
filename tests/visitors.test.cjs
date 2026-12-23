const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const {test}=require('node:test');
const {sourceName,mergeSources,scaleTop,change}=require('../ajd-visitors.js');
const counter=readFileSync(join(__dirname,'../ajd-visit-counter.js'),'utf8');

function open({url='https://repair.ajdapp.org/store',referrer='',stored={},ua='Mozilla/5.0 (iPhone) Mobile',visible=true}={}){
 const sent=[],saved={...stored},listeners={};
 const document={referrer,visibilityState:visible?'visible':'hidden',addEventListener:(k,f)=>{listeners[k]=f},removeEventListener:k=>{delete listeners[k]}};
 runInNewContext(counter,{URL,document,location:new URL(url),navigator:{userAgent:ua,maxTouchPoints:0},
  crypto:{randomUUID:()=>'11111111-1111-4111-8111-111111111111'},
  localStorage:{getItem:k=>saved[k]??null,setItem:(k,v)=>{saved[k]=v}},
  fetch:(_,options)=>{sent.push(JSON.parse(options.body));return Promise.resolve()}});
 return {sent,saved,document,listeners};
}

test('a customer page open is counted with a reused anonymous id',()=>{
 const first=open({url:'https://repair.ajdapp.org/shop.html?product=5',referrer:'https://www.google.com/search?q=private'});
 assert.deepEqual(first.sent,[{p_visitor:'11111111-1111-4111-8111-111111111111',p_page:'shop',p_source:'google.com',p_device:'phone'}]);
 const id='22222222-2222-4222-8222-222222222222';
 const next=open({url:'https://repair.ajdapp.org/request',referrer:'https://repair.ajdapp.org/store',stored:{ajd_visitor_id:id}});
 assert.equal(next.sent[0].p_visitor,id);assert.equal(next.sent[0].p_source,'internal');
});

test('previews, admin pages, admins and shop devices are not counted',()=>{
 for(const options of [
  {url:'https://some-branch-repair.example.workers.dev/store'},{url:'https://repair.ajdapp.org/'},{url:'https://repair.ajdapp.org/settings'},
  {stored:{'sb-vxpufrahrnwmtgltjstd-auth-token':'x'}},{stored:{ajd_shop_device:'1'}},{url:'https://repair.ajdapp.org/store?product=5'}
 ])assert.equal(open(options).sent.length,0);
});

test('a background page counts once, when it is first seen',()=>{
 const page=open({visible:false});assert.equal(page.sent.length,0);
 page.document.visibilityState='visible';page.listeners.visibilitychange();
 assert.equal(page.sent.length,1);assert.equal(page.listeners.visibilitychange,undefined);
});

test('sources read as plain names and combine',()=>{
 assert.equal(sourceName('google.com.mx'),'Google');assert.equal(sourceName('notfacebook.com'),'notfacebook.com');
 assert.deepEqual(mergeSources([{name:'l.facebook.com',visitors:2,opens:3},{name:'google.com',visitors:3,opens:3},{name:'m.facebook.com',visitors:2,opens:2}]),
  [{name:'Facebook',visitors:4,opens:5},{name:'Google',visitors:3,opens:3}]);
});

test('chart scale covers the data and comparisons wait for enough history',()=>{
 for(const max of [0,1,5,9,11,37,99,101,850])assert.ok(scaleTop(max)>=max&&Number.isInteger(scaleTop(max)/2));
 assert.equal(change(5,0,false,7),'');assert.equal(change(5,8,true,7),'3 fewer than the 7 days before');
});
