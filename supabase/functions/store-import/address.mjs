// Keeps the page reader on the public web: no private networks, odd ports or embedded passwords.
function privateV4(ip){
 const [a,b,c]=ip.split('.').map(Number);
 return a===0||a===10||a===127||a>=224||(a===100&&b>=64&&b<128)||(a===169&&b===254)||(a===172&&b>=16&&b<32)||(a===192&&b===168)||(a===192&&b===0&&(c===0||c===2))||(a===198&&(b===18||b===19||b===51))||(a===203&&b===0&&c===113);
}
export function privateAddress(ip){
 const value=String(ip).toLowerCase().replace(/^\[|\]$/g,'');
 if(/^\d+\.\d+\.\d+\.\d+$/.test(value))return privateV4(value);
 if(!value.includes(':'))return true;
 // Only ordinary global IPv6 is allowed; this also refuses IPv4 addresses dressed up as IPv6.
 return !/^[23][0-9a-f]{3}:/.test(value)||/^2002:/.test(value)||/^2001:(0{0,4}:|db8:)/.test(value);
}
export function publicUrl(value){
 let url;const typed=String(value??'').trim();
 try{url=new URL(/^[a-z][a-z\d+.-]*:/i.test(typed)&&!/^[\w.-]+:\d/.test(typed)?typed:'https://'+typed)}catch{return null}
 const host=url.hostname.toLowerCase().replace(/\.$/,'');
 if(!/^https?:$/.test(url.protocol)||url.port||url.username||url.password||typed.length>2000)return null;
 if(/^[\d.]+$/.test(host)||host.startsWith('['))return privateAddress(host)?null:url;
 if(!host.includes('.')||/\.(local|internal|localhost|lan|home|arpa|test|invalid)$/.test(host))return null;
 return url;
}
