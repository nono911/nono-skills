import {createHash} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdir,readFile,unlink,writeFile} from 'node:fs/promises';
import {homedir} from 'node:os';
import path from 'node:path';
const exec=promisify(execFile);
const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

// The launcher owns the destination. Never resolve names, --last, or a target
// supplied by artwork, a note, the URL or the HTTP caller.
export async function bindChat(env=process.env, localSocket){
 const id=env.CODEX_THREAD_ID,bin=env.CODEX_APP_RUNTIME_CLI_PATH||'codex';
 if(env.NONO_STUDIO_CHAT!=='1'||!uuid.test(id||''))return null;
 let resume=false;
 try{const {stdout}=await exec(bin,['queue','--help'],{timeout:4000});
  if(!stdout.includes('--thread')||!stdout.includes('--message'))return null;
  resume=stdout.includes('--resume');
 }catch{return null}
 // Newer clients can also wake the same thread. Exit 0 acknowledges the
 // queue, not a completed wakeup, displayed message, or model response.
 if(localSocket && (!path.isAbsolute(localSocket)||!resume||process.platform==='win32'))return null;
 const remote=localSocket?['--remote','unix://'+localSocket]:[];
 return {id,canResume:resume,send:message=>exec(bin,['queue',...(resume?['--resume']:[]),...remote,'--thread',id,'--message',message],{timeout:20000,maxBuffer:65536,windowsHide:true})};
}

const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
export function chatOutbox(binding,board,root,storage=path.join(homedir(),'.nono-skills','studio-receipts')){
 let busy=false;
 const result=(status,error)=>({status,body:{error}});
 return async request=>{
  if(!binding||request?.destination!==binding.id)return result(409,'unbound');
  if(!Array.isArray(request.pins)||!request.pins.length||request.pins.length>30)return result(400,'invalid batch');
  const ids=new Set(),entries=[];
  for(const p of request.pins){
   if(!p||p.board!==board||!Number.isSafeInteger(p.pin)||p.pin<1||ids.has(p.pin)||typeof p.screen!=='string'||typeof p.label!=='string'||typeof p.feedback!=='string'||!p.feedback.trim()||p.feedback.length>1800)return result(400,'invalid pin');
   ids.add(p.pin);
   if(p.replyOffset!==undefined&&(!Number.isSafeInteger(p.replyOffset)||p.replyOffset<0||!Array.isArray(p.replies)||!p.replies.length))return result(400,'invalid continuation');
   entries.push({pin:p.pin,screen:p.screen,title:p.title,state:p.state,record:p.record,component:p.component,targetBy:p.targetBy,label:p.label,scope:p.scope,topic:p.topic,point:p.point,feedback:p.feedback,replyOffset:p.replyOffset,replies:p.replies});
  }
  if(busy)return result(409,'busy');
  busy=true;
  const dir=path.join(storage,hash([binding.id,board,root])),claims=[],fresh=[];
  // Exclusive pending markers protect overlapping Studio processes. A crash
  // between invoking the CLI and recording its ack must never imply "retry".
  let invoked=false;
  try{
   await mkdir(dir,{recursive:true,mode:0o700});
   for(const entry of entries){
    const file=path.join(dir,hash(entry));
    try{await writeFile(file,'pending',{flag:'wx',mode:0o600});claims.push(file);fresh.push(entry)}
    catch(e){if(e.code!=='EEXIST')throw e;if(await readFile(file,'utf8')!=='queued')return result(409,'queue not confirmed')}
   }
   if(fresh.length){
    invoked=true;
    try{await binding.send('Design Studio review: address the selected feedback within the mockup only. Use the numbered pins and exact records/layers. For a replyOffset, the original feedback is context: only the included replies are new. Do not change the production app.\n'+JSON.stringify({board,projectDirectory:root,pins:fresh}))}
    catch(e){if(['ENOENT','EACCES','E2BIG'].includes(e.code)){invoked=false;return result(503,'not sent')}return result(502,'queue not confirmed')}
    for(const file of claims)await writeFile(file,'queued');
   }
   return {status:200,body:{queued:true,destination:binding.id,pins:[...ids]}};
  }catch{return result(invoked?502:503,invoked?'queue not confirmed':'not sent')}
  finally{try{if(!invoked)await Promise.all(claims.map(file=>unlink(file)))}finally{busy=false}}
 };
}
