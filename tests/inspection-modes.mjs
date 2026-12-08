import {chromium} from 'playwright';
import assert from 'node:assert/strict';

const url='http://127.0.0.1:4173';
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1920,height:1080}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
const settle=(n=8)=>page.evaluate(count=>new Promise(r=>{let i=0;function f(){if(++i===count)r();else requestAnimationFrame(f)}f()}),n);
const viewport=page.locator('.viewport');
const mode=()=>page.locator('.view-wrap').getAttribute('data-mode');
const kind=()=>viewport.getAttribute('data-detail-kind');
const ids=async()=>(await viewport.getAttribute('data-detail-ids')).split(',');
const amount=()=>page.getByLabel('Explosion amount').inputValue();
const select=async id=>{await page.locator(`#tree-${id} button`).last().click();await settle();};
const pose=async()=>{
 const raw=await viewport.getAttribute('data-detail-pose');
 return Object.fromEntries(raw.split('|').filter(Boolean).map(row=>{const [id,...xyz]=row.split(':');return [id,xyz.map(Number)];}));
};
const poseDelta=(a,b)=>{
 let worst=0;
 for(const id of new Set([...Object.keys(a),...Object.keys(b)])){
  const p=a[id],q=b[id];if(!p||!q){worst=Infinity;continue;}
  for(let i=0;i<3;i++)worst=Math.max(worst,Math.abs(p[i]-q[i]));
 }
 return worst;
};

