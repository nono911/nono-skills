// All coordinates and artboard sizes are in one world; chrome/pins stay screen-sized.
function boardCamera(view,world,bounds,onChange,insets){
 let x=0,y=0,k=1,touch=new Map(),dragged=false,mode='fit',focused;
 const draw=()=>{world.style.transform='translate('+x+'px,'+y+'px) scale('+k+')';onChange(k)};
 const size=()=>({w:view.clientWidth,h:view.clientHeight});
 let viewport=size();
 // A fitted long journey can be smaller than the usual 12% minimum.
 let floor=.12;
 function frame(r,overview=false){
  mode=overview?'fit':'frame';
  focused=r;
  viewport=size();
  const {w,h}=size(),space=insets?.(),top=space?.top??45;
  const available=Math.max(1,space?h-top-space.bottom:h-110);
  k=Math.max(.001,Math.min((w-32)/r.w,available/r.h,overview?1.3:1.65));
  x=(w-r.w*k)/2-r.x*k;
  y=top+((space?available:h-105)-r.h*k)/2-r.y*k;
  draw()
 }
 function fit(){frame(bounds(),true);floor=Math.min(.12,k/2)}
 function zoom(f,px=view.clientWidth/2,py=view.clientHeight/2){mode='manual';const nk=Math.min(3,Math.max(Math.min(k,floor),k*f));x=px-(px-x)*nk/k;y=py-(py-y)*nk/k;k=nk;draw()}
 function local(e){const r=view.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}}
 view.addEventListener('wheel',e=>{if(e.target.closest('button,select,textarea,.bubble,.toolbar,.canvas-nav'))return;e.preventDefault();const p=local(e);if(e.ctrlKey||e.metaKey)zoom(Math.exp(-e.deltaY*.012),p.x,p.y);else{mode='manual';x-=e.deltaX;y-=e.deltaY;draw()}},{passive:false});
 view.addEventListener('pointerdown',e=>{if(e.target.closest('.toolbar,.bubble,.canvas-nav,.pin')||e.button>1)return;dragged=false;
 const surface=e.target.closest('[data-pan-surface]');
 if(!surface&&e.pointerType!=='touch'&&e.button!==1&&view.dataset.mode!=='hand'&&e.target.closest('.art'))return;
 // Capture on the card so an unmoved pointer still activates its click handler.
 touch.set(e.pointerId,local(e));if(e.pointerType!=='touch')(surface||view).setPointerCapture(e.pointerId)});
 view.addEventListener('pointermove',e=>{const a=touch.get(e.pointerId);if(!a)return;const b=local(e),other=[...touch].find(([id])=>id!==e.pointerId)?.[1];
 if(other){const prev=Math.hypot(a.x-other.x,a.y-other.y);if(prev>1){zoom(Math.hypot(b.x-other.x,b.y-other.y)/prev,(a.x+other.x)/2,(a.y+other.y)/2);x+=(b.x-a.x)/2;y+=(b.y-a.y)/2}}
 else{if(!dragged&&Math.hypot(b.x-a.x,b.y-a.y)<4)return;x+=b.x-a.x;y+=b.y-a.y}dragged=true;mode='manual';touch.set(e.pointerId,b);draw()});
 const end=e=>touch.delete(e.pointerId);for(const ev of ['pointerup','pointercancel','lostpointercapture'])view.addEventListener(ev,end);
 view.addEventListener('click',e=>{if(dragged){dragged=false;e.preventDefault();e.stopImmediatePropagation()}},true);
 new ResizeObserver(()=>{
  if(mode==='fit')return fit();
  if(mode==='frame'&&insets)return frame(focused);
  const next=size();
  if(mode==='manual'&&insets){
   // Keep the same world point at the center when Studio's side rail changes.
   x+=(next.w-viewport.w)/2;
   y+=(next.h-viewport.h)/2;
  }
  viewport=next;
  draw();
 }).observe(view);
 return {fit,frame,zoom,get scale(){return k},get manual(){return mode==='manual'}};
}
