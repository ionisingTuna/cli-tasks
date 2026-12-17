#!/usr/bin/env node
"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.loadTasks = loadTasks;
exports.saveTasks = saveTasks;
exports.addTask = addTask;
exports.listTasks = listTasks;
exports.completeTask = completeTask;
exports.deleteTask = deleteTask;
exports.main = main;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const TASKS_FILE = process.env.CLI_TASKS_FILE || path_1.default.join(__dirname, 'tasks.json');
function loadTasks() {
    if (!fs_1.default.existsSync(TASKS_FILE)) {
        return [];
    }
    let data;
    try {
        data = fs_1.default.readFileSync(TASKS_FILE, 'utf8');
    }
    catch (err) {
        console.error(`Could not read tasks file (${TASKS_FILE}): ${err.message}`);
        process.exitCode = 1;
        return null;
    }
    try {
        const tasks = JSON.parse(data);
        if (!Array.isArray(tasks)) {
            throw new Error('expected a JSON array of tasks');
        }
        return tasks;
    }
    catch (err) {
        console.error(`Tasks file (${TASKS_FILE}) is corrupted: ${err.message}`);
        console.error('Fix or remove the file to continue.');
        process.exitCode = 1;
        return null;
    }
}
function saveTasks(tasks) {
    const tmpFile = `${TASKS_FILE}.tmp`;
    try {
        fs_1.default.writeFileSync(tmpFile, JSON.stringify(tasks, null, 2));
        fs_1.default.renameSync(tmpFile, TASKS_FILE);
    }
    catch (err) {
        console.error(`Could not save tasks to ${TASKS_FILE}: ${err.message}`);
        process.exitCode = 1;
        return false;
    }
    return true;
}
function parseTaskId(id) {
    const parsed = Number.parseInt(id, 10);
    if (Number.isNaN(parsed) || String(parsed) !== String(id).trim()) {
        return null;
    }
    return parsed;
}
function addTask(description) {
    const tasks = loadTasks();
    if (tasks === null)
        return;
    const task = {
        id: tasks.length > 0 ? Math.max(...tasks.map(t => t.id)) + 1 : 1,
        description,
        completed: false,
        createdAt: new Date().toISOString()
    };
    tasks.push(task);
    if (!saveTasks(tasks))
        return;
    console.log(`Added task #${task.id}: ${description}`);
}
function listTasks() {
    const tasks = loadTasks();
    if (tasks === null)
        return;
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
    const taskId = parseTaskId(id);
    if (taskId === null) {
        console.log(`Invalid task ID: ${id}`);
        process.exitCode = 1;
        return;
    }
    const tasks = loadTasks();
    if (tasks === null)
        return;
    const task = tasks.find(t => t.id === taskId);
    if (!task) {
        console.log(`Task #${taskId} not found`);
        process.exitCode = 1;
        return;
    }
    task.completed = true;
    if (!saveTasks(tasks))
        return;
    console.log(`Completed task #${taskId}: ${task.description}`);
}
function deleteTask(id) {
    const taskId = parseTaskId(id);
    if (taskId === null) {
        console.log(`Invalid task ID: ${id}`);
        process.exitCode = 1;
        return;
    }
    const tasks = loadTasks();
    if (tasks === null)
        return;
    const index = tasks.findIndex(t => t.id === taskId);
    if (index === -1) {
        console.log(`Task #${taskId} not found`);
        process.exitCode = 1;
        return;
    }
    const deleted = tasks.splice(index, 1)[0];
    if (!saveTasks(tasks))
        return;
    console.log(`Deleted task #${taskId}: ${deleted.description}`);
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
function main(argv) {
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
            completeTask(args[1]);
            break;
        case 'delete':
        case 'rm':
            if (args.length < 2) {
                console.log('Please provide a task ID');
                process.exitCode = 1;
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
            }
            else {
                console.log(`Unknown command: ${command}`);
                showHelp();
                process.exitCode = 1;
            }
    }
}
if (require.main === module) {
    main(process.argv);
}
