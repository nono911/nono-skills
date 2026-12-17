import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const helper = readFileSync(new URL('../plugin/skills/design-mockup/assets/review-notes.js', import.meta.url), 'utf8');
function host(disk = new Map()) {
  const context = vm.createContext({ localStorage: { getItem: k => disk.get(k) ?? null, setItem: (k,v) => disk.set(k,v) } });
  vm.runInContext(helper, context);
  return () => context.reviewNotes('queue');
}
const pin = { screen: 'returns', title: 'Returns', action: 'reason', label: 'Why?', x: .3, y: .6, text: 'Where is the reason?' };

test('pre-rename pins retain their identity, replies and review state when a new answer is saved',()=>{
  const key='design-board:v1:queue';
  const original={...pin,id:17,pinUid:'thread17',record:'WO-1047',targetBy:'id',
    replies:[{key:'question',author:'reviewer',text:'อันเดิม'}],review:{status:'agreed',detail:'Keep'}};
  const disk=new Map([[key,JSON.stringify({schema:1,board:'queue',notes:[original]})]]);
  const db=host(disk)();
  db.acceptAnswer({board:'queue',pin:17,pinUid:'thread17',record:original.record,screen:pin.screen,
    component:pin.action,targetBy:'id',feedback:pin.text,replyTo:'question',key:'answer',answer:'คำตอบใหม่'});
  const updated={...original,replies:[...original.replies,{key:'answer',author:'agent',text:'คำตอบใหม่',replyTo:'question'}]};
  assert.deepEqual(JSON.parse(host(disk)().export()).notes,[updated]);
  assert.deepEqual(JSON.parse(disk.get(key)).notes,[updated]);
  assert.equal(disk.size,1);
});

test('stale tabs rebase new pins and thread changes before saving or exporting',()=>{
  const open=host(),a=open(),b=open();
  const first=a.add(pin),second=b.add({...pin,text:'other'});
  assert.notEqual(first,second);
  a.reply(first,{key:'alpha',author:'reviewer',text:'A'});
  b.reply(first,{key:'beta',author:'reviewer',text:'B'});
  a.setReview(first,'agreed','Keep');
  assert.equal(b.export(),open().export());
  assert.deepEqual(JSON.parse(b.export()).notes.map(n=>[n.text,n.replies?.length]),[[pin.text,2],['other',undefined]]);
});

test('an id-addressed pin keeps its target type on reply and interchange',()=>{
  const db=host()(),id=db.add({...pin,targetBy:'id',action:'save',record:'WO-1047'});
  const copy=host()();copy.import(db.export());
  const packet={...JSON.parse(copy.handoff(id).split('\n').slice(1).join('\n')),key:'answer',answer:'OK'};
  assert.equal(packet.targetBy,'id');
  assert.throws(()=>copy.acceptAnswer({...packet,targetBy:undefined}));
  copy.acceptAnswer(packet);assert.equal(copy.all[0].replies[0].text,'OK');
});

test('thread messages merge by key; a returned answer is neither approval nor a new pin',()=>{
  const open=host(),db=open(),id=db.add({...pin,scope:'decision',topic:'why',record:'r1',state:'edit'});
  const original=db.export();
  db.reply(id,{key:'one',author:'reviewer',text:'Please explain'});
  const selected=JSON.parse(db.handoff(id).split('\n').slice(1).join('\n'));
  assert.equal(selected.replies[0].text,'Please explain');
  const packet={...selected,key:'two',answer:'The reason is optional.'};
  for(const patch of [{topic:'other'},{component:null},{feedback:'other'},{board:'other'},{record:'r2'},{state:'list'},{screen:'other'}]){
    assert.throws(()=>db.acceptAnswer({...packet,...patch}));
  }
  db.acceptAnswer(packet);db.acceptAnswer(packet);db.import(original);
  const restored=open().all[0];
  assert.deepEqual(Array.from(restored.replies,r=>r.author),['reviewer','agent']);
  assert.equal(restored.review,undefined);assert.equal(restored.text,pin.text);
  assert.throws(()=>db.acceptAnswer({...packet,answer:'silently replaced'}));
  const copy=host()();copy.import(original);copy.import(db.export());assert.equal(copy.export(),db.export());
});

test('board-wide discussion has no synthetic point; it does not include other threads',()=>{
  const db=host()();db.add(pin);const id=db.add({...pin,scope:'board',action:null,screen:'overview',text:'Overall?'});
  const p=JSON.parse(db.handoff(id).split('\n').slice(1).join('\n'));
  assert.equal(p.feedback,'Overall?');assert.equal(p.scope,'board');assert.equal(p.point,undefined);
  assert.throws(()=>db.reply(id,{key:'a',text:' ',author:'reviewer'}));
});

test('handoff identifies only the selected record and preserves its verbatim feedback after reopen', () => {
  const open = host(), db = open();
  db.add({...pin, record:'r17', state:'edit', text:'not selected'});
  const id=db.add({...pin, record:'r18', state:'edit', text:'ปรับตรงนี้\nไม่ใช่อีกแถว'});
  const payload=JSON.parse(open().handoff(id).split('\n').slice(1).join('\n'));
  assert.deepEqual(payload,{board:'queue',pin:id,screen:pin.screen,title:pin.title,state:'edit',record:'r18',component:'reason',label:pin.label,feedback:'ปรับตรงนี้\nไม่ใช่อีกแถว'});
  assert.throws(()=>db.handoff(99));
});

test('same numbered feedback keeps its wording and target across review, reopen and exchange', () => {
  const open = host(), db = open(), id = db.add(pin), original = db.export();
  assert.equal(db.all[0].review, undefined);
  db.setReview(id, 'proposed', 'Show reason next to the returned item');
  assert.equal(open().all[0].review.status, 'proposed');
  db.setReview(id, 'changed-in-mockup', 'Reason is visible in the return state');
  const copy = host()();
  copy.import(original);
  copy.import(db.export());
  copy.import(original); // An older export must not erase the outcome.
  copy.import(db.export()); // Reimport is idempotent.
  assert.deepEqual(JSON.parse(copy.export()).notes, [{ ...pin, id, review: { status: 'changed-in-mockup', detail: 'Reason is visible in the return state' } }]);
});

test('invalid or conflicting outcomes cannot overwrite a local decision or original feedback', () => {
  const db = host()(), id = db.add(pin);
  db.setReview(id, 'agreed', 'Keep the note with its item');
  const before = db.export();
  for (const patch of [{text:'replacement'}, {review:{status:'agreed',detail:'different'}}, {review:{status:'shipped',detail:'unsupported'}}]) {
    const payload = JSON.parse(before);
    Object.assign(payload.notes[0], patch);
    assert.throws(() => db.import(JSON.stringify(payload)));
  }
  assert.throws(() => db.setReview(99,'proposed','unknown pin'));
  assert.throws(() => db.setReview(id,'agreed',' '));
  assert.equal(db.export(),before);
});
