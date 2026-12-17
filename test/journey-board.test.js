import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {build} from '../plugin/skills/journey-board/scripts/build.mjs';

const step={id:'pick',title:'Select',text:'Choose a room',image:'screen.png',viewport:'390',observed:'Visible'};
const flow={id:'main',title:'Booking',ac:'AC-1',status:'PASSED',guide:true,steps:[step]};
async function fixture(t){
 const dir=await mkdtemp(path.join(tmpdir(),'jr-'));
 t.after(async()=>{const {rm}=await import('node:fs/promises');await rm(dir,{recursive:true,force:true})});
 await writeFile(path.join(dir,'screen.png'),Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64'));
 const spec={id:'room',title:'Rooms </script><script>alert(1)</script>',context:'Sample',source:'private-build',flows:[structuredClone(flow)]};
 return {dir,spec,render:async(guide=false)=>{
  const file=path.join(dir,'journey.json');
  await writeFile(file,JSON.stringify(spec));
  return readFile(await build(file,guide),'utf8');
 }};
}
test('offline board escapes input and guide includes only approved passing paths without QA data',async t=>{
 const {render,spec}=await fixture(t);
 spec.flows.push({id:'retry',title:'Private path',ac:'AC-2',status:'BLOCKED',gap:'No account',steps:[]});
 const html=await render();
 assert.ok(html.includes('data:image/png;base64,') && html.includes('private-build') && html.includes('No account'));
 assert.ok(!html.includes('</script><script>alert'));
 const guide=await render(true);
 assert.ok(guide.includes('Choose a room'));
 for(const text of ['private-build','Private path','AC-1','No account','"observed":'])assert.ok(!guide.includes(text));
});
test('rejects misleading passes, broken branches and invalid evidence',async t=>{
 const {render,spec}=await fixture(t);
 for(const changes of [{steps:[]},{steps:[{...step,image:undefined}]},{steps:[step,step]},
   {steps:[{...step,branch:{flow:'missing',step:'x',label:'Go'}}]},{status:'FAILED'},{status:'UNKNOWN'}]){
  spec.flows=[{...flow,...changes}];
  await assert.rejects(render());
 }
 spec.flows=[{...flow,status:'FAILED',guide:false}];
 assert.ok((await render()).includes('FAILED'));
 await assert.rejects(render(true));
});
test('never embeds files from outside the evidence root or disguised text',async t=>{
 const {dir,spec,render}=await fixture(t);
 await writeFile(path.join(dir,'text.png'),'not an image');
 const names=['../other.png','text.png'];
 if(process.platform!=='win32'){
  await symlink(import.meta.filename,path.join(dir,'escape.png'));
  names.push('escape.png');
 }
 for(const image of names){
  spec.flows[0].steps=[{...step,image}];
  await assert.rejects(render());
 }
});

test('CLI through a linked skill directory actually produces both files',async t=>{
 const {dir,spec}=await fixture(t);
 const skill=fileURLToPath(new URL('../plugin/skills/journey-board/',import.meta.url));
 await symlink(skill,path.join(dir,'skill'),process.platform==='win32'?'junction':'dir');
 await writeFile(path.join(dir,'journey.json'),JSON.stringify(spec));
 for(const guide of [false,true]){
  const args=['skill/scripts/build.mjs','journey.json',...(guide?['--guide']:[])];
  const out=execFileSync(process.execPath,args,{cwd:dir,encoding:'utf8'}).trim();
  const name=guide?'guide.html':'index.html';
  assert.equal(path.basename(out),name);
  assert.match(await readFile(path.join(dir,name),'utf8'),/Choose a room/);
  assert.throws(()=>execFileSync(process.execPath,args,{cwd:dir,stdio:'pipe'}),/Command failed/);
 }
});

let chromium;
try { ({chromium}=createRequire(import.meta.url)('playwright')); }
catch (e) { if(e.code!=='MODULE_NOT_FOUND'||process.env.JOURNEY_REQUIRE_BROWSER==='1')throw e; }
async function board(t,width=1200){
 const {dir,spec,render}=await fixture(t);
 spec.flows.unshift({...flow,id:'internal',guide:false,status:'FAILED',
  steps:Array.from({length:6},(_,i)=>({...step,id:'s'+i,title:'Check '+i,...(i<5?{next:'Next'}:{})}))});
 await render();
 const browser=await chromium.launch({channel:process.env.STUDIO_CHROME_CHANNEL});
 t.after(()=>browser.close());
 const context=await browser.newContext({viewport:{width,height:820}});
 const open=async()=>{
  const p=await context.newPage();
  p.setDefaultTimeout(4000);
  await p.goto(pathToFileURL(path.join(dir,'index.html')).href);
  if(width<=760)await p.click('#map');
  await p.selectOption('#paths','internal');
  await p.waitForFunction(()=>[...document.querySelectorAll('.node img')].every(i=>i.naturalWidth&&i.closest('.node').style.width));
  return p;
 };
 return {open,page:await open()};
}
test('two tabs preserve both pins even when saving together',{skip:!chromium},async t=>{
 const {page,open}=await board(t), second=await open();
 async function draft(p,index,text){
  await p.click('#pin');
  await p.locator('.node .card').nth(index).click();
  await p.fill('textarea',text);
 }
 await draft(page,0,'first tab');
 await draft(second,1,'second tab');
 await Promise.all([page,second].map(async p=>{await p.click('#save');await p.waitForSelector('#memo',{state:'hidden'})}));
 await page.reload();
 assert.deepEqual((await page.locator('.pin').allTextContents()).sort(),['1','2']);
 assert.equal(await page.locator('.node').nth(0).locator('.pin').getAttribute('title'),'first tab');
 assert.equal(await page.locator('.node').nth(1).locator('.pin').getAttribute('title'),'second tab');
});
test('dragging a screenshot pans without opening it; clicking still enlarges',{skip:!chromium},async t=>{
 const {page:p}=await board(t);
 const img=p.locator('.node img').first(),r=await img.boundingBox();
 await p.mouse.move(r.x+10,r.y+10);await p.mouse.down();
 await p.mouse.move(r.x+70,r.y+10,{steps:8});await p.mouse.up();
 assert.equal(await p.isVisible('#zoomed'),false);
 assert.ok((await img.boundingBox()).x>r.x+50);
 await img.click();assert.ok(await p.isVisible('#zoomed'));
});
test('walkthrough and review remember independent steps and history',{skip:!chromium},async t=>{
 const {page:p}=await board(t);
 await p.click('#next');await p.click('#next');await p.click('#plus');
 const zoom=await p.innerText('#scale');
 await p.click('#walk');
 assert.equal(await p.inputValue('#paths'),'main');
 assert.equal(await p.locator('#paths option').count(),1);
 await p.click('#map');
 assert.equal(await p.inputValue('#paths'),'internal');
 assert.equal(await p.innerText('#scale'),zoom);
 assert.equal(await p.innerText('h1'),'Check 2');
 await p.click('#back');assert.equal(await p.innerText('h1'),'Check 1');
});
test('zoom out after fitting a long path on a narrow screen never zooms in',{skip:!chromium},async t=>{
 const {page:p}=await board(t,320);
 const width=async()=>(await p.locator('.node img').first().boundingBox()).width;
 await p.click('#fit');const fit=await width();
 await p.click('#minus');assert.ok(await width()<fit);
 await p.click('#plus');assert.ok(Math.abs(await width()-fit)<1);
});
test('offline walkthrough opens, branches, returns and isolates review pins',{skip:!chromium},async t=>{
 const {dir,render,spec}=await fixture(t);
 spec.flows.push({...flow,id:'second',title:'Alternate',steps:[{...step,title:'Changed'}]});
 spec.flows[0].steps[0].branch={flow:'second',step:'pick',label:'Switch'};
 await render();await render(true);
 const browser=await chromium.launch(process.env.STUDIO_CHROME_CHANNEL?{channel:process.env.STUDIO_CHROME_CHANNEL}:{});
 t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const open=name=>page.goto(pathToFileURL(path.join(dir,name+'.html')).href);
 await open('guide');
 assert.equal(await page.textContent('h1'),'Select');
 assert.ok(await page.isVisible('#focus img'));
 assert.ok(!await page.isVisible('#map'));
 await page.click('#branch');
 assert.equal(await page.textContent('h1'),'Changed');
 await page.click('#back');
 assert.equal(await page.textContent('h1'),'Select');
 await page.setViewportSize({width:1200,height:820});
 await open('index');
 await page.click('#pin');
 await page.locator('.card img:visible').first().click();
 await page.fill('textarea','Pin here');
 await page.click('#save');
 await page.locator('.pin').waitFor();
 await page.reload();
 assert.equal(await page.locator('.pin').count(),1);
 await page.click('#walk');
 assert.equal(await page.locator('.pin').count(),0);
 assert.deepEqual(errors,[]);
});

test('HTML team build reports structural counts without dumping evidence or changing stdout',async t=>{
 const {dir,spec}=await fixture(t);
 spec.start='walk';
 spec.flows[0].steps=[{...step,next:'Choose',rect:[0,0,.5,1],
   branch:{label:'Skip',flow:'main',step:'done',rect:[.5,0,.5,1]}},{...step,id:'done'}];
 await writeFile(path.join(dir,'journey.json'),JSON.stringify(spec));
 const cli=fileURLToPath(new URL('../plugin/skills/journey-board/scripts/build.mjs',import.meta.url));
 const {spawnSync}=await import('node:child_process');
 const r=spawnSync(process.execPath,[cli,'journey.json','--html'],{cwd:dir,encoding:'utf8'});
 assert.equal(r.status,0,r.stderr);
 assert.equal(path.basename(r.stdout.trim()),'index.html');
 assert.deepEqual(JSON.parse(r.stderr),{start:'walk',images:1,steps:2,branches:1,hotspots:2});
});

test('team walkthrough rejects a typo or a start with no captures',async t=>{
 const {spec,render}=await fixture(t);
 spec.start='walK';
 await assert.rejects(render(),/start/);
 spec.start='walk';
 spec.flows=[{...flow,status:'BLOCKED',gap:'No capture',guide:false,steps:[]}];
 await assert.rejects(render(),/capture/);
});

test('team walkthrough starts on both widths, keeps failed branches and leaves public guide filtered',{skip:!chromium},async t=>{
 const {dir,spec,render}=await fixture(t);
 spec.start='walk';
 spec.flows[0].ac='Expected the same selected item and appointment time on the final receipt';
 spec.flows[0].steps=[
  {...step,next:'Continue',rect:[0,0,.5,1],branches:[
   {label:'Alternate',flow:'via',step:'receipt',rect:[.5,0,.5,1]}]},
  {...step,id:'done',title:'Correct'}];
 spec.flows.push({...flow,id:'via',guide:false,status:'FAILED',steps:[{...step,id:'receipt',title:'Wrong item'}]},
  {...flow,id:'missing',guide:false,status:'BLOCKED',gap:'No access',steps:[]});
 await render();
 const guide=await render(true);
 for(const text of ['Alternate','Wrong item','No access','private-build'])assert.ok(!guide.includes(text));
 const browser=await chromium.launch({channel:process.env.STUDIO_CHROME_CHANNEL});
 t.after(()=>browser.close());
 for(const width of [1440,390]){
  const p=await browser.newPage({offline:true,viewport:{width,height:844}});
  p.setDefaultTimeout(3000);
  await p.goto(pathToFileURL(path.join(dir,'index.html')).href);
  assert.ok(await p.isVisible('#focus img'),String(width));
  // Give the one-pixel fixture two distinct click targets.
  await p.addStyleTag({content:'#focus img{width:120px}'});
  assert.equal(await p.locator('#paths option').count(),2);
  for(const [action,title] of [['Continue','Correct'],['Alternate','Wrong item']]){
   await p.locator('#focus').getByRole('button',{name:action}).click();
   assert.equal(await p.innerText('h1'),title);
   await p.click('#back');
   assert.equal(await p.innerText('h1'),'Select');
  }
  await p.click('#focus .hot:last-child');
  await p.click('#next');
  assert.equal(await p.innerText('h1'),'Select');
  await p.click('#map');
  assert.equal(await p.locator('#paths option').count(),3);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'map must fit the viewport');
  await p.selectOption('#paths','missing');
  await p.click('#walk');
  assert.equal(await p.innerText('h1'),'Select');
 }
});

