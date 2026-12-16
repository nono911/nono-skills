// Invoked by the originating Codex turn, never by the artwork.
const [rawPort,ticket,answer,...rest]=process.argv.slice(2);
const port=Number(rawPort),thread=process.env.CODEX_THREAD_ID;
if(!Number.isInteger(port)||port<1024||port>65535||!thread||
   !/^[a-f0-9]{64}$/.test(ticket)||!answer?.trim()||answer.length>4000||rest.length)
 throw Error('In the originating chat: node studio-reply.mjs PORT TICKET "answer (1–4000 characters)"');
const response=await fetch('http://127.0.0.1:'+port+'/reply',{
 method:'POST',redirect:'error',signal:AbortSignal.timeout(5000),
 headers:{'content-type':'application/json'},body:JSON.stringify({thread,ticket,answer})
});
if(response.status!==204)throw Error('Studio did not accept this reply. Check the original server, thread and ticket.');
console.log('Studio accepted the reply. Browser display not yet verified.');
