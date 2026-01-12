#!/usr/bin/env node

/**
 * Ralph Wiggum UI - CLI Entry Point
 */

import { Command } from 'commander';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { initCommand } from './commands/init.js';
import { statusCommand } from './commands/status.js';
import { listCommand } from './commands/list.js';
import { addCommand } from './commands/add.js';
import { runCommand } from './commands/run.js';
import { serveCommand } from './commands/serve.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load package.json for version
function getVersion(): string {
  try {
    const packageJsonPath = join(__dirname, '..', '..', 'package.json');
    const packageJson = JSON.parse(readFileSync(packageJsonPath, 'utf-8'));
    return packageJson.version || '0.0.0';
  } catch {
    return '0.0.0';
  }
}

const program = new Command();

program
  .name('ralph-wiggum-ui')
  .description('A visual Kanban UI for autonomous AI coding with Claude Code')
  .version(getVersion());

// Initialize in current directory
program
  .command('init')
  .description('Initialize Ralph Wiggum UI in the current directory')
  .action(initCommand);

// Show status
program
  .command('status')
  .description('Show current status and next task')
  .action(statusCommand);

// List tasks
program
  .command('list')
  .description('List all tasks')
  .option('-s, --status <status>', 'Filter by status (pending, in_progress, completed, failed)')
  .action(listCommand);

// Add a task
program
  .command('add [title]')
  .description('Add a new task')
  .option('-d, --description <description>', 'Task description')
  .option('-c, --criteria <criteria...>', 'Acceptance criteria')
  .action(addCommand);

// Run tasks
program
  .command('run [count]')
  .description('Run tasks (default: next task, or specify count for AFK mode)')
  .option('--all', 'Run all remaining tasks')
  .option('--no-stop-on-failure', 'Continue running even if a task fails')
  .action(runCommand);

// Start web UI server
program
  .command('serve')
  .description('Start the web UI server')
  .option('-p, --port <port>', 'Port to run on', '3210')
  .option('--no-open', 'Do not open browser automatically')
  .action(serveCommand);

// Default command (no subcommand) - start the web UI
program
  .action(() => {
    serveCommand({ port: '3210', open: true });
  });

program.parse();