for(const width of [390,1440]){
 for(const check of ['evidence','history']){
  test(`private walk ${check} across a failed branch at ${width}`,{skip:!chromium},async t=>{
   const {dir,spec,render}=await fixture(t);
   spec.start='walk';
   spec.flows[0].steps=[{...step,next:'Choose'},{...step,id:'choose',title:'Choose',
     branch:{flow:'retry',step:'receipt',label:'Retry'}}];
   spec.flows.push({...flow,id:'retry',title:'Retry',guide:false,status:'FAILED',
     steps:[{...step,id:'receipt',title:'Receipt',observed:'Expected Pine, saw Bamboo'}]});
   await render();
   const guide=await render(true);
   assert.ok(!guide.includes('Expected Pine, saw Bamboo'));
   const browser=await chromium.launch({channel:process.env.STUDIO_CHROME_CHANNEL});
   t.after(()=>browser.close());
   const p=await browser.newPage({offline:true,viewport:{width,height:844}});
   p.setDefaultTimeout(3000);
   await p.goto(pathToFileURL(path.join(dir,'index.html')).href);
   await p.click('#next');await p.click('#branch');
   assert.equal(await p.innerText('h1'),'Receipt');
   if(check==='evidence'){
    assert.match(await p.innerText('body'),/FAILED/);
    assert.match(await p.innerText('body'),/Expected Pine, saw Bamboo/);
    await p.click('#back');
    assert.match(await p.innerText('body'),/PASSED/);
    assert.doesNotMatch(await p.innerText('body'),/Expected Pine, saw Bamboo/);
   }else{
    await p.reload();
    assert.equal(await p.innerText('h1'),'Receipt');
    assert.ok(await p.isEnabled('#back'));
    await p.click('#back');assert.equal(await p.innerText('h1'),'Choose');
    await p.click('#back');assert.equal(await p.innerText('h1'),'Select');
   }
  });
 }
}

