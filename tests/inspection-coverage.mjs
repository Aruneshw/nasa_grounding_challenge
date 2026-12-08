import {chromium} from 'playwright';
import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const rows=JSON.parse(await readFile('test-results/inspection-coverage.json','utf8'));
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});
const p=await b.newPage({viewport:{width:1366,height:768}});
const errors=[];p.on('pageerror',e=>errors.push(e.message));
try{
 await p.goto('http://127.0.0.1:4173');
 await p.getByRole('status').filter({hasText:'Opening baseline calculated'}).waitFor({timeout:120000});
 for(const pkg of ['generic','a7lb']){
  await p.getByRole('button',{name:pkg==='generic'?'Generic lunar EVA':'Apollo A7LB',exact:false}).first().click();
  for(const row of rows.filter(r=>r.package===pkg)){
   await p.locator(`#tree-${row.id} button`).last().click();
   const title=await p.locator('.pane-heading-right strong').innerText();
   const name=await p.locator('.selection-heading h3').innerText();
   const contact=await p.getByLabel('Contact interface').inputValue();
   row.uiErrors=[];
   if(!title.includes(name))row.uiErrors.push('title/inspector mismatch');
   if(contact&&!row.contacts.includes(contact))row.uiErrors.push('stale contact');
   if(row.id.startsWith('right-')&&row.node?.includes('left-'))row.uiErrors.push('wrong-side node');
   if(row.group!=='wrist'){
    const labels=(await p.locator('.assembly-labels').allInnerTexts()).join(' ');
    if(/Inner race|Outer race|Balls & spacers|Fabric cuff|Seal/.test(labels))row.uiErrors.push('wrist labels leaked');
   }
  }
 }
 await writeFile('test-results/inspection-coverage.json',JSON.stringify(rows,null,2));
 assert.equal(rows.filter(r=>r.uiErrors?.length).length,0);
 assert.deepEqual(errors,[]);
 console.log(`PASS ${rows.length} tree instances: titles, inspector, contact membership and unrelated wrist labels.`);
}finally{await b.close();}