try{
 await page.goto(url);
 await page.getByRole('status').filter({hasText:'Opening baseline calculated'}).waitFor({timeout:120000});
 await settle();

 // Default launch: fully assembled, explosion zero, no section.
 assert.equal(await mode(),'assembled');
 assert.equal(await amount(),'0');
 assert.equal(await page.getByLabel('Section plane offset').count(),0);

 // A · whole suit assembled, three-quarter context with waist and knees visible.
 await select('suit');
 assert.equal(await kind(),'suit');
 await page.getByRole('button',{name:'Reset view',exact:true}).click();await settle();
 const left=await page.locator('.orbit-left').boundingBox();
 await page.mouse.move(left.x+left.width*.45,left.y+left.height*.55);
 await page.mouse.down();await page.mouse.move(left.x+left.width*.66,left.y+left.height*.5,{steps:18});await page.mouse.up();await settle();
 await page.screenshot({path:'test-results/inspection-A-assembled-suit.png'});

 // B · left knee selected: tree, inspector and chart agree, and the mounted detail is a knee.
 await select('left-knee');
 assert.equal(await kind(),'knee');
 assert.equal(await mode(),'assembled');
 const kneeHeading=await page.locator('.pane-heading-right strong').innerText();
 assert.ok(kneeHeading.startsWith('left knee garment'),kneeHeading);
 assert.match(await page.locator('.selection-heading h3').innerText(),/left knee garment/i);
 assert.match(await page.locator('.plot-heading h2').innerText(),/left knee garment/i);
 const kneeIds=await ids();
 assert.ok(kneeIds.includes('left-thigh')&&kneeIds.includes('left-knee')&&kneeIds.includes('left-shin'),kneeIds.join(','));
 assert.ok(!kneeIds.some(id=>id.startsWith('ball-')||id.startsWith('spacer-')),'stale wrist geometry');
 await page.screenshot({path:'test-results/inspection-B-left-knee.png'});

 // Electrical inputs must survive every inspection control.
 const before={
  time:await page.getByLabel('Simulation time',{exact:true}).inputValue(),
  charge:await page.getByTestId('patch-charge').innerText(),
  density:await page.getByTestId('patch-density').innerText(),
  contact:await page.getByLabel('Contact interface').inputValue()
 };

 // C · same knee and camera in Section, with a local draggable plane and layer labels.
 const cameraBefore=await viewport.getAttribute('data-camera');
 await page.getByRole('button',{name:'Section cut',exact:true}).click();await settle();
 assert.equal(await mode(),'section');
 assert.equal(await amount(),'0');
 assert.equal(await page.locator('.section-labels').count(),1);
 const plane0=await viewport.getAttribute('data-section-plane');
 assert.match(plane0,/^z:/);
 assert.equal(await viewport.getAttribute('data-camera'),cameraBefore);
 await page.screenshot({path:'test-results/inspection-C-left-knee-section.png'});
 await page.getByLabel('Section plane offset').fill('0.35');await settle();
 assert.notEqual(await viewport.getAttribute('data-section-plane'),plane0);
 await page.getByRole('button',{name:'Assembled',exact:true}).click();await settle();
 assert.equal(await mode(),'assembled');
 assert.equal(await page.getByLabel('Section plane offset').count(),0);

 // Ten explode/reassemble cycles restore the immutable assembled transforms.
 await select('wrist');
 assert.equal(await kind(),'wrist');
 const assembled=await pose();
 let explodedDelta=0;
 for(let i=0;i<10;i++){
  await page.getByRole('button',{name:'Explode',exact:false}).click();await settle();
  assert.equal(await mode(),'exploded');
  assert.equal(await amount(),'1');
  if(i===0)explodedDelta=poseDelta(assembled,await pose());
  await page.getByRole('button',{name:'Reassemble',exact:true}).click();await settle();
  assert.equal(await mode(),'assembled');
  assert.equal(await amount(),'0');
  const delta=poseDelta(assembled,await pose());
  assert.ok(delta<1e-3,`cycle ${i+1} assembled delta ${delta}`);
 }
 assert.ok(explodedDelta>1e-3,'explosion did not move any seated part');

 // Exploded wrist → knee must immediately show the assembled knee.
 await page.getByRole('button',{name:'Explode',exact:false}).click();await settle();
 assert.equal(await mode(),'exploded');
 await select('left-knee');
 assert.equal(await mode(),'assembled');
 assert.equal(await amount(),'0');
 assert.equal(await kind(),'knee');
 assert.ok(!(await ids()).some(id=>id.startsWith('ball-')),'wrist remained mounted after knee selection');

 // Rapid wrist → knee → backpack: final selection wins and is assembled.
 await page.evaluate(()=>{for(const id of ['wrist','left-knee','backpack'])document.querySelector(`#tree-${id} button:last-child`)?.click();});
 await settle(12);
 assert.equal(await kind(),'backpack');
 assert.equal(await mode(),'assembled');
 assert.equal(await amount(),'0');
 const packIds=await ids();
 assert.ok(packIds.includes('pack-fan')&&packIds.includes('pack-oxygen')&&packIds.includes('pack-electrical'),packIds.join(','));
 assert.ok(!packIds.some(id=>id.startsWith('ball-')||id==='outer'||id==='inner'),'wrist fully removed');

 // D · explode the wrist, then select the backpack: wrist gone, backpack seated.
 await select('wrist');
 await page.getByRole('button',{name:'Explode',exact:false}).click();await settle();
 assert.equal(await mode(),'exploded');
 await select('backpack');
 assert.equal(await mode(),'assembled');
 assert.equal(await amount(),'0');
 assert.equal(await kind(),'backpack');
 assert.ok(!(await ids()).some(id=>id.startsWith('ball-')||id==='outer'),'wrist removed before backpack screenshot');
 await page.screenshot({path:'test-results/inspection-D-backpack-after-wrist-explode.png'});

 // Back to the knee: simulation time, connectivity and charge are unchanged.
 await select('left-knee');
 assert.equal(await page.getByLabel('Simulation time',{exact:true}).inputValue(),before.time);
 assert.equal(await page.getByTestId('patch-charge').innerText(),before.charge);
 assert.equal(await page.getByTestId('patch-density').innerText(),before.density);
 assert.equal(await page.getByLabel('Contact interface').inputValue(),before.contact);
 assert.deepEqual(errors,[]);
 console.log('PASS assembled default, knee context, section, 10 explode cycles, rapid selection and electrical invariance');
 console.log('screenshots: test-results/inspection-A..D.png');
}finally{await browser.close();}
