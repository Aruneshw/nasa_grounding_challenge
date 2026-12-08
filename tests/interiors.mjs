import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});
const p=await b.newPage({viewport:{width:1920,height:1080}});
const errors=[];p.on('pageerror',e=>errors.push(e.message));
const settle=()=>p.evaluate(()=>new Promise(r=>{let n=0;function f(){if(++n===5)r();else requestAnimationFrame(f)}f()}));
try{
 await p.goto('http://127.0.0.1:4173');
 await p.getByRole('status').filter({hasText:'Opening baseline calculated'}).waitFor({timeout:120000});
 const time=await p.getByLabel('Simulation time',{exact:true}).inputValue();
 const checks=[];
 await p.locator('#tree-backpack button').last().click();await settle();
 // Click the exposed fan housing using its projected detail-scene centre (not its tree row).
 const fanPoint=(await p.locator('.viewport').getAttribute('data-detail-points')).split('|').find(s=>s.startsWith('pack-fan:')).split(':');
 await p.mouse.click(Number(fanPoint[1]),Number(fanPoint[2]));await settle();
 assert.ok(['Fan assembly','Fan impeller'].includes(await p.locator('.selection-heading h3').innerText()));
 checks.push('raycast backpack internal fan');
 await p.mouse.click(480,200);await settle();
 assert.ok(['Helmet / visor','Visor exterior','Helmet frame'].includes(await p.locator('.selection-heading h3').innerText()));
 checks.push('raycast context helmet');
 await p.evaluate(()=>{
  for(const id of ['backpack','helmet','right-boot'])document.querySelector(`#tree-${id} button:last-child`)?.click();
 });
 await settle();
 assert.equal(await p.locator('.selection-heading h3').innerText(),'Right boot');
 assert.ok((await p.locator('.pane-heading-right strong').innerText()).startsWith('Right boot'));
 checks.push('rapid backpack helmet right-boot remains right boot');
 // Breadcrumb must restore the exact detail camera and explode position for the parent assembly.
 await p.locator('#tree-backpack button').last().click();await settle();
 await p.getByLabel('Explosion amount').evaluate(el=>{
  const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
  setter.call(el,'0.42');
  el.dispatchEvent(new Event('input',{bubbles:true}));
  el.dispatchEvent(new Event('change',{bubbles:true}));
 });
 await settle();
 await p.mouse.move(1450,520);await p.mouse.down();await p.mouse.move(1535,470,{steps:8});await p.mouse.up();await settle();
 const camBefore=await p.locator('.viewport').getAttribute('data-camera');
 const explodeBefore=await p.getByLabel('Explosion amount').inputValue();
 await p.locator('#tree-pack-fan button').last().click();await settle();
 assert.ok((await p.locator('.pane-heading-right strong').innerText()).includes('Fan assembly'));
 await p.locator('.pane-heading-right nav button',{hasText:'Life-support backpack'}).click();await settle();
 assert.equal(await p.locator('.viewport').getAttribute('data-camera'),camBefore);
 assert.equal(await p.getByLabel('Explosion amount').inputValue(),explodeBefore);
 checks.push('breadcrumb restores backpack camera and explode');
 // Locate-on-suit for an interior child must highlight its enclosing context instance without errors.
 await p.locator('#tree-pack-fan button').last().click();await settle();
 await p.getByRole('button',{name:'Locate on suit'}).click();await settle();
 assert.deepEqual(errors,[]);
 checks.push('locate on suit for interior child');
 for(const id of ['backpack','pack-back','backpack','pack-fan','pack-impeller','helmet','visor','left-boot','heel','right-elbow','tip','wrist','ball-03','backpack']){
  await p.locator(`#tree-${id} button`).last().click();await settle();
  const name=await p.locator('.selection-heading h3').innerText();
  assert.ok((await p.locator('.pane-heading-right strong').innerText()).includes(name));
  if(['backpack','pack-back','helmet','left-boot','tip','wrist','ball-03'].includes(id))await p.screenshot({path:`test-results/interior-${id}.png`});
  if(id==='backpack'){
   assert.equal(await p.getByText('Parallel bearing paths',{exact:false}).count(),0);
   assert.equal(await p.getByLabel('Contact interface').inputValue(),'');
  }
  checks.push(id);
 }
 // Visor and fingertip patches are labelled as layer sections, not solid parts.
 await p.locator('#tree-visor button').last().click();await settle();
 assert.ok((await p.locator('.pane-heading-right strong').innerText()).includes('layer section'));
 await p.locator('#tree-tip button').last().click();await settle();
 assert.ok((await p.locator('.pane-heading-right strong').innerText()).includes('layer section'));
 checks.push('visor and fingertip layer-section labels');
 // Generic fastener opens a bolt cross-section.
 await p.getByRole('button',{name:'Generic lunar EVA',exact:false}).first().click();await settle();
 await p.locator('#tree-bolt-01 button').last().click();await settle();
 assert.ok((await p.locator('.pane-heading-right strong').innerText()).includes('solid component'));
 checks.push('generic bolt cross-section');
 assert.equal(await p.getByLabel('Simulation time',{exact:true}).inputValue(),time);
 assert.deepEqual(errors,[]);
 await writeFile('test-results/interior-ui.json',JSON.stringify({checks,errors,preservedTime:time},null,2));
 console.log(checks);
}finally{await b.close();}
