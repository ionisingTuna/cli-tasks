#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

const TASKS_FILE = path.join(__dirname, 'tasks.json');

function loadTasks() {
  if (!fs.existsSync(TASKS_FILE)) {
    return [];
  }
  const data = fs.readFileSync(TASKS_FILE, 'utf8');
  return JSON.parse(data);
}

function saveTasks(tasks) {
  fs.writeFileSync(TASKS_FILE, JSON.stringify(tasks, null, 2));
}

function addTask(description) {
  const tasks = loadTasks();
  const task = {
    id: tasks.length > 0 ? Math.max(...tasks.map(t => t.id)) + 1 : 1,
    description,
    completed: false,
    createdAt: new Date().toISOString()
  };
  tasks.push(task);
  saveTasks(tasks);
  console.log(`Added task #${task.id}: ${description}`);
}

function listTasks() {
  const tasks = loadTasks();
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

function completeTask(id) {
  const tasks = loadTasks();
  const task = tasks.find(t => t.id === parseInt(id));
  if (!task) {
    console.log(`Task #${id} not found`);
    return;
  }
  task.completed = true;
  saveTasks(tasks);
  console.log(`Completed task #${id}: ${task.description}`);
}

function deleteTask(id) {
  const tasks = loadTasks();
  const index = tasks.findIndex(t => t.id === parseInt(id));
  if (index === -1) {
    console.log(`Task #${id} not found`);
    return;
  }
  const deleted = tasks.splice(index, 1)[0];
  saveTasks(tasks);
  console.log(`Deleted task #${id}: ${deleted.description}`);
}

function showHelp() {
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

const args = process.argv.slice(2);
const command = args[0];

switch (command) {
  case 'add':
    if (args.length < 2) {
      console.log('Please provide a task description');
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
      break;
    }
    completeTask(args[1]);
    break;

  case 'delete':
  case 'rm':
    if (args.length < 2) {
      console.log('Please provide a task ID');
      break;
    }
    deleteTask(args[1]);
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
    }
}
