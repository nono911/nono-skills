import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createServer} from 'node:net';
import {dispatch,handle,revision,preflight} from '../plugin/skills/design-mockup/scripts/live-comments.mjs';

const pin={id:7,frame:1,anchor:1,x:21,y:17,text:'Rename',agent:false,resolved:false,replies:[]};
const box=(x,width)=>({x,y:0,width,height:44});
const label={id:4,type:'TEXT',characters:'Save',absoluteBounds:box(10,52)};
const button={id:3,type:'COMPONENT',absoluteBounds:box(0,120),children:[label]};
function mock(p=pin) {
  const frame={id:1,type:'FRAME',children:[
    {id:2,type:'FRAME',absoluteBounds:box(0,280),children:[structuredClone(button)]},
    {...label,id:5,absoluteBounds:box(180,60)}
  ]};
  const edits=[];
  const item=structuredClone(p);
  const client={item,frame,edits,comments:async()=>[structuredClone(item)],
    run:async(command,params)=>{
      const find=n=>n.id===params?.id?n:n.children?.map(find).find(Boolean);
      if(command==='node.get') {
        const node=structuredClone(find(frame));
        // Desktop sends geometry, not characters, visibility or interactions.
        if(node.children)node.children=node.children.map(({children,id,name,type,absoluteBounds})=>
          ({id,name,type,absoluteBounds,childCount:children?.length}));
        return node;
      }
      edits.push(command);
      if(command==='text.set') find(frame).characters=params.text;
      if(command==='comment.reply') item.replies.push({agent:true,text:params.text});
      if(command==='file.save' && edits.length===client.failAt)throw Error('disk full');
    }
  };
  const op=(...args)=>handle(client,['7',revision(p),...args]);
  return {client,op,control:frame.children[0].children[0]};
}
test('nested component: accept a unique button label from padding; reject overlapping labels',async()=>{
  const {op,control}=mock({...pin,x:99});
  await op('text','4','Save','Submit');
  assert.equal(control.children[0].characters,'Submit');
  const a=mock();
  a.client.frame.children.push({...label,id:99});
  await assert.rejects(a.op('text','99','Save','Other'));
  assert.deepEqual(a.client.edits,[]);
});
test('overlapping direct children cannot be disambiguated by the requested ID',async()=>{
  const {client,op}=mock();
  client.frame.children=[label,{...label,id:6}];
  await assert.rejects(op('text','4','Save','Submit'),/ambiguous/i);
  assert.deepEqual(client.edits,[]);
});
test('user edits during last comment check are not overwritten',async()=>{
  const {client,op}=mock();
  client.frame.children=[structuredClone(label)];
  let loads=0;
  client.comments=async()=>{
    if(++loads===2)client.frame.children[0].characters='My edit';
    return [pin];
  };
  await assert.rejects(op('text','4','Save','Submit'),/changed|stale/i);
  assert.equal(client.frame.children[0].characters,'My edit');
  assert.deepEqual(client.edits,[]);
});
test('failed design save never posts success; failed reply save retries only persistence',async()=>{
  for(const failAt of [1,3]){
    const {client,op}=mock();
    client.failAt=failAt;
    await assert.rejects(op('reply','Done'),/disk full/);
    assert.equal(client.item.replies.length,failAt===1?0:1);
    await op('reply','Done');
    assert.equal(client.item.replies.length,1);
    assert.equal(client.edits.at(-1),'file.save');
    await assert.rejects(op('reply','Not the same'));
  }
});
const event=(id,seq,kind='comment.added',reply=null)=>({seq,path:'/board',kind,data:{commentId:id,reply}});
async function emit(events,comments,options={}){
  const messages=[];
  await dispatch({board:'/board',port:9999,cursor:0,batch:{events,cursor:events.at(-1).seq},
    read:async()=>comments,send:async msg=>messages.push(msg),...options});
  return messages;
}
test('Desktop padding pin: snapshot the real label and refuse a new baseline after a manual edit',async()=>{
  const {client,control}=mock({...pin,x:99,anchor:3});
  const [msg]=await emit([event(7,1)],[client.item],{client});
  const ticket=JSON.parse(msg.split('\n').at(-1))[0].slice(-2);
  const inspect=()=>handle(client,[...ticket,'inspect']);
  assert.equal((await inspect()).target.characters,'Save');
  control.children[0].characters='User text';
  assert.equal((await inspect()).changed,true);
  await assert.rejects(handle(client,[...ticket,'text','4','User text','Submit']),/changed/i);
  assert.deepEqual(client.edits,[]);
});
test('edited human pin and reply renew tickets; no echo on an agent edit',async()=>{
  const edited={...pin,text:'new'};
  const [msg]=await emit([event(7,2,'comment.edited')],[edited]);
  assert.ok(msg?.includes(revision(edited)));
  for(const agent of [true,false]){
    const replies=[{agent,text:'changed'}];
    const messages=await emit([event(7,3,'comment.edited',0)],[{...edited,replies}]);
    assert.equal(messages.length,agent?0:1);
  }
});
test('23 pins split into 10/10/3 with no duplicates',async()=>{
  const pins=Array.from({length:23},(_,i)=>({...pin,id:i+1}));
  const events=pins.map(p=>event(p.id,p.id));
  const sent=new Map();
  const messages=await emit(events,pins,{sent});
  const chunks=messages.map(msg=>JSON.parse(msg.split('\n').at(-1)));
  assert.deepEqual(chunks.map(c=>c.length),[10,10,3]);
  for(const p of pins)assert.equal(messages.join('').split(revision(p)).length,2);
  assert.deepEqual(await emit(events,pins,{sent}),[]);
  const limited=new Map();
  assert.equal((await emit(events,pins,{sent:limited,budget:1})).length,1);
  assert.equal(limited.size,10);
});
test('a stale comment is rejected even if the layer is still unchanged',async()=>{
  const {client}=mock();
  const [msg]=await emit([event(7,1)],[client.item],{client});
  const ticket=JSON.parse(msg.split('\n').at(-1))[0].slice(-2);
  const contact=client.comments;
  let count=0;
  client.comments=async()=>{
    if(++count===2)client.item.text='Changed my mind';
    return contact();
  };
  await assert.rejects(handle(client,[...ticket,'text','4','Save','Submit']),/stale/i);
  assert.deepEqual(client.edits,[]);
  await assert.rejects(handle(client,[...ticket,'reply','Done']),/stale/i);
});
test('private socket must actually accept connections',{skip:process.platform==='win32'},async t=>{
  const dir=mkdtempSync(path.join(tmpdir(),'live-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=path.join(dir,'s');
  const child=spawnSync(process.execPath,['-e','process.umask(0o177);require("node:net").createServer().listen(process.argv[1],()=>process.exit(0))',file]);
  assert.equal(child.status,0);
  await assert.rejects(async()=>preflight(file),/refused|connect|unreachable/i);
  const live=createServer(socket=>socket.end());
  t.after(()=>live.close());
  const active=path.join(dir,'a');
  await new Promise(resolve=>live.listen(active,resolve));
  const {chmodSync}=await import('node:fs');
  chmodSync(active,0o600);
  await preflight(active);
});
