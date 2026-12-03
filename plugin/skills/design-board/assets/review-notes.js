// Local-only review interchange. The host supplies stable screen/action IDs and renders notes as text.
function reviewNotes(board){
 const key='design-board:v1:'+board;let notes=[],warning='';
 function validReview(r){return r&&['proposed','agreed','changed-in-mockup'].includes(r.status)&&typeof r.detail==='string'&&r.detail.trim().length>0}
 function parse(s){
  const v=JSON.parse(s);if(v.schema!==1||v.board!==board||!Array.isArray(v.notes))throw Error('ไฟล์นี้ไม่ตรงกับบอร์ดหรือรุ่นข้อมูล');
  const ids=new Set();for(const n of v.notes){
   if(!n||!Number.isSafeInteger(n.id)||n.id<1||ids.has(n.id)||typeof n.screen!=='string'||typeof n.title!=='string'||typeof n.label!=='string'||!(n.action===null||typeof n.action==='string')||typeof n.text!=='string'||!n.text.trim()||![n.x,n.y].every(a=>Number.isFinite(a)&&a>=0&&a<=1))throw Error('ข้อมูลหมุดไม่ถูกต้อง');
   if('review' in n&&!validReview(n.review))throw Error('ข้อมูลสรุปความคิดเห็นไม่ถูกต้อง');
   ids.add(n.id);
  }return v.notes;
 }
 try{const s=localStorage.getItem(key);if(s)notes=parse(s)}catch{warning='อ่านข้อมูลในเบราว์เซอร์ไม่ได้ โปรดสำรองด้วยการส่งออก'}
 const encode=a=>JSON.stringify({schema:1,board,notes:a},null,2);
 function save(a){notes=a;try{localStorage.setItem(key,encode(a));warning=''}catch{warning='ยังไม่ได้บันทึกในเบราว์เซอร์ กรุณาส่งออกก่อนปิดหน้า'}}
 return {get all(){return notes},get warning(){return warning},add(data){const id=notes.reduce((v,n)=>Math.max(v,n.id),0)+1;save([...notes,{...data,id}]);return id},
  setReview(id,status,detail){
   if(!notes.some(n=>n.id===id)||!validReview({status,detail}))throw Error('ตรวจเลขหมุด สถานะ และข้อสรุป');
   save(notes.map(n=>n.id===id?{...n,review:{status,detail:detail.trim()}}:n));
  },
  export(){return encode(notes)},import(s){
   const merged=[...notes];
   for(const n of parse(s)){
    const at=merged.findIndex(i=>i.id===n.id);
    if(at<0){merged.push(n);continue}
    const old=merged[at];
    if(Object.keys(n).some(k=>k!=='review'&&old[k]!==n[k])||
       (old.review&&n.review&&(old.review.status!==n.review.status||old.review.detail!==n.review.detail)))
     throw Error('หมายเลข #'+n.id+' มีข้อมูลต่างกัน ไม่ได้เขียนทับ');
    if(!old.review&&n.review)merged[at]={...old,review:n.review};
   }
   save(merged);
  }};
}
