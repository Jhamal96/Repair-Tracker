const assert=require('node:assert/strict');
const {test}=require('node:test');
const {reopenStep,ticketFor,costs}=require('../ajd-repair-view.js');
const {summary}=require('../ajd-order-availability.js');

test('a reopened repair returns to the step it left',()=>{
 for(const step of ['pending','in-progress','completed'])for(const status of ['declined','picked_up'])assert.equal(reopenStep({status,reopen_status:step}),step);
 assert.equal(reopenStep({status:'declined'}),'pending');
 assert.equal(reopenStep({status:'picked_up',reopen_status:null}),'completed');
 assert.equal(reopenStep({status:'declined',reopen_status:'declined'}),'pending');
});
test('a request finds the ticket it created, not another repair for the same customer',()=>{
 const request={customer_name:'Dana Cole',customer_phone:'3055550147',make_model:'Pixel 8',issue:'Cracked screen'};
 const ticket={...request,id:'AJ1',customer_name:'dana cole '};
 assert.equal(ticketFor(request,[{...ticket,id:'AJ0',issue:'Battery'},ticket]).id,'AJ1');
 assert.equal(ticketFor(request,[{...ticket,customer_phone:''}]),undefined);
});
test('the cost lines add up to the total, including rounding',()=>{
 const {rows,summary:end}=costs({parts:[{name:'Screen',cost:64.6},{name:'',cost:0}],labor_cost:80,discount:10,amount:135,deposit_amount:40},{paid:40,balance:95});
 assert.deepEqual(rows,[['Screen',6460],['Labor',8000],['Discount',-1000],['Rounded up',40]]);
 assert.equal(rows.reduce((sum,row)=>sum+row[1],0),13500);
 assert.deepEqual(end,[['Total',13500],['Required deposit',4000],['Paid',4000],['Balance due',9500]]);
 assert.deepEqual(costs({parts:[],amount:0},{paid:0,balance:0}).rows,[]);
});
test('a reopened order keeps the availability answers it was given',()=>{
 const product={status:'available',stock_quantity:5,reserved_quantity:0};
 const order={status:'pending',cart_lines:[{item_id:'a',item_price:1,quantity:1,available:false},{item_id:'b',item_price:1,quantity:1,available:null}]};
 assert.deepEqual(summary(order,()=>product).rows.map(r=>r.available),[false,true]);
});
