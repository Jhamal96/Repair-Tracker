const assert=require('node:assert/strict');
const {test,before}=require('node:test');
let x,a;
before(async()=>{x=await import('../supabase/functions/store-import/extract.mjs');a=await import('../supabase/functions/store-import/address.mjs')});
const base='https://parts.example.com/iphone-screens';

test('prices are read in US and European styles',()=>{
 for(const [text,value] of [['$1,299.00',1299],['1.299,00 €',1299],['US $24.5',24.5],['£8',8],[12.345,12.35],['0',0],['Call for price',null],['',null],[-4,null]])assert.equal(x.amount(text),value,text);
});
test('descriptions become plain text',()=>{
 assert.equal(x.plain('<p>Soft &amp; <b>hard</b> OLED</p><ul><li>True Tone</li><li>120&nbsp;Hz</li></ul><script>bad()</script>'),'Soft & hard OLED\n\n• True Tone\n• 120 Hz');
 assert.equal(x.plain('x'.repeat(3000)).length,2500);
});
test('structured data gives a full item, with the lowest price in stock',()=>{
 const html=`<meta property="og:site_name" content="Parts &amp; Co"><script type="application/ld+json">{"@graph":[{"@type":"BreadcrumbList"},{"@type":"Product","name":"iPhone 15 Pro OLED","sku":"OL-15P","brand":{"name":"Apple"},"image":["/a.jpg","/b.jpg"],"description":"<p>Soft OLED</p>","url":"/p/ol-15p","offers":[{"price":"79.00","priceCurrency":"USD","availability":"https://schema.org/OutOfStock"},{"price":"92.50","priceCurrency":"USD","availability":"https://schema.org/InStock"}]}]}</script>`;
 const page=x.pageItems(html,base);
 assert.equal(page.site,'Parts & Co');
 assert.deepEqual(page.items,[{name:'iPhone 15 Pro OLED',url:'https://parts.example.com/p/ol-15p',price:92.5,currency:'USD',sku:'OL-15P',brand:'Apple',description:'Soft OLED',images:['https://parts.example.com/a.jpg','https://parts.example.com/b.jpg'],options:0,soldOut:false}]);
});
test('a plain category page is read card by card, using the sale price and real photo',()=>{
 const card=(n,price)=>`<li class="list-item product-item"><a href="/p/${n}"><img src="data:image/gif;base64,x" data-src="/img/${n}.jpg" alt="Case ${n}"></a><a class="wish" href="/wishlist/add/${n}">Add to wishlist</a><h3><a href="/p/${n}?utm_source=x">Clear case ${n}</a></h3>${price}`;
 const html=`<header><a href="/sale"><img src="/promo.png" alt="Big promo"></a> <b>$5.00 off</b></header><ul>${card(1,'<del>$20.00</del> <span>$12.00</span>')}${card(2,'<span class="old-price">$30</span><span>$18.99</span>')}${card(3,'<span>$7.00</span> Sold out')}</ul><a class="next" href="?p=2">Next</a>`;
 const page=x.pageItems(html,base);
 assert.deepEqual(page.items.map(i=>[i.name,i.price,i.images[0],i.soldOut]),[['Clear case 1',12,'https://parts.example.com/img/1.jpg',false],['Clear case 2',18.99,'https://parts.example.com/img/2.jpg',false],['Clear case 3',7,'https://parts.example.com/img/3.jpg',true]]);
 assert.equal(page.next,'https://parts.example.com/iphone-screens?p=2');
});
test('trade sites that hide prices still list their items',()=>{
 const html='<div>'+[1,2,3,4].map(n=>`<div class="product-card"><a href="/p/${n}"><img src="/${n}.jpg"></a><a href="/p/${n}">Battery for iPhone 1${n}</a><a href="/login">Log in for price</a></div>`).join('')+'</div>';
 const items=x.pageItems(html,base).items;
 assert.equal(items.length,4);assert.equal(items[0].name,'Battery for iPhone 11');assert.equal(items[0].price,null);
 const mixed=x.pageItems(html.replace('Log in for price','$9.50').replace('Log in for price','$8.00'),base).items;
 assert.deepEqual(mixed.map(i=>i.price),[9.5,8,null,null]);
});
test('pages without products give nothing',()=>{
 assert.deepEqual(x.pageItems('<h1>About us</h1><p>Shipping is $5.00</p><a href="/x"><img src="/team.jpg"></a>',base).items,[]);
});
test('Shopify and WooCommerce catalogs are read',()=>{
 const [s]=x.shopifyItems([{title:'MagSafe Charger',handle:'magsafe',vendor:'Anker',body_html:'<p>15W</p>',images:[{src:'https://cdn.shopify.com/a.jpg?v=1'}],variants:[{price:'10.00',available:false},{price:'14.00',sku:'MS-W',available:true}]}],'https://shop.example.com','CAD');
 assert.deepEqual([s.url,s.price,s.currency,s.sku,s.options,s.images[0]],['https://shop.example.com/products/magsafe',14,'CAD','MS-W',2,'https://cdn.shopify.com/a.jpg?v=1&width=1200']);
 const [w]=x.wooItems([{name:'Cable &#8211; USB-C',permalink:'https://w.example.com/product/cable/',sku:'C1',prices:{price:'1250',currency_code:'USD',currency_minor_unit:2},images:[{src:'https://w.example.com/c.png'}],is_in_stock:false}],'https://w.example.com');
 assert.deepEqual([w.name,w.price,w.soldOut],['Cable – USB-C',12.5,true]);
});
test('broken or huge pages do not stall the reader',()=>{
 x.pageItems('<div <a href="x>< <p class=\'a <script>let a="</div>"',base);
 const big='<div class="grid">'+Array.from({length:3000},(_,n)=>`<div class="product"><a href="/p/${n}"><img src="/${n}.jpg"></a><h3>Item number ${n}</h3><span>$${n}.00</span></div>`).join('')+'</div>';
 const start=Date.now();assert.equal(x.pageItems(big,base).items.length,x.LIMIT);assert.ok(Date.now()-start<3000);
 const t=Date.now();x.parse('<a '.repeat(60000));assert.ok(Date.now()-t<4000);
});
test('only public website addresses are opened',()=>{
 assert.equal(a.publicUrl('parts.example.com/x').href,'https://parts.example.com/x');
 for(const bad of ['http://localhost/','http://127.0.0.1/','http://2130706433/','http://0x7f.1/','http://169.254.169.254/latest','http://10.0.0.4','http://[::1]/','http://[::ffff:127.0.0.1]/','http://[fd00::1]/','https://u:p@example.com','https://example.com:8080','file:///etc/passwd','javascript:alert(1)','http://db.internal','',null])assert.equal(a.publicUrl(bad),null,String(bad));
 assert.ok(a.publicUrl('http://8.8.8.8/'));
});
test('an imported item keeps the supplier price private and recognizes repeats',()=>{
 const ui=require('../ajd-store-import.js');
 assert.equal(ui.sell(12.5,40),17.5);assert.equal(ui.sell(null,40),null);assert.equal(ui.sell(10,''),10);
 assert.equal(ui.sameItem('Case ','https://www.a.com/p/1/?utm_source=x#top'),ui.sameItem('case','https://a.com/p/1'));
 assert.notEqual(ui.sameItem('Case','https://a.com/p?id=1'),ui.sameItem('Case','https://a.com/p?id=2'));
 const row=ui.record({name:'Cable',url:'https://a.com/p/1',price:5,currency:'CAD',sku:'C1',brand:'',description:'1 m'},{type:'Accessory',condition:'Like New',quantity:3,price:9.99},'A Parts');
 assert.deepEqual([row.unit_cost,row.sale_price,row.quantity,row.supplier,row.public_description],[5,9.99,3,'A Parts','1 m']);assert.match(row.notes,/CAD/);
 assert.equal(ui.photoType(new Uint8Array([0xff,0xd8,0xff,0])),'image/jpeg');assert.equal(ui.photoType(new Uint8Array([60,115,118,103])),'');
});
