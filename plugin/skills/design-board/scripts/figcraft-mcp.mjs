// Scoped Desktop transport. Never fall back to a headless or frontmost document.
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';

export async function connect(port, board) {
  const child = spawn('figcraft-cli', ['mcp','--attach',String(port)], {
    stdio:['pipe','pipe','inherit'], windowsHide:true
  });
  const lines = createInterface({input:child.stdout});
  let sequence = 0, pending, failure;
  const close = () => {
    child.stdin.end();
    if (child.exitCode === null) child.kill();
  };
  function fail(error) {
    failure = error;
    pending?.reject(error);
    close();
  }
  child.on('error',fail);
  child.stdin.on('error',fail);
  child.once('exit',()=>fail(Error('FigCraft MCP disconnected')));
  lines.on('line',line=>{
    let message;
    try { message=JSON.parse(line); } catch { return fail(Error('Invalid MCP response')); }
    if (!pending || message.id !== pending.id) return;
    if (message.error || message.result?.isError)
      pending.reject(Error(message.error?.message || message.result?.content?.[0]?.text || 'MCP error'));
    else pending.resolve(message.result);
  });
  function send(data) { child.stdin.write(JSON.stringify({jsonrpc:'2.0',...data})+'\n'); }
  async function rpc(method,params) {
    if (failure) throw failure;
    if (pending) throw Error('Overlapping requests');
    const id=++sequence;
    const timer=setTimeout(()=>fail(Error('FigCraft MCP timeout')),35000);
    try {
      return await new Promise((resolve,reject)=>{
        pending={id,resolve,reject};
        send({method,params,id});
      });
    } finally { clearTimeout(timer); pending=undefined; }
  }
  async function tool(name,args) {
    const {content}=await rpc('tools/call',{name,arguments:args});
    if (name==='screenshot') {
      const png=content.find(item=>item.type==='image' && item.mimeType==='image/png');
      if (!png) throw Error('No PNG returned');
      return Buffer.from(png.data,'base64');
    }
    return JSON.parse(content[0].text);
  }
  const run=(command,params={})=>tool('run_command',{command,params,document:board});
  try {
    await rpc('initialize',{protocolVersion:'2025-03-26',capabilities:{},clientInfo:{name:'Codex',version:'1'}});
    send({method:'notifications/initialized'});
    return {
      close,run,
      comments:async()=> (await run('comment.list',{page:'all'})).comments,
      screenshot:id=>tool('screenshot',{document:board,ids:[id]}),
      wait:(after,timeoutMs)=>tool('wait_for_changes',{after,timeoutMs,limit:1000})
    };
  } catch(e) { close(); throw e; }
}
