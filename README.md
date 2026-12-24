# CLI Tasks

https://github.com/user-attachments/assets/e900eb45-9b51-400d-8d39-cb774200f770

[Watch the 8 second promo](promo/promo.mp4)

![Synthetic screenshot of CLI Tasks adding and listing fictional tasks](screenshots/task-list.png)

![Synthetic screenshot of CLI Tasks completing and deleting fictional tasks](screenshots/complete-and-delete.png)

A simple command-line todo app. Use the Node.js version or build the optional Rust binary.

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

## Optional native CLI

`todo-native` is a standalone Rust binary for fast one-off commands and systems
without Node.js. It supports the same task commands and aliases. The existing
`todo` command and npm install remain unchanged.

Build it with a current stable Rust toolchain:

```bash
cargo install --path . --locked
todo-native add "Buy groceries"
todo-native list
```

By default, `todo-native` uses `tasks.json` in the current directory. The Node
version defaults to `tasks.json` next to `todo.js`. To use the same list from
both, point `CLI_TASKS_FILE` at the same absolute path:

```bash
export CLI_TASKS_FILE="$HOME/tasks.json"
todo-native list
todo list
```

To read an existing list, use the path to that file instead of creating a new
one. No conversion is needed. Run commands that modify a shared file one at a
time: atomic file replacement protects against partial writes, but it doesn't
lock concurrent edits.

## Development

The CLI is written in TypeScript at `src/todo.ts`; the runnable `todo.js`
at the repo root is the compiled artifact. Edit the source, then rebuild:

```bash
npm install
npm run typecheck   # strict tsc check
npm run build       # regenerates todo.js
npm test            # end-to-end CLI tests against the built artifact
```

Use the same command tests against the Rust binary, plus shared-file tests:

```bash
cargo build --release --locked
CLI_TASKS_TEST_BIN="$PWD/target/release/todo-native" npm test
```

CI tests both implementations on pull requests and on pushes to `main`. It also
checks TypeScript types, verifies the committed `todo.js` is up to date, and
checks Rust formatting and lint.

## Node.js architecture

```mermaid
flowchart TD
    A["Terminal: todo command"] --> B["todo.js: compiled Node entry point"]
    C["src/todo.ts: CLI and task operations"] -->|"npm run build"| B
    B --> D["Add, list, complete or delete"]
    D --> E["Local JSON task file"]
```

## Node.js local setup

```mermaid
flowchart TD
    A["Node.js 18 or newer"] --> B["npm ci"]
    B --> C["npm run build"]
    C --> D["node todo.js help"]
    C --> E["npm test"]
```