test('branch from an unselected node stays on the map and Back returns to its origin',{skip:!chromium},async t=>{
 const {spec,render,dir}=await fixture(t);
 const main=spec.flows[0];
 main.steps=[{...step,next:'Continue'},{...step,id:'check',next:'Pay',decision:'Ready?',
  branches:[{flow:'retry',step:'pick',label:'Retry',kind:'retry'},{flow:'error',step:'pick',label:'Failure',kind:'error'}]},
  {...step,id:'done'}];
 for(const id of ['retry','error'])spec.flows.push({...flow,id,title:id,status:id==='error'?'FAILED':'PASSED',guide:false});
 await render();
 const b=await chromium.launch();t.after(()=>b.close());
 const p=await b.newPage();p.setDefaultTimeout(2000);
 await p.goto(pathToFileURL(path.join(dir,'index.html')).href);
 assert.equal(await p.locator('.node .branch').count(),2);
 await p.locator('.node .branch').first().click();
 assert.equal(await p.locator('.node').count(),4);
 assert.match(await p.innerText('#status'),/PASSED/);
 await p.goBack();
 assert.match(await p.innerText('#steps'),/2 \/ 3/);
 await p.locator('.node .branch').last().click();
 assert.match(await p.innerText('#status'),/FAILED/);
 assert.equal(await p.evaluate(()=>document.activeElement.tagName),'BUTTON');
 await p.click('#pin');
 await p.locator('.node .card').last().click();
 await p.fill('textarea','Review failure');
 await p.evaluate(()=>document.querySelector('#save').click());
 await p.reload();
 await p.waitForSelector('.pin');
 assert.equal(await p.locator('.pin').count(),1);
 assert.equal(await p.locator('.node').count(),4);
 assert.match(await p.innerText('#status'),/FAILED/);
 assert.ok(await p.isVisible('#minimap'));
 await p.click('#coverage');
 assert.match(await p.innerText('#summary'),/FAILED/);
});

