import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {bindChat,chatOutbox,replyChannel} from '../plugin/skills/design-mockup/assets/chat-handoff.mjs';
import {randomUUID} from 'node:crypto';

test('read-only receipt recovery never queues, and a restarted channel reports lost return tickets',async t=>{
 const dir=await store(t),sent=[],binding={id:'A',send:async m=>sent.push(m)};
 const start=()=>chatOutbox(binding,'sample','/board',dir,replyChannel('A',4321));
 const queue=start(),request={destination:'A',pins:[{...note(1),pinUid:randomUUID()}]};
 assert.equal((await queue(request,'status')).status,404);
 assert.equal(sent.length,0);
 const ack=await queue(request);
 assert.deepEqual(await queue(request,'status'),ack);
 const replay=await start()(request,'status');
 assert.equal(replay.body.queued,true);
 assert.deepEqual(replay.body.tickets,[null]);
 assert.equal(sent.length,1);
});
test('identical first pins from different browser stores do not share a reply',async t=>{
 const sent=[],channel=replyChannel('A',4321);
 const queue=chatOutbox({id:'A',send:async m=>sent.push(m)},'sample','/board',await store(t),channel);
 const post=pinUid=>queue({destination:'A',pins:[{...note(1),pinUid}]});
 const first=randomUUID(),a=await post(first),b=await post(randomUUID());
 assert.notDeepEqual(a.body.tickets,b.body.tickets);
 assert.deepEqual((await post(first)).body,a.body);
 assert.equal(sent.length,2);
});
test('each queued revision has one thread-bound answer, independent of batch order and receipt replay',async t=>{
 const dir=await store(t),sent=[],channel=replyChannel('A',12345);
 const queue=chatOutbox({id:'A',send:async msg=>sent.push(JSON.parse(msg.split('\n')[1]))},'sample','/board',dir,channel);
 const post=(...pins)=>queue({destination:'A',pins});
 const first=(await post(note(1),note(2))).body;
 const again=(await post(note(2),note(1))).body;
 assert.equal(sent.length,1);assert.deepEqual(again.tickets,[...first.tickets].reverse());
 const [a,b]=first.tickets;
 const ticket=sent[0].pins[1].replyTicket;
 assert.notEqual(a,b);assert.notEqual(ticket,b);
 assert.equal(channel.submit({thread:'B',ticket,answer:'Wrong chat'}),false);
 assert.equal(channel.submit({thread:'A',ticket:b,answer:'Read key'}),false);
 assert.equal(channel.submit({thread:'A',ticket,answer:'Correct'}),true);
 assert.equal(channel.submit({thread:'A',ticket,answer:'Changed'}),false);
 assert.deepEqual(channel.read([a,b]),[{ticket:b,answer:'Correct'}]);
 const follow=(await post({...note(2),replyOffset:0,replies:[{key:'r',author:'reviewer',text:'More'}]})).body.tickets[0];
 assert.notEqual(follow,b);assert.deepEqual(channel.read([follow]),[]);
});
const note=pin=>({pin,board:'sample',screen:'Queue',record:'WO-42',label:'Save',component:'save',feedback:'request '+pin});
async function store(t){const dir=await mkdtemp(path.join(tmpdir(),'studio-ledger-'));t.after(()=>rm(dir,{recursive:true,force:true}));return dir}
test('a new outbox replays the receipt, not the send; uncertain outcomes survive restart',async t=>{
 const dir=await store(t),request={destination:'A',pins:[note(1)]};let calls=0,ambiguous=false;
 const start=()=>chatOutbox({id:'A',send:async()=>{calls++;if(ambiguous)throw Error('lost acknowledgement')}},'sample','/mockup',dir);
 assert.equal((await start()(request)).status,200);assert.equal((await start()(request)).status,200);assert.equal(calls,1);
 ambiguous=true;request.pins=[note(2)];assert.equal((await start()(request)).body.error,'queue not confirmed');
 assert.equal((await start()(request)).body.error,'queue not confirmed');assert.equal(calls,2);
});
test('binding requires explicit enablement and the originating thread UUID',async()=>{
 assert.equal(await bindChat({CODEX_THREAD_ID:'last'}),null);
 assert.equal(await bindChat({NONO_STUDIO_CHAT:'1',CODEX_THREAD_ID:'most recent'}),null);
 assert.equal(await bindChat({NONO_STUDIO_CHAT:'1'}),null);
});
test('a second Studio cannot claim an in-flight pin or strand unrelated pins in its batch',async t=>{
 const dir=await store(t),calls=[];let release,ready;
 const gate=new Promise(r=>release=r),started=new Promise(r=>ready=r);
 const open=()=>chatOutbox({id:'A',send:async msg=>{calls.push(JSON.parse(msg.split('\n')[1]).pins.map(p=>p.pin));ready();await gate}},'sample','/board',dir);
 const post=(q,...ids)=>q({destination:'A',pins:ids.map(note)}),other=open(),first=post(open(),1);await started;
 try{assert.equal((await post(other,2,1)).body.error,'queue not confirmed')}finally{release()}
 assert.equal((await first).status,200);assert.equal((await post(other,2,1)).status,200);
 assert.deepEqual(calls,[[1],[2]]);
});
test('single and batch handoffs address only bound chat and skip accepted revisions',async t=>{
 const messages=[],queue=chatOutbox({id:'A',send:async m=>messages.push(m)},'sample','/mockup',await store(t));
 const post=(ids,destination='A')=>queue({pins:ids.map(note),destination});
 assert.equal((await post([1],'B')).status,409);assert.equal(messages.length,0);
 assert.equal((await post([1])).status,200);assert.equal((await post([1])).status,200);
 assert.equal((await post([1,2,4])).status,200);assert.equal(messages.length,2);
 const data=messages.map(m=>JSON.parse(m.split('\n').slice(1).join('\n')));
 assert.deepEqual(data.map(d=>d.pins.map(p=>p.pin)),[[1],[2,4]]);assert.equal(data[1].pins[1].record,'WO-42');
 assert.equal((await queue({destination:'A',pins:[{...note(2),replies:[{author:'reviewer',text:'Change that'}]}]})).status,200);
 assert.equal(messages.length,3);
});
test('definite launch failure allows retry and concurrent sends do not acquire a success receipt',async t=>{
 let finish,fail=true,started;const ready=new Promise(r=>started=r);
 const queue=chatOutbox({id:'A',send:async()=>{if(fail)throw Object.assign(Error(),{code:'ENOENT'});started();await new Promise(r=>finish=r)}},'sample','/board',await store(t));
 const request={destination:'A',pins:[note(1)]};assert.equal((await queue(request)).status,503);fail=false;
 const send=queue(request);await ready;assert.equal((await queue(request)).status,409);finish();
 assert.deepEqual((await send).body,{queued:true,destination:'A',pins:[1]});
 assert.equal((await queue({...request,pins:[note(2),note(2)]})).status,400);
});
