import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdtemp, readFile, writeFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {buildProject} from '../plugin/skills/design-board/assets/build-project.mjs';

// Optional browser integration; the shipped starter has no Playwright dependency.
const require=createRequire(import.meta.url);
let chromium;
try { ({chromium}=require('playwright')); } catch(e){if(e.code!=='MODULE_NOT_FOUND')throw e}
test('a nested control keeps its identity, record and thread across reload', {skip: !chromium}, async t=>{
 const dir=await mkdtemp(path.join(tmpdir(),'studio-pin-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 await writeFile(path.join(dir,'canvas.json'),JSON.stringify({artboards:[{file:'Main.dc.html',x:0,y:0,w:800,h:450,title:'Orders'}]}));
 await writeFile(path.join(dir,'Main.dc.html'),`<!doctype html><section data-key="detail" data-record="A"><button id="save"><span>Save</span></button><label>Memo<input name="memo"></label><button>Unidentified</button></section>
 <button data-key="save">Key collision</button><button>Duplicate</button><button>Duplicate</button>
 <script>document.addEventListener('studio:restore',e=>document.querySelector('section').dataset.record=e.detail.record)</script>`);
 await buildProject(dir,'pin-test');
 const b=await chromium.launch(process.env.STUDIO_CHROME_CHANNEL?{channel:process.env.STUDIO_CHROME_CHANNEL}:{});t.after(()=>b.close());
 const p=await b.newPage();await p.goto(pathToFileURL(path.join(dir,'index.html')).href);
 const f=p.frameLocator('iframe'),btn=name=>p.getByRole('button',{name,exact:true});
 for(const [i,selector,tag] of [[0,'#save span','BUTTON'],[1,'input','INPUT']]){
  await f.locator('section').evaluate(e=>{e.dataset.record='B'});
  if(i===0){assert.equal(await p.locator('#ds-tools button').first().getAttribute('data-tool'),'select');assert.equal(await p.locator('[data-tool=select]').getAttribute('aria-pressed'),'true');await f.locator('#save').evaluate(e=>e.onclick=()=>{e.dataset.fired='yes'})}else await btn('ปักคอมเมนต์').click();
  const r=await f.locator(selector).boundingBox();await p.mouse.click(r.x+r.width/2,r.y+r.height/2);
  if(i===0){const ring=p.locator('#ds-selection');assert(await ring.isVisible());assert.equal(await f.locator('#save').getAttribute('data-fired'),null);assert.equal(await p.locator('#ds-dialog').isVisible(),false);const first=await ring.boundingBox(),leaf=await f.locator('#save span').boundingBox();assert(Math.abs(first.width-leaf.width)<1);await btn('↑ ชั้นแม่').click();await btn('ปักคอมเมนต์').click();assert.equal(await f.locator('.ds-hit').getAttribute('id'),'save')}
  await p.locator('#ds-dialog textarea').fill('feedback '+i);await btn('บันทึก').click();await p.reload();
  await p.locator('#ds-threads button').first().click();const hit=f.locator('.ds-hit');
  assert.equal(await hit.evaluate(e=>e.tagName),tag);assert.equal(await hit.evaluate(e=>e.closest('[data-record]').dataset.record),'B');
  assert.equal(await hit.evaluate(e=>e.id||e.name),i?'memo':'save');await btn('ปิดเธรด').click();
 }
 await btn('ปักคอมเมนต์').click();const r=await f.getByText('Duplicate').first().boundingBox();await p.mouse.click(r.x+r.width/2,r.y+r.height/2);
 assert.equal(await p.locator('#ds-dialog').isVisible(),false);assert.match(await p.locator('#ds-msg').textContent(),/เฉพาะ/);
});

async function reviewFixture(t,init){
 const dir=await mkdtemp(path.join(tmpdir(),'studio-review-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const file=n=>path.join(dir,n),artboards=['Main','Other'].map((n,i)=>({file:n+'.dc.html',title:n,x:i*520,y:0,w:460,h:240}));
 await writeFile(file('canvas.json'),JSON.stringify({artboards}));
 const page=title=>'<section data-key="card" data-record="42"><h3 class="heading">'+title+'</h3><button id="save">Save</button></section>';
 const build=async title=>{await writeFile(file('Main.dc.html'),page(title));await buildProject(dir,'review-test')};
 await writeFile(file('Other.dc.html'),page('Other heading'));await build('Schedule visit');
 const b=await chromium.launch(process.env.STUDIO_CHROME_CHANNEL?{channel:process.env.STUDIO_CHROME_CHANNEL}:{});t.after(()=>b.close());
 const p=await b.newPage();p.setDefaultTimeout(4000);if(init)await p.addInitScript(init);await p.goto(pathToFileURL(file('index.html')).href);
 const btn=name=>p.getByRole('button',{name,exact:true}),tap=async l=>{const r=await l.boundingBox();await p.mouse.click(r.x+r.width/2,r.y+r.height/2)};
 return {p,build,btn,tap,heading:p.frameLocator('iframe').first().locator('h3')};
}
test('Studio keeps an unsuccessful send and batches only checked pins', {skip:!chromium},async t=>{
 const {p,btn}=await reviewFixture(t),requests=[];
 const html=(await readFile(new URL(p.url()),'utf8')).replace('data-bridge=""','data-bridge="nonce" data-chat="test-chat"');
 await p.route('http://studio.test/',r=>r.fulfill({contentType:'text/html',body:html}));
 await p.route('http://studio.test/chat',async r=>{
  const ids=r.request().postDataJSON().pins.map(n=>n.pin);requests.push(ids);
  await r.fulfill({status:requests.length===1?502:200,json:{queued:true,destination:'test-chat',pins:ids}});
 });
 await p.goto('http://studio.test/');
 async function note(text,action){await p.locator('#ds-general').click();await p.locator('#ds-dialog textarea').fill(text);await btn(action).click();await btn('ปิดเธรด').click()}
 await note('one','ส่งเข้าแชตนี้ ↗');await p.getByText(/ยังยืนยันการส่งไม่ได้/).waitFor();
 await note('two','เก็บไว้ก่อน');await note('three','เก็บไว้ก่อน');assert.deepEqual(requests,[[1]]);
 await p.getByRole('checkbox',{name:'เลือกหมุด 2 เพื่อส่ง'}).uncheck();
 await btn('ส่ง 2 หมุดเข้าแชตนี้ ↗').click();await p.getByText('เข้าคิวแชตแล้ว 2 หมุด',{exact:true}).waitFor();
 assert.deepEqual(requests,[[1],[1,3]]);await p.reload();
 assert.equal(await p.locator('#ds-threads input:disabled').count(),2);
 assert.equal(await p.getByRole('checkbox',{name:'เลือกหมุด 2 เพื่อส่ง'}).isEnabled(),true);
});
test('a saved follow-up stays selected after the previous revision is acknowledged', {skip:!chromium},async t=>{
 const {p,btn}=await reviewFixture(t),requests=[];let release;
 const gate=new Promise(resolve=>{release=resolve});
 const html=(await readFile(new URL(p.url()),'utf8')).replace('data-bridge=""','data-bridge="nonce" data-chat="A"');
 await p.route('http://127.0.0.1/',r=>r.fulfill({contentType:'text/html',body:html}));
 await p.route('http://127.0.0.1/chat',async r=>{const {pins}=r.request().postDataJSON();requests.push(pins);if(requests.length===1)await gate;await r.fulfill({json:{queued:true,destination:'A',pins:[1]}})});
 await p.goto('http://127.0.0.1/');await p.locator('#ds-general').click();
 const field=p.locator('#ds-dialog textarea');await field.fill('Original');await btn('ส่งเข้าแชตนี้ ↗').click();
 try{await field.fill('Follow-up');await btn('เก็บไว้ก่อน').click()}finally{release()}
 await p.waitForFunction(()=>!document.querySelector('#ds-threads input').disabled);
 assert(await p.locator('#ds-threads input').isChecked());await btn('ปิดเธรด').click();
 await btn('ส่ง 1 หมุดเข้าแชตนี้ ↗').click();await p.waitForFunction(()=>document.querySelector('#ds-threads small'));
 assert.deepEqual(requests[1][0].replies.map(r=>r.text),['Follow-up']);
});
test('a single long Thai thread can queue every reply without exceeding the transport limit', {skip:!chromium},async t=>{
 const {p}=await reviewFixture(t),sent=[];
 const html=(await readFile(new URL(p.url()),'utf8')).replace('data-bridge=""','data-bridge="nonce" data-chat="A"');
 await p.route('http://studio.test/',r=>r.fulfill({contentType:'text/html',body:html}));
 await p.route('http://studio.test/chat',async r=>{if(r.request().postDataBuffer().length>64000)return r.fulfill({status:413});sent.push(r.request().postDataJSON().pins[0]);await r.fulfill({json:{queued:true,destination:'A',pins:[1]}})});
 await p.goto('http://studio.test/');await p.evaluate(()=>localStorage.setItem('design-board:v1:review-test',JSON.stringify({schema:1,board:'review-test',notes:[{id:1,scope:'board',title:'review-test',screen:'overview',action:null,label:'Overview',x:.5,y:.5,text:'original',replies:Array.from({length:13},(_,i)=>({author:'reviewer',key:String(i),text:'ก'.repeat(1800)}))}]})));await p.reload();
 await p.locator('#ds-threads input').check();
 for(let i=0;i<15;i++){if(await p.locator('#ds-threads small').count())break;const res=p.waitForResponse('http://studio.test/chat');await p.locator('#ds-send-batch').click();assert.equal((await res).status(),200);await p.waitForFunction(()=>!document.querySelector('#ds-send-batch').textContent.includes('กำลัง'));if(i===0){await p.reload();assert(await p.locator('#ds-threads input').isChecked());assert.match(await p.locator('#ds-threads').innerText(),/ยังมีข้อความรอส่ง/)}}
 assert.equal(await p.locator('#ds-threads small').count(),1);assert(sent.length>1);assert.deepEqual(sent.flatMap(n=>n.replies.map(r=>r.key)),Array.from({length:13},(_,i)=>String(i)));
});
test('replaying two saved label edits settles at the last value', {skip:!chromium},async t=>{
 const {p}=await reviewFixture(t,()=>{
  if(window!==top)return;
  localStorage.setItem('studio-edits:review-test',JSON.stringify(['First','Final'].map(value=>({screen:'Main',record:'42',state:'',action:'save',targetBy:'id',kind:'label',value}))));
  // Bound a broken observer so a regression fails instead of hanging Chrome.
  window.replays=0;window.MutationObserver=class extends MutationObserver{constructor(fn){super((ms,o)=>{if(ms.some(m=>m.target.id==='save')&&++window.replays>=16)return;fn(ms,o)})}};
 });
 assert.equal(await p.frameLocator('iframe').first().locator('#save').innerText(),'Final');
 assert((await p.evaluate(()=>window.replays))<16,'label mutations did not settle');
});
test('reopen refuses a different unkeyed heading of the same shape', {skip:!chromium},async t=>{
 const {p,btn,heading,tap,build}=await reviewFixture(t);await tap(heading);await btn('ปักคอมเมนต์').click();
 await p.locator('#ds-dialog textarea').fill('Original heading only');await btn('บันทึก').click();
 await build('Cancel invoice');await p.reload();await p.locator('#ds-threads button').click();
 assert.equal(await p.locator('#ds-dialog').isVisible(),false);assert.match(await p.locator('#ds-msg').innerText(),/ไม่พบจุดเดิม/);
});
test('switching artboards clears selection before commenting', {skip:!chromium},async t=>{
 const {p,btn,heading,tap}=await reviewFixture(t);await tap(heading);await p.locator('#ds-select').selectOption('Other');
 await btn('ปักคอมเมนต์').click();assert.equal(await p.locator('#ds-dialog').isVisible(),false);
 await tap(p.frameLocator('iframe').last().locator('h3'));assert.equal(await p.locator('#ds-dialog strong').innerText(),'Other heading');
});
test('direct comment and Select then Comment store identical layer addresses', {skip:!chromium},async t=>{
 const {p,btn,tap,heading}=await reviewFixture(t);await tap(heading);await btn('ปักคอมเมนต์').click();
 async function save(){await p.locator('#ds-dialog textarea').fill('feedback');await btn('บันทึก').click();await btn('ปิดเธรด').click()}
 await save();await tap(heading);await save();
 const notes=await p.evaluate(()=>JSON.parse(localStorage.getItem('design-board:v1:review-test')).notes);
 assert.equal(notes.length,2);for(const key of ['screen','record','state','action','targetBy','label'])assert.equal(notes[0][key],notes[1][key],key);
});

test('Select restores an unkeyed SVG layer, not its surrounding button or a different record', {skip: !chromium}, async t=>{
 const dir=await mkdtemp(path.join(tmpdir(),'studio-layer-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 await writeFile(path.join(dir,'canvas.json'),JSON.stringify({artboards:[{file:'Main.dc.html',x:0,y:0,w:450,h:300,title:'Review'}]}));
 await writeFile(path.join(dir,'Main.dc.html'),`<section data-key="row" data-record="A"><button id="save" style="padding:20px"><svg style="pointer-events:none" width="28" height="28" viewBox="0 0 20 20"><circle cx="10" cy="10" r="8"/></svg> Save</button></section><script>document.addEventListener('studio:restore',e=>document.querySelector('section').dataset.record=e.detail.record)</script>`);
 await buildProject(dir,'layer-test');
 const b=await chromium.launch(process.env.STUDIO_CHROME_CHANNEL?{channel:process.env.STUDIO_CHROME_CHANNEL}:{});t.after(()=>b.close());
 const p=await b.newPage(),btn=name=>p.getByRole('button',{name,exact:true}),f=p.frameLocator('iframe');await p.goto(pathToFileURL(path.join(dir,'index.html')).href);
 await f.locator('section').evaluate(e=>e.dataset.record='B');const svg=f.locator('svg'),r=await svg.boundingBox();await p.mouse.click(r.x+r.width/2,r.y+r.height/2);
 await btn('↑ ชั้นแม่').click();await btn('↓ ชั้นลูก').click();await btn('ปักคอมเมนต์').click();await p.locator('#ds-dialog textarea').fill('icon');await btn('บันทึก').click();await p.reload();
 await p.locator('#ds-threads button').click();assert.equal(await f.locator('section').getAttribute('data-record'),'B');
 const outline=await p.locator('#ds-selection').boundingBox(),actual=await svg.boundingBox();
 for(const key of ['x','y','width','height'])assert(Math.abs(outline[key]-actual[key])<1);
 await btn('ปิดเธรด').click();await svg.evaluate(e=>e.remove());await p.locator('#ds-threads button').click();assert.equal(await p.locator('#ds-dialog').isVisible(),false);assert.match(await p.locator('#ds-msg').innerText(),/ไม่พบจุดเดิม/);
});
