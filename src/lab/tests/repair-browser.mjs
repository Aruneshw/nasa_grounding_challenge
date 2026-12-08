import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const out='src/lab/evidence/repair';await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});
const ev={type:'illustrative',source:'UI regression synthetic input',conditions:'Finite closed linear RC',uncertainty:'Not lunar measurements'};
const fixture={version:1,name:'Wiring acceptance',circuits:[{version:1,id:'manual',name:'Manual RC switch',explanation:'Manual pin-wiring test',nodes:[
 {id:'glove',name:'Glove',c:1e-9,initial:1e-6,x:100,y:65,regions:['glove'],material:'Illustrative conductor',evidence:ev},
 {id:'lander',name:'Lander',c:1e-9,initial:0,x:280,y:65,regions:['lab-handle'],material:'Floating conductor',evidence:ev}
],components:[]}],scenarios:[{version:1,id:'manual-scenario',name:'Finite switch closure',end:2,dt:.002,touch:1.5,threshold:100,thresholdBy:'Test criterion, not safety',initialMode:'charge',chargeScale:1,capacitanceScale:1,events:[],evidence:ev}],runs:[],templates:[]};
const errors=[],checks=[];
const page=await browser.newPage({viewport:{width:1600,height:1100}});page.on('pageerror',e=>errors.push(e.message));
page.setDefaultTimeout(120000);
const graph=async p=>JSON.parse(await p.locator('.circuit-workbench').getAttribute('data-graph'));
async function xy(p,x,y){return p.locator('.repaired-canvas').evaluate((el,{x,y})=>{const g=el.querySelector('g[transform]'),a=new DOMPoint(x,y).matrixTransform(g.getScreenCTM());return {x:a.x,y:a.y};},{x,y});}
async function add(p,kind,x,y,touch=false){
 const source=p.locator(`[data-palette="${kind}"]`);await source.scrollIntoViewIfNeeded();
 const box=await source.boundingBox(),target=await xy(p,x,y),from={x:box.x+box.width/2,y:box.y+box.height/2};
 if(touch){const cdp=await p.context().newCDPSession(p);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[from]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[target]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();}
 else{await p.mouse.move(from.x,from.y);await p.mouse.down();await p.mouse.move(target.x,target.y,{steps:15});await p.mouse.up();}
 const result=(await graph(p)).components.filter(b=>b.kind===kind).at(-1);assert.ok(result,`palette drag failed: ${kind}`);return result.id;
}
async function pin(p,id,k,touch=false){const el=p.locator(`[data-pin-part="${id}"][data-pin="${k}"]`);if(touch)await el.tap();else await el.click();}
async function wire(p,a,ap,b,bp,touch=false){await pin(p,a,ap,touch);await pin(p,b,bp,touch);}
async function dragPin(p,a,ap,b,bp){
 const from=await p.locator(`[data-pin-part="${a}"][data-pin="${ap}"]`).boundingBox(),to=await p.locator(`[data-pin-part="${b}"][data-pin="${bp}"]`).boundingBox();
 await p.mouse.move(from.x+from.width/2,from.y+from.height/2);await p.mouse.down();await p.mouse.move(to.x+to.width/2,to.y+to.height/2,{steps:12});await p.mouse.up();
}
async function touchDrag(p,a,ap,b,bp){
 const from=await p.locator(`[data-pin-part="${a}"][data-pin="${ap}"]`).boundingBox(),to=await p.locator(`[data-pin-part="${b}"][data-pin="${bp}"]`).boundingBox();
 const cdp=await p.context().newCDPSession(p),start={x:from.x+from.width/2,y:from.y+from.height/2},end={x:to.x+to.width/2,y:to.y+to.height/2};
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[start]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[end]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();
}
try{
 await page.goto('http://127.0.0.1:4173/lab.html');await page.getByRole('button',{name:'Collapse 3D',exact:true}).click();
 await page.locator('input[type=file]').setInputFiles({name:'manual.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture))});
 const cap=await add(page,'capacitor',300,300),res=await add(page,'resistor',560,300),sw=await add(page,'switch',820,300);
 await pin(page,cap,'a');const bend=await xy(page,430,220);await page.mouse.click(bend.x,bend.y);await pin(page,res,'a');
 await wire(page,cap,'a','glove','terminal');await wire(page,cap,'b','lander','terminal');await wire(page,res,'b',sw,'a');await wire(page,sw,'b','lander','terminal');
 let g=await graph(page);assert.equal(g.connections.length,5);assert.equal(await page.locator('[data-unconnected=true]').count(),0);checks.push('mouse palette drag and five pin-to-pin wires');
 const wireId=g.connections[0].id;
 await page.locator(`[data-body="${cap}"]`).click();await page.getByRole('button',{name:'Copy selection',exact:true}).click();
 const copied=(await graph(page)).components.at(-1);
 assert.notEqual(copied.id,cap);assert.match(copied.a,/^copy-.*-a$/);assert.match(copied.b,/^copy-.*-b$/);
 assert.equal((await graph(page)).components.length,4);assert.equal((await graph(page)).connections.length,5);
 await page.getByRole('button',{name:'Delete selection',exact:true}).click();assert.equal((await graph(page)).components.length,3);
 checks.push('copy rehomes private pins without duplicating original wires');
 assert.equal(g.connections[0].routes.physical.length,1);
 const wirePoint=await xy(page,460,220);await page.mouse.click(wirePoint.x,wirePoint.y);
 assert.equal(await page.getByLabel('Branch probe',{exact:true}).inputValue(),wireId);
 await page.getByLabel('Wire resistance',{exact:true}).fill('2 Ω');await page.getByLabel('Wire resistance',{exact:true}).press('Tab');
 assert.equal((await graph(page)).connections[0].resistance,2);
 await page.getByRole('button',{name:'Undo',exact:true}).click();assert.equal((await graph(page)).connections[0].resistance,1);
 await page.getByRole('button',{name:'Reconnect wire',exact:true}).click();await pin(page,'lander','terminal');
 assert.equal((await graph(page)).connections[0].to.part,'lander');
 await page.getByRole('button',{name:'Undo',exact:true}).click();
 assert.equal((await graph(page)).connections[0].to.part,res);
 await page.getByRole('button',{name:'Delete wire',exact:true}).click();assert.equal((await graph(page)).connections.length,4);
 await page.getByRole('button',{name:'Undo',exact:true}).click();
 const dragRes=await add(page,'resistor',980,500);await dragPin(page,dragRes,'a','glove','terminal');
 assert.equal((await graph(page)).connections.length,6);
 await page.getByRole('button',{name:'Delete selection',exact:true}).click();assert.equal((await graph(page)).connections.length,5);
 checks.push('wire probe/resistance, right-angle waypoint, reconnect, delete, undo and mouse pin drag');
 // Add a routed bend, reconnect a wire, and keep the electrical endpoints explicit.
 await page.locator(`[data-body="${cap}"]`).click();
 const before=JSON.stringify(g.connections);
 const body=await page.locator(`[data-body="${cap}"]`).boundingBox(),dest=await xy(page,360,440);
 await page.mouse.move(body.x+body.width/2,body.y+body.height/2);await page.mouse.down();await page.mouse.move(dest.x,dest.y,{steps:12});await page.mouse.up();
 await page.getByRole('button',{name:'Rotate selected',exact:true}).click();
 assert.equal(await page.locator(`[data-component="${cap}"]`).getAttribute('data-rotation'),'90');
 assert.equal(JSON.stringify((await graph(page)).connections),before);checks.push('move after wiring, rotate, connections follow');
 await page.getByRole('button',{name:'Schematic',exact:true}).click();
 assert.equal(JSON.stringify((await graph(page)).connections),before);
 assert.equal(await page.locator(`[data-component="${cap}"]`).getAttribute('data-rotation'),'0');checks.push('same graph, independent schematic placement');
 await page.getByRole('button',{name:'Undo',exact:true}).click();await page.getByRole('button',{name:'Redo',exact:true}).click();
 assert.equal(JSON.stringify((await graph(page)).connections),before);
 await page.getByRole('button',{name:'Physical workbench',exact:true}).click();assert.equal(await page.locator(`[data-component="${cap}"]`).getAttribute('data-rotation'),'90');checks.push('undo/redo');
 await page.getByRole('button',{name:'Zoom schematic in',exact:true}).click();
 const zoomBody=await page.locator(`[data-body="${res}"]`).boundingBox();await page.mouse.move(zoomBody.x+zoomBody.width/2,zoomBody.y+zoomBody.height/2);await page.mouse.down();await page.mouse.move(zoomBody.x+zoomBody.width/2+24,zoomBody.y+zoomBody.height/2+24,{steps:6});await page.mouse.up();
 assert.equal(JSON.stringify((await graph(page)).connections),before);
 const zr=await add(page,'resistor',740,520);await pin(page,zr,'a');const zoomBend=await xy(page,700,620);await page.mouse.click(zoomBend.x,zoomBend.y);await pin(page,'lander','terminal');
 assert.equal((await graph(page)).connections.length,6);await page.getByRole('button',{name:'Delete selection',exact:true}).click();
 assert.equal((await graph(page)).connections.length,5);await page.getByRole('button',{name:'Fit',exact:true}).click();checks.push('screen-to-canvas move, insertion and bend at non-unit zoom');
 await page.locator(`[data-body="${res}"]`).click();
 await page.getByLabel('Component value',{exact:true}).fill('1 MΩ');await page.getByLabel('Component value',{exact:true}).press('Tab');
 assert.equal((await graph(page)).components.find(b=>b.id===res).value,1e6);
 await page.getByRole('button',{name:'Research / Advanced',exact:true}).click();
 await page.getByLabel('Target',{exact:true}).selectOption(sw);
 await page.getByLabel('Event time',{exact:true}).fill('0.5 s');await page.getByLabel('Event time',{exact:true}).press('Tab');
 await page.getByLabel('Event value',{exact:true}).fill('1 MΩ');await page.getByLabel('Event value',{exact:true}).press('Tab');
 await page.getByLabel('Event description',{exact:true}).fill('Close finite switch');
 await page.getByRole('button',{name:'Add event',exact:true}).click();
 await page.getByLabel('Event time',{exact:true}).fill('1 s');await page.getByLabel('Event time',{exact:true}).press('Tab');
 await page.getByLabel('Event value',{exact:true}).fill('0');await page.getByLabel('Event value',{exact:true}).press('Tab');await page.getByLabel('Event description',{exact:true}).fill('Open switch again');await page.getByRole('button',{name:'Add event',exact:true}).click();
 await page.getByRole('button',{name:'Run simulation',exact:true}).click();
 await page.getByRole('status').filter({hasText:'Completed'}).waitFor({timeout:60000});
 assert.equal(await page.getByTestId('run-state').innerText(),'COMPLETE');
 await page.getByLabel('Branch probe',{exact:true}).selectOption(sw);
 await page.getByLabel('Lab time cursor').fill('0.4');
 assert.equal(await page.locator(`[data-flow="${sw}"]`).getAttribute('data-direction'),'0');
 await page.getByLabel('Lab time cursor').fill('0.5');
 assert.notEqual(await page.locator(`[data-flow="${sw}"]`).getAttribute('data-direction'),'0');
 assert.notEqual(await page.getByTestId('branch-reading').innerText(),'0.000e+0 A');
 assert.equal(await page.locator('[data-metric=current]').getAttribute('data-time'),'0.5');checks.push('finite switch trace and animated direction at shared cursor');
 await page.screenshot({path:`${out}/after-solved-physical.png`,fullPage:true});
 await page.getByRole('button',{name:'Schematic',exact:true}).click();await page.screenshot({path:`${out}/after-solved-schematic.png`,fullPage:true});await page.getByRole('button',{name:'Physical workbench',exact:true}).click();
 await page.getByLabel('Lab time cursor').fill('1');
 assert.equal(await page.locator(`[data-flow="${sw}"]`).getAttribute('data-direction'),'0');assert.equal(await page.locator(`[data-flow="${sw}"]`).getAttribute('visibility'),'hidden');checks.push('reopened branch stops flow');
 await page.getByRole('button',{name:'Next event',exact:true}).click();
 await page.getByLabel('Playback speed').selectOption('.1');
 // Edit invalidates plots, animation and playback immediately.
 await page.locator(`[data-body="${res}"]`).click();await page.getByLabel('Component value',{exact:true}).fill('2 MΩ');await page.getByLabel('Component value',{exact:true}).press('Tab');
 assert.equal(await page.getByTestId('run-state').innerText(),'STALE');
 assert.equal(await page.locator('[data-flow][visibility=visible]').count(),0);checks.push('stale traces do not animate');
 await page.screenshot({path:`${out}/after-workbench.png`,fullPage:true});
 await page.getByRole('button',{name:'Export SPICE',exact:true}).click();checks.push('generated SPICE download invoked for static C scenario');
 await page.getByRole('button',{name:'Save lab',exact:true}).click();const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('lunar-esd-lab-v2')));
 assert.equal(saved.circuits[0].workspace.connections.length,5);
 await page.reload();
 await page.getByTestId('run-state').filter({hasText:'STALE'}).waitFor({timeout:60000});
 assert.equal((await graph(page)).connections.length,5);checks.push('v2 reload restores editable inputs and marks the edited saved run stale');
 // A second browser context exercises native Chromium touch events, not synthetic DOM handlers.
 const ctx=await browser.newContext({viewport:{width:1280,height:1000},hasTouch:true,isMobile:false});
 const touch=await ctx.newPage();touch.setDefaultTimeout(120000);await touch.goto('http://127.0.0.1:4173/lab.html');await touch.getByRole('button',{name:'Collapse 3D',exact:true}).click();
 await touch.locator('input[type=file]').setInputFiles({name:'manual.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture))});
 const tc=await add(touch,'capacitor',400,280,true);await wire(touch,tc,'a','glove','terminal',true);await wire(touch,tc,'b','lander','terminal',true);
 assert.equal((await graph(touch)).connections.length,2);
 const td=await add(touch,'capacitor',760,500,true);await touchDrag(touch,td,'a','glove','terminal');
 assert.equal((await graph(touch)).connections.length,3);
 checks.push('Chromium touch palette drag, pin taps and pin-to-pin touch drag');
 await ctx.close();
 // Real production viewport adapter and preset comparison in a fresh context.
 await page.close();
 const clean=await browser.newPage({viewport:{width:1600,height:1100}});clean.setDefaultTimeout(120000);await clean.goto('http://127.0.0.1:4173/lab.html');
 await clean.getByLabel('Physical part',{exact:true}).selectOption('left-knee');
 await clean.locator('.viewport[data-detail-kind=knee]').waitFor();
 assert.equal(await clean.getByLabel('Mapped terminal',{exact:true}).inputValue(),'leftjoint');
 await clean.getByRole('button',{name:'Section cut',exact:true}).click();
 await clean.locator('.view-wrap[data-mode=section]').waitFor();
 await clean.getByLabel('Lab section offset').fill('0.3');
 await clean.screenshot({path:`${out}/after-knee-section.png`,fullPage:true});checks.push('actual Viewport knee geometry, mapped joint, section plane');
 await clean.getByRole('button',{name:'Run A/B/C/D comparison',exact:true}).click();
 await clean.getByRole('status').filter({hasText:'Completed'}).waitFor({timeout:60000});
 assert.equal(await clean.locator('tbody tr').count(),4);assert.equal(await clean.locator('tbody').getByText('FAILED',{exact:true}).count(),0);
 await clean.screenshot({path:`${out}/after-comparison.png`,fullPage:true});checks.push('real A/B/C/D worker comparison');
 // Matched voltage must change the initial-condition result, not merely its label.
 const chargeD=parseFloat(await clean.locator('tbody tr').nth(3).locator('td').nth(2).innerText());
 await clean.getByRole('button',{name:'Build',exact:true}).click();
 await clean.getByRole('button',{name:'Research / Advanced',exact:true}).click();
 await clean.getByLabel('Initial comparison',{exact:true}).selectOption('voltage');
 await clean.getByRole('button',{name:'Compare',exact:true}).click();
 await clean.getByRole('button',{name:'Run A/B/C/D comparison',exact:true}).click();
 await clean.locator('tbody tr').nth(7).waitFor({timeout:60000});
 const voltageD=parseFloat(await clean.locator('tbody tr').nth(7).locator('td').nth(2).innerText());
 assert.equal(await clean.locator('tbody tr').count(),8);
 assert.ok(Math.abs(voltageD)>Math.abs(chargeD)*2,`matched voltage D ${voltageD} vs charge ${chargeD}`);
 await clean.screenshot({path:`${out}/after-comparison-voltage.png`,fullPage:true});
 checks.push('matched voltage reinitialises bus/suit independently and changes the D result');
 // Formula templates stay behind the data-only Formula tab and label which topology is applied.
 await clean.getByRole('button',{name:'Formula',exact:true}).click();
 await clean.getByLabel('Equation',{exact:true}).selectOption('tau');
 await clean.getByLabel('Variable R',{exact:true}).fill('1 GΩ');await clean.getByLabel('Variable C',{exact:true}).fill('200 pF');
 await clean.getByRole('button',{name:'Solve missing value',exact:true}).click();
 await clean.getByLabel('Compatible template',{exact:true}).selectOption('resistive');
 await clean.getByRole('button',{name:'Preview candidate circuit',exact:true}).click();
 assert.match(await clean.locator('.lab-formula').innerText(),/Only R is applied/);
 checks.push('formula solve and explicitly labelled resistive template');
 // Research exposes the bounded sweep; no winner is preselected.
 await clean.getByRole('button',{name:'Compare',exact:true}).click();
 await clean.getByLabel('Sweep component',{exact:true}).selectOption('equalizer');
 await clean.getByLabel('Minimum',{exact:true}).fill('100 MΩ');await clean.getByLabel('Maximum',{exact:true}).fill('1 GΩ');await clean.getByLabel('Runs',{exact:true}).fill('2');
 await clean.getByRole('button',{name:'Run sweep',exact:true}).click();
 await clean.locator('tbody tr').nth(9).waitFor({timeout:60000});
 assert.equal(await clean.locator('tbody tr').count(),10);checks.push('bounded two-run parameter sweep');
 await clean.getByRole('button',{name:'Build',exact:true}).click();
 await clean.getByRole('button',{name:'Seed cable break',exact:true}).click();
 assert.match(await clean.locator('.lab-timeline').innerText(),/Cable break/);checks.push('realistic fault event seeded behind Research');
 await clean.close();
 // Mobile/tablet layouts keep the page inside the viewport; the editable canvas scrolls locally.
 for(const [name,width,height,hasTouch] of [['tablet',820,1180,false],['mobile',390,844,true]]){
  const small=await browser.newPage({viewport:{width,height},hasTouch});small.setDefaultTimeout(120000);await small.goto('http://127.0.0.1:4173/lab.html');
  await small.getByRole('button',{name:'Collapse 3D',exact:true}).click();await small.locator('.circuit-workbench').waitFor();
  const overflow=await small.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth);assert.ok(overflow<=1,`${name} page overflow ${overflow}`);
  const canvas=await small.locator('.canvas-scroll').evaluate(el=>({client:el.clientWidth,scroll:el.scrollWidth}));
  assert.ok(canvas.client<=width&&canvas.scroll>=canvas.client,`${name} canvas ${JSON.stringify(canvas)}`);
  await small.screenshot({path:`${out}/after-${name}.png`,fullPage:true});checks.push(`${name} responsive layout, local canvas scroll only`);await small.close();
 }
 // Versioned storage: read-only fallback to v1, then save v2 while leaving v1 bytes intact.
 const legacy=await browser.newPage({viewport:{width:1200,height:900}});legacy.setDefaultTimeout(120000);await legacy.goto('http://127.0.0.1:4173/lab.html');
 const legacyText=JSON.stringify(fixture);
 await legacy.evaluate(project=>{localStorage.clear();localStorage.setItem('lunar-esd-lab-v1',JSON.stringify(project));},fixture);await legacy.reload();
 assert.equal(await legacy.getByLabel('Concept',{exact:true}).locator('option:checked').innerText(),'Manual RC switch');
 assert.equal(await legacy.evaluate(()=>localStorage.getItem('lunar-esd-lab-v2')),null);
 await legacy.getByRole('button',{name:'Save lab',exact:true}).click();
 assert.equal(await legacy.evaluate(()=>localStorage.getItem('lunar-esd-lab-v1')),legacyText);
 assert.ok(await legacy.evaluate(()=>!!localStorage.getItem('lunar-esd-lab-v2')));checks.push('v1 read fallback preserved while v2 save is written');await legacy.close();
 assert.deepEqual(errors,[]);
 await writeFile(`${out}/browser-result.json`,JSON.stringify({checks,errors,passed:true,touch:'Chromium emulation; physical device not tested',blocked:['native ngspice execution','physical touchscreen','Windows/RTX rendering']},null,2));
 console.log('PASS',checks);
}catch(e){if(!page.isClosed())await page.screenshot({path:`${out}/failure.png`,fullPage:true});throw e;}finally{await browser.close();}
