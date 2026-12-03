import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const helper = readFileSync(new URL('../plugin/skills/design-board/assets/review-notes.js', import.meta.url), 'utf8');
function host() {
  const disk = new Map();
  const context = vm.createContext({ localStorage: { getItem: k => disk.get(k), setItem: (k,v) => disk.set(k,v) } });
  vm.runInContext(helper, context);
  return () => context.reviewNotes('queue');
}
const pin = { screen: 'returns', title: 'Returns', action: 'reason', label: 'Why?', x: .3, y: .6, text: 'Where is the reason?' };

test('same numbered feedback keeps its wording and target across review, reopen and exchange', () => {
  const open = host(), db = open(), id = db.add(pin), original = db.export();
  assert.equal(db.all[0].review, undefined);
  db.setReview(id, 'proposed', 'Show reason next to the returned item');
  assert.equal(open().all[0].review.status, 'proposed');
  db.setReview(id, 'changed-in-mockup', 'Reason is visible in the return state');
  const copy = host()();
  copy.import(original);
  copy.import(db.export());
  copy.import(original); // An older export must not erase the outcome.
  copy.import(db.export()); // Reimport is idempotent.
  assert.deepEqual(JSON.parse(copy.export()).notes, [{ ...pin, id, review: { status: 'changed-in-mockup', detail: 'Reason is visible in the return state' } }]);
});

test('invalid or conflicting outcomes cannot overwrite a local decision or original feedback', () => {
  const db = host()(), id = db.add(pin);
  db.setReview(id, 'agreed', 'Keep the note with its item');
  const before = db.export();
  for (const patch of [{text:'replacement'}, {review:{status:'agreed',detail:'different'}}, {review:{status:'shipped',detail:'unsupported'}}]) {
    const payload = JSON.parse(before);
    Object.assign(payload.notes[0], patch);
    assert.throws(() => db.import(JSON.stringify(payload)));
  }
  assert.throws(() => db.setReview(99,'proposed','unknown pin'));
  assert.throws(() => db.setReview(id,'agreed',' '));
  assert.equal(db.export(),before);
});
