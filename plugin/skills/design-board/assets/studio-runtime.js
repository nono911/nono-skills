(()=>{'use strict';
const D=document,$=s=>D.getElementById('ds-'+s),view=$('view'),world=$('world'),dialog=$('dialog'),panel=$('inspector');
const id=D.body.dataset.studioId,bridge=D.body.dataset.bridge,db=reviewNotes(id),frames=[...world.querySelectorAll(':scope > [data-screen]')];
if(!frames.length||new Set(frames.map(f=>f.dataset.screen)).size!==frames.length)throw Error('Studio needs distinct top-level data-screen IDs');
const el=(tag,text)=>{const e=D.createElement(tag);if(text!=null)e.textContent=text;return e};
function button(text,fn){const b=el('button',text);b.type='button';b.className='ds-btn';b.onclick=fn;return b}
let cam,active=null,k=1,mode,selected='',bounds,timer,scheduled=false;const pending=new Set(),patchKey='studio-edits:'+id;
let patches=[];try{const v=JSON.parse(localStorage.getItem(patchKey)||'[]');if(Array.isArray(v))patches=v}catch{}
const frameOf=n=>frames.find(f=>f.dataset.screen===n.screen),recordOf=e=>e.closest('[data-record]')?.dataset.record||'',stateOf=e=>e.closest('[data-state]')?.dataset.state||'';
const inner=f=>f?.querySelector(':scope > iframe');
const controls='button,input,select,textarea,a[href],summary,[role="button"],[role="switch"],[role="checkbox"],[role="combobox"],[role="tab"]';
// Unkeyed artwork is addressed relative to a stable ancestor, by unique
// sibling evidence, never a screen coordinate or an ordinal alone.
const norm=s=>s.trim().replace(/\s+/g,' ');
// Compare authored artwork, not the label most recently applied by Studio.
const editedLabels=new WeakMap();
function sourceLabel(e){const edit=editedLabels.get(e);return edit&&e.textContent===edit.value?edit.source:e.textContent}
function witness(e){
 // Keep the locator compact even for a container with a large SVG. This is
 // change detection for trusted local artwork, not a security checksum.
 let h=2166136261,count=0;
 function add(s){s=JSON.stringify(s);count+=s.length;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619)}
 function visit(n){if(n.nodeType===3){add(norm(n.data));return}if(n.nodeType!==1||n.matches('script,style'))return;
  add(n.localName);for(const a of [...n.attributes].sort((x,y)=>x.name.localeCompare(y.name))){
   if(['style','class','value','selected','checked','placeholder'].includes(a.name))continue;add([a.name,a.value])}
  if(!n.children.length)add(norm(sourceLabel(n)));else for(const child of n.childNodes)visit(child);add('/')}
 visit(e);return count+':'+(h>>>0).toString(36)
}
function shape(e){return JSON.stringify([e.localName,...['id','data-key','data-record','name','role','type','for','data-filter','aria-label'].map(k=>e.getAttribute(k)),[...e.classList].filter(c=>!['ds-hit','selected','active','on'].includes(c)).sort()])}
function stepFor(e){const sig=shape(e),same=[...e.parentElement.children].filter(x=>shape(x)===sig);
 if(same.length===1)return [sig];const label=norm(sourceLabel(e));return label&&label.length<=160&&same.filter(x=>norm(sourceLabel(x))===label).length===1?[sig,label]:null}
function layerAddress(root,t,text){let e=t,steps=[];const pack=anchor=>JSON.stringify([anchor,steps,text,anchor&&!steps.length?null:witness(t)]);while(e&&e!==root){if(e.id||e.dataset.key){const a=e.id?'id':'data-key',v=e.getAttribute(a),group=[...root.querySelectorAll('['+a+']')].filter(x=>x.getAttribute(a)===v&&recordOf(x)===recordOf(e)&&stateOf(x)===stateOf(e));if(group.length===1)return pack([a,v,recordOf(e),stateOf(e)])}
 const step=stepFor(e);if(!step)return null;steps.unshift(step);e=e.parentElement}return e===root?pack(null):null}
function restoreLayer(root,n){try{const [anchor,steps,text,proof]=JSON.parse(n.action);let e=root;if(anchor){const [a,v,rec,state]=anchor;if(!['id','data-key'].includes(a))return null;const g=[...root.querySelectorAll('['+a+']')].filter(x=>x.getAttribute(a)===v&&recordOf(x)===rec&&stateOf(x)===state);if(g.length!==1)return null;e=g[0]}
 for(const [sig,label] of steps){const g=[...e.children].filter(x=>shape(x)===sig&&(label===undefined||norm(sourceLabel(x))===label));if(g.length!==1)return null;e=g[0]}
 if(recordOf(e)!==n.record||stateOf(e)!==n.state||!e.getClientRects().length)return null;
 if(!anchor||steps.length){
  if(proof!==undefined){if(proof!==witness(e))return null}
  else if(text===null&&!(n.label&&n.label.length<54&&!e.children.length&&norm(sourceLabel(e))===n.label))return null;
 }
 if(text!==null){const nodes=[...e.childNodes].filter(x=>x.nodeType===3&&x.data===text);if(nodes.length!==1)return null;const range=e.ownerDocument.createRange();range.selectNodeContents(nodes[0]);return {e,range}}
 return {e}}catch{return null}}
function layerRoot(f){return inner(f)?.contentDocument?.body||f}
function geometry(n,e){return n?.targetBy==='layer'?(restoreLayer(layerRoot(frameOf(n)),n)?.range||e).getBoundingClientRect():e.getBoundingClientRect()}
function locate(n){
 const f=frameOf(n);if(!f)return null;if(!n.action)return f;const root=inner(f)?.contentDocument||f;
 if(n.targetBy==='layer')return restoreLayer(layerRoot(f),n)?.e||null;
 const attr=n.targetBy==='id'?'id':n.targetBy==='name'?'name':'data-key';
 const candidates=[...root.querySelectorAll('['+attr+']')].filter(e=>e.getAttribute(attr)===n.action&&(!n.targetBy||e.matches(controls))&&recordOf(e)===n.record&&stateOf(e)===n.state&&e.getClientRects().length);
 return candidates.length===1?candidates[0]:null;
}
const getNote=i=>db.all.find(n=>n.id===i);
function say(s){$('msg').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('msg').textContent='',6500)}
function layout(){if(frames.every(f=>f.hasAttribute('data-px'))){let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;for(const f of [...frames,...world.querySelectorAll('.ds-annotation')]){if(f.dataset.px!==undefined){f.style.left=f.dataset.px+'px';f.style.top=f.dataset.py+'px'}left=Math.min(left,f.offsetLeft);top=Math.min(top,f.offsetTop-30);right=Math.max(right,f.offsetLeft+f.offsetWidth);bottom=Math.max(bottom,f.offsetTop+f.offsetHeight)}bounds={x:left-4,y:top-4,w:right-left+8,h:bottom-top+8};return}let x=0,y=36,rowH=0,maxW=0;const narrow=view.clientWidth<580,cols=narrow?1:Math.ceil(Math.sqrt(frames.length));frames.forEach((f,i)=>{if(i&&i%cols===0){x=0;y+=rowH+72;rowH=0}f.style.left=x+'px';f.style.top=y+'px';rowH=Math.max(rowH,f.offsetHeight);maxW=Math.max(maxW,x+f.offsetWidth);x+=f.offsetWidth+64});bounds={x:-4,y:0,w:maxW+8,h:y+rowH+8}}
function center(f){if(picked&&picked.screen!==f.dataset.screen)pick(null);selected=f.dataset.screen;$('select').value=selected;cam.frame({x:f.offsetLeft-6,y:f.offsetTop-30,w:f.offsetWidth+12,h:f.offsetHeight+40})}
function fit(){selected='';$('select').value='';layout();cam.fit()}
function close(){if(active)locate(active.ctx)?.classList.remove('ds-hit');active=null;dialog.hidden=true;paintPick()}
function coord(n,e){const r=geometry(n,e),v=view.getBoundingClientRect(),frame=e.ownerDocument.defaultView?.frameElement,base=frame?.getBoundingClientRect(),s=base?k:1;return {x:(base?.left||0)+(r.left+r.width*(n.action? .86:n.x))*s-v.left,y:(base?.top||0)+(r.top+(n.action?Math.min(12,r.height*.5):r.height*n.y))*s-v.top}}
function position(){if(!active)return;const target=locate(active.ctx),p=target?coord(active.ctx,target):{x:10,y:54};dialog.style.left=Math.max(5,Math.min(p.x+8,view.clientWidth-dialog.offsetWidth-5))+'px';dialog.style.top=Math.max(5,Math.min(p.y,view.clientHeight-dialog.offsetHeight-5))+'px'}
function markers(){view.querySelectorAll(':scope > .pin').forEach(e=>e.remove());for(const n of db.all){const t=locate(n);if(!t)continue;const p=coord(n,t);if(p.x<0||p.y<0||p.x>view.clientWidth||p.y>view.clientHeight)continue;const b=button('#'+n.id,()=>visit(n));b.className='pin';b.setAttribute('aria-label','หมุด '+n.id+' '+n.label);b.style.left=p.x+'px';b.style.top=p.y+'px';view.insertBefore(b,dialog)}position()}
function schedule(){if(!scheduled){scheduled=true;requestAnimationFrame(()=>{scheduled=false;paintPick();markers()})}}
// Selection is transient Studio state, never an edit or a note in the product.
let picked=null,stack=[],depth=0;
const ring=el('div');ring.id='ds-selection';ring.hidden=true;view.append(ring);
const layers=el('div');layers.id='ds-layers';layers.className='toolbar';layers.hidden=true;const part=el('span'),up=button('↑ ชั้นแม่',()=>showDepth(depth+1)),down=button('↓ ชั้นลูก',()=>showDepth(depth-1));layers.append(part,up,down);view.append(layers);
function showDepth(i){if(!stack[i])return;depth=i;picked=stack[i].ctx;part.textContent=picked.label;part.title=picked.label;up.disabled=i===stack.length-1;down.disabled=i===0;paintPick()}
function pick(ctx){if(!ctx){stack=[];depth=0;layers.hidden=true}picked=ctx;paintPick()}
function paintPick(){const item=stack[depth],discuss=active?.ctx?.targetBy==='layer'?active.ctx:null,n=picked||discuss,t=picked?(item?.e||locate(picked)):discuss&&locate(discuss);if(!t?.isConnected){picked=null;stack=[];layers.hidden=ring.hidden=true;return}
 layers.hidden=!picked;const rect=picked&&item?.range?item.range.getBoundingClientRect():geometry(n,t),base=t.ownerDocument.defaultView?.frameElement?.getBoundingClientRect(),v=view.getBoundingClientRect(),s=base?k:1;
 Object.assign(ring.style,{left:((base?.left||0)+rect.left*s-v.left)+'px',top:((base?.top||0)+rect.top*s-v.top)+'px',width:rect.width*s+'px',height:rect.height*s+'px'});ring.hidden=false}
