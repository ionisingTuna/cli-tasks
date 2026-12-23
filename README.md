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

## Development

The CLI is written in TypeScript at `src/todo.ts`; the runnable `todo.js`
at the repo root is the compiled artifact. Edit the source, then rebuild:

```bash
npm install
npm run typecheck   # strict tsc check
npm run build       # regenerates todo.js
npm test            # end-to-end CLI tests against the built artifact
```

CI runs the type check, rebuilds the artifact (and fails if the committed
`todo.js` is stale), and runs the tests on every push and pull request.

## Architecture

```mermaid
flowchart TD
    A["Terminal: todo command"] --> B["todo.js: compiled Node entry point"]
    C["src/todo.ts: CLI and task operations"] -->|"npm run build"| B
    B --> D["Add, list, complete or delete"]
    D --> E["Local JSON task file"]
```

## Local setup

```mermaid
flowchart TD
    A["Node.js 18 or newer"] --> B["npm ci"]
    B --> C["npm run build"]
    C --> D["node todo.js help"]
    C --> E["npm test"]
```
