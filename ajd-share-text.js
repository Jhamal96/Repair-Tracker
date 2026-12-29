/* Share prompt for invoices and receipts: a ready-to-send text message, with the PDF as the other option. */
(function(root,factory){
const api=factory(root);
if(typeof module==='object'&&module.exports)module.exports=api;else root.AJDShareText=api;
})(typeof self!=='undefined'?self:this,function(root){
'use strict';
const TRACK='https://repair.ajdapp.org/track';
const usd=value=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(Number(value)||0);
const clean=value=>String(value??'').replace(/\s+/g,' ').trim();
// Digits for the messaging app. Returns '' when nothing was entered and null when it is not a phone number.
function phoneNumber(raw){
 const text=clean(raw).replace(/\s*(?:x|ext\.?)\s*\d+$/i,''),digits=text.replace(/\D/g,'');
 if(!text)return '';
 if(/[^\d\s()+.\-]/.test(text))return null;
 if(text.startsWith('+'))return digits.length>=8&&digits.length<=15?'+'+digits:null;
 if(digits.length===10)return '+1'+digits;
 return digits.length===11&&digits[0]==='1'?'+'+digits:null;
}
// The one form that both iPhone and Android read the message from.
const smsLink=(phone,body)=>'sms:'+phone+'?&body='+encodeURIComponent(body);
// Amounts are in dollars. what is the repaired device; orders leave it empty.
function compose({kind,number,customer,what,total,paid,balance,declined,trackable,shopPhone}){
 const name=clean(customer).split(' ')[0],device=clean(what),order=!device;
 const hello='Hi'+(name&&!/^customer$/i.test(name)?' '+name:'')+", this is AJD's Wireless Repairs.";
 const ref=number?(order?' (order '+number+')':' (invoice '+number+')'):'';
 const job=order?'your order'+ref:'your '+device+' repair'+ref;
 const lines=[];
 if(declined)lines.push('Y'+job.slice(1)+' was declined. The quote was '+usd(total)+'.'+(paid>0?' We have '+usd(paid)+' recorded as received.':''));
 else if(kind==='receipt')lines.push('We received '+usd(paid)+' for '+job+'. '+(balance>0?'Your remaining balance is '+usd(balance)+'.':'It is paid in full.'));
 else if(paid>0)lines.push('The total for '+job+' is '+usd(total)+'. '+(balance>0?'We received '+usd(paid)+', so the balance due is '+usd(balance)+'.':'It is paid in full.'));
 else lines.push(total>0?'The total due for '+job+' is '+usd(total)+'.':'There is no payment due for '+job+'.');
 if(trackable&&number&&!declined)lines.push('Track your repair: '+TRACK);
 lines.push(clean(shopPhone)?'Questions? Call '+clean(shopPhone)+'.':'Thank you!');
 return hello+' '+lines.join('\n\n');
}

let dialog=null,active=null;
const part=name=>dialog.querySelector('[data-st="'+name+'"]');
const status=message=>{part('status').textContent=message};
function build(){
 dialog=document.createElement('dialog');dialog.id='shareTextDialog';dialog.className='no-print';dialog.setAttribute('aria-labelledby','shareTextTitle');
 dialog.innerHTML=`<form novalidate>
 <header><h2 id="shareTextTitle"></h2><button type="button" data-st="close">Close</button></header>
 <div class="st-body">
  <label for="shareTextPhone">Customer's phone</label>
  <input id="shareTextPhone" data-st="phone" type="tel" inputmode="tel" autocomplete="off" aria-describedby="shareTextPhoneError">
  <p id="shareTextPhoneError" class="st-error" data-st="error" role="alert"></p>
  <label for="shareTextMessage">Message</label>
  <textarea id="shareTextMessage" data-st="message" rows="7"></textarea>
  <p class="st-note" data-st="note"></p>
 </div>
 <footer><button type="submit" class="is-primary">Open Messages</button><button type="button" data-st="pdf">Share PDF</button><button type="button" data-st="copy">Copy text</button><p data-st="status" role="status"></p></footer></form>`;
 document.body.append(dialog);
 dialog.querySelector('form').addEventListener('submit',event=>{event.preventDefault();openMessages()});
 part('close').onclick=()=>dialog.close();
 part('copy').onclick=async()=>status(await copy()?'Text copied.':'Copying is blocked here. Select the message and copy it.');
 part('pdf').onclick=sharePdf;
 part('phone').oninput=()=>{part('error').textContent='';part('phone').removeAttribute('aria-invalid')};
 dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close()});
 dialog.addEventListener('close',()=>{active=null});
}
async function copy(){
 const box=part('message');
 try{await navigator.clipboard.writeText(box.value);return true}
 catch{box.focus();box.select();try{return document.execCommand('copy')}catch{return false}}
}
async function openMessages(){
 const phone=phoneNumber(part('phone').value),body=part('message').value.trim();
 if(phone===null){part('error').textContent='Enter a 10-digit phone number, or leave it blank to pick a contact.';part('phone').setAttribute('aria-invalid','true');part('phone').focus();return}
 if(root.AJDNativePrint?.sendText){root.AJDNativePrint.sendText(phone,body);status('Review the text in Messages, then send it.');return}
 // Android app versions before 1.2 ignore links to the messaging app.
 if(navigator.userAgent.includes('AJD-Android-App')){
  const copied=await copy();
  status((copied?'Text copied, so you can paste it into Messages. ':'')+'To open Messages from here, update this app: Menu, then Download App.');return;
 }
 const link=document.createElement('a');link.href=smsLink(phone,body);link.hidden=true;dialog.append(link);link.click();link.remove();
 status('Review the text in Messages, then send it. If Messages did not open, use Copy text.');
}
async function sharePdf(){
 const button=part('pdf'),request=active;button.disabled=true;
 try{
  const result=await request.sharePdf(part('message').value.trim(),phoneNumber(part('phone').value)||'');
  if(active!==request)return;
  if(result?.done)dialog.close();else status(result?.message||'');
 }finally{button.disabled=false}
}
// details: what compose() needs, plus the customer's phone. sharePdf(text, phone) hands over the document itself.
function open(details,sharePdf){
 if(!dialog)build();
 const noun=details.kind==='invoice'?'invoice':'receipt';
 active={sharePdf};
 part('phone').value=clean(details.phone);part('phone').oninput();
 part('message').value=compose(details);status('');
 dialog.querySelector('h2').textContent='Text this '+noun;
 part('note').textContent='The text has the amounts only. Share PDF sends the '+noun+' itself.';
 dialog.showModal();dialog.querySelector('.st-body').scrollTop=0;
 dialog.querySelector('.is-primary').focus({preventScroll:true});
}
return {phoneNumber,smsLink,compose,open,close:()=>dialog?.close(),isOpen:()=>Boolean(dialog?.open)};
});
