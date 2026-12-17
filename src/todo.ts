#!/usr/bin/env node

import fs from 'fs';
import path from 'path';

export interface Task {
  id: number;
  description: string;
  completed: boolean;
  createdAt: string;
}

const TASKS_FILE: string = process.env.CLI_TASKS_FILE || path.join(__dirname, 'tasks.json');

export function loadTasks(): Task[] | null {
  if (!fs.existsSync(TASKS_FILE)) {
    return [];
  }
  let data: string;
  try {
    data = fs.readFileSync(TASKS_FILE, 'utf8');
  } catch (err) {
    console.error(`Could not read tasks file (${TASKS_FILE}): ${(err as Error).message}`);
    process.exitCode = 1;
    return null;
  }
  try {
    const tasks: unknown = JSON.parse(data);
    if (!Array.isArray(tasks)) {
      throw new Error('expected a JSON array of tasks');
    }
    return tasks as Task[];
  } catch (err) {
    console.error(`Tasks file (${TASKS_FILE}) is corrupted: ${(err as Error).message}`);
    console.error('Fix or remove the file to continue.');
    process.exitCode = 1;
    return null;
  }
}

export function saveTasks(tasks: Task[]): boolean {
  const tmpFile = `${TASKS_FILE}.tmp`;
  try {
    fs.writeFileSync(tmpFile, JSON.stringify(tasks, null, 2));
    fs.renameSync(tmpFile, TASKS_FILE);
  } catch (err) {
    console.error(`Could not save tasks to ${TASKS_FILE}: ${(err as Error).message}`);
    process.exitCode = 1;
    return false;
  }
  return true;
}

function parseTaskId(id: string): number | null {
  const parsed = Number.parseInt(id, 10);
  if (Number.isNaN(parsed) || String(parsed) !== String(id).trim()) {
    return null;
  }
  return parsed;
}

export function addTask(description: string): void {
  const tasks = loadTasks();
  if (tasks === null) return;
  const task: Task = {
    id: tasks.length > 0 ? Math.max(...tasks.map(t => t.id)) + 1 : 1,
    description,
    completed: false,
    createdAt: new Date().toISOString()
  };
  tasks.push(task);
  if (!saveTasks(tasks)) return;
  console.log(`Added task #${task.id}: ${description}`);
}

export function listTasks(): void {
  const tasks = loadTasks();
  if (tasks === null) return;
  if (tasks.length === 0) {
    console.log('No tasks found. Add one with: todo add "your task"');
    return;
  }

  console.log('\nYour tasks:');
  tasks.forEach(task => {
    const status = task.completed ? '[✓]' : '[ ]';
    console.log(`${status} #${task.id}: ${task.description}`);
  });
  console.log('');
}

export function completeTask(id: string): void {
  const taskId = parseTaskId(id);
  if (taskId === null) {
    console.log(`Invalid task ID: ${id}`);
    process.exitCode = 1;
    return;
  }
  const tasks = loadTasks();
  if (tasks === null) return;
  const task = tasks.find(t => t.id === taskId);
  if (!task) {
    console.log(`Task #${taskId} not found`);
    process.exitCode = 1;
    return;
  }
  task.completed = true;
  if (!saveTasks(tasks)) return;
  console.log(`Completed task #${taskId}: ${task.description}`);
}

export function deleteTask(id: string): void {
  const taskId = parseTaskId(id);
  if (taskId === null) {
    console.log(`Invalid task ID: ${id}`);
    process.exitCode = 1;
    return;
  }
  const tasks = loadTasks();
  if (tasks === null) return;
  const index = tasks.findIndex(t => t.id === taskId);
  if (index === -1) {
    console.log(`Task #${taskId} not found`);
    process.exitCode = 1;
    return;
  }
  const deleted = tasks.splice(index, 1)[0];
  if (!saveTasks(tasks)) return;
  console.log(`Deleted task #${taskId}: ${deleted.description}`);
}

function showHelp(): void {
  console.log(`
CLI Tasks - Simple Todo App

Usage:
  todo add "task description"    Add a new task
  todo list                      List all tasks
  todo complete <id>             Mark a task as completed
  todo delete <id>               Delete a task
  todo help                      Show this help message

Examples:
  todo add "Buy groceries"
  todo complete 1
  todo delete 2
  `);
}

export function main(argv: string[]): void {
  const args = argv.slice(2);
  const command = args[0];

  switch (command) {
    case 'add':
      if (args.length < 2) {
        console.log('Please provide a task description');
        process.exitCode = 1;
        break;
      }
      addTask(args.slice(1).join(' '));
      break;

    case 'list':
    case 'ls':
      listTasks();
      break;

    case 'complete':
    case 'done':
      if (args.length < 2) {
        console.log('Please provide a task ID');
        process.exitCode = 1;
        break;
      }
      completeTask(args[1]!);
      break;

    case 'delete':
    case 'rm':
      if (args.length < 2) {
        console.log('Please provide a task ID');
        process.exitCode = 1;
        break;
      }
      deleteTask(args[1]!);
      break;

    case 'help':
    case '--help':
    case '-h':
      showHelp();
      break;

    default:
      if (!command) {
        listTasks();
      } else {
        console.log(`Unknown command: ${command}`);
        showHelp();
        process.exitCode = 1;
      }
  }
}

if (require.main === module) {
  main(process.argv);
}
