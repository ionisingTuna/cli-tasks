# CLI Tasks

A simple command-line todo app built with Node.js.

## Installation

```bash
npm install -g .
```

Or run directly:

```bash
node todo.js <command>
```

## Usage

```bash
# Add a new task
todo add "Buy groceries"

# List all tasks
todo list
todo ls
todo

# Mark a task as completed
todo complete 1
todo done 1

# Delete a task
todo delete 2
todo rm 2

# Show help
todo help
```

## Features

- Add tasks with descriptions
- List all tasks with completion status
- Mark tasks as completed
- Delete tasks
- Persistent storage using JSON file
- Simple and intuitive CLI interface

## Development

Run the test suite (Node.js 18+):

```bash
npm test
```