test('guide omits private branch metadata and baseline; malformed hotspots never build',async t=>{
 const {spec,render}=await fixture(t);
 const s=spec.flows[0].steps[0];
 s.branches=[{label:'Private retry',flow:'private',step:'pick',rect:[0,0,2,1]}];
 spec.flows.push({...flow,id:'private',guide:false});
 await assert.rejects(render(),/rect/i);
 s.branches[0].rect=[0,0,.2,.1];
 s.before={image:'screen.png',source:'old build',viewport:s.viewport};
 const html=await render();
 assert.ok(html.includes('old build'));
 const pub=await render(true);
 assert.ok(!pub.includes('Private retry')&&!pub.includes('old build'));
});

test('private design comparison needs matching viewport and keeps before/after available',{skip:!chromium},async t=>{
 const {spec,render,dir}=await fixture(t);
 const s=spec.flows[0].steps[0];
 s.design={source:'private.figcraft #126',image:'screen.png',viewport:'other'};
 await assert.rejects(render(),/design viewport/);
 s.design.viewport=s.viewport;
 s.before={source:'earlier',image:'screen.png',viewport:s.viewport};
 await render();
 assert.ok(!(await render(true)).includes('private.figcraft'));
 const b=await chromium.launch();t.after(()=>b.close());
 const p=await b.newPage();p.setDefaultTimeout(3000);
 await p.goto(pathToFileURL(path.join(dir,'index.html')).href);
 await p.click('#compare');
 assert.match(await p.innerText('#pairs'),/Design \/ captured UI/);
 assert.match(await p.innerText('#pairs'),/private.figcraft/);
 await p.locator('#pairs select').first().selectOption({label:'Before · Select'});
 assert.match(await p.innerText('#pairs'),/Before \/ after/);
});

