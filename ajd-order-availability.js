/* Availability of each product in a store order: what the shop picked, else what was saved, else what the listing says. */
(function(root,factory){
const api=factory();
if(typeof module==='object'&&module.exports)module.exports=api;else root.AJDOrderAvailability=api;
})(typeof self!=='undefined'?self:this,function(){
'use strict';
function lines(order){
 return order.cart_lines?.length?order.cart_lines
  :[{item_id:order.item_id,item_title:order.item_title,item_price:order.item_price,quantity:order.quantity||1,available:order.item_available}];
}
function lineState(order,line,product,picked){
 const quantity=Number(line.quantity)||1;
 if(!line.item_id)return {available:false,deleted:true,confirm:false,hint:'No longer in the catalog'};
 // An order waiting for restock follows the live listing, so it shows when the item is back.
 // A reopened order is pending again and keeps the answers it was given.
 const decided=['pending','approved','declined'].includes(order.status)&&typeof line.available==='boolean';
 // Units this order already holds are free for this order.
 const held=order.status==='approved'&&line.available!==false?quantity:0;
 const free=product?Math.max(0,Number(product.stock_quantity)-Number(product.reserved_quantity||0)+held):null;
 const listed=!product||((product.status==='available'||held>0)&&free>=quantity);
 const available=picked??(decided?line.available:listed);
 const confirm=available&&!listed;
 let hint='';
 if(product){
  if(listed)hint=available?free+' in stock':'Shop still shows '+free+' in stock';
  else if(product.status==='hidden')hint='Hidden in the shop';
  else if(free>=quantity)hint='Sold out in the shop';
  else hint='Shop shows '+free+' left, '+quantity+' requested';
 }
 return {available,deleted:false,confirm,hint};
}
function summary(order,productById,picks={}){
 const rows=lines(order).map(line=>({line,...lineState(order,line,productById(line.item_id),picks[line.item_id])}));
 const ready=rows.filter(row=>row.available);
 const cents=list=>list.reduce((sum,{line})=>sum+Math.round(Number(line.item_price||0)*100)*(Number(line.quantity)||1),0);
 return {rows,anyAvailable:ready.length>0,someSoldOut:ready.length<rows.length,total:cents(ready)/100,
  soldOut:rows.filter(row=>!row.available&&row.line.item_id).map(row=>row.line.item_id),
  inStock:rows.filter(row=>row.confirm).map(row=>row.line.item_id)};
}
return {lines,lineState,summary};
});
