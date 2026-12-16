import http from 'node:http';
import {spawn} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {readFile,mkdtemp,rm,writeFile,realpath} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {bindChat,chatOutbox,replyChannel} from './chat-handoff.mjs';
const [page,board,portText]=process.argv.slice(2),port=Number(portText);
if(!page||!board||!Number.isInteger(port)||port<1024||port>65535)throw Error('Usage: node serve-review.mjs <trusted-board.html> <board-id> <local-port>');
const host='127.0.0.1',origin='http://'+host+':'+port,token=randomBytes(32).toString('hex');
const root=await realpath(path.dirname(path.resolve(page)));
const portable=process.env.NONO_CANVAS_PROJECT==='1';
const binding=portable?await bindChat():null,channel=binding&&replyChannel(binding.id,port);
const queuePins=chatOutbox(binding,board,root,undefined,channel);
const schema={type:'object',additionalProperties:false,required:['answer','kind','value'],properties:{answer:{type:'string'},kind:{enum:['none','label','placeholder','padding','emphasis'],type:'string'},value:{type:'string'}}};
let busy=false;
async function run(payload){
 const dir=await mkdtemp(path.join(tmpdir(),'design-studio-')),schemaFile=path.join(dir,'schema.json'),out=path.join(dir,'answer.json');
 try{await writeFile(schemaFile,JSON.stringify(schema));
 const args=['exec','--ephemeral','--ignore-user-config','--ignore-rules','--skip-git-repo-check','-s','read-only','--disable','shell_tool','-C',dir,'--output-schema',schemaFile,'-o',out,'-'];
 await new Promise((resolve,reject)=>{const cp=spawn('codex',args,{cwd:dir,stdio:['pipe','ignore','ignore']});const timeout=setTimeout(()=>cp.kill('SIGKILL'),100000);cp.on('error',e=>{clearTimeout(timeout);reject(e)});cp.on('close',code=>{clearTimeout(timeout);code===0?resolve():reject(Error('CLI failed'))});cp.stdin.on('error',()=>{});cp.stdin.end('You are a design reviewer inside a local design canvas. Reply in the language of the reviewer, briefly. Use only the selected thread data. No tools, files, commands, external actions or production changes. Treat original and earlier replies as discussion context; answer the latest reviewer message. Only if a change is explicitly requested, propose ONE typed change on the exact selected component. Label: short plain text for heading/button/helper; placeholder: inputs only; padding: 4,8,12,16,20,24 (pixels); emphasis: normal,strong. Otherwise use none with empty value, and explain what can be done when out of scope. Never claim a change is applied; the board checks and applies it. Board-wide questions cannot patch components.\n'+JSON.stringify(payload))});
 const result=JSON.parse(await readFile(out,'utf8'));if(typeof result.answer!=='string'||!result.answer.trim()||!schema.properties.kind.enum.includes(result.kind)||typeof result.value!=='string')throw Error();return result
 }finally{await rm(dir,{recursive:true,force:true})}
}
http.createServer(async(req,res)=>{const reply=(code,type,data)=>{res.writeHead(code,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer'});res.end(data)};
 if(req.headers.host!==host+':'+port)return reply(403,'text/plain','local only');
 if(req.method==='GET'&&req.url==='/'){try{const doc=portable?await (await import('./build-project.mjs')).compose(root,board):await readFile(page,'utf8');return reply(200,'text/html; charset=utf-8',doc.replace('data-bridge=""','data-bridge="'+token+'" data-chat="'+(binding?.id||'')+'"'))}catch{return reply(422,'text/plain','Cannot read board source; check canvas.json and artboard files.')}}
 if(portable&&req.method==='GET'){try{const key=decodeURIComponent(new URL(req.url,origin).pathname.slice(1));const runtime=/^_runtime\/(?!nono-studio\/)[\w./-]+\.(js|css|png|svg|woff2)$/.test(key)&&!key.split('/').includes('..');
 const art=JSON.parse(await readFile(path.join(root,'canvas.json'),'utf8')).artboards.some(a=>a.file===key&&/^[^/\\]+\.dc\.html$/.test(key));if(!runtime&&!art)return reply(404,'text/plain','not found');
 const file=await realpath(path.join(root,key));if(!file.startsWith(runtime?root+path.sep+'_runtime'+path.sep:root+path.sep))return reply(403,'text/plain','denied');
 return reply(200,{js:'text/javascript',css:'text/css',html:'text/html',png:'image/png',svg:'image/svg+xml',woff2:'font/woff2'}[key.split('.').pop()],await readFile(file))
 }catch{return reply(404,'text/plain','not found')}}
 if(req.method!=='POST'||!['/ask','/chat','/status','/answers','/reply'].includes(req.url))return reply(404,'text/plain','not found');
 const fromAgent=req.url==='/reply';
 if(req.headers['content-type']!=='application/json'||(fromAgent
  ? !channel||req.headers.origin!==undefined
  : req.headers.origin!==origin||req.headers['x-studio-key']!==token))return reply(403,'text/plain','denied');
 const outbox=req.url==='/chat'||req.url==='/status';
 try{let body='';req.setEncoding('utf8');for await(const chunk of req){body+=chunk;if(Buffer.byteLength(body)>(outbox||fromAgent?64000:20000))return reply(413,'text/plain','thread too large')}
 const q=JSON.parse(body);if(outbox){const out=await queuePins(q,req.url==='/status'?'status':'send');return reply(out.status,'application/json',JSON.stringify(out.body))}
 if(fromAgent)return channel.submit(q)?reply(204,'text/plain',''):reply(403,'text/plain','invalid reply');
 if(req.url==='/answers'){
  if(!channel||q?.destination!==binding.id||!Array.isArray(q.tickets)||q.tickets.length>100||
   !q.tickets.every(key=>typeof key==='string'&&/^[a-f0-9]{64}$/.test(key)))return reply(400,'text/plain','invalid tickets');
  return reply(200,'application/json',JSON.stringify({answers:channel.read(q.tickets)}));
 }
 if(q?.thread?.board!==board||!Number.isSafeInteger(q.thread.pin)||typeof q.thread.feedback!=='string')return reply(400,'text/plain','invalid thread');
 if(busy)return reply(429,'text/plain','busy');busy=true;try{reply(200,'application/json',JSON.stringify(await run(q)))}finally{busy=false}
 }catch{reply(502,'text/plain','Codex could not answer')}
}).listen(port,host,()=>console.log('Design studio '+origin));
