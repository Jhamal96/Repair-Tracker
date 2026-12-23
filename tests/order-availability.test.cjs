const assert=require('node:assert/strict');
const {test}=require('node:test');
const {summary}=require('../ajd-order-availability.js');
const products={
 screen:{id:'screen',status:'available',stock_quantity:3,reserved_quantity:1},
 battery:{id:'battery',status:'out_of_stock',stock_quantity:0,reserved_quantity:0}
};
const find=id=>products[id];
const cart=(status,marks=[])=>({status,cart_lines:[
 {item_id:'screen',item_title:'Screen',item_price:'89.99',quantity:2,available:marks[0]??null},
 {item_id:'battery',item_title:'Battery',item_price:'35.00',quantity:1,available:marks[1]??null}]});

test('a new order starts from what the shop listing says',()=>{
 const s=summary(cart('pending'),find);
 assert.deepEqual(s.rows.map(r=>r.available),[true,false]);
 assert.deepEqual(s.soldOut,['battery']);assert.deepEqual(s.inStock,[]);assert.equal(s.total,179.98);
});
test('the shop can overrule an outdated listing both ways',()=>{
 const s=summary(cart('pending'),find,{screen:false,battery:true});
 assert.deepEqual(s.soldOut,['screen']);assert.deepEqual(s.inStock,['battery']);assert.equal(s.total,35);
 assert.match(s.rows[1].hint,/0 left, 1 requested/);
});
test('an approved order counts the units it already holds',()=>{
 const order={status:'approved',item_id:'x',item_title:'Case',item_price:10,quantity:2,item_available:true};
 const s=summary(order,()=>({status:'out_of_stock',stock_quantity:2,reserved_quantity:2}));
 assert.equal(s.rows[0].available,true);assert.deepEqual(s.inStock,[]);
});
test('saved answers stay after a decision, but awaiting restock follows the listing',()=>{
 assert.deepEqual(summary(cart('approved',[false,true]),find).rows.map(r=>r.available),[false,true]);
 assert.deepEqual(summary(cart('awaiting_restock',[false,false]),find).rows.map(r=>r.available),[true,false]);
});
test('a deleted product is never available and nothing available blocks approval',()=>{
 const s=summary({status:'pending',item_id:null,item_title:'Old',item_price:5,quantity:1},find,{});
 assert.equal(s.anyAvailable,false);assert.deepEqual(s.soldOut,[]);assert.equal(s.rows[0].deleted,true);
});
