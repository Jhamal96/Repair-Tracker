const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const {test}=require('node:test');
const receipt=require('../ajd-order-receipt.js');
const order={id:'1a2b3c4d-0000-4000-8000-000000000000',customer_name:"Sam <b>O'Neil</b>",customer_phone:'555-010-0142'};
const details=(payment,extra={})=>({lines:[{title:'iPhone 13 OLED screen with adhesive kit and tools',price:89.99,quantity:1},{title:'USB-C charger',price:15,quantity:2}],discountType:'percent',discount:10,payment,...extra});
function tools(navigator={}){
 const saved=[],window={AJDNativePrint:{savePdf:(b,n)=>saved.push(n)}};
 runInNewContext(readFileSync(join(__dirname,'../ajd-pdf-tools.js'),'utf8'),{window,navigator,File,btoa,Intl,Uint8Array,console});
 return {pdf:window.AJDPdfTools,saved};
}

test('totals work in whole cents and a payment never exceeds the total',()=>{
 assert.deepEqual(receipt.totals(details({amount:50})),{subtotal:11999,discount:1200,total:10799,paid:5000,balance:5799});
 assert.equal(receipt.totals(details({amount:900})).balance,0);
});
test('no receipt without a recorded payment',()=>{
 assert.throws(()=>receipt.model(order,details()),/Record a payment/);
});
test('a receipt states partial and full payment, and escapes customer text',()=>{
 const part=receipt.model(order,details({amount:50,method:'Cash',date:'2026-12-23'}));
 assert.equal(part.state,'PARTIAL PAYMENT');assert.equal(part.number,'1A2B3C4D');assert.equal(part.date,'Dec 23, 2026');
 assert.ok(!receipt.html(part).includes('<b>O'));assert.match(receipt.html(part),/Paid \(Cash\)/);
 assert.equal(receipt.model(order,details({amount:107.99})).state,'PAID IN FULL');
});
test('the PDF is one 80 mm page with amounts lined up on the right',()=>{
 const rows=receipt.rows(receipt.model(order,details({amount:50,method:'Card',date:'2026-12-23'})));
 for(const row of rows)if(row.type==='line')assert.ok(row.text.length<=37,row.text);
 assert.ok(rows.some(row=>row.text?.length===37&&row.text.startsWith('Balance due')&&row.text.endsWith('$57.99')));
 const pdf=Buffer.from(tools().pdf.pdfBytes(rows)).toString('latin1');
 assert.match(pdf,/MediaBox \[0 0 226.77/);assert.match(pdf,/PARTIAL PAYMENT/);
});
test('saved prices stay, sold out items leave and new ones join',()=>{
 const lines=receipt.currentLines([{title:'A',price:5,quantity:1},{title:'B',price:9,quantity:1}],[{item_title:'B',item_price:20,quantity:1},{item_title:'C',item_price:3,quantity:2}]);
 assert.deepEqual(lines,[{title:'B',price:9,quantity:1},{title:'C',price:3,quantity:2}]);
});
test('sharing attaches the PDF, respects cancel, and saves where files cannot be shared',async()=>{
 const sent=[],file={bytes:new Uint8Array([1]),name:'AJD Receipt.pdf'};
 const ok=tools({canShare:()=>true,share:async d=>sent.push(d.files[0])});
 assert.equal((await ok.pdf.share(file)).kind,'shared');assert.equal(sent[0].name,'AJD_Receipt.pdf');assert.equal(sent[0].type,'application/pdf');
 const cancel=tools({canShare:()=>true,share:async()=>{throw Object.assign(Error(),{name:'AbortError'})}});
 assert.equal((await cancel.pdf.share(file)).kind,'cancelled');assert.equal(cancel.saved.length,0);
 const old=tools();await old.pdf.share(file);assert.deepEqual(old.saved,['AJD_Receipt.pdf']);
});
