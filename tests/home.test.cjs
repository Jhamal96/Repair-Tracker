const assert=require('node:assert/strict');
const {test}=require('node:test');
const {ago,orderSummary,waiting}=require('../ajd-home.js');

test('request ages read naturally',()=>{
 const now=Date.parse('2026-12-24T12:00:00Z'),before=m=>new Date(now-m*60000).toISOString();
 assert.equal(ago(before(0),now),'Just now');assert.equal(ago(before(59),now),'59 min ago');
 assert.equal(ago(before(60),now),'1 hr ago');assert.equal(ago(before(1440),now),'1 day ago');
 assert.equal(ago(before(2*1440),now),'2 days ago');assert.match(ago(before(30*1440),now),/^Nov 2\d$/);
 assert.equal(ago(before(-5),now),'Just now');assert.equal(ago(undefined,now),'');
});

test('orders are summed from their cart, or from the single item on older ones',()=>{
 assert.equal(orderSummary({item_title:'Case',item_price:'12.50',quantity:2,cart_lines:[]}),'Case ×2 · $25.00');
 assert.equal(orderSummary({item_title:'Cart',item_price:0,cart_lines:[{item_title:'Case',item_price:10,quantity:1},{item_title:'Cable',item_price:5,quantity:3}]}),'Case and 1 more · $25.00');
});

test('only undecided requests wait, newest first, with tickets among the repairs',()=>{
 const result=waiting({
  online:[{id:1,customer_name:'Old',make_model:'iPad',issue:'Glass',status:'pending',created_at:'2026-12-20T00:00:00Z'},{id:2,status:'approved',created_at:'2026-12-24T00:00:00Z'}],
  tickets:[{id:'t',customerName:'New',itemTitle:'Pixel 8',notes:'',status:'pending',created_at:'2026-12-23T00:00:00Z'}],
  orders:[{id:'o',customer_name:'Buyer',item_title:'Case',item_price:9,status:'awaiting_restock'}]
 });
 assert.deepEqual(result.repairs.map(r=>[r.id,r.text]),[['t','Pixel 8'],['1','iPad · Glass']]);
 assert.deepEqual(result.purchases,[]);
});
