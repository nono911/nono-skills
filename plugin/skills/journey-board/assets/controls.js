const $=q=>document.querySelector(q);
const tr=(en,th)=>data.lang==='th'?th:en;
const el=(tag,cls='')=>Object.assign(document.createElement(tag),{className:cls});
const label=(text,cls='',tag='span')=>Object.assign(el(tag,cls),{textContent:text});
const button=(name,onclick,cls)=>Object.assign(label(name,cls,'button'),{onclick});
function svgEl(tag,attrs){
 const e=document.createElementNS('http://www.w3.org/2000/svg',tag);
 for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);
 return e;
}
function icon(b,name,d){
 b.title=name;b.setAttribute('aria-label',name);b.classList.add('icon');
 const svg=svgEl('svg',{viewBox:'0 0 24 24'});
 svg.append(svgEl('path',{d})); b.replaceChildren(svg);
}
const closeIcon='M6 6l12 12M6 18 18 6';
const byId=id=>data.flows.find(f=>f.id===id);
const narrow=()=>innerWidth<=760;
const view=$('#view'),world=$('#world'),paths=$('#paths'),focusBox=$('#focus'),photo=$('#focus img');
// The standalone guide is filtered at build time. A team walkthrough is private.
const teamWalk=!data.guide && data.start==='walk';
const allowed=f=>teamWalk ? f.steps.length>0 : data.guide||f.guide;
let dark=false,guide=data.guide || teamWalk || (narrow()&&data.flows.some(allowed));
let flow=data.flows.find(f=>!guide||allowed(f)),pos=0,route=[],pinning=false;
const entryFlow=flow;
const current=()=>flow.steps[pos];
const positions=new Map();
const revision=JSON.stringify([data.id,data.source,data.guide,data.start,data.flows.map(f=>[f.id,f.steps.map(s=>[s.id,s.image,s.branches])])]);
let trail=[];
const state=()=>({id:flow.id,pos,route,guide});
function record(push){
 // Browser history clones this stack; depth alone cannot restore a branch on reload.
 const item={...state(),trail,revision};
 try{history[push?'pushState':'replaceState'](item,'')}catch{/* restricted offline host */}
}
function restore(s){
 const f=byId(s.id);
 if(!f||s.guide&&!allowed(f))return;
 guide=s.guide;flow=f;pos=s.pos;route=s.route;
 present(true);
}
function go(f,i,path=route){
 const redraw=flow!==f||route!==path;
 if(!redraw && pos===i)return;
 trail.push(state());
 flow=f;pos=i;route=path;
 record(true);present(redraw);
}
function branch(origin,i,b,parent=route){
 if(flow!==origin||pos!==i)go(origin,i,parent);
 const f=byId(b.flow),start=f.steps.findIndex(s=>s.id===b.step);
 const ancestor=parent.findIndex(a=>a.id===f.id);
 const entry={id:origin.id,i,choice:origin.steps[i].branches.indexOf(b),start};
 // A retry or merge into an existing lane focuses it without cloning the loop.
 let next=f===origin?parent:ancestor<0?[...parent,entry]:parent.slice(0,ancestor);
 if(start<(next.at(-1)?.start||0))next=[];
 go(f,start,next);
}
function switchMode(on){
 if(on===guide)return;
 positions.set(guide,{state:state(),trail});
 const previous=positions.get(on);
 const dest=on&&!allowed(flow)?data.flows.find(allowed):flow;
 trail=previous?.trail||[];
 restore(previous?.state||{guide:on,id:dest.id,pos:dest===flow?pos:0,route:on?[]:route});
 record(false);
}
function inspector(open){
 $('aside').hidden=!open;
 $('#details').setAttribute('aria-pressed',open);
 if(!guide)$('#dock').append($('#actions'));
}
function enlarge(push=true){
 const popup=$('#zoomed'),img=popup.querySelector('img');
 img.src=data.images[dark&&current().dark||current().image];img.alt=current().title;
 popup.showModal();
 if(push)try{history.pushState({...state(),popup:true,depth:trail.length},'')}catch{}
}
function walkthrough(s){
 photo.src=data.images[dark&&s.dark||s.image];photo.alt=s.title;
 for(const b of focusBox.querySelectorAll('button'))b.remove();
 function hot(rect,title,action){
  if(!rect)return;
  const b=button('',action,'hot');
  b.title=title;b.setAttribute('aria-label',title);
  rect.forEach((v,i)=>b.style[['left','top','width','height'][i]]=v*100+'%');
  focusBox.append(b);
 }
 hot(s.rect,s.next,()=>$('#next').click());
 for(const b of s.branches)if(allowed(byId(b.flow)))hot(b.rect,b.label,()=>branch(flow,pos,b));
}
function present(redraw=false){
 const s=current();
 document.body.classList.toggle('walking',guide);
 paths.replaceChildren(...data.flows.filter(f=>!guide||allowed(f)).map(f=>new Option(f.title,f.id)));
 paths.value=flow.id;
 $('.group').hidden=data.guide;
 $('#walk').hidden=!data.flows.some(allowed);
 for(const [id,on] of [['map',!guide],['walk',guide]]){
  $('#'+id).classList.toggle('active',on);$('#'+id).setAttribute('aria-pressed',on);
 }
 $('#coverage').hidden=$('#compare').hidden=data.guide;
 view.hidden=$('.toolbar').hidden=$('#dock').hidden=$('#minimap').hidden=guide;
 focusBox.hidden=!guide;
 $('#source').hidden=guide;
 $('#status').hidden=$('#proof').hidden=guide&&!teamWalk;
 if(guide&&teamWalk){
  $('#status').className=flow.status;
  $('#status').textContent=flow.status;
  $('#proof').replaceChildren(label(s.observed),label(s.viewport,'','small'));
  if(flow.gap)$('#proof').append(label(flow.gap,'','small'));
 }
 $('#actions').hidden=$('#inspect').hidden=!s;
 $('#steps').textContent=s?tr('Step ','ขั้นตอน ')+(pos+1)+' / '+flow.steps.length:'';
 $('h1').textContent=s?.title||flow.title;
 $('#instruction').textContent=s?.text||flow.gap;
 $('#back').disabled=!trail.length&&!pos;
 $('#next').textContent=s?.next?s.next+' →':tr('Start again','ดูตั้งแต่ต้น')+' ↺';
 const choices=$('#choices');choices.replaceChildren();
 for(const b of s?.branches||[]){
  if(guide&&!allowed(byId(b.flow)))continue;
  const option=button('↳ '+b.label,()=>branch(flow,pos,b),b.kind||'');
  if(!choices.childElementCount)option.id='branch';
  choices.append(option);
 }
 if(guide){
  $('aside').hidden=false;
  $('#proof').after($('#actions'));
  $('#notes').replaceChildren();world.querySelectorAll('.pin').forEach(n=>n.remove());
  walkthrough(s);
 }else{
  if(redraw)inspector(!s);
  review(s,redraw);
 }
 $('aside').scrollTop=0;
 if(document.activeElement===document.body && (pos||route.length||trail.length)){
  const target=guide||!s?$('h1'):nodeAt()?.querySelector('.card');
  if(target){if(target.tagName==='H1')target.tabIndex=-1;target.focus({preventScroll:true})}
 }
}
document.documentElement.lang=data.lang;
document.title=$('#title').textContent=data.title;
$('#context').textContent=data.context;
paths.setAttribute('aria-label',tr('Choose a journey','เลือกเส้นทาง'));
$('#walk').textContent=tr('Walkthrough',teamWalk?'ดูทีละขั้น':'วิธีใช้งาน');
$('#map').textContent=tr('Review','บอร์ดรีวิว');
$('#compare').textContent=tr('Compare','เปรียบเทียบ');
$('#inspect').textContent=tr('Enlarge','ขยายภาพ');
icon($('#back'),tr('Back','ย้อนกลับ'),'M19 12H5m6-6-6 6 6 6');
icon($('#close'),tr('Close','ปิด'),closeIcon);
function theme(){
 document.documentElement.classList.toggle('dark',dark);
 icon($('#theme'),dark?tr('Light','โหมดสว่าง'):tr('Dark','โหมดมืด'),dark?'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1':'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z');
}
theme();
$('#theme').onclick=()=>{dark=!dark;theme();present(!guide)};
$('#map').onclick=()=>switchMode(false);$('#walk').onclick=()=>switchMode(true);
paths.onchange=()=>go(byId(paths.value),0,[]);
$('#next').onclick=()=>current().next?go(flow,pos+1):go(teamWalk&&guide?entryFlow:flow,0,[]);
$('#back').onclick=()=>{
 const prev=trail.pop();
 if(prev)restore(prev);
 else if(pos)restore({...state(),pos:pos-1,route:[]});
 record(false);
};
$('#inspect').onclick=photo.onclick=enlarge;
photo.onkeydown=e=>{if(e.key==='Enter'||e.key===' ')enlarge()};
$('#close').onclick=()=>$('#zoomed').close();
$('#zoomed').onclose=()=>{if(history.state?.popup)history.back()};
window.onpopstate=e=>{
 if(!e.state)return;
 if($('#zoomed').open){$('#zoomed').close();return}
 if(e.state.popup)return enlarge(false);
 if(e.state.revision!==revision)return;
 trail=e.state.trail||[];
 restore(e.state);
};
new ResizeObserver(()=>focusBox.style.setProperty('--max',Math.max(1,$('.surface').clientHeight-34)+'px')).observe($('.surface'));
if(!data.guide)initReview();
if(history.state?.revision===revision){
 trail=history.state.trail||[];
 restore(history.state);
}
else present(true);
record(false);
