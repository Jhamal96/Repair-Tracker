const assert=require('node:assert/strict');
const {test}=require('node:test');
const {detect,newer,readRelease}=require('../ajd-updates.js');
const win=(userAgent,extra={})=>({navigator:{userAgent},...extra});

test('versions compare as numbers, not text',()=>{
 assert.equal(newer('1.3.10','1.3.9'),true);
 assert.equal(newer('1.3.9','1.3.10'),false);
 assert.equal(newer('1.3.15','1.3.15'),false);
 assert.equal(newer('2.0.0','1.9.9'),true);
 assert.equal(newer('1.2.0','1.3.15'),false);
});
test('each app is recognized, and only the ones that can replace themselves say so',()=>{
 const bridge=channel=>({AJDNativeUpdate:{channel:()=>channel,version:()=>'1.3.15',install(){}}});
 assert.deepEqual(detect(win('AJD-Android-App/1.3.15',bridge('admin'))),{id:'admin',version:'1.3.15',installs:true});
 assert.equal(detect(win('AJD-Android-App/1.3.15',bridge('store'))).id,'store');
 assert.deepEqual(detect(win('Chrome AJD-Android-App/1.2.0')),{id:'admin',version:'1.2.0',installs:false,replace:true});
 const desktop=platform=>({ajdDesktop:{platform,version:'1.1.14',installUpdate(){}}});
 assert.deepEqual(detect(win('Electron/34',desktop('win32'))),{id:'win32',version:'1.1.14',installs:true});
 assert.equal(detect(win('Electron/34',desktop('darwin'))).installs,false);
 assert.deepEqual(detect(win('(Macintosh) Electron/34')),{id:'darwin',version:'1.0.0',installs:false});
 assert.equal(detect(win('Mozilla/5.0 (iPhone)')),null);
});
test('a release is read from its title, notes and file',()=>{
 const asset={name:'AJD-Wireless-Repairs-Admin.apk',updated_at:'2026-12-29T02:00:00Z'};
 const release={name:'AJD Wireless Repairs 1.3.15 for Android',body:'- Faster photos\r\n- Check for updates in Settings\nnot a list line',assets:[asset]};
 assert.deepEqual(readRelease('admin',release),{version:'1.3.15',released:'2026-12-29T02:00:00Z',notes:['Faster photos','Check for updates in Settings'],
  url:'https://github.com/Jhamal96/Repair-Tracker/releases/download/android-latest/AJD-Wireless-Repairs-Admin.apk'});
 assert.equal(readRelease('admin',{...release,name:'AJD Wireless Repairs — Android APK'}),null);
 assert.equal(readRelease('admin',{...release,assets:[]}),null);
});
