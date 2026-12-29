const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const {test}=require('node:test');
const {phoneNumber,smsLink,compose}=require('../ajd-share-text.js');
const repair={kind:'invoice',number:'AJD-1042',customer:'Dana Cole',what:'Pixel 8',total:135,paid:0,balance:135,trackable:true,shopPhone:'786-970-7779'};

test('phone numbers are made dialable, and anything else is refused',()=>{
 for(const raw of ['3055550147','(305) 555-0147','1-305-555-0147','+1 305.555.0147','305-555-0147 x12'])assert.equal(phoneNumber(raw),'+13055550147');
 assert.equal(phoneNumber('+44 20 7946 0958'),'+442079460958');
 assert.equal(phoneNumber('  '),'');
 for(const raw of ['555-0147','call Dana','3055550147&body=hi'])assert.equal(phoneNumber(raw),null);
});
test('the message survives the link to the messaging app',()=>{
 const body="Dana & co: 100% paid?\n\nIt's #1 + more";
 const link=smsLink('+13055550147',body);
 assert.ok(link.startsWith('sms:+13055550147?&body='));
 assert.equal(new URLSearchParams(link.split('?')[1]).get('body'),body);
});
test('an invoice text asks for the balance, a receipt text confirms the payment',()=>{
 assert.equal(compose(repair),"Hi Dana, this is AJD's Wireless Repairs. The total due for your Pixel 8 repair (invoice AJD-1042) is $135.00.\n\nTrack your repair: https://repair.ajdapp.org/track\n\nQuestions? Call 786-970-7779.");
 assert.match(compose({...repair,paid:40,balance:95}),/is \$135\.00\. We received \$40\.00, so the balance due is \$95\.00\./);
 assert.match(compose({...repair,kind:'receipt',paid:40,balance:95}),/We received \$40\.00 for .* Your remaining balance is \$95\.00\./);
 assert.match(compose({...repair,kind:'receipt',paid:135,balance:0}),/We received \$135\.00 .* It is paid in full\./);
});
test('drafts, orders and declined repairs are worded for what they are',()=>{
 const draft=compose({...repair,number:'',customer:'Customer'});
 assert.match(draft,/^Hi, this is/);assert.doesNotMatch(draft,/invoice|track/i);
 const order=compose({kind:'receipt',number:'1A2B3C4D',customer:'Sam',total:50,paid:50,balance:0});
 assert.match(order,/for your order \(order 1A2B3C4D\)/);assert.doesNotMatch(order,/repair:/i);
 const declined=compose({...repair,declined:true});
 assert.match(declined,/Your Pixel 8 repair \(invoice AJD-1042\) was declined\. The quote was \$135\.00\./);assert.doesNotMatch(declined,/due|track/i);
});
test('sharing the PDF carries the message, and the Android app gets the customer too',async()=>{
 const load=(window,navigator)=>{runInNewContext(readFileSync(join(__dirname,'../ajd-pdf-tools.js'),'utf8'),{window,navigator,File,btoa,Intl,Uint8Array,console});return window.AJDPdfTools};
 const file={bytes:new Uint8Array([37,80,68,70]),name:'AJD-Receipt-1.pdf'},sent=[];
 await load({},{canShare:()=>true,share:async data=>sent.push(data)}).share(file,'Hello');
 assert.equal(sent[0].text,'Hello');assert.equal(sent[0].files[0].name,'AJD-Receipt-1.pdf');
 await load({},{canShare:data=>!data.text,share:async data=>sent.push(data)}).share(file,'Hello');
 assert.equal(sent[1].text,undefined);
 const native=[];
 const result=await load({AJDNativePrint:{sharePdf:(...args)=>native.push(args)}},{}).share(file,'Hello','+13055550147');
 assert.deepEqual(native,[['JVBERg==','AJD-Receipt-1.pdf','Hello','+13055550147']]);assert.equal(result.kind,'shared');
});
