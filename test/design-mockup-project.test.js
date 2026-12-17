import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import {mkdtemp,writeFile,readFile,rm,access} from 'node:fs/promises';
import {buildProject,compose} from '../plugin/skills/design-mockup/assets/build-project.mjs';

test('portable project can be rebuilt by another editor without rewriting its source manifest or pages',async t=>{
 const dir=await mkdtemp(path.join(os.tmpdir(),'studio-project-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const file=n=>path.join(dir,n);
 const manifest=JSON.stringify({artboards:[{file:'Main.dc.html',title:'Overview',x:-32,y:80,w:960,h:720,expand:'fill'}],annotations:[{x:20,y:4,text:'Before < after'}],launch:{view:'canvas'},future:{keep:true}});
 await writeFile(file('canvas.json'),manifest);await writeFile(file('Main.dc.html'),'<!doctype html><button data-key="save">Original</button>');await writeFile(file('README.md'),'Project-specific notes');
 await buildProject(dir,'trial');
 const before=await readFile(file('index.html'),'utf8');
 assert.match(before,/data-px="-32"/);assert.match(before,/Before &lt; after/);assert.match(before,/Original/);
 await access(file('_runtime/nono-studio/build-project.mjs'));await access(file('start.mjs'));
 await writeFile(file('Main.dc.html'),'<!doctype html><button data-key="save">New source label</button>');
 assert.match(await compose(dir,'trial'),/New source label/);assert.equal(await readFile(file('index.html'),'utf8'),before);
 await buildProject(dir,'trial');assert.match(await readFile(file('index.html'),'utf8'),/New source label/);
 assert.equal(await readFile(file('canvas.json'),'utf8'),manifest);assert.equal(await readFile(file('README.md'),'utf8'),'Project-specific notes');
});
test('reject invalid or out-of-directory artboard paths before generating an entry',async t=>{
 const dir=await mkdtemp(path.join(os.tmpdir(),'studio-project-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 await writeFile(path.join(dir,'canvas.json'),JSON.stringify({artboards:[{file:'../foreign.dc.html',x:0,y:0,w:400,h:300}]}));
 await assert.rejects(buildProject(dir,'test-project'),/Invalid artboard/);await assert.rejects(access(path.join(dir,'index.html')));
});
