import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});
const p=await b.newPage({viewport:{width:1920,height:1080}});
await p.goto('http://127.0.0.1:4173');
await p.getByRole('status').filter({hasText:'Opening baseline calculated'}).waitFor({timeout:120000});
await p.getByLabel('Explosion amount').fill('0');
const settle=()=>p.evaluate(()=>new Promise(r=>{let n=0;function f(){if(++n===8)r();else requestAnimationFrame(f)}f()}));
await settle();
const left=await p.locator('.orbit-left').boundingBox();
await p.screenshot({path:'/tmp/waist-front.png',clip:{x:left.x,y:left.y+180,width:left.width,height:420}});
// orbit left pane ~60deg
await p.mouse.move(left.x+left.width*.5,left.y+left.height*.55);
await p.mouse.down();await p.mouse.move(left.x+left.width*.78,left.y+left.height*.55,{steps:20});await p.mouse.up();await settle();
await p.screenshot({path:'/tmp/waist-side.png',clip:{x:left.x,y:left.y+180,width:left.width,height:420}});
await p.mouse.move(left.x+left.width*.5,left.y+left.height*.55);
await p.mouse.down();await p.mouse.move(left.x+left.width*.78,left.y+left.height*.55,{steps:20});await p.mouse.up();await settle();
await p.screenshot({path:'/tmp/waist-back.png',clip:{x:left.x,y:left.y+180,width:left.width,height:420}});
await b.close();
