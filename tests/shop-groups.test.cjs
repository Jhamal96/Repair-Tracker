const assert=require('node:assert/strict');
const {test}=require('node:test');
const {typeOf,madeFor,byModel}=require('../ajd-shop-groups.js');
const type=(title,category='Accessories')=>typeOf({title,category});

test('products are sorted by what they are, not by the word they mention',()=>{
 for(const [title,want] of [
  ['10000mAh Built-In Cable Magnetic Power Bank','power'],
  ['Power X Pack 65W GaN Dual Type-C & USB-A Fast Charger with Built-In Type-C Cable and Wattage Screen','chargers'],
  ['PowerTrio 3-in-1 Foldable Magnetic Wireless Charging Station - Black','chargers'],
  ['Warrior PowerCube 45W Dual-Port GaN USB-C PD + QC 3.0 Wall Adapter Charger','chargers'],
  ['Type C to 8 Pin Charger/Data Sync 3 ft. Cable (Premium)','cables'],
  ['Warrior Pro Stand 2-in-1 Invisible Holder 240W Charging Cable with Built-In Stand','cables'],
  ['ESEEKGO ES-36 Type-C To 3.5MM Audio Adapter Cable','cables'],
  ['AIRVENT MAGNETIC CAR BRACKET HOLDER','holders'],
  ['S24 Ultra Privacy Tempered Glass','glass'],
  ['Mystery gadget','other']
 ])assert.equal(type(title),want,title);
});
test('accessories saved under a device category stay out of devices',()=>{
 assert.equal(type('Privacy Tempered Glass for iPhone 18 Pro Max','Phones'),'glass');
 assert.equal(type('Casper Pro Tempered Glass for iPhone Duo','Tablets'),'glass');
 assert.equal(type('Black 65W GaN Dual USB-C Wall Charger','Other'),'chargers');
 assert.equal(type('Screen Protector - Tempered Glass','Parts'),'glass');
 assert.equal(type('iPhone 13 Charging Port Flex Cable','Parts'),'parts');
});
test('real devices stay devices, even when sold with extras',()=>{
 assert.equal(type('iPhone 13 128GB Unlocked','Phones'),'devices');
 assert.equal(type('iPhone 13 with charger and case','Phones'),'devices');
 assert.equal(type('iPhone 13 - case included','Phones'),'devices');
 assert.equal(type('Apple Watch 44mm Aluminum Case','Smartwatches'),'devices');
});
test('models are read from the title, including shared endings',()=>{
 const fits=(title,description='',category='Accessories')=>madeFor({title,description,category});
 assert.deepEqual(fits('Tempered Glass for iPhone 18 Pro Max / 17 Pro Max / 16 Pro Max'),['iPhone 18 Pro Max','iPhone 17 Pro Max','iPhone 16 Pro Max']);
 assert.deepEqual(fits('iPhone 16/17 Pro Max Matte Screen Protector','Compatible with: iPhone 16/17'),['iPhone 16 Pro Max','iPhone 17 Pro Max']);
 assert.deepEqual(fits('iPhone 14/14 Pro Case'),['iPhone 14','iPhone 14 Pro']);
 assert.deepEqual(fits('Tempered Glass for iPhone Duo (Clear)'),['iPhone Duo']);
 assert.deepEqual(fits('S24 Ultra Privacy Tempered Glass','Compatible with: Galaxy S24'),['Galaxy S24 Ultra']);
 assert.deepEqual(fits('Screen Protector','Compatible with: Galaxy Note 20 Ultra'),['Galaxy Note 20 Ultra']);
 assert.deepEqual(fits('USB-C Cable','Compatible with: Apple, Samsung, All'),[]);
 assert.deepEqual(fits('iPhone 13 128GB','','Phones'),[]);
 assert.deepEqual(['Galaxy S24','iPhone 9','iPhone 16'].sort(byModel),['iPhone 16','iPhone 9','Galaxy S24']);
});