function canPin(){if(picked&&locate(picked)===stack[depth]?.e)return true;say('ยังยืนยันชิ้นเดิมไม่ได้ ให้เพิ่ม data-key เฉพาะชิ้นนี้ก่อนปักหมุด');return false}
function modeTo(m){if(m==='comment'&&picked&&!canPin())return;const target=m==='comment'&&picked?picked:null;close();pick(null);mode=m;view.dataset.mode=m;for(const f of frames){const i=inner(f);if(i)i.tabIndex=m==='play'?0:-1}
 $('tools').querySelectorAll('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tool===m)));if(target)open(target)}
const gen={scope:'board',screen:'overview',state:'',record:'',title:id,label:'ภาพรวม',action:null,x:.5,y:.5};
panel.append(button('ส่งออกเธรดเพื่อส่งต่องาน',()=>{const packet={...JSON.parse(db.export()),mockupEdits:patches};const link=el('a');link.download='studio-review.json';link.href=URL.createObjectURL(new Blob([JSON.stringify(packet,null,2)],{type:'application/json'}));link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)}));
const dest=bridge&&D.body.dataset.chat,receiptKey='studio-queued:'+id+':'+dest,checked=new Set();
let receipts={},sending=false;
try{receipts=JSON.parse(localStorage.getItem(receiptKey)||'{}')||{}}catch{}
const packet=i=>JSON.parse(db.handoff(i).split('\n').slice(1).join('\n'));
const queued=i=>receipts[i]===JSON.stringify(packet(i));
if(dest)for(const n of db.all)if(receipts[n.id]&&!queued(n.id))checked.add(n.id);
const bytes=x=>new TextEncoder().encode(JSON.stringify(x)).length;
const prefix=(p,end)=>({...p,replies:end?p.replies.slice(0,end):undefined});
function nextPart(p){
 const replies=p.replies||[],previous=receipts[p.pin];
 let offset=0,continuation=false;
 if(previous){const count=JSON.parse(previous)?.replies?.length||0;
  if(count<=replies.length&&JSON.stringify(prefix(p,count))===previous){offset=count;continuation=true}}
 const wire={...p,replies:undefined,...(continuation?{replyOffset:offset}:{})};
 let size=bytes(wire)+16,end=offset;
 while(end<replies.length){
  const cost=bytes(replies[end])+1;
  if(end>offset&&size+cost>24000)break;
  size+=cost;end++;
 }
 if(end>offset)wire.replies=replies.slice(offset,end);
 return {wire,receipt:JSON.stringify(prefix(p,end))};
}
const batch=button('',()=>sendPins([...checked].filter(i=>getNote(i)&&!queued(i))));batch.id='ds-send-batch';
function batchState(){batch.disabled=sending||!checked.size;batch.textContent=sending?'กำลังส่ง…':'ส่ง '+checked.size+' หมุดเข้าแชตนี้ ↗'}
function feed(){const list=$('threads');list.replaceChildren();for(const n of [...db.all].reverse()){
 const link=button('#'+n.id+' · '+n.label+' — '+n.text,()=>visit(n));
 if(!dest){list.append(link);continue}
 const done=queued(n.id),row=el('div'),check=el('input');if(done)checked.delete(n.id);
 row.className='ds-note-row';check.type='checkbox';check.disabled=done||sending;check.checked=checked.has(n.id);
 check.setAttribute('aria-label','เลือกหมุด '+n.id+' เพื่อส่ง');check.onchange=()=>{if(check.checked)checked.add(n.id);else checked.delete(n.id);batchState()};
 if(done)link.append(el('small','เข้าคิวแชตแล้ว'));else if(receipts[n.id])link.append(el('span',' · ยังมีข้อความรอส่ง'));row.append(check,link);list.append(row)
 }if(!db.all.length)list.append(el('p','ยังไม่มีความคิดเห็น'));else if(dest){batchState();list.append(batch)}}
async function sendPins(ids){
 if(!dest||sending||!ids.length)return;const parts=ids.map(i=>nextPart(packet(i)));sending=true;feed();
 try{const r=await fetch('/chat',{method:'POST',headers:{'Content-Type':'application/json','X-Studio-Key':bridge},body:JSON.stringify({destination:dest,pins:parts.map(p=>p.wire)})});
  if(r.status===413||r.status===400){say(ids.length>1?'ยังไม่ได้ส่ง · เลือกหมุดต่อชุดให้น้อยลง':'ยังไม่ได้ส่ง · ข้อความเดียวหรือข้อมูลหมุดใหญ่เกินไป โปรดส่งออกเธรด');return}
  if(r.status===503){say('ยังไม่ได้ส่ง · ตรวจตัวเรียก Codex และพื้นที่จัดเก็บก่อนลองใหม่');return}
  if(r.status===409||r.status===502){const error=(await r.json()).error;
   if(error==='queue not confirmed'){say('ยังยืนยันการส่งไม่ได้ · ระบบกันส่งฉบับเดิมซ้ำ ตรวจในแชตก่อนสร้างหมุดใหม่');return}
   if(error==='busy'){say('Studio กำลังส่งชุดอื่น · ลองอีกครั้งเมื่อส่งเสร็จ');return}}
  if(!r.ok)throw Error();const ack=await r.json();if(ack.queued!==true||ack.destination!==dest||JSON.stringify(ack.pins)!==JSON.stringify(ids))throw Error();
  for(const part of parts){const i=part.wire.pin;receipts[i]=part.receipt;if(queued(i))checked.delete(i);else checked.add(i)}
  const more=ids.filter(i=>!queued(i));
  try{localStorage.setItem(receiptKey,JSON.stringify(receipts));say(more.length?'เข้าคิวเฉพาะส่วนที่ส่งแล้ว · ยังมีข้อความรอส่งในหมุด #'+more.join(', #')+' กดส่งต่อได้':'เข้าคิวแชตแล้ว '+ids.length+' หมุด')}catch{say('เข้าคิวแล้ว แต่บันทึกสถานะในเบราว์เซอร์ไม่ได้')}
 }catch{say('เก็บหมุดแล้ว · ยังยืนยันการส่งไม่ได้ ตรวจแชตก่อนส่งอีกครั้ง')}
 finally{sending=false;feed();const b=$('send-current');if(b){b.disabled=!!active?.noteId&&queued(active.noteId)&&!dialog.querySelector('textarea').value.trim();b.textContent=b.disabled?'เข้าคิวแชตแล้ว':'ส่งเข้าแชตนี้ ↗'}}
}
function visit(n){if(n.scope!=='board'){const f=frameOf(n);if(!f)return say('ไม่พบจอเดิม');(inner(f)?.contentDocument||world).dispatchEvent(new CustomEvent('studio:restore',{bubbles:true,detail:n}));const t=locate(n);if(!t)return say('ไม่พบจุดเดิมในสถานะนี้');center(f)}open(n,n.id)}
function open(ctx,noteId){close();pick(null);if(innerWidth<=700)panel.hidden=true;active={ctx,noteId};const t=locate(ctx);if(ctx.targetBy!=='layer')t?.classList.add('ds-hit');paintPick();const n=getNote(noteId);dialog.hidden=false;dialog.replaceChildren();const h=el('header');h.append(el('strong',(n?'#'+n.id+' · ':'')+ctx.label),button('×',close));h.lastChild.setAttribute('aria-label','ปิดเธรด');dialog.append(h);if(n){dialog.append(el('p',n.text));for(const r of n.replies||[])dialog.append(el('p',(r.author==='agent'?'Codex · ':'คุณ · ')+r.text));if(n.review)dialog.append(el('small',n.review.detail))}
 const field=el('textarea');field.rows=2;field.maxLength=1800;field.placeholder=n?'ตอบต่อในเธรดเดิม':'อยากถามหรือปรับอะไรที่จุดนี้?';field.setAttribute('aria-label','ความคิดเห็น');dialog.append(field);
 function save(){const text=field.value.trim();if(!text)return noteId;if(noteId){db.reply(noteId,{key:crypto.randomUUID(),author:'reviewer',text});return noteId}return db.add({...ctx,text})}
 if(dest){const send=button('ส่งเข้าแชตนี้ ↗',()=>{if(sending)return;if(!field.value.trim()&&!noteId)return field.focus();const i=save();if(queued(i))return;checked.add(i);markers();open(getNote(i),i);sendPins([i])});send.id='ds-send-current';send.classList.add('ds-primary');
  const state=()=>{const done=noteId&&queued(noteId)&&!field.value.trim();send.disabled=!!(sending||done);send.textContent=done?'เข้าคิวแชตแล้ว':'ส่งเข้าแชตนี้ ↗'};state();field.oninput=state;dialog.append(send)}
 dialog.append(button(dest?'เก็บไว้ก่อน':'บันทึก',()=>{if(!field.value.trim())return field.focus();const i=save();if(dest)checked.add(i);feed();markers();open(getNote(i),i);if(db.warning)say(db.warning)}));
 if(bridge){const send=button(pending.has(noteId)?'กำลังถาม…':'ถามแยกที่หมุด',()=>{if(!field.value.trim()&&!noteId)return field.focus();ask(save())});send.title='ใช้ Codex ชั่วคราวแยกจากแชตหลัก';send.disabled=pending.has(noteId);dialog.append(send)}else if(n)dialog.append(button('คัดลอกเธรด',()=>{field.value=db.handoff(n.id);field.select();navigator.clipboard?.writeText(field.value).catch(()=>{})}));
 position();field.focus({preventScroll:true})}
function apply(p){const e=locate(p);if(!e||!p.action)return false;
 // A text-range discussion is not permission to change its containing control.
 if(p.targetBy==='layer'&&restoreLayer(layerRoot(frameOf(p)),p)?.range)return false;
 if(p.kind==='label'&&!e.children.length&&!e.matches('input,textarea,select')&&p.value.trim()&&p.value.length<=160){if(e.textContent!==p.value){editedLabels.set(e,{source:sourceLabel(e),value:p.value});e.textContent=p.value}return true}
 if(p.kind==='placeholder'&&e.matches('input,textarea')&&p.value.length<=120){if(e.placeholder!==p.value)e.placeholder=p.value;return true}
 if(p.kind==='padding'&&['4','8','12','16','20','24'].includes(p.value)){const px=p.value+'px';if(e.style.padding!==px)e.style.padding=px;return true}
 if(p.kind==='emphasis'&&['normal','strong'].includes(p.value)){const weight=p.value==='strong'?'700':'400';if(e.style.fontWeight!==weight)e.style.fontWeight=weight;return true}return false}
function reapply(){const seen=new Map();for(let j=patches.length-1;j>=0;j--){const p=patches[j],e=locate(p);if(!e)continue;const kinds=seen.get(e)||new Set();if(kinds.has(p.kind))continue;if(apply(p)){kinds.add(p.kind);seen.set(e,kinds)}}}
async function ask(i){if(!i||pending.has(i))return;pending.add(i);const n=getNote(i);feed();markers();open(n,i);
 try{const r=await fetch('/ask',{method:'POST',headers:{'Content-Type':'application/json','X-Studio-Key':bridge},body:JSON.stringify({thread:JSON.parse(db.handoff(i).split('\n').slice(1).join('\n')),selectedText:(locate(n)?.textContent||'').trim().slice(0,240)})});if(!r.ok)throw Error();const a=await r.json();if(typeof a.answer!=='string'||!a.answer.trim())throw Error();
 db.reply(i,{key:crypto.randomUUID(),author:'agent',text:a.answer});if(a.kind!=='none'){const p={screen:n.screen,state:n.state,record:n.record,action:n.action,...(n.targetBy?{targetBy:n.targetBy}:{}),kind:a.kind,value:a.value};if(typeof a.value==='string'&&apply(p)){patches.push(p);localStorage.setItem(patchKey,JSON.stringify(patches));db.setReview(i,'changed-in-mockup','แก้ในต้นแบบ · '+n.label)}else say('รับคำตอบแล้ว ยังไม่ได้เปลี่ยนแบบที่จุดนี้')}if(db.warning)say(db.warning)
 }catch{say('ยังไม่ได้รับผลสำเร็จจาก Codex · ข้อความยังอยู่ในเธรด')}finally{pending.delete(i);feed();markers();if(active?.noteId===i)open(getNote(i),i)}}
frames.forEach(f=>{f.classList.add('art');f.style.width=(Number(f.dataset.width)||960)+'px';const o=el('option',f.dataset.title||f.dataset.screen);o.value=f.dataset.screen;$('select').append(o);
 if(f.dataset.decision){const d=button(f.dataset.decision,()=>{center(f);const old=db.all.find(n=>n.topic===f.dataset.screen&&n.scope==='decision');open(old||{...gen,scope:'decision',topic:f.dataset.screen,screen:f.dataset.screen,title:f.dataset.title,label:f.dataset.decision},old?.id)});$('decisions').append(d)}});
$('select').onchange=e=>{close();const f=frames.find(f=>f.dataset.screen===e.target.value);if(f)center(f);else fit()};
$('summary').textContent=frames.map(f=>f.dataset.title||f.dataset.screen).join(' → ');$('title').textContent=' / '+(frames[0].dataset.boardTitle||id);D.title=$('title').textContent.slice(3)+' · Design Studio';
$('channel').textContent=dest?'ปลายทาง: แชตที่เปิด Studio · '+dest.slice(-8):bridge?'ไม่ได้ผูกแชต · บันทึกหมุดหรือถาม Codex แยกได้':'ออฟไลน์ · บันทึกหมุดได้ แต่ยังไม่ได้ส่งเข้าแชต';panel.hidden=innerWidth<=700;$('panel').onclick=()=>{panel.hidden=!panel.hidden};$('general').onclick=()=>open(gen);
// One stroke family; labels remain available to assistive technology and on hover.
const strokes={
 select:'M4.8 3.5 20 11.2l-7 2.1-3.5 7-4.7-16.8Z',
 hand:'M8 13V6.5a1.5 1.5 0 0 1 3 0V12 4.5a1.5 1.5 0 0 1 3 0V12 6a1.5 1.5 0 0 1 3 0v6-3a1.5 1.5 0 0 1 3 0v5.5c0 4.1-2.5 7-6.4 7-2.5 0-4.2-1.1-5.7-3l-4-5.2a1.6 1.6 0 0 1 2.4-2.1L8 13Z',
 comment:'M5 4.5h14a1.5 1.5 0 0 1 1.5 1.5v8.5A1.5 1.5 0 0 1 19 16h-6.5L7 20.5V16H5a1.5 1.5 0 0 1-1.5-1.5V6A1.5 1.5 0 0 1 5 4.5Z',
 play:'M6.5 4.8a1 1 0 0 1 1.5-.9l12 7.2a1 1 0 0 1 0 1.8L8 20.1a1 1 0 0 1-1.5-.9Z',
 down:'m7 10 5 5 5-5',fit:'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5',plus:'M5 12h14M12 5v14',minus:'M5 12h14',panel:'M4 4.5h16v15H4zM14 4.5v15'
};
function icon(name){const ns='http://www.w3.org/2000/svg',svg=D.createElementNS(ns,'svg'),p=D.createElementNS(ns,'path');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.classList.add('ds-icon');p.setAttribute('d',strokes[name]);svg.append(p);return svg}
function named(b,label){b.setAttribute('aria-label',label);b.title=label;return b}
const bar=$('tools');for(const [key,label] of [['select','เลือกคอมโพเนนต์ (Select)'],['hand','ลากผืนงาน'],['comment','ปักคอมเมนต์'],['play','ลองต้นแบบ']]){const b=named(button(null,()=>modeTo(key)),label);b.dataset.tool=key;b.append(icon(key));bar.append(b)}
const panelButton=named($('panel'),'แผงรีวิวแบบ');panelButton.prepend(icon('panel'));panelButton.setAttribute('aria-controls',panel.id);function panelState(){panelButton.setAttribute('aria-expanded',String(!panel.hidden))}panelState();new MutationObserver(panelState).observe(panel,{attributes:true,attributeFilter:['hidden']});
const zoomButton=named(button(null,()=>toggleZoom(menu.hidden)),'ระดับการซูม'),value=el('span'),menu=el('div');value.id='ds-zoom';zoomButton.id='ds-zoom-control';menu.id='ds-zoom-menu';menu.setAttribute('role','group');menu.setAttribute('aria-label','ตัวเลือกการซูม');menu.hidden=true;zoomButton.setAttribute('aria-controls',menu.id);zoomButton.setAttribute('aria-expanded','false');zoomButton.append(value,icon('down'));bar.append(zoomButton,menu);
function toggleZoom(open,restore=false){menu.hidden=!open;zoomButton.setAttribute('aria-expanded',String(open));if(open)menu.firstElementChild.focus();else if(restore)zoomButton.focus()}
for(const [key,label,fn] of [['fit','ดูทุกจอ',()=>{close();fit()}],['plus','ซูมเข้า',()=>cam.zoom(1.3)],['minus','ซูมออก',()=>cam.zoom(1/1.3)],['','ขนาดจริง',()=>cam.zoom(1/cam.scale)]]){const b=button(null,()=>{fn();toggleZoom(false,true)});if(key)b.append(icon(key));else{const ratio=el('span','1:1');ratio.setAttribute('aria-hidden','true');b.append(ratio)}b.append(el('span',label));menu.append(b)}
D.addEventListener('pointerdown',e=>{if(!menu.hidden&&!menu.contains(e.target)&&!zoomButton.contains(e.target))toggleZoom(false)},true);
bar.addEventListener('focusout',e=>{if(!menu.hidden&&e.relatedTarget&&!menu.contains(e.relatedTarget)&&!zoomButton.contains(e.relatedTarget))toggleZoom(false)});
bar.addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){e.stopPropagation();toggleZoom(false,true)}});
function selectLayers(e){
 const f=e.target.closest('[data-screen]');if(!frames.includes(f))return pick(null);
 const iframe=inner(f),r=(iframe||f).getBoundingClientRect(),x=iframe?(e.clientX-r.left)/k:e.clientX,y=iframe?(e.clientY-r.top)/k:e.clientY,root=layerRoot(f);
 let hit=iframe?root.ownerDocument.elementFromPoint(x,y):e.target;if(!hit)return pick(null);
 if(hit===root||hit===root.ownerDocument.documentElement){const clamp=v=>Math.max(0,Math.min(1,v));stack=[{e:f,ctx:{screen:f.dataset.screen,title:f.dataset.title,label:f.dataset.title,action:null,record:'',state:'',x:clamp((e.clientX-r.left)/r.width),y:clamp((e.clientY-r.top)/r.height)}}];return showDepth(0)}if(!root.contains(hit))return pick(null);
 const inside=r=>x>=r.left&&x<r.right&&y>=r.top&&y<r.bottom;
 // Artwork often disables pointer events on an icon inside a button.
 const image=hit.closest('svg,picture,[role=img]')||[...hit.querySelectorAll('svg,img,[role=img]')].find(i=>i.ownerDocument.defaultView.getComputedStyle(i).pointerEvents==='none'&&inside(i.getBoundingClientRect()));if(image)hit=image;
 stack=[];const add=(t,range=null)=>{const raw=range?.toString()??null,kind=t.matches('svg,img,picture,[role=img]')?'ไอคอน':t.matches(controls)?'ปุ่ม/ตัวควบคุม':t.localName;
 const label=raw?'ข้อความ · '+norm(raw).slice(0,54):t.dataset.label||t.getAttribute('aria-label')||t.getAttribute('alt')||((!t.children.length||t.matches(controls))&&norm(t.textContent).slice(0,54))||t.id||kind;
 const ctx={screen:f.dataset.screen,title:f.dataset.title||f.dataset.screen,state:stateOf(t),record:recordOf(t),action:null,label,x:.5,y:.5};
 if(!range){for(const [by,val] of [[null,t.dataset.key],['id',t.id],['name',t.getAttribute('name')]]){if(!val)continue;const c={...ctx,action:val,...(by?{targetBy:by}:{})};if(locate(c)===t){stack.push({ctx:c,e:t});return}}}
 ctx.action=layerAddress(root,t,raw);if(ctx.action)ctx.targetBy='layer';stack.push({ctx,e:t,range})};
 if(!image&&(hit.matches(controls)||hit.children.length)){for(const n of hit.childNodes){if(n.nodeType!==3||!n.data.trim())continue;const range=hit.ownerDocument.createRange();range.selectNodeContents(n);if([...range.getClientRects()].some(inside)){add(hit,range);break}}}
 for(let t=hit;t&&root.contains(t);t=t.parentElement){if(t.getClientRects().length)add(t);if(t===root)break}
 if(stack.length)showDepth(0);else pick(null)
}
// Register the camera first so a drag/pinch does not turn into a selection.
layout();cam=boardCamera(view,world,()=>{layout();return bounds},scale=>{k=scale;$('zoom').textContent=Math.round(k*100)+'%';schedule()});modeTo('select');fit();feed();reapply();
view.addEventListener('click',e=>{if(mode==='play')return;if(!world.contains(e.target)){if(mode==='select'&&e.target===view){close();pick(null)}return}
 e.preventDefault();e.stopPropagation();if(mode==='hand')return;close();selectLayers(e);
 if(mode==='comment'&&picked){if(canPin())open(picked);else pick(null)}},true);
