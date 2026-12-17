import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chooseEngine } from '../plugin/skills/design-mockup/scripts/choose-engine.mjs';

const core = ['node.create','node.get','node.set','text.set'];
const full = [...core,'proto.interaction.add','comment.list','comment.add','comment.reply'];
const catalog = ids => JSON.stringify(ids.map(id=>({id})));
const probe = ids => () => catalog(ids);

test('new boards prefer a working CLI; gate only capabilities needed for this draft', () => {
  assert.equal(chooseEngine([], probe(core)).engine, 'figcraft-cli');
  for (const options of [['--prototype'], ['--comments']]) {
    assert.equal(chooseEngine(options, probe(core)).engine,'studio');
  }
  assert.equal(chooseEngine(['--comments','--prototype'],probe(full)).engine,'figcraft-cli');
  assert.equal(chooseEngine(['--comments'],probe(full.filter(id=>id !== 'comment.reply'))).engine,'studio');
});

test('missing, slow or incompatible commands never derail a new Studio draft', () => {
  for (const read of [() => {throw Error('not installed')}, () => {throw Error('timeout')},
    () => 'not json', () => '{}', probe(['node.create'])]) {
    assert.equal(chooseEngine([], read).engine,'studio');
  }
  assert.throws(()=>chooseEngine(['--typo'],probe(full)));
});

test('do not silently switch an existing native file to Studio', () => {
  assert.equal(chooseEngine(['--native'],probe([])).engine,'blocked');
  assert.equal(chooseEngine(['--native','--comments'],probe(full)).engine,'figcraft-cli');
});

// Opt in with FIGCRAFT_TEST=1 on a host with the standalone CLI.
test('native round trip: the requested layer changes and its thread survives reopen',
  {skip:process.env.FIGCRAFT_TEST !== '1'}, t => {
    assert.equal(chooseEngine(['--comments','--prototype']).engine, 'figcraft-cli');
    const cwd = mkdtempSync(path.join(tmpdir(),'board-figcraft-'));
    t.after(()=>rmSync(cwd,{recursive:true,force:true}));
    function run(input, output, commands) {
      writeFileSync(path.join(cwd,'steps.json'),JSON.stringify(commands));
      const args = ['run','steps.json','--automation-write-root','.'];
      if (input) args.push('--in',input);
      if (output) args.push('--out',output);
      const stdout = execFileSync('figcraft-cli',args,{cwd,encoding:'utf8',timeout:20000});
      return stdout.trim().split('\n').map(line=>JSON.parse(line).result);
    }
    const [frame] = run(null,'a.figcraft',[{command:'node.create',params:{
      type:'frame',width:390,height:200,children:[
        {type:'text',text:'เลือกห้องพิกุล'}, {type:'text',y:60,text:'เลือกห้อง'}]
    }}]);
    const [first,second] = frame.children.map(n=>n.id);
    const [pin] = run('a.figcraft','b.figcraft',[
      {command:'comment.add',params:{x:8,y:66,anchor:second,text:'ระบุชื่อห้องสน'}}
    ]);
    run('b.figcraft','c.figcraft',[
      {command:'text.set',params:{id:second,text:'เลือกห้องสน'}},
      {command:'comment.reply',params:{id:pin.id,text:'เพิ่มชื่อแล้ว'}}
    ]);
    const [a,b,{comments}] = run('c.figcraft',null,[
      ...[first,second].map(id=>({command:'node.get',params:{id,fields:['characters']}})),
      {command:'comment.list',params:{page:'all'}}
    ]);
    assert.deepEqual([a.characters,b.characters],['เลือกห้องพิกุล','เลือกห้องสน']);
    const thread = comments.find(c=>c.id===pin.id);
    assert.equal(thread.anchor,second);
    assert.equal(thread.replies[0].text,'เพิ่มชื่อแล้ว');
  });
