(function AJDReceiptModule(){
'use strict';
const $=id=>document.getElementById(id);
const escapeHTML=text=>String(text??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const usd=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(Number(n)||0);
const invoiceNo=job=>String(job?.invoice_number||'').trim();
const when=raw=>{
 const date=new Date(raw);
 return Number.isFinite(date.getTime())?date.toLocaleString('en-US',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'}):'Date unavailable';
};
let returnFocus=null;
let current=null;
let currentPayment=null;
let currentConfig={};
let currentKind='receipt';
let currentShare=null; // the customer, amounts and wording for the share prompt
let currentFile=null; // resolves to the PDF, prepared on open so sharing starts inside the tap
const androidApp=()=>navigator.userAgent.includes('AJD-Android-App');
function receiptMessage(message){const info=$('receiptReadyMessage');if(info)info.textContent=message}
function summaryLine(label,value,cls){
 return '<div class="receipt-item '+(cls||'')+'"><span>'+escapeHTML(label)+'</span><span class="receipt-right">'+escapeHTML(value)+'</span></div>';
}
function detail(label,value){
 const text=String(value??'').trim();
 return text?'<dt>'+escapeHTML(label)+'</dt><dd>'+escapeHTML(text)+'</dd>':'';
}
// The page setup of the document on screen. Appended last, so it beats the other print styles on this page.
const pageSetup=document.createElement('style');
function setPage(kind){pageSetup.textContent=kind==='invoice'?'@media print{@page{size:letter;margin:15mm}}':'@media print{@page{size:80mm 200mm;margin:4mm}}';document.head.append(pageSetup)}
function prepare(make){currentFile=Promise.resolve().then(make);currentFile.catch(()=>{})}
function openOrder(order,details,config={}){
 const data=window.AJDOrderReceipt.model(order,details,config);
 returnFocus=document.activeElement;
 current={invoice_number:data.number};currentPayment=null;currentConfig=config;currentKind='receipt';setPage('receipt');
 $('invoiceModal').dataset.document='receipt';
 $('invoiceModalTitle').textContent='Order receipt';
 $('invoiceModal').querySelector('.ajd-receipt-toolbar-note').textContent='Order '+data.number+' · '+data.customer;
 $('invoicePrintSheet').className='thermal-paper';
 $('invoicePrintSheet').innerHTML=window.AJDOrderReceipt.html(data);
 $('invoicePrintSheet').setAttribute('aria-label','Receipt for order '+data.number);
 $('receiptPrintButton').textContent='Print';$('receiptPrintButton').title='Print this receipt';
 $('receiptPdfButton').textContent='Download PDF';
 receiptMessage('Prints on 80mm receipt paper. Share sends the same receipt as a PDF.');
 currentShare={kind:'receipt',number:data.number,customer:data.customer,phone:data.customerPhone,total:data.total/100,paid:data.paid/100,balance:data.balance/100,shopPhone:data.phone};
 prepare(()=>({bytes:window.AJDPdfTools.pdfBytes(window.AJDOrderReceipt.rows(data)),name:'AJD-Receipt-'+data.number+'.pdf'}));
 $('invoiceModal').classList.remove('hidden');$('receiptPrintButton').focus({preventScroll:true});
}
function open(job,payment,config={}){
 if(!job)return;
 returnFocus=document.activeElement;
 current=job;
 currentPayment=payment;
 currentConfig=config;
 const num=invoiceNo(job),ready=Boolean(num);
 const r=payment||{total:0,required:0,paid:0,balance:0};
 currentKind=config.document==='invoice'||!(Number(r.paid)>0)?'invoice':'receipt';
 const invoice=currentKind==='invoice';setPage(currentKind);
 currentShare={kind:currentKind,number:num,customer:job.customer_name,phone:job.customer_phone,what:job.make_model||'device',total:Number(r.total)||0,paid:Number(r.paid)||0,balance:Number(r.balance)||0,declined:job.status==='declined',trackable:job.status!=='picked_up',shopPhone:config.phone};
 prepare(()=>invoice?window.AJDInvoices.file(job,payment,config):window.AJDPdfTools.receiptFile(job,payment,config));
 $('invoiceModal').dataset.document=currentKind;
 $('invoiceModalTitle').textContent=invoice?'Customer invoice':'Payment receipt';
 $('invoiceModal').querySelector('.ajd-receipt-toolbar-note').textContent=invoice?
  "AJD's Wireless Repairs · Full-page invoice / Printable PDF":
  "AJD's Wireless Repairs · Payment received / 80mm receipt";
 $('invoicePrintSheet').className=invoice?'customer-invoice':'thermal-paper';
 if(invoice){
  if(!window.AJDInvoices)throw Error('Invoice preview is loading. Refresh and try again.');
  $('invoicePrintSheet').innerHTML=window.AJDInvoices.html(window.AJDInvoices.model(job,r,config));
  $('invoicePrintSheet').setAttribute('aria-label',ready?'Invoice '+num:'Draft invoice awaiting cloud sync');
  $('receiptPrintButton').disabled=false;$('receiptPrintButton').textContent=ready?'Print':'Print draft';
  $('receiptPrintButton').title='Print a full-page customer invoice';
  $('receiptPdfButton').disabled=false;$('receiptPdfButton').textContent=ready?'Download PDF':'Download draft PDF';
  receiptMessage(ready?'Send this invoice to request payment. Download PDF creates a full-page document with the total, payments received, and remaining balance.':'DRAFT: sync this ticket for its permanent invoice number before issuing the official invoice.');
  $('invoiceModal').classList.remove('hidden');$('receiptPrintButton').focus({preventScroll:true});return;
 }
 const phone=String(config.phone||'').trim();
 const email=String(config.email||'').trim();
 const declined=job.status==='declined';
 const status=declined?'REPAIR DECLINED':(Number(r.balance)<=0&&Number(r.total)>0)?'PAID IN FULL':Number(r.paid)>0?'PARTIAL PAYMENT':'PAYMENT DUE';
 const work=(Array.isArray(job.parts)?job.parts:[]).map(p=>String(p?.name||'').trim()).filter(Boolean);
 if(!work.length&&job.part_note)work.push(String(job.part_note).trim());
 const parts=work.length?'<section class="receipt-section"><h3>SERVICE / PARTS DESCRIPTION</h3>'+work.slice(0,10).map(t=>'<div class="receipt-item"><span>'+escapeHTML(t)+'</span></div>').join('')+'</section>':'';
 const html=`
  <header class="receipt-brand">
    <div class="receipt-brand-icon" aria-hidden="true"><img src="/ajd-logo.svg?v=20261024-logo2" alt="" width="42" height="42"></div>
    <h2>AJD'S WIRELESS REPAIRS</h2>
    ${phone?`<p>Tel: ${escapeHTML(phone)}</p>`:''}
    ${email?`<p>${escapeHTML(email)}</p>`:''}
  </header>
  <div class="receipt-title">${declined?'REPAIR DECLINED / PAYMENT RECORD':Number(r.balance)>0?'DEPOSIT / PAYMENT RECEIPT':'PAYMENT RECEIPT'}</div>
  ${!ready?'<div class="receipt-draft-warning">DRAFT — A PERMANENT INVOICE NUMBER HAS NOT BEEN ASSIGNED.<br>SYNC TO CLOUD BEFORE PRINTING.</div>':''}
  <dl class="receipt-metadata">
    <dt>INVOICE #</dt><dd class="receipt-number">${escapeHTML(num||'PENDING CLOUD SYNC')}</dd>
    <dt>DATE</dt><dd>${escapeHTML(when(job.created_at))}</dd>
    ${detail('CUSTOMER',job.customer_name)}
    ${detail('PHONE',job.customer_phone)}
    ${detail('DEVICE',job.make_model)}
    ${detail('SERVICE',job.issue)}
  </dl>
  ${parts}
  <section class="receipt-section" aria-label="Payment summary">
    <h3>PAYMENT SUMMARY</h3>
    ${summaryLine(declined?'Saved Repair Quote':'Total Repair Charge',usd(r.total),'receipt-grand-total')}
    ${Number(r.required)>0?summaryLine('Required Deposit',usd(r.required)):''}
    ${summaryLine('Paid to Date',usd(r.paid))}
    ${summaryLine(declined?'Quoted Balance':'Balance Due',usd(r.balance),'receipt-balance')}
  </section>
  <div class="receipt-chip">${escapeHTML(status)}</div>
  <footer class="receipt-footer">
    <strong>THANK YOU FOR CHOOSING AJD!</strong>
    <p>Keep this receipt for your records.</p>
    ${ready?`<p>Track progress: repair.ajdapp.org/track<br>Use invoice ${escapeHTML(num)} and your phone/email.</p>`:''}
    <p>AJD's Wireless Repairs</p>
  </footer>`;
 $('invoicePrintSheet').innerHTML=html;
 $('invoicePrintSheet').setAttribute('aria-label',ready?'Receipt '+num:'Draft receipt awaiting invoice number');
 $('receiptPrintButton').disabled=false;
 $('receiptPrintButton').textContent=ready?'Print':'Print draft';
 $('receiptPrintButton').title=ready?'Print official receipt':'Print a clearly marked draft until cloud sync completes';
 const saveButton=$('receiptPdfButton');
 if(saveButton){saveButton.disabled=false;saveButton.textContent=ready?'Download PDF':'Download draft PDF'}
 $('receiptReadyMessage').textContent=ready?
   'Payment receipt for the amount recorded as received. Print on 80mm paper, or download the receipt PDF.':
   'This is a clearly marked DRAFT without a permanent invoice number. You can print/download the draft, then sync with Supabase to issue the official receipt.';
 $('invoiceModal').classList.remove('hidden');
 $('receiptPrintButton').focus({preventScroll:true});
}
function close(){
 window.AJDShareText?.close();
 $('invoiceModal').classList.add('hidden');current=null;currentPayment=null;currentConfig={};currentFile=null;currentShare=null;pageSetup.remove();
 currentKind='receipt';
 if(returnFocus&&document.contains(returnFocus))returnFocus.focus({preventScroll:true});
 returnFocus=null;
}
function print(){
 if(!current)return;
 // Android printing must go through the native print service; WebView's
 // window.print() can silently do nothing.
 try{
   if(window.AJDNativePrint?.printHtml){
     window.AJDNativePrint.printHtml(printDocument(false),'AJD-'+(currentKind==='invoice'?'Invoice':'Receipt')+'-'+(invoiceNo(current)||'Draft'));
     receiptMessage('Preparing Android print preview. Choose a printer or Save as PDF when it opens.');
   }else if(window.AJDNativePrint?.printReceipt){
     window.AJDNativePrint.printReceipt();
     receiptMessage('Opening Android print preview. Choose a printer or Save as PDF.');
   }else if(androidApp()){
     receiptMessage('This installed app needs the receipt-printing update. Open Menu → Download App and install the latest Android APK.');
   }else if(currentKind==='invoice'){
     const frame=document.createElement('iframe');frame.title='Printable customer invoice';
     frame.style.cssText='position:fixed;left:-10000px;top:0;width:850px;height:1100px;border:0';
     frame.onload=()=>{
      try{frame.contentWindow.addEventListener('afterprint',()=>frame.remove(),{once:true});frame.contentWindow.focus();frame.contentWindow.print();setTimeout(()=>frame.remove(),60000)}
      catch(error){frame.remove();receiptMessage('Could not open print preview. Download the invoice PDF and print the saved file.')}
     };
     frame.srcdoc=printDocument(false);document.body.appendChild(frame);
     receiptMessage('Opening the full-page invoice print dialog. You can also download the invoice PDF.');
   }else if(typeof window.print==='function'){
     window.print();
   }else{
     throw new Error('The print dialog is unavailable in this browser.');
   }
 }catch(err){
   console.warn('Receipt print dialog failed:',err);
   const text=$('receiptReadyMessage');
   if(text)text.textContent='Printing is unavailable in this browser. Use Download PDF and print the saved file instead.';
 }
}
async function exportPDF(action,text='',phone=''){
 if(!current)return;
 const job=current,kind=currentKind,button=$(action==='share'?'receiptShareButton':'receiptPdfButton');
 let said='',done=false;
 const say=message=>{said=message;if(current===job)receiptMessage(message)};
 try{
   if(androidApp()&&!window.AJDNativePrint?.savePdf){print();return {done:true}}
   button.disabled=true;
   const file=await currentFile;
   const result=action==='share'?await window.AJDPdfTools.share(file,text,phone):window.AJDPdfTools.save(file.bytes,file.name);
   done=result.kind==='shared';
   if(result.kind==='shared')say('Your '+kind+' was handed to the app you chose.');
   else if(result.kind==='android')say('Choose where to save your '+kind+(action==='share'?', then share the saved file.':'.'));
   else if(result.kind==='download')say(action==='share'?'This browser can’t share files, so the PDF was downloaded. Attach it to a message or email.':'Your '+kind+' PDF download has started.');
 }catch(err){
   console.warn('Receipt PDF export failed:',err);
   say(err.name==='NotAllowedError'?'The share sheet was blocked. Tap Share PDF again.':'Could not create the PDF: '+err.message);
 }finally{button.disabled=false}
 return {done,message:said};
}
const downloadPDF=()=>exportPDF('save'),sharePDF=(text,phone)=>exportPDF('share',text,phone);
function share(){
 if(!current)return;
 if(window.AJDShareText)window.AJDShareText.open(currentShare,sharePDF);else sharePDF();
}
function printDocument(controls=false){
 if(!current)return '';
 const sheet=$('invoicePrintSheet');
 if(!sheet)return '';
 if(currentKind==='invoice')return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><base href="https://repair.ajdapp.org/"><title>AJD Invoice</title><style>'+window.AJDInvoices.styles+
  'body{margin:0;background:#fff;color:#17243a}.controls{text-align:center;padding:15px}.controls button{padding:10px 22px;font:700 14px Arial}@media print{.controls{display:none}}</style></head><body>'+
  (controls?'<div class="controls"><button onclick="window.print()">Print Invoice / Save as PDF</button></div>':'')+
  '<main class="customer-invoice">'+sheet.innerHTML+'</main></body></html>';
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+
 '<base href="https://repair.ajdapp.org/">'+
 '<title>AJD Receipt</title>'+
 '<style>@page{size:80mm 200mm;margin:4mm}*{box-sizing:border-box}body{margin:0;padding:14px;background:white;color:black;font:11px/1.5 Courier New,monospace;}'+
 '.paper{width:72mm;max-width:100%;margin:0 auto}h2{text-align:center;font:900 15px system-ui}'+
 '.receipt-brand,.receipt-footer{text-align:center}.receipt-brand-icon{margin:0 auto;text-align:center;font-weight:900}'+
 '.receipt-brand-icon img{display:block;margin:0 auto;width:42px;height:42px}.receipt-brand p{margin:4px 0}'+
 '.receipt-title{text-align:center;font-weight:900;margin:12px 0;border-block:1px dashed;padding:8px 0}'+
 '.receipt-metadata{display:grid;grid-template-columns:auto minmax(0,1fr);gap:5px 9px}.receipt-metadata dd{margin:0;overflow-wrap:anywhere}'+
 '.receipt-section{border-top:1px dashed;margin-top:12px;padding-top:10px}.receipt-item{display:flex;justify-content:space-between;gap:8px;margin:5px 0}'+
 '.receipt-item .receipt-right{white-space:nowrap;font-weight:900}.receipt-grand-total,.receipt-balance{font-weight:900}'+
 '.receipt-chip,.receipt-draft-warning{text-align:center;font-weight:900;border:1px solid;margin:12px 0;padding:8px}'+
 '.receipt-footer{border-top:1px dashed;padding-top:12px;margin-top:12px}'+
 '.controls{text-align:center;padding:15px}.controls button{padding:10px 22px;font:700 14px system-ui}'+
 '@media print{body{padding:0}.controls{display:none}.paper{width:72mm}}</style></head><body>'+
 (controls?'<div class="controls"><button onclick="window.print()">🖨 Print Receipt / Save as PDF</button></div>':'')+
 '<main class="paper">'+sheet.innerHTML+'</main></body></html>';
}
function printView(){
 if(!current)return;
 // The APK blocks popup windows; its Print View uses Android's print preview.
 if(androidApp()||window.AJDNativePrint?.printHtml||window.AJDNativePrint?.printReceipt){print();return}
 const popup=window.open('','_blank');
 if(!popup){receiptMessage('The new print window was blocked. Allow pop-ups or choose Download PDF.');return}
 const printable=printDocument(true);
 popup.document.open();popup.document.write(printable);popup.document.close();
 popup.focus();
}

function copyNumber(){
 const value=invoiceNo(current);if(!value)return;
 if(navigator.clipboard?.writeText)navigator.clipboard.writeText(value).catch(()=>{});
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!window.AJDShareText?.isOpen()&&!$('invoiceModal')?.classList.contains('hidden'))close()});
window.addEventListener('ajd-receipt-native-status',event=>{if(current&&typeof event.detail?.message==='string')receiptMessage(currentKind==='invoice'?event.detail.message.replace(/receipt/gi,word=>word[0]==='R'?'Invoice':'invoice'):event.detail.message)});
window.AJDReceipts={open,openOrder,close,print,downloadPDF,share,printView,printDocument,copyNumber,invoiceNo};
})();
