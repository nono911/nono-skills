// Each open decision adds a lane. Only render the active chain, not an
// unbounded expansion of the graph (retry edges may point upstream).
const boxes=new Map();
let camera;
const coord=(f,i)=>f.id+':'+i;
const nodeAt=()=>boxes.get(coord(flow,pos));
const imageOf=s=>dark && s.dark || s.image;
const mini=document.querySelector('#minimap');
function centerNode(n=nodeAt()){
 if(n)camera.frame({x:n.offsetLeft-12,y:n.offsetTop-8,w:n.offsetWidth+24,h:n.offsetHeight+16});
}
function initMap(){
 camera=boardCamera(view,world,()=>({x:0,y:0,w:world.offsetWidth||1,h:world.offsetHeight||1}),k=>{
  $('#scale').textContent=Math.round(k*100)+'%';
  for(const p of world.querySelectorAll('.pin'))p.style.scale=1/k;
  const r=view.getBoundingClientRect(),w=world.getBoundingClientRect();
  const shape=mini.querySelector('rect:last-child');
  if(!shape)return;
  for(const [key,v] of Object.entries({x:r.x-w.x,y:r.y-w.y,width:r.width,height:r.height}))shape.setAttribute(key,v/k);
 });
 mini.onclick=e=>{
  const svg=mini.firstChild;
  if(!svg || !e.detail)return centerNode();
  const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  const distance=n=>Math.hypot(n.offsetLeft+n.offsetWidth/2-p.x,n.offsetTop+n.offsetHeight/2-p.y);
  const nearest=Array.from(boxes.values()).sort((a,b)=>distance(a)-distance(b))[0];
  centerNode(nearest);
 };
 $('#plus').onclick=()=>camera.zoom(1.3);
 $('#minus').onclick=()=>camera.zoom(1/1.3);
 $('#scale').onclick=()=>centerNode();
 $('#fit').onclick=()=>camera.fit();
 $('#pin').onclick=()=>pinMode(!pinning);
 $('#details').onclick=()=>inspector($('aside').hidden);
 view.onkeydown=e=>{
  if(e.target!==view)return;
  if(e.key==='ArrowRight' && current()?.next)$('#next').click();
  else if(e.key==='ArrowLeft')$('#back').click();
  else return;
  e.preventDefault();
 };
 // Studio's shared camera intentionally ignores buttons. Here they are images.
 view.addEventListener('wheel',e=>{
  if(!e.target.closest('.card'))return;
  e.preventDefault();
  view.dispatchEvent(new WheelEvent('wheel',{deltaX:e.deltaX,deltaY:e.deltaY,clientX:e.clientX,
    clientY:e.clientY,ctrlKey:e.ctrlKey,metaKey:e.metaKey,cancelable:true}));
 },{passive:false});
}
function pinMode(on){
 pinning=on;
 $('#pin').setAttribute('aria-pressed',on);
 view.classList.toggle('pinning',on);
}
function draw(){
 boxes.clear();world.replaceChildren();mini.replaceChildren();
 const rows=[];
 for(const [lane,entry] of [...route,null].entries()){
  const f=entry?byId(entry.id):flow;
  const start=lane?route[lane-1].start:0;
  const row={nodes:[],from:lane?route[lane-1]:null};
  rows.push(row);
  f.steps.forEach((s,i)=>{
   if(i<start)return;
   const node=el('div','node art'),head=el('div','heading'),shot=el('div','shot');
   const card=el('button','card'),img=el('img');
   boxes.set(coord(f,i),node);
   head.append(label(String(i+1).padStart(2,'0'),'num'),label(s.title));
   card.dataset.panSurface='';
   img.alt=s.title;img.draggable=false;img.src=data.images[imageOf(s)];
   card.append(img);shot.append(card);node.append(head,shot);
   const parent=route.slice(0,lane);
   card.onclick=e=>{
    if(pinning){
     const r=img.getBoundingClientRect();
     const point=(v,size)=>e.detail?Math.min(1,Math.max(0,v/size)):.5;
     addNote(f,s,point(e.clientX-r.left,r.width),point(e.clientY-r.top,r.height));
    }else if(flow===f && pos===i)enlarge();
    else {go(f,i,parent);inspector(true)}
   };
   if(s.branches.length){
    const fork=el('div','fork');
    fork.append(label(s.decision||tr('Other paths','ทางเลือกอื่น'),'question','strong'));
    s.branches.forEach((b,j)=>{
     const open=entry?.i===i && entry.choice===j;
     const btn=button((open?'− ':'↳ ')+b.label,()=>{
      if(open)go(f,i,parent);
      else branch(f,i,b,parent);
     },'branch '+(b.kind||''));
     btn.setAttribute('aria-expanded',open);
     fork.append(btn);
    });
    node.append(fork);
   }
   world.append(node);
   row.nodes.push({node,img,s});
  });
 }
 layout(rows);
}
function layout(rows){
 const all=rows.flatMap(r=>r.nodes);
 if(!all.length){world.style.width=world.style.height='1px';mini.hidden=true;return}
 mini.hidden=false;
 const svg=svgEl('svg',{class:'wire'});
 world.prepend(svg);
 const map=svgEl('svg',{});
 mini.append(map);
 const render=()=>{
  if(!svg.isConnected)return;
  svg.replaceChildren();map.replaceChildren();
  world.querySelectorAll('.edge').forEach(n=>n.remove());
  let w=0,y=0;
  for(const row of rows){
   const from=row.from;
   const parent=from && boxes.get(from.id+':'+from.i);
   let x=parent?parent.offsetLeft+60:8;
   let height=0;
   for(const {node,img,s} of row.nodes){
    const ratio=img.naturalWidth/(img.naturalHeight||1)||.65;
    const width=Math.max(222,Math.min(438,350*ratio));
    node.style.width=width+'px';node.style.left=x+'px';node.style.top=y+'px';
    height=Math.max(height,node.offsetHeight);
    if(s.next){
     const edge=el('div','edge');
     edge.style.left=x+width+12+'px';
     edge.style.top=y+40+img.offsetHeight/2+'px';
     edge.style.width='102px';
     edge.append(label(s.next),el('div','arrow'));
     world.append(edge);
    }
    map.append(svgEl('rect',{x,y,width,height:node.offsetHeight,rx:16,fill:node===nodeAt()?'var(--blue)':'var(--wire)'}));
    w=Math.max(w,x+width+8);x+=width+126;
   }
   if(parent){
    const left=parent.offsetLeft+17,top=parent.offsetTop+parent.offsetHeight+6,end=y+48;
    const d='M'+left+' '+top+' V'+(end-15)+' q0 15 15 15 H'+(left+33)+' m-6 -5 l6 5 -6 5';
    const b=byId(from.id).steps[from.i].branches[from.choice];
    svg.append(svgEl('path',{d,class:b.kind||''}));
   }
   y+=height+66;
  }
  world.style.width=w+'px';world.style.height=(y-58)+'px';
  map.setAttribute('viewBox','0 0 '+w+' '+(y-58));
  map.append(svgEl('rect',{fill:'var(--blue)','fill-opacity':.09,stroke:'var(--blue)','stroke-width':1.5,'vector-effect':'non-scaling-stroke'}));
  camera.fit();
  if(narrow() || camera.scale<.56)centerNode();
 };
 for(const {img} of all)img.onload=render;
 render();
}
