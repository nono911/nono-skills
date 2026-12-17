// Portable authoring format: original documents and canvas.json stay canonical.
import path from 'node:path';
import {readFile,writeFile,copyFile,mkdir,realpath} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url));
const assets=['build-project.mjs','studio-shell.html','studio-runtime.js','review-delivery.js','canvas-camera.js','review-notes.js','serve-review.mjs','chat-handoff.mjs','studio-reply.mjs'];
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export async function compose(dir,id){
 if(!/^[-a-z0-9]{1,80}$/.test(id))throw Error('Expected a stable ASCII board ID');
 const root=await realpath(dir),manifest=JSON.parse(await readFile(path.join(root,'canvas.json'),'utf8'));
 if(!Array.isArray(manifest.artboards)||!manifest.artboards.length)throw Error('canvas.json needs artboards');
 const seen=new Set(),frames=[];
 for(const f of manifest.artboards){
  if(typeof f.file!=='string'||!/^([\p{L}\p{N}_ -]+)\.dc\.html$/u.test(f.file)||seen.has(f.file)||![f.x,f.y,f.w,f.h].every(Number.isFinite)||Math.min(f.w,f.h)<=0)throw Error('Invalid artboard: '+f.file);
  seen.add(f.file);const src=await realpath(path.join(root,f.file));if(path.dirname(src)!==root)throw Error('Artboard outside project');
  const html=await readFile(src,'utf8'),title=f.title||f.file,board=f.file.slice(0,-8);
  frames.push('<section data-screen="'+escape(board)+'" data-board-title="'+escape(typeof manifest.title==='string'?manifest.title:'')+'" data-title="'+escape(title)+'" data-width="'+f.w+'" data-px="'+f.x+'" data-py="'+f.y+'" data-height="'+f.h+'"'+(f.decision?' data-decision="'+escape(f.decision)+'"':'')+'><iframe title="'+escape(title)+'" style="display:block;border:0;width:100%;height:'+f.h+'px" srcdoc="'+escape(html)+'"></iframe></section>');
 }
 if(!seen.has('Main.dc.html'))throw Error('Missing Main.dc.html artboard');
 for(const n of manifest.annotations||[])if(Number.isFinite(n.x)&&Number.isFinite(n.y)&&typeof n.text==='string')frames.push('<div class="ds-annotation" style="position:absolute;left:'+n.x+'px;top:'+n.y+'px">'+escape(n.text)+'</div>');
 const [shell,...js]=await Promise.all(['studio-shell.html','review-notes.js','review-delivery.js','canvas-camera.js','studio-runtime.js'].map(n=>readFile(path.join(here,n),'utf8')));
 return shell.replace('data-studio-id=""','data-studio-id="'+id+'"').replace(/<!--(BOARD|PRODUCT|RUNTIME)-->/g,(_,k)=>({BOARD:'<!-- nono-studio:'+id+' -->',PRODUCT:frames.join('\n'),RUNTIME:'<script>\n'+js.join('\n')+'\n</script>'}[k]));
}
async function ownWrite(dest,content,mark){
 let prev;try{prev=await readFile(dest,'utf8')}catch(e){if(e.code!=='ENOENT')throw e}
 if(prev!==undefined&&!prev.includes(mark))throw Error('Would overwrite unrelated '+dest);await writeFile(dest,content);
}
export async function buildProject(dir,id){
 const html=await compose(dir,id),root=await realpath(dir),runtime=path.join(root,'_runtime','nono-studio');
 await mkdir(runtime,{recursive:true});if(await realpath(runtime)!==runtime)throw Error('Unexpected runtime path');
 if(here!==runtime)for(const n of assets)await copyFile(path.join(here,n),path.join(runtime,n));
 await ownWrite(path.join(root,'index.html'),html,'<!-- nono-studio:'+id+' -->');
 await ownWrite(path.join(root,'start.mjs'),"// nono-studio launcher\nimport {fileURLToPath} from 'node:url';\nconst args=process.argv.slice(2);\nif(args.includes('--chat'))process.env.NONO_STUDIO_CHAT='1';\nprocess.env.NONO_CANVAS_PROJECT='1';\nprocess.argv=[process.argv[0],process.argv[1],fileURLToPath(new URL('./index.html',import.meta.url)),"+JSON.stringify(id)+",args.find(a=>a!=='--chat')||'43862'];\nawait import('./_runtime/nono-studio/serve-review.mjs');\n",'// nono-studio launcher');
 try{await writeFile(path.join(root,'README.md'),'# '+id+'\n\nEdit canvas.json (geometry, titles and file names) and the individual *.dc.html documents. Main.dc.html is an editable artboard, not the viewer. Preserve unrelated files and _runtime/. Run node start.mjs and open the printed loopback URL; reload after a source edit. index.html is a generated offline snapshot. To rebuild it: node _runtime/nono-studio/build-project.mjs . '+id+'. Use file names and data-key/data-record IDs when handing off. Pin history/local suggested edits stay in this browser unless explicitly exported.\n',{flag:'wx'})}catch(e){if(e.code!=='EEXIST')throw e}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){const [dir,id]=process.argv.slice(2);if(!dir||!id)throw Error('Usage: node build-project.mjs <project-folder> <board-id>');await buildProject(dir,id);console.log('Studio ready:',path.resolve(dir,'index.html'))}
