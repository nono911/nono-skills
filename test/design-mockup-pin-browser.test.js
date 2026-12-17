import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdtemp, readFile, writeFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {buildProject} from '../plugin/skills/design-mockup/assets/build-project.mjs';
import {chatOutbox,replyChannel} from '../plugin/skills/design-mockup/assets/chat-handoff.mjs';

// Optional browser integration; the shipped starter has no Playwright dependency.
const require=createRequire(import.meta.url);
let chromium;
try { ({chromium}=require('playwright')); } catch(e){if(e.code!=='MODULE_NOT_FOUND'||process.env.JOURNEY_REQUIRE_BROWSER==='1')throw e}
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
  await p.locator('#ds-dialog textarea').fill('feedback '+i);await btn('บันทึก').click();
  await p.locator('#ds-threads').getByText('feedback '+i,{exact:false}).first().waitFor({state:'attached'});
  await p.reload();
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
 const p=await (await b.newContext()).newPage();p.setDefaultTimeout(4000);if(init)await p.addInitScript(init);await p.goto(pathToFileURL(file('index.html')).href);
 const btn=name=>p.getByRole('button',{name,exact:true}),tap=async l=>{const r=await l.boundingBox();await p.mouse.click(r.x+r.width/2,r.y+r.height/2)};
 return {p,build,btn,tap,heading:p.frameLocator('iframe').first().locator('h3')};
}
// Delay only the HTTP acknowledgement; the real outbox has already queued.
async function delayedChat(t){
 const {p}=await reviewFixture(t),ctx=p.context(),sent=[];
 const dir=await mkdtemp(path.join(tmpdir(),'studio-ack-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const html=(await readFile(new URL(p.url()),'utf8')).replace('data-bridge=""','data-bridge="nonce" data-chat="A"');
 let channel,queue,release,queued,posts=0;
 const gate=new Promise(resolve=>release=resolve),accepted=new Promise(resolve=>queued=resolve);
 function restart(){
  channel=replyChannel('A',4321);
  queue=chatOutbox({id:'A',send:async m=>sent.push(JSON.parse(m.split('\n')[1]).pins[0])},'review-test',dir,dir,channel);
 }
 restart();
 const url='http://127.0.0.1/';
 await ctx.route(url,r=>r.fulfill({contentType:'text/html',body:html}));
 await ctx.route(url+'chat',async r=>{
  const result=await queue(r.request().postDataJSON());
  if(++posts===1){queued();await gate}
  await r.fulfill({status:result.status,json:result.body}).catch(()=>{});
 });
 await ctx.route(url+'status',async r=>{
  const result=await queue(r.request().postDataJSON(),'status');
  return r.fulfill({status:result.status,json:result.body});
 });
 await ctx.route(url+'answers',r=>r.fulfill({json:{answers:channel.read(r.request().postDataJSON().tickets)}}));
 await p.goto(url);await p.click('#ds-general');await p.fill('#ds-dialog textarea','Q1');
 await p.click('#ds-send-current');await accepted;
 return {p,sent,release,restart,posts:()=>posts,reply:(i,answer)=>channel.submit({thread:'A',ticket:sent[i].replyTicket,answer})};
}
test('reload before ACK recovers the exact reply without a second chat POST',{skip:!chromium},async t=>{
 const {p,reply,posts,release}=await delayedChat(t);
 try{
  assert(reply(0,'Original answer'));await p.reload();
  await p.locator('#ds-threads button').first().click();
  await p.getByText('Codex · Original answer',{exact:true}).waitFor();
  assert.equal(posts(),1);assert(await p.isDisabled('#ds-send-current'));
 }finally{release()}
});
test('two tabs serialize a follow-up behind a delayed ACK without resending the original',{skip:!chromium},async t=>{
 const {p,sent,release,posts}=await delayedChat(t);
 const other=await p.context().newPage();other.setDefaultTimeout(4000);
 try{
  await other.goto(p.url());await other.locator('#ds-threads button').first().click();
  await other.fill('#ds-dialog textarea','Q2');await other.click('#ds-send-current');
  await other.getByText('คุณ · Q2',{exact:true}).waitFor();
 }finally{release()}
 await other.waitForFunction(()=>document.querySelector('#ds-send-current').textContent==='เข้าคิวแชตแล้ว');
 await p.reload();assert(await p.locator('#ds-threads input').isDisabled());
 assert.equal(posts(),2);assert.equal(sent.length,2);
 assert.match(sent[0].pinUid,/^[a-f0-9-]{36}$/);assert.equal(sent[1].pinUid,sent[0].pinUid);
 assert.equal(sent[1].replyOffset,0);assert.deepEqual(sent[1].replies.map(r=>r.text),['Q2']);
});
test('restart before ACK shows a closed return path instead of waiting forever',{skip:!chromium},async t=>{
 const {p,restart,release,posts}=await delayedChat(t);
 try{
  restart();await p.reload();
  await p.locator('#ds-threads small').filter({hasText:'ตรวจคำตอบในแชต'}).waitFor();
  assert.equal(posts(),1);
 }finally{release()}
});
test('reversed answers stay grouped with the correct message and survive export and reload',{skip:!chromium},async t=>{
 const {p,reply,release,sent}=await delayedChat(t);
 release();await p.locator('#ds-threads small').waitFor();
 await p.fill('#ds-dialog textarea','Q2');await p.click('#ds-send-current');
 await p.waitForFunction(()=>document.querySelector('#ds-send-current').textContent==='เข้าคิวแชตแล้ว');
 assert(reply(1,'A2'));await p.getByText('Codex · A2',{exact:true}).waitFor();
 assert(reply(0,'A1'));await p.getByText('Codex · A1',{exact:true}).waitFor();
 await p.reload();await p.locator('#ds-threads button').first().click();
 assert.deepEqual(await p.locator('.ds-history p').allTextContents(),['Q1','Codex · A1','คุณ · Q2','Codex · A2']);
 const n=await p.evaluate(()=>JSON.parse(reviewNotes('review-test').export()).notes[0]);
 assert.equal(n.replies.find(r=>r.text==='A1').replyTo,sent[0].pinUid);
 assert.equal(n.replies.find(r=>r.text==='A2').replyTo,sent[1].replies[0].key);
});
test('a late reply does not consume or hide a newer unsent question',{skip:!chromium},async t=>{
 const {p,reply,release,posts}=await delayedChat(t);
 release();await p.locator('#ds-threads small').waitFor();
 await p.fill('#ds-dialog textarea','Not sent');await p.getByRole('button',{name:'เก็บไว้ก่อน'}).click();
 await p.getByText('คุณ · Not sent',{exact:true}).waitFor();
 assert(reply(0,'Only Q1'));
 await p.locator('#ds-threads small').filter({hasText:'Codex ตอบแล้ว'}).waitFor();
 assert.match(await p.innerText('#ds-threads'),/ยังมีข้อความรอส่ง/);
 assert(await p.locator('#ds-threads input').isChecked());
 assert.deepEqual(await p.locator('.ds-history p').allTextContents(),['Q1','Codex · Only Q1','คุณ · Not sent']);
 assert.equal(posts(),1);
});
test('Studio sends a pending pin exactly once after navigating during a locked save',{skip:!chromium},async t=>{
 const {p}=await reviewFixture(t),requests=[];
 const html=(await readFile(new URL(p.url()),'utf8')).replace('data-bridge=""','data-bridge="nonce" data-chat="test-chat"');
 await p.route('http://127.0.0.1/',r=>r.fulfill({contentType:'text/html',body:html}));
 await p.route('http://127.0.0.1/chat',r=>{
  const {pins,destination}=r.request().postDataJSON();
  requests.push(pins.map(pin=>pin.feedback));
  return r.fulfill({json:{queued:true,destination,pins:pins.map(pin=>pin.pin)}});
 });
 await p.goto('http://127.0.0.1/');
 await p.evaluate(()=>new Promise(ready=>{
  navigator.locks.request('design-board:v1:review-test',()=>new Promise(release=>{
   window.unlock=release;ready(true);
  }));
 }));
 try{
  await p.click('#ds-general');
  await p.fill('#ds-dialog textarea','First only');
  await p.click('#ds-send-current');
  await p.click('#ds-summary button[data-frame=Other]');
 }finally{await p.evaluate(()=>window.unlock())}
 await p.locator('#ds-threads button').first().waitFor();
 await p.locator('#ds-threads small').filter({hasText:'เข้าคิวแชตแล้ว'}).waitFor();
 assert.deepEqual(requests,[['First only']]);
 assert.equal(await p.inputValue('#ds-select'),'Other');
 assert.equal(await p.isVisible('#ds-dialog'),false);
});
test('a chat answer follows the original layer through navigation and reload, never a new outbound message',{skip:!chromium},async t=>{
 const {p,btn,tap,heading}=await reviewFixture(t),sent=[],answers=[];
 const html=(await readFile(new URL(p.url()),'utf8')).replace('data-bridge=""','data-bridge="nonce" data-chat="A"');
 await p.route('http://127.0.0.1/',r=>r.fulfill({contentType:'text/html',body:html}));
 await p.route('http://127.0.0.1/chat',r=>{
  sent.push(r.request().postDataJSON().pins[0]);
  return r.fulfill({json:{queued:true,destination:'A',pins:[1],tickets:[String(sent.length).repeat(64)]}});
 });
 await p.route('http://127.0.0.1/answers',r=>r.fulfill({json:{answers}}));
 await p.goto('http://127.0.0.1/');
 await tap(heading);await btn('ปักคอมเมนต์').click();
 const field=p.locator('#ds-dialog textarea');
 await field.fill('Which item?');await p.click('#ds-send-current');
 await p.locator('#ds-threads small').waitFor();
 await p.selectOption('#ds-select','Other');
 answers.push({ticket:'1'.repeat(64),answer:'Record 42'});
 await p.locator('#ds-threads small').filter({hasText:'ตอบแล้ว'}).waitFor();
 assert.equal(await p.inputValue('#ds-select'),'Other');assert(!await p.isVisible('#ds-dialog'));
 await p.reload();await p.locator('#ds-threads button').first().click();
 assert.equal(await p.inputValue('#ds-select'),'Main');
 assert.equal(await p.getByText('Codex · Record 42',{exact:true}).count(),1);
 assert(await p.isDisabled('#ds-send-current'));
 await field.fill('Next?');await p.click('#ds-send-current');
 await p.waitForFunction(()=>document.querySelector('#ds-send-current').disabled&&document.querySelector('#ds-threads small'));
 await field.fill('Keep this draft');
 answers.push({ticket:'2'.repeat(64),answer:'Second answer'});
 await p.getByText('Codex · Second answer',{exact:true}).waitFor();
 assert.equal(await field.inputValue(),'Keep this draft');
 assert.equal(sent.length,2);assert.deepEqual(sent[1].replies.map(r=>r.text),['Next?']);
});
test('an older answer after reload does not acknowledge a later follow-up or duplicate a delivered reply',{skip:!chromium},async t=>{
 const {p,btn}=await reviewFixture(t),answers=[];let sends=0;
 const html=(await readFile(new URL(p.url()),'utf8')).replace('data-bridge=""','data-bridge="nonce" data-chat="A"');
 await p.route('http://127.0.0.1/',r=>r.fulfill({contentType:'text/html',body:html}));
 await p.route('http://127.0.0.1/chat',r=>r.fulfill({json:{queued:true,destination:'A',pins:[1],tickets:[String(++sends).repeat(64)]}}));
 await p.route('http://127.0.0.1/answers',r=>r.fulfill({json:{answers}}));
 await p.goto('http://127.0.0.1/');await p.click('#ds-general');
 for(const question of ['First','Second']){
  await p.fill('#ds-dialog textarea',question);
  await btn('ส่งเข้าแชตนี้ ↗').click();
  await p.waitForFunction(()=>document.querySelector('#ds-send-current').textContent==='เข้าคิวแชตแล้ว');
 }
 answers.push({ticket:'1'.repeat(64),answer:'First reply'});
 await p.reload();await p.locator('#ds-threads button').first().click();
 await p.getByText('Codex · First reply',{exact:true}).waitFor();
 assert.equal(await p.innerText('#ds-threads small'),'เข้าคิวแชตแล้ว');
 answers.push({ticket:'2'.repeat(64),answer:'Second reply'});
 await p.getByText('Codex · Second reply',{exact:true}).waitFor();
 assert.equal(await p.innerText('#ds-threads small'),'Codex ตอบแล้ว');
 assert.equal(await p.locator('.ds-history p').count(),4);
 assert.equal(sends,2);
});
test('Studio retains unsent drafts only at their own targets across artboard switches',{skip:!chromium},async t=>{
 const {p,btn,heading,tap}=await reviewFixture(t);
 const field=p.locator('#ds-dialog textarea');
 await p.click('#ds-general');await field.fill('Board draft');
 await p.selectOption('#ds-select','Other');
 await p.click('#ds-general');
 assert.equal(await field.inputValue(),'Board draft');
 await p.selectOption('#ds-select','Main');
 await tap(heading);await btn('ปักคอมเมนต์').click();
 assert.equal(await field.inputValue(),'');
 await field.fill('Main only');
 await p.selectOption('#ds-select','Other');
 await tap(p.frameLocator('iframe').last().locator('h3'));
 assert.equal(await field.inputValue(),'');
 await field.fill('Other only');
 await p.selectOption('#ds-select','Main');await tap(heading);
 assert.equal(await field.inputValue(),'Main only');
 assert.equal(await p.locator('#ds-threads button').count(),0);
 await btn('บันทึก').click();await p.locator('#ds-threads button').waitFor();
 assert.equal(await field.inputValue(),'');
 await field.fill('Pending reply');
 await p.selectOption('#ds-select','Other');
 await p.locator('#ds-threads button').click();
 assert.equal(await field.inputValue(),'Pending reply');
});
const settle=p=>p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))));
test('Studio keeps manual zoom and pan across inspector toggles',{skip:!chromium},async t=>{
 const {p,btn}=await reviewFixture(t);
 await p.selectOption('#ds-select','Main');
 await p.click('#ds-zoom-control');await btn('ซูมเข้า').click();
 await btn('ลากผืนงาน').click();
 await p.mouse.move(300,330);await p.mouse.down();await p.mouse.move(340,385,{steps:6});await p.mouse.up();
 const art=p.locator('iframe').first();
 const before=await art.boundingBox();
 const canvasWidth=async()=>(await p.locator('#ds-view').boundingBox()).width;
 const oldWidth=await canvasWidth();
 const scale=()=>p.locator('#ds-world').evaluate(e=>new DOMMatrix(getComputedStyle(e).transform).a);
 const initial=await scale();
 await p.click('#ds-panel');await settle(p);
 assert.equal(await scale(),initial);
 const expanded=await art.boundingBox();
 assert(Math.abs(expanded.x-before.x-((await canvasWidth())-oldWidth)/2)<.01,'pan should follow the canvas center');
 await p.click('#ds-panel');await settle(p);
 const restored=await art.boundingBox();
 for(const dim of ['x','y','width','height'])assert(Math.abs(restored[dim]-before[dim])<.01);
});
test('Studio long phone discussions leave the pin exposed, also on reopen',{skip:!chromium},async t=>{
 const {p,btn,tap,heading}=await reviewFixture(t);
 await p.setViewportSize({width:390,height:844});
 await p.selectOption('#ds-select','Main');
 await tap(heading);await btn('ปักคอมเมนต์').click();
 await p.fill('#ds-dialog textarea','อยากให้แสดงชื่อช่างที่รับงานตรงนี้ด้วย\n'.repeat(30));
 await btn('บันทึก').click();
 const visiblePin=async()=>{
  const pin=p.locator('#ds-view>.pin');await pin.waitFor();await settle(p);
  const r=await pin.boundingBox(),d=await p.locator('#ds-dialog').boundingBox();
  assert(d.y+d.height<=r.y || d.y>=r.y+r.height,'discussion covers its pin');
  assert(await pin.evaluate(e=>{const r=e.getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===e}));
 };
 await visiblePin();await p.reload();await p.click('#ds-panel');
 await p.locator('#ds-threads button').click();await visiblePin();
 await p.fill('#ds-dialog textarea','ลองอีกครั้ง');await btn('บันทึก').click();
 await p.locator('#ds-dialog').getByText('คุณ · ลองอีกครั้ง').waitFor();await visiblePin();
});
test('review navigator focuses real frames, fits after collapse and dismisses on phones',{skip:!chromium},async t=>{
 const {p,btn}=await reviewFixture(t);
 const panel=btn('แผงรีวิวแบบ'),screen=p.locator('#ds-summary button').filter({hasText:'Other'});
 await screen.click();
 assert.equal(await p.locator('#ds-select').inputValue(),'Other');
 assert.equal(await screen.getAttribute('aria-current'),'true');
 await panel.click();
 await p.setViewportSize({width:390,height:844});
 await panel.click();
 await p.locator('#ds-summary button').filter({hasText:'Main'}).click();
 await p.waitForFunction(()=>document.querySelector('#ds-inspector').hidden);
 assert.equal(await p.locator('#ds-select').inputValue(),'Main');
 const art=await p.locator('iframe').first().boundingBox();
 assert(art.x>=0 && art.x+art.width<=390);
 await p.setViewportSize({width:320,height:600});
 await panel.click();
 await p.keyboard.press('Escape');
 assert.equal(await panel.getAttribute('aria-expanded'),'false');
 const dock=await p.locator('#ds-tools').boundingBox();
 assert(dock.x>=0 && dock.x+dock.width<=320);
 await panel.click();
 await p.click('#ds-general');
 assert(await p.locator('#ds-dialog textarea').evaluate(e=>e===document.activeElement));
});
test('tall artboard stays clear of floating controls in fit and focus', {skip:!chromium},async t=>{
 const {p}=await reviewFixture(t);
 await p.setViewportSize({width:390,height:844});
 await p.locator('iframe').first().evaluate(e=>{e.style.height='1700px'});
 for(const v of ['Main','']){
  await p.selectOption('#ds-select',v);
  const r=await p.locator('iframe').first().boundingBox();
  const head=await p.locator('#ds-head').boundingBox(),bar=await p.locator('#ds-tools').boundingBox();
  assert(r.y>head.y+head.height+18,'caption covered by project switcher');
  assert(r.y+r.height<bar.y-8,'artwork covered by toolbar');
 }
});
test('Studio saves both board comments when two tabs submit together',{skip:!chromium},async t=>{
 const {p}=await reviewFixture(t),other=await p.context().newPage();
 await other.goto(p.url());
 await Promise.all([p,other].map(async (tab,index)=>{
  await tab.click('#ds-general');
  await tab.fill('#ds-dialog textarea','From tab '+index);
 }));
 await Promise.all([p,other].map(async(tab,index)=>{
  await tab.getByRole('button',{name:'บันทึก',exact:true}).click();
  await tab.locator('#ds-threads').getByText('From tab '+index).first().waitFor({state:'attached',timeout:4000});
 }));
 await p.reload();
 for(const i of [0,1])assert.match(await p.locator('#ds-threads').textContent(),new RegExp('From tab '+i));
});
test('Studio keeps an unsuccessful send and batches only checked pins', {skip:!chromium},async t=>{
 const {p,btn}=await reviewFixture(t),requests=[];
 const html=(await readFile(new URL(p.url()),'utf8')).replace('data-bridge=""','data-bridge="nonce" data-chat="test-chat"');
 await p.route('http://studio.test/',r=>r.fulfill({contentType:'text/html',body:html}));
 await p.route('http://studio.test/chat',async r=>{
  const ids=r.request().postDataJSON().pins.map(n=>n.pin);requests.push(ids);
  await r.fulfill({status:requests.length===1?502:200,json:{queued:true,destination:'test-chat',pins:ids}});
 });
 await p.goto('http://studio.test/');
 async function note(text,action){await p.locator('#ds-general').click();await p.locator('#ds-dialog textarea').fill(text);await btn(action).click();await p.locator('#ds-dialog').getByText(text,{exact:true}).waitFor();await btn('ปิดเธรด').click()}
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
 try{
  await p.locator('#ds-dialog').getByText('Original',{exact:true}).waitFor();
  await field.fill('Follow-up');await btn('เก็บไว้ก่อน').click();
  await p.locator('#ds-dialog').getByText('คุณ · Follow-up',{exact:true}).waitFor();
 }finally{release()}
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
 await p.locator('#ds-threads button').waitFor({state:'attached'});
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
 async function save(){await p.locator('#ds-dialog textarea').fill('feedback');await btn('บันทึก').click();await p.locator('#ds-dialog').getByText('feedback',{exact:true}).waitFor();await btn('ปิดเธรด').click()}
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
 await btn('↑ ชั้นแม่').click();await btn('↓ ชั้นลูก').click();await btn('ปักคอมเมนต์').click();await p.locator('#ds-dialog textarea').fill('icon');await btn('บันทึก').click();
 await p.locator('#ds-threads button').waitFor({state:'attached'});await p.reload();
 await p.locator('#ds-threads button').click();assert.equal(await f.locator('section').getAttribute('data-record'),'B');
 const outline=await p.locator('#ds-selection').boundingBox(),actual=await svg.boundingBox();
 for(const key of ['x','y','width','height'])assert(Math.abs(outline[key]-actual[key])<1);
 await btn('ปิดเธรด').click();await svg.evaluate(e=>e.remove());await p.locator('#ds-threads button').click();assert.equal(await p.locator('#ds-dialog').isVisible(),false);assert.match(await p.locator('#ds-msg').innerText(),/ไม่พบจุดเดิม/);
});
