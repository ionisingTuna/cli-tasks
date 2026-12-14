const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

const TODO = path.join(__dirname, '..', 'todo.js');

function run(args, tasksFile) {
  return spawnSync(process.execPath, [TODO, ...args], {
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
