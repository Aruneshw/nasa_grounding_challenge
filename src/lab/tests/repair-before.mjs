import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
const out='src/lab/evidence/repair';
await mkdir(out,{recursive:true});
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});
try{
 const p=await b.newPage({viewport:{width:1600,height:1000}});
 await p.goto('http://127.0.0.1:4173/lab.html');
 await p.getByRole('heading',{name:'Lunar ESD Testing Lab',exact:true}).waitFor();
 await p.screenshot({path:`${out}/before.png`,fullPage:true});
 await p.getByLabel('Component palette').selectOption('capacitor');
 await p.getByRole('button',{name:'Add capacitor',exact:true}).click();
 const pins=await p.locator('[aria-label^="Pin "]').count();
 const physical=await p.getByRole('button',{name:'Physical workbench',exact:true}).count();
 const rotate=await p.getByRole('button',{name:'Rotate selected',exact:true}).count();
 await p.getByRole('button',{name:'Save lab',exact:true}).click();
 const saved=await p.evaluate(()=>JSON.parse(localStorage.getItem('lunar-esd-lab-v1')));
 await writeFile(`${out}/reproduction.json`,JSON.stringify({entry:p.url(),pins,physical,rotate,added:saved.circuits[2].components.at(-1),failure:'Added capacitor has no distinct pin targets, body placement or rotation; no physical/schematic shared-graph view. Scene uses low-quality buildExterior(...,0).'},null,2));
 console.log('Reproduced: capacitor pin targets =',pins,'physical view =',physical,'rotate =',rotate);
}finally{await b.close();}
