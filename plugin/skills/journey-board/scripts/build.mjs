import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {lstat, readFile, realpath, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

function text(value) {
  assert(typeof value === 'string' && value.trim(), 'Required nonempty text missing');
  return value;
}
function unique(items) {
  assert(Array.isArray(items));
  const ids = items.map(item => text(item.id));
  assert(ids.every(id => /^[a-z0-9_-]+$/i.test(id)) && new Set(ids).size === ids.length, 'Invalid or duplicate ID');
}
function choices(s) {
  assert(!s.branches || Array.isArray(s.branches));
  return [...(s.branch ? [s.branch] : []), ...(s.branches ?? [])];
}
function rect(r) {
  if(r===undefined)return;
  assert(Array.isArray(r) && r.length===4 && r.every(Number.isFinite) &&
    r[0]>=0 && r[1]>=0 && r[2]>0 && r[3]>0 && r[0]+r[2]<=1 && r[1]+r[3]<=1,'Invalid hotspot rect');
}
function validate(spec) {
  unique([spec]);
  unique(spec.flows);
  assert(spec.flows.length, 'No flows');
  assert(spec.start===undefined || spec.start==='walk','Use start: "walk" or omit start');
  text(spec.source);
  for (const f of spec.flows) {
    text(f.ac);
    assert(['PASSED','FAILED','BLOCKED'].includes(f.status));
    assert(!f.guide || (f.guide === true && f.status === 'PASSED'), 'Guide requires a passing flow');
    unique(f.steps);
    if (f.status === 'BLOCKED') text(f.gap);
    else assert(f.steps.length, 'Missing evidence');
    for (const [i,s] of f.steps.entries()) {
      [s.title,s.text,s.image,s.viewport,s.observed].forEach(text);
      if (i < f.steps.length - 1) text(s.next);
      else assert(!s.next, 'Last step has no next destination');
      if(s.rect)assert(s.next,'Hotspot without next action');
      rect(s.rect);
      if(s.decision!==undefined)text(s.decision);
      if(s.design){
        text(s.design.source);
        text(s.design.image);
        assert(s.design.viewport===s.viewport,'Mismatched design viewport');
      }
      if(s.before){
        text(s.before.source);
        assert(s.before.viewport===s.viewport,'Mismatched baseline viewport');
      }
      for(const b of choices(s)){
        text(b.label);
        rect(b.rect);
        assert(['choice','error','retry'].includes(b.kind??'choice'));
        const target = spec.flows.find(t => t.id === b.flow);
        assert(target?.steps.some(t => t.id === b.step), 'Broken branch');
      }
    }
  }
}

async function capture(root, name) {
  assert(!path.isAbsolute(name));
  const file = await realpath(path.resolve(root, name));
  const rel = path.relative(root, file);
  assert(!path.isAbsolute(rel) && !rel.split(path.sep).includes('..'), 'Capture outside review folder');
  const bytes = await readFile(file);
  const png = bytes.subarray(0,8).toString('hex') === '89504e470d0a1a0a';
  assert(png || bytes.subarray(0,3).toString('hex') === 'ffd8ff', 'Use PNG or JPEG captures');
  return {sha:createHash('sha256').update(bytes).digest('hex'),
          uri:'data:image/' + (png ? 'png' : 'jpeg') + ';base64,' + bytes.toString('base64')};
}

// Private evidence index, written only when explicitly requested.
function report(spec,data){
  const clean=v=>String(v).replace(/[\r\n]/g,' ').replace(/[<>&!\[\]*_`\\]/g,c=>'&#'+c.charCodeAt(0)+';');
  const link=file=>file.split(/[\\/]/).map(encodeURIComponent).join('/').replaceAll('(','%28').replaceAll(')','%29');
  const lines=['# '+clean(spec.title),'',clean(spec.source),'',clean(spec.context),'','[Open review](index.html)'];
  for(const [i,f] of spec.flows.entries()){
    lines.push('','## '+[f.ac,f.status,f.title].map(clean).join(' · '));
    if(f.gap)lines.push('',clean(f.gap));
    for(const [j,s] of f.steps.entries()){
      const step=data.flows[i].steps[j];
      lines.push('','### '+(j+1)+'. '+clean(s.title),'',clean(s.viewport)+' · '+clean(s.observed));
      if(s.design)lines.push('','Design reference only: '+clean(s.design.source));
      for(const [label,file,sha] of [['Design',s.design?.image,step.design?.image],['Before',s.before?.image,step.before?.image],['Current',s.image,step.image],['Dark',s.dark,step.dark]]){
        if(file)lines.push('','!['+label+']('+link(file)+')','',label+' · SHA-256: '+sha);
      }
      if(s.next)lines.push('',clean(s.next)+' → '+clean(f.steps[j+1].title));
      for(const b of choices(s))lines.push('',clean(b.label)+' → '+clean(b.flow)+' / '+clean(b.step));
    }
  }
  return lines.join('\n')+'\n';
}

export async function render(file, guide=false) {
  const root = path.dirname(await realpath(file));
  const spec = JSON.parse(await readFile(file,'utf8'));
  validate(spec);
  const flows = spec.flows.filter(f => !guide || f.guide);
  assert(flows.length,'No approved guide paths');
  const data = {title:text(spec.title),context:text(spec.context),lang:spec.lang === 'th' ? 'th' : 'en',guide,flows:[],images:{}};
  if (!guide) Object.assign(data,{id:spec.id,source:spec.source});
  for (const f of flows) {
    const flow = {id:f.id,title:text(f.title),steps:[]};
    if (!guide) Object.assign(flow,{ac:f.ac,status:f.status,gap:f.gap && text(f.gap),guide:!!f.guide});
    for (const s of f.steps) {
      async function embed(name,expected) {
        const {sha,uri}=await capture(root,text(name));
        if(expected!==undefined)assert.equal(sha,expected,'Capture checksum mismatch');
        data.images[sha]=uri;
        return sha;
      }
      const step = {id:s.id,title:s.title,text:s.text,next:s.next||undefined,rect:s.rect,
        image:await embed(s.image,s.sha256)};
      if(s.dark)step.dark=await embed(s.dark,s.darkSha256);
      if(!guide){
        Object.assign(step,{viewport:s.viewport,observed:s.observed,decision:s.decision});
        if(s.before)step.before={image:await embed(s.before.image,s.before.sha256),source:s.before.source};
        if(s.design)step.design={image:await embed(s.design.image,s.design.sha256),source:s.design.source};
      }
      step.branches=choices(s).filter(b=>flows.some(t=>t.id===b.flow))
        .map(({flow,step,label,kind,rect})=>({flow,step,label,kind,rect}));
      flow.steps.push(step);
    }
    data.flows.push(flow);
  }
  if(!guide && spec.start==='walk'){
    assert(flows.some(f=>f.steps.length),'Team walkthrough needs at least one capture');
    data.start='walk';
  }
  const asset = name => readFile(new URL('../assets/'+name,import.meta.url),'utf8');
  const shared = guide ? '' : (await asset('canvas-camera.js'))+'\n'+(await asset('review-notes.js'));
  const html = (await asset('viewer.html')).replace('/*shared*/',()=>shared)
    .replace('/*styles*/',await asset('viewer.css'))
    .replace('/*map*/',guide?'':await asset('map.js'))
    .replace('/*controls*/',await asset('controls.js'))
    .replace('/*review*/',guide?'':await asset('review.js'))
    .replace('/*payload*/',()=>JSON.stringify(data).replaceAll('<','\\u003c'));
  return {root,html,spec,data};
}

export async function build(file, guide=false, index=false, engine='html') {
  assert(!index || !guide,'Private report cannot accompany guide');
  const {root,html,spec,data}=await render(file,guide);
  const target = path.join(root,guide?'guide.html':'index.html');
  const outputs=[target,...index?[path.join(root,'REVIEW.md')]:[],
    ...!guide&&engine!=='html'?[path.join(root,'review.figcraft')]:[]];
  for(const name of outputs){
    try {await lstat(name)}
    catch(error){if(error.code==='ENOENT')continue;throw error}
    throw Error('Output already exists: '+name);
  }
  if(!guide && engine!=='html'){
    const {exportReview}=await import('./figcraft.mjs');
    try {
      console.error('FigCraft:',await exportReview(root,data));
    } catch(error) {
      const reason='FigCraft unavailable: '+error.message;
      if(engine==='figcraft' || error.code==='EEXIST')throw Error(reason,{cause:error});
      console.error(reason+'; using HTML');
    }
  }
  await writeFile(target,html,{flag:'wx'});
  if(index)await writeFile(path.join(root,'REVIEW.md'),report(spec,data),{flag:'wx'});
  if(data.start==='walk'){
    const steps=data.flows.flatMap(f=>f.steps);
    const branches=steps.flatMap(s=>s.branches);
    console.error(JSON.stringify({start:data.start,images:Object.keys(data.images).length,
      steps:steps.length,branches:branches.length,hotspots:[...steps,...branches].filter(s=>s.rect).length}));
  }
  return target;
}
// Node resolves the module URL, but argv may still point at a linked skill.
if (process.argv[1] && (import.meta.main ?? (await realpath(process.argv[1]) === await realpath(fileURLToPath(import.meta.url))))) {
  const flags=process.argv.slice(3);
  const guide=flags.includes('--guide');
  assert(process.argv[2] && new Set(flags).size===flags.length &&
    flags.every(f=>['--guide','--index','--figcraft','--html'].includes(f)) &&
    !(guide && flags.length>1) && !(flags.includes('--html') && flags.includes('--figcraft')),
    'build.mjs journey.json [--guide | [--index] [--html|--figcraft]]');
  console.log(await build(process.argv[2],guide,flags.includes('--index'),
    flags.includes('--html')?'html':flags.includes('--figcraft')?'figcraft':'auto'));
}
