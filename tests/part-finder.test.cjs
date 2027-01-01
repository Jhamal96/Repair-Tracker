const assert=require('node:assert/strict');
const {test}=require('node:test');
const {asLink,search,charge}=require('../ajd-part-finder.js');
test('pasted addresses are links and item names are searches',()=>{
 assert.equal(asLink(' https://a.com/p/1 '),'https://a.com/p/1');assert.equal(asLink('a-b.com/p/1'),'https://a-b.com/p/1');
 for(const text of ['iPhone 15 Pro','A2.5','javascript:alert(1)','screen/battery','',null])assert.equal(asLink(text),'',String(text));
});
test('saved items match every word in any order',()=>{
 const items=[{item_name:'iPhone 15 Pro OLED Screen'},{item_name:'Screen for iPhone 14',sku:'S14'},{item_name:'Cable'}];
 assert.deepEqual(search(items,'screen iphone').shown.length,2);assert.equal(search(items,'s14').shown.length,1);
 assert.deepEqual(search(items,' '),{shown:[],more:0});assert.equal(search(items,'i',1).more,1);
});
test('the charge is the saved price, or the cost plus markup',()=>{
 assert.equal(charge(86.25,0,40),120.75);assert.equal(charge(50,80,40),80);assert.equal(charge(null,0,40),0);
});
