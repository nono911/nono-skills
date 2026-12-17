// Design documents support prototype interactions; whiteboards do not.
// Only validated captures are passed to the local CLI, never spec paths or code.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {constants} from 'node:fs';
import {copyFile,mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';

const op=(command,params={})=>({command,params});
function cli(cwd,...args){
  return execFileSync('figcraft-cli',args,{cwd,encoding:'utf8',timeout:30000,
    stdio:'pipe',windowsHide:true,maxBuffer:16*1024*1024});
}
async function run(dir,ops,input,output){
  await writeFile(path.join(dir,'ops.json'),JSON.stringify(ops));
  const lines=cli(dir,'run','ops.json',...input?['--in',input]:[],
    ...output?['--out',output]:[],'--automation-write-root','.').trim().split('\n');
  assert.equal(lines.length,ops.length,'Incomplete FigCraft batch');
  return lines.map((line,i)=>{
    const row=JSON.parse(line);
    assert(row.ok && row.command===ops[i].command,'Unexpected FigCraft result');
    return row.result;
  });
}

const ink='#142b43',blue='#1853be',muted='#435971';
const tint={PASSED:'#007059',FAILED:'#b93331',BLOCKED:'#97560c'};
function label(text,x,y,fontSize,fill=ink,fontWeight=600){
  return {type:'text',text,name:text,x,y,props:{fontFamily:'Noto Sans Thai',fontSize,fontWeight,fill}};
}
function box(name,x,y,width,height,fill,props={}){
  return {type:'rectangle',name,x,y,width,height,props:{fill,...props}};
}
// Ask the installed text engine for line breaks (including Thai). Don't pad a
// phone to desktop width or shrink a capture to make the annotations fit.
async function compose(dir,data,sizes){
  const frames=[],decor=[],numbers=new Map(),cards=[];
  for(const [i,f] of data.flows.entries())for(const [j,s] of f.steps.entries())
    numbers.set(f.id+'/'+s.id,(i+1)+'.'+(j+1));
  for(const f of data.flows)for(const [j,s] of f.steps.entries()){
    const key=f.id+'/'+s.id;
    const {width:w,height:h}=sizes.get(s.image);
    const width=Math.max(w,360);
    const actions=[...(s.next?[{flow:f.id,step:f.steps[j+1].id,label:s.next,rect:s.rect}]:[]),...s.branches];
    const title=numbers.get(key)+'    '+s.title;
    const meta=f.ac+'    ·    '+f.status+'    ·    '+s.viewport;
    const lines=[label(title,20,12,19),label(meta,20,0,12,tint[f.status]),label(s.observed,20,0,15,muted,400)];
    for(const [k,a] of actions.entries()){
      const tag=a.kind==='error'||a.kind==='retry'?a.kind.toUpperCase()+'   ·   ':'';
      lines.push(label(tag+a.label+'    →    '+numbers.get(a.flow+'/'+a.step),30,0,15,k===0&&s.next?'#ffffff':blue));
    }
    for(const line of lines){
      line.width=width-2*line.x;
      line.props.textAutoResize='height';
    }
    cards.push({w,h,width,actions,title,key,lines});
  }
  const probes=await run(dir,cards.map(c=>op('node.create',{type:'frame',children:c.lines})),null,'measure.figcraft');
  const metrics=await run(dir,probes.map(({id})=>op('node.get',{id,fields:['children','height']})),'measure.figcraft');
  let y=0;
  decor.push(label(data.title,0,y,38),label(data.source,0,y+66,19,muted,400));
  y+=152;
  for(const [i,f] of data.flows.entries()){
    decor.push(label((i+1)+'   /   '+f.title+'     ·     '+f.ac+'    '+f.status,0,y,28,tint[f.status]));
    y+=62;
    if(f.gap){decor.push(label(f.gap,0,y,19,muted));y+=52}
    let x=0,row=0;
    for(const [j,s] of f.steps.entries()){
      const {w,h,width,actions,title,key,lines}=cards[frames.length];
      const heights=metrics[frames.length].children.map(c=>Math.ceil(c.height));
      const offset=Math.round((width-w)/2);
      lines[1].y=18+heights[0];
      const top=lines[1].y+heights[1]+16;
      lines[2].y=top+h+16;
      let line=lines[2].y+heights[2]+16;
      const children=[box('sha256:'+s.image,offset,top,w,h,'#ffffff',{locked:true}),...lines.slice(0,3)];
      const links=[];
      for(const [k,a] of actions.entries()){
        const primary=k===0 && s.next;
        const add=node=>{
          links.push({index:children.length,key:a.flow+'/'+a.step});
          children.push(node);
        };
        if(a.rect){
          const [l,t,r,b]=a.rect;
          add(box(a.label,offset+l*w,top+t*h,r*w,b*h,'#ffffff',{opacity:0.001}));
        }
        const buttonHeight=Math.max(44,heights[k+3]+20);
        children.push(box(a.label,16,line,width-32,buttonHeight,primary?blue:'#e8effb',{cornerRadius:10}));
        lines[k+3].y=line+10;
        children.push(lines[k+3]);
        // A single navigation target covers both label and padding, including
        // in exported prototypes (two overlapping links break keyboard order).
        add(box(a.label,16,line,width-32,buttonHeight,'#ffffff',{opacity:0.001}));
        line+=buttonHeight+10;
      }
      const height=line+6;
      const frame={type:'frame',name:'journey:'+data.id+'/'+key+' · '+title,x,y,width,height,
        props:{fill:'#ffffff',cornerRadius:14},children};
      frames.push({key,frame,links,image:s.image});
      x+=width;
      if(s.next)decor.push({type:'arrow',name:s.next,x:x+24,y:y+top+120,width:90,props:{stroke:blue,strokeWeight:3}});
      x+=138;
      row=Math.max(row,height);
    }
    y+=row+134;
  }
  return {frames,decor};
}

export async function exportReview(root,data){
  const dir=await mkdtemp(path.join(tmpdir(),'journey-'));
  try {
    const catalog=new Set(JSON.parse(cli(dir,'commands','--json')).map(c=>c.id));
    for(const id of ['node.create','node.get','image.place','proto.interaction.add','comment.list','comment.add','comment.reply'])
      assert(catalog.has(id),'Missing '+id);
    const hashes=[...new Set(data.flows.flatMap(f=>f.steps.map(s=>s.image)))];
    assert(hashes.length,'No captures to review');
    const place=(sha,target)=>op('image.place',{path:sha+'.img',target,mode:'fit'});
    for(const sha of hashes){
      await writeFile(path.join(dir,sha+'.img'),Buffer.from(data.images[sha].split(',')[1],'base64'));
    }
    const sizes=await run(dir,hashes.map(sha=>place(sha)));
    const {frames,decor}=await compose(dir,data,new Map(hashes.map((sha,i)=>[sha,sizes[i]])));
    const ids=await run(dir,[...frames.map(f=>f.frame),...decor].map(node=>op('node.create',node)),null,'layout.figcraft');
    const dest=new Map(frames.map(({key},i)=>[key,ids[i].id]));
    const ops=[];
    for(const [i,f] of frames.entries()){
      const children=ids[i].children;
      ops.push(place(f.image,children[0].id));
      for(const link of f.links){
        assert(dest.has(link.key),'Missing prototype destination');
        ops.push(op('proto.interaction.add',{id:children[link.index].id,dest:dest.get(link.key)}));
      }
    }
    const name='review.figcraft';
    await run(dir,ops,'layout.figcraft',name);
    const saved=await run(dir,[...frames.map((f,i)=>op('node.get',{
      id:ids[i].id,fields:['name','children','fills','interactions']})),op('comment.list',{page:'all'})],name);
    for(const [i,f] of frames.entries()){
      const {children,name}=saved[i];
      assert.equal(name,f.frame.name);
      assert(children[0].fills.some(p=>p.type==='image' && p.image===f.image),'Capture hash mismatch');
      for(const link of f.links){
        const control=children.find(c=>c.id===ids[i].children[link.index].id);
        assert.equal(control.interactions[0].actions[0].dest,dest.get(link.key),'Prototype destination mismatch');
      }
    }
    const target=path.join(root,name);
    await copyFile(path.join(dir,name),target,constants.COPYFILE_EXCL);
    return target;
  } finally {
    await rm(dir,{recursive:true,force:true});
  }
}
