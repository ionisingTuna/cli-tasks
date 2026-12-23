use chrono::{DateTime, SecondsFormat, Utc};
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use std::collections::HashSet;
use std::env;
use std::fs;
use std::io::{self, BufWriter, Write};
use std::path::{Path, PathBuf};
use std::process::ExitCode;
use std::time::SystemTime;
use tempfile::NamedTempFile;

// The existing Node CLI must be able to represent every ID exactly.
const MAX_TASK_ID: u64 = (1 << 53) - 1;
const HELP: &str = "CLI Tasks - Simple Todo App (native)

Usage:
  todo-native add \"task description\"    Add a new task
  todo-native list                      List all tasks (alias: ls)
  todo-native complete <id>             Mark a task as completed (alias: done)
  todo-native delete <id>               Delete a task (alias: rm)
  todo-native help                      Show this help message";

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
struct Task {
    id: u64,
    description: String,
    completed: bool,
    created_at: String,
    #[serde(flatten)]
    extra: Map<String, Value>,
}

fn load(path: &Path) -> Result<Vec<Task>, String> {
    let data = match fs::read(path) {
        Ok(data) => data,
        Err(err) if err.kind() == io::ErrorKind::NotFound => return Ok(Vec::new()),
        Err(err) => {
            return Err(format!(
                "Could not read tasks file ({}): {err}",
                path.display()
            ));
        }
    };
    let corrupt = |detail: &str| {
        format!(
            "Tasks file ({}) is corrupted: {detail}\nFix the file or restore a backup to continue.",
            path.display()
        )
    };
    let tasks: Vec<Task> =
        serde_json::from_slice(&data).map_err(|err| corrupt(&err.to_string()))?;
    let mut ids = HashSet::with_capacity(tasks.len());
    if tasks
        .iter()
        .any(|task| !(1..=MAX_TASK_ID).contains(&task.id) || !ids.insert(task.id))
    {
        return Err(corrupt("task IDs must be unique positive safe integers"));
    }
    Ok(tasks)
}

fn save(path: &Path, tasks: &[Task]) -> Result<(), Box<dyn std::error::Error>> {
    let parent = path
        .parent()
        .filter(|p| !p.as_os_str().is_empty())
        .unwrap_or(Path::new("."));
    // Write beside the existing file. A failed write never replaces the original.
    let mut temp = NamedTempFile::new_in(parent)?;
    {
        let mut writer = BufWriter::new(temp.as_file_mut());
        serde_json::to_writer_pretty(&mut writer, tasks)?;
        writer.flush()?;
    }
    temp.as_file().sync_all()?;
    temp.persist(path)?;
    Ok(())
}

fn save_tasks(path: &Path, tasks: &[Task]) -> Result<(), String> {
    save(path, tasks).map_err(|err| format!("Could not save tasks to {}: {err}", path.display()))
}

fn parse_id(text: &str) -> Option<u64> {
    let trimmed = text.trim();
    let id = trimmed.parse::<u64>().ok()?;
    if (1..=MAX_TASK_ID).contains(&id) && id.to_string() == trimmed {
        Some(id)
    } else {
        None
    }
}

fn run(path: &Path, args: &[String], out: &mut impl Write) -> Result<ExitCode, String> {
    let command = args.first().map(String::as_str).unwrap_or("list");
    let output = |result: io::Result<()>, code| {
        result
            .map(|()| code)
            .map_err(|err| format!("Could not write output: {err}"))
    };
    let ok = |result| output(result, ExitCode::SUCCESS);
    let fail = |result| output(result, ExitCode::FAILURE);
    match command {
        "help" | "--help" | "-h" => ok(writeln!(out, "{HELP}")),
        "list" | "ls" => {
            let tasks = load(path)?;
            if tasks.is_empty() {
                return ok(writeln!(
                    out,
                    "No tasks found. Add one with: todo-native add \"your task\""
                ));
            }
            let mut write_tasks = || -> io::Result<()> {
                writeln!(out, "\nYour tasks:")?;
                for task in &tasks {
                    let status = if task.completed { "[✓]" } else { "[ ]" };
                    writeln!(out, "{status} #{}: {}", task.id, task.description)?;
                }
                writeln!(out)
            };
            ok(write_tasks())
        }
        "add" => {
            if args.len() < 2 {
                return fail(writeln!(out, "Please provide a task description"));
            }
            let description = args[1..].join(" ");
            let mut tasks = load(path)?;
            let id = tasks.iter().map(|task| task.id).max().unwrap_or(0) + 1;
            if id > MAX_TASK_ID {
                return Err("No safe task ID is available; delete the highest ID first.".into());
            }
            let created_at = DateTime::<Utc>::from(SystemTime::now())
                .to_rfc3339_opts(SecondsFormat::Millis, true);
            tasks.push(Task {
                id,
                description: description.clone(),
                completed: false,
                created_at,
                extra: Map::new(),
            });
            save_tasks(path, &tasks)?;
            ok(writeln!(out, "Added task #{id}: {description}"))
        }
        "complete" | "done" | "delete" | "rm" => {
            let Some(text) = args.get(1) else {
                return fail(writeln!(out, "Please provide a task ID"));
            };
            let Some(id) = parse_id(text) else {
                return fail(writeln!(out, "Invalid task ID: {text}"));
            };
            let mut tasks = load(path)?;
            let Some(index) = tasks.iter().position(|task| task.id == id) else {
                return fail(writeln!(out, "Task #{id} not found"));
            };
            if matches!(command, "complete" | "done") {
                tasks[index].completed = true;
                save_tasks(path, &tasks)?;
                ok(writeln!(
                    out,
                    "Completed task #{id}: {}",
                    tasks[index].description
                ))
            } else {
                let deleted = tasks.remove(index);
                save_tasks(path, &tasks)?;
                ok(writeln!(out, "Deleted task #{id}: {}", deleted.description))
            }
        }
        _ => fail(writeln!(out, "Unknown command: {command}\n\n{HELP}")),
    }
}

fn main() -> ExitCode {
    let path = env::var_os("CLI_TASKS_FILE")
        .filter(|value| !value.is_empty())
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from("tasks.json"));
    let args: Result<Vec<_>, _> = env::args_os()
        .skip(1)
        .map(|arg| arg.into_string())
        .collect();
    let Ok(args) = args else {
        eprintln!("Command and arguments must be valid UTF-8.");
        return ExitCode::FAILURE;
    };
    match run(&path, &args, &mut io::stdout().lock()) {
        Ok(code) => code,
        Err(err) => {
            eprintln!("{err}");
            ExitCode::FAILURE
        }
    }
}
