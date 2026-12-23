const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const TODO = path.join(__dirname, '..', 'todo.js');

const NATIVE = process.env.CLI_TASKS_TEST_BIN;

function run(args, tasksFile, binary = NATIVE) {
  return spawnSync(binary || process.execPath, binary ? args : [TODO, ...args], {
    env: { ...process.env, CLI_TASKS_FILE: tasksFile },
    encoding: 'utf8'
  });
}

function tmpTasksFile() {
  return path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'cli-tasks-')), 'tasks.json');
}

test('add, list, complete, delete round trip', () => {
  const f = tmpTasksFile();

  let r = run(['add', 'Buy', 'groceries'], f);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /Added task #1: Buy groceries/);

  r = run(['add', 'Second task'], f);
  assert.match(r.stdout, /Added task #2/);

  r = run(['list'], f);
  assert.match(r.stdout, /\[ \] #1: Buy groceries/);
  assert.match(r.stdout, /\[ \] #2: Second task/);

  r = run(['complete', '1'], f);
  assert.strictEqual(r.status, 0, r.stderr);
  r = run(['list'], f);
  assert.match(r.stdout, /\[✓\] #1/);

  r = run(['delete', '2'], f);
  assert.strictEqual(r.status, 0, r.stderr);
  r = run(['list'], f);
  assert.doesNotMatch(r.stdout, /#2:/);
});

test('IDs are max(existing) + 1, never colliding with live tasks', () => {
  const f = tmpTasksFile();
  run(['add', 'one'], f);
  run(['add', 'two'], f);
  run(['delete', '1'], f);
  const r = run(['add', 'three'], f);
  assert.match(r.stdout, /Added task #3/);
  const listed = run(['list'], f).stdout;
  assert.match(listed, /#2: two/);
  assert.match(listed, /#3: three/);
});

test('empty list prints friendly message', () => {
  const r = run(['list'], tmpTasksFile());
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /No tasks found/);
});

test('corrupted tasks file errors cleanly, no stack trace, exit 1', () => {
  const f = tmpTasksFile();
  fs.writeFileSync(f, 'not json');
  const r = run(['list'], f);
  assert.strictEqual(r.status, 1);
  assert.match(r.stderr, /corrupted/);
  assert.doesNotMatch(r.stderr, /SyntaxError|at Object/);
});

test('unknown id exits 1 with a clear message', () => {
  const f = tmpTasksFile();
  run(['add', 'one'], f);
  for (const cmd of ['complete', 'delete']) {
    const r = run([cmd, '99'], f);
    assert.strictEqual(r.status, 1);
    assert.match(r.stdout, /not found/);
  }
});

test('non-numeric id is rejected', () => {
  const r = run(['complete', 'abc'], tmpTasksFile());
  assert.strictEqual(r.status, 1);
  assert.match(r.stdout, /Invalid task ID/);
});

test('aliases work: ls, done, rm', () => {
  const f = tmpTasksFile();
  run(['add', 'one'], f);
  assert.match(run(['ls'], f).stdout, /#1: one/);
  assert.match(run(['done', '1'], f).stdout, /Completed task #1/);
  assert.match(run(['rm', '1'], f).stdout, /Deleted task #1/);
});

test('add with no description exits 1', () => {
  const r = run(['add'], tmpTasksFile());
  assert.strictEqual(r.status, 1);
  assert.match(r.stdout, /Please provide a task description/);
});

test('help prints usage', () => {
  const r = run(['help'], tmpTasksFile());
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /Usage:/);
});


test('Node and native commands can alternate on the same tasks file', { skip: !NATIVE }, (t) => {
  const f = tmpTasksFile();
  t.after(() => fs.rmSync(path.dirname(f), { recursive: true, force: true }));
  let r = run(['add', 'Kaffee ☕'], f, null);
  assert.strictEqual(r.status, 0, r.stderr);

  const initial = JSON.parse(fs.readFileSync(f, 'utf8'));
  initial[0].metadata = { tags: ['personal'] };
  fs.writeFileSync(f, JSON.stringify(initial));

  r = run(['done', '1'], f);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(f, 'utf8')), [{ ...initial[0], completed: true }]);

  r = run(['add', 'Take a walk'], f);
  assert.strictEqual(r.status, 0, r.stderr);
  const nativeTask = JSON.parse(fs.readFileSync(f, 'utf8'))[1];
  assert.deepStrictEqual([nativeTask.id, nativeTask.description, nativeTask.completed], [2, 'Take a walk', false]);
  assert.strictEqual(new Date(nativeTask.createdAt).toISOString(), nativeTask.createdAt);

  r = run(['list'], f, null);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /\[✓\] #1: Kaffee ☕/);
  assert.match(r.stdout, /\[ \] #2: Take a walk/);
  r = run(['rm', '2'], f, null);
  assert.strictEqual(r.status, 0, r.stderr);
  r = run([], f);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.doesNotMatch(r.stdout, /#2:/);
});

test('native rejects invalid task data without rewriting it', { skip: !NATIVE }, (t) => {
  const f = tmpTasksFile();
  t.after(() => fs.rmSync(path.dirname(f), { recursive: true, force: true }));
  const task = { id: 1, description: 'one', completed: false, createdAt: '2000-01-01T00:00:00.000Z' };
  for (const file of [[{}], [task, task], [{ ...task, id: 2 ** 53 }]]) {
    const data = JSON.stringify(file);
    fs.writeFileSync(f, data);
    const r = run(['add', 'must not overwrite'], f);
    assert.strictEqual(r.status, 1, r.stderr);
    assert.match(r.stderr, /corrupted/);
    assert.strictEqual(fs.readFileSync(f, 'utf8'), data);
  }
});

test('native refuses to create a task when IDs run out', { skip: !NATIVE }, (t) => {
  const f = tmpTasksFile();
  t.after(() => fs.rmSync(path.dirname(f), { recursive: true, force: true }));
  const data = JSON.stringify([{ id: Number.MAX_SAFE_INTEGER, description: 'last', completed: false, createdAt: '2000-01-01T00:00:00.000Z' }]);
  fs.writeFileSync(f, data);
  const r = run(['add', 'must not overwrite'], f);
  assert.strictEqual(r.status, 1, r.stderr);
  assert.match(r.stderr, /No safe task ID/);
  assert.strictEqual(fs.readFileSync(f, 'utf8'), data);
});

test('native uses a file in the current directory when no override is set', { skip: !NATIVE }, (t) => {
  const f = tmpTasksFile();
  t.after(() => fs.rmSync(path.dirname(f), { recursive: true, force: true }));
  const env = { ...process.env };
  delete env.CLI_TASKS_FILE;
  const r = spawnSync(path.resolve(NATIVE), ['add', 'local task'], { cwd: path.dirname(f), env, encoding: 'utf8' });
  assert.strictEqual(r.status, 0, r.stderr);
  assert.strictEqual(JSON.parse(fs.readFileSync(f, 'utf8'))[0].description, 'local task');
});