D.addEventListener('keydown',e=>{if(e.key==='Escape'){close();pick(null)}});
new ResizeObserver(()=>{layout();if(!selected)cam.fit();schedule()}).observe(world.querySelector('[data-screen]'));
new MutationObserver(()=>{reapply();schedule()}).observe(world,{subtree:true,childList:true,attributes:true,attributeFilter:['data-record','data-state']});new ResizeObserver(position).observe(dialog);
for(const f of frames){const i=inner(f);if(!i)continue;let observer;function ready(){const d=i.contentDocument;if(!d?.body)return;observer?.disconnect();const style=d.createElement('style');style.textContent='.ds-hit{outline:3px solid #8950c4!important;outline-offset:-2px}';d.head.append(style);observer=new MutationObserver(()=>{reapply();schedule()});observer.observe(d.body,{childList:true,subtree:true,attributes:true,attributeFilter:['data-record','data-state']});d.addEventListener('scroll',schedule,true);d.addEventListener('click',e=>{const link=e.target.closest('a[href]');if(!link)return;const dest=frames.find(f=>f.dataset.screen+'.dc.html'===link.getAttribute('href').replace(/^\.\//,''));if(dest){e.preventDefault();center(dest)}});reapply();schedule()}i.addEventListener('load',ready);if(i.contentDocument?.readyState==='complete')ready()}
})();
