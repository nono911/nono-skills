// A pin number is a display label. The UUID survives reloads and distinguishes
// a new browser's identical-looking #1 from a replay of the original request.
function studioUUID(){
 if(crypto.randomUUID)return crypto.randomUUID();
 const b=crypto.getRandomValues(new Uint8Array(16));
 b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;
 return Array.from(b,(x,i)=>([4,6,8,10].includes(i)?'-':'')+x.toString(16).padStart(2,'0')).join('');
}

// Serialize dispatch, not note editing. A tab going away releases its Web Lock;
// another tab can then finish the acknowledgement using only /status.
function reviewDelivery({dest,bridge,receiptKey,prepare,accept,notify,render}){
 const prefix=receiptKey+':sending:';
 const uncertain='ยังยืนยันการส่งไม่ได้ · ตรวจแชตเดิมก่อนส่งอีกครั้ง';
 const lock=fn=>navigator.locks?navigator.locks.request(receiptKey,fn):fn();
 const pending=new Set(),unconfirmed=new Set();
 let retryTimer;
 function refresh(){
  const jobs=[];
  pending.clear();unconfirmed.clear();
  for(let i=0;i<localStorage.length;i++){
   const key=localStorage.key(i);
   if(!key.startsWith(prefix))continue;
   const job=JSON.parse(localStorage.getItem(key));
   jobs.push({...job,key});
   for(const p of job.parts){
    pending.add(p.wire.pin);
    if(Date.now()-job.started>=30000)unconfirmed.add(p.wire.pin);
   }
  }
  return jobs;
 }
 async function request(parts,url){
  return fetch(url,{method:'POST',signal:AbortSignal.timeout(26000),
   headers:{'Content-Type':'application/json','X-Studio-Key':bridge},
   body:JSON.stringify({destination:dest,pins:parts.map(p=>p.wire)})});
 }
 async function confirm(r,key,parts){
  const ack=await r.json();
  if(ack.queued!==true||ack.destination!==dest||
    JSON.stringify(ack.pins)!==JSON.stringify(parts.map(p=>p.wire.pin)))throw Error('Invalid receipt');
  accept(parts,ack);
  localStorage.removeItem(key);
 }
 async function recover(){
  clearTimeout(retryTimer);retryTimer=null;
  for(const {key,parts,started} of refresh()){
   try{
    const r=await request(parts,'/status');
    if(r.ok){await confirm(r,key,parts);continue}
   }catch{}
   // A queue invocation can take 20s. Unknown outcomes never become resends.
   if(Date.now()-started<30000){
    if(!retryTimer)retryTimer=setTimeout(resume,1000);
   }else notify(uncertain);
  }
  refresh();
 }
 function resume(){
  return lock(recover).catch(()=>notify(uncertain)).finally(render);
 }
 async function send(snapshots){
  return lock(async()=>{
   await recover();
   if(snapshots.some(p=>pending.has(p.pin))){notify(uncertain);return}
   const parts=prepare(snapshots);
   if(!parts.length)return;
   const key=prefix+studioUUID();
   try{localStorage.setItem(key,JSON.stringify({parts,started:Date.now()}))}
   catch{notify('ยังไม่ได้ส่ง · บันทึกสถานะไม่ได้ โปรดส่งออกความคิดเห็นก่อน');return}
   try{
    const r=await request(parts,'/chat');
    if(r.ok){await confirm(r,key,parts);return}
    if(r.status===400||r.status===413||r.status===503){
     localStorage.removeItem(key);
     notify(r.status===503?'ยังไม่ได้ส่ง · ตรวจตัวเรียก Codex และพื้นที่จัดเก็บก่อนลองใหม่':
      parts.length>1?'ยังไม่ได้ส่ง · เลือกหมุดต่อชุดให้น้อยลง':'ยังไม่ได้ส่ง · ข้อความเดียวหรือข้อมูลหมุดใหญ่เกินไป โปรดส่งออกเธรด');
     return;
    }
    if(r.status===409||r.status===502){
     const {error}=await r.json();
     if(error==='busy'){localStorage.removeItem(key);notify('Studio กำลังส่งชุดอื่น · ลองอีกครั้งเมื่อส่งเสร็จ');return}
     if(error==='queue not confirmed'){
      notify(uncertain);retryTimer=setTimeout(resume,1000);return;
     }
     // Negative response from an older bridge: leave the note selectable
     // for a manual retry. The server's exclusive ledger still applies.
     localStorage.removeItem(key);notify(uncertain);return;
    }
    throw Error('No acknowledgement');
   }catch{
    notify(uncertain);
    retryTimer=setTimeout(resume,1000);
   }finally{refresh()}
  });
 }
 return {send,resume,pending,unconfirmed,prefix,refresh};
}