test('no CLI falls back to HTML; required native fails, never clobbers or silently succeeds',async t=>{
 const {spec,dir}=await fixture(t);
 const cli=fileURLToPath(new URL('../plugin/skills/journey-board/scripts/build.mjs',import.meta.url));
 await writeFile(path.join(dir,'journey.json'),JSON.stringify(spec));
 const run=(...flags)=>execFileSync(process.execPath,[cli,'journey.json',...flags],{cwd:dir,env:{...process.env,PATH:dir},stdio:'pipe'});
 assert.throws(()=>run('--figcraft'),/FigCraft unavailable/);
 assert.match(run().toString(),/index.html/);
 assert.match(run('--guide').toString(),/guide.html/);
});

test('installed FigCraft: auto selects native, reopens captures and links, leaves original intact',
 {skip:process.env.FIGCRAFT_TEST!=='1'},async t=>{
 const {spec,dir}=await fixture(t);
 spec.flows[0].steps=[{...step,next:'Continue',rect:[0,0,1,1],branch:{flow:'retry',step:'pick',label:'Change'}},
   {...step,id:'done'}];
 spec.flows.push({...flow,id:'retry'});
 const file=path.join(dir,'journey.json');
 await writeFile(file,JSON.stringify(spec));
 const cli=fileURLToPath(new URL('../plugin/skills/journey-board/scripts/build.mjs',import.meta.url));
 const output=execFileSync(process.execPath,[cli,file],{encoding:'utf8',stdio:'pipe'});
 assert.match(output,/index.html/);
 const original=await readFile(path.join(dir,'review.figcraft'));
 const run=(ops,input='review.figcraft',out)=>{
   const batch=path.join(dir,'check.json');
   return writeFile(batch,JSON.stringify(ops)).then(()=>execFileSync('figcraft-cli',
    ['run','check.json','--in',input,...out?['--out',out]:[],'--automation-write-root','.'],
    {cwd:dir,encoding:'utf8',stdio:'pipe'}).trim().split('\n').map(l=>JSON.parse(l).result));
 };
 const [play]=await run([{command:'file.exportPrototypeHtml',params:{path:'play.html'}}]);
 assert.equal(play.frames,3);
 assert.deepEqual(play.warnings,[]);
 const html=await readFile(path.join(dir,'play.html'),'utf8');
 // One measured hotspot plus one label-wide control for each of two choices.
 assert.equal(html.match(/<a href=/g)?.length,3);
 const [pin]=await run([{command:'comment.add',params:{x:30,y:240,anchor:true,text:'Check'}}],undefined,'copy.figcraft');
 await run([{command:'comment.reply',params:{id:pin.id,text:'Rechecked'}}],'copy.figcraft','reply.figcraft');
 const [saved]=await run([{command:'comment.list',params:{page:'all'}}],'reply.figcraft');
 assert.equal(saved.comments[0].replies[0].text,'Rechecked');
 assert.equal(saved.comments[0].id,pin.id);
 assert.deepEqual(await readFile(path.join(dir,'review.figcraft')),original);
});

test('explicit handoff sends one verified pin only, with recheck and copy available offline',{skip:!chromium},async t=>{
 const {dir,render}=await fixture(t);
 await render();
 const {start}=await import('../plugin/skills/journey-board/scripts/review-chat.mjs');
 const calls=[];
 const {server,origin}=await start(path.join(dir,'journey.json'),async message=>calls.push(message));
 t.after(()=>server.close());
 assert.equal((await fetch(origin+'/send',{method:'POST'})).status,403);
 const b=await chromium.launch();t.after(()=>b.close());
 const p=await b.newPage();p.setDefaultTimeout(2500);
 await p.goto(origin);
 await p.click('#pin');await p.click('.node .card');
 await p.fill('#memo textarea','Check this');await p.click('#save');
 await p.click('.pin');assert.equal(calls.length,0);
 const send=p.getByText('Send this pin to Codex');
 await send.click();
 await p.getByText('Queued · check the chat').waitFor();
 await p.keyboard.press('Escape');await p.click('.pin');await send.click();
 await p.getByText('Unconfirmed · check chat first').waitFor();
 assert.equal(calls.length,1);
 assert.equal(JSON.parse(calls[0].split('\n').at(-1)).feedback,'Check this');
 await p.fill('#thread textarea[placeholder]','Verified');await p.click('#thread button:text("Save recheck")');
 await p.reload();await p.click('.pin');
 assert.match(await p.innerText('#thread'),/Verified/);
 await p.goto(pathToFileURL(path.join(dir,'index.html')).href);
 assert.equal(await send.count(),0);
});
