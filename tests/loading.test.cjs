const assert=require('node:assert/strict');
const {test}=require('node:test');
const {crack,rub,mend,mended}=require('../ajd-loading.js');
const W=180,H=380;
const broken=web=>web.points.filter(p=>p.heal<1).length;

test('a crack reaches every edge of the glass and stays drawable',()=>{
 for(let i=0;i<50;i++){
  const web=crack(W,H,120,100);
  assert.ok(!mended(web,W,H));
  assert.ok(web.points.some(p=>p.x<0)&&web.points.some(p=>p.x>W)&&web.points.some(p=>p.y<0)&&web.points.some(p=>p.y>H));
  assert.ok(web.lines.every(l=>web.points[l.a]&&web.points[l.b]&&l.width>0));
 }
});

test('rubbing mends only what the finger passed over',()=>{
 const web=crack(W,H,120,100);
 for(let i=0;i<4;i++)rub(web,{x:20,y:100},{x:170,y:100},40,.5);
 assert.ok(web.points.filter(p=>p.x>20&&p.x<170&&Math.abs(p.y-100)<20).every(p=>p.heal===1));
 assert.ok(web.points.filter(p=>Math.abs(p.y-100)>45).every(p=>p.heal===0));
});

test('left alone, the glass always mends, edges first',()=>{
 const web=crack(W,H,120,100),before=broken(web);
 mend(web,1);
 assert.ok(broken(web)<before);assert.ok(web.points.filter(p=>p.d<web.reach*.5).every(p=>p.heal===0));
 let steps=0;while(!mended(web,W,H)&&steps<100){mend(web,1);steps++}
 assert.ok(steps<100);
});
