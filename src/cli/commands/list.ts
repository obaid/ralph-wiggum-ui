/**
 * list command - List all tasks
 */

import chalk from 'chalk';
import {
  runOperationalPreflightChecks,
  getAllTasks,
  getTasksByStatus,
  type TaskStatus,
  type UserStory,
} from '../../lib/index.js';

interface ListOptions {
  status?: string;
}

export async function listCommand(options: ListOptions): Promise<void> {
  const cwd = process.cwd();

  // Run pre-flight checks
  const preflight = await runOperationalPreflightChecks(cwd);

  if (!preflight.allPassed) {
    for (const check of preflight.checks) {
      if (!check.passed) {
        console.log(chalk.red(`\n✗ ${check.message}\n`));
      }
    }
    process.exit(1);
  }

  // Get tasks
  let tasks: UserStory[];

  if (options.status) {
    const validStatuses: TaskStatus[] = ['pending', 'in_progress', 'completed', 'failed'];
    if (!validStatuses.includes(options.status as TaskStatus)) {
      console.log(chalk.red(`\nInvalid status: ${options.status}`));
      console.log(chalk.dim(`Valid statuses: ${validStatuses.join(', ')}\n`));
      process.exit(1);
    }
    tasks = getTasksByStatus(cwd, options.status as TaskStatus);
  } else {
    tasks = getAllTasks(cwd);
  }

  console.log(chalk.bold('\n🎭 Ralph Wiggum UI - Tasks\n'));

  if (tasks.length === 0) {
    console.log(chalk.yellow('  No tasks found.'));
    console.log(chalk.dim(`\n  Add a task: ${chalk.white('npx ralph-wiggum-ui add "Your task"')}\n`));
    return;
  }

  // Sort by priority
  tasks.sort((a, b) => a.priority - b.priority);

  // Display tasks
  console.log(chalk.dim('─'.repeat(60)));

  for (const task of tasks) {
    const statusIcon = getStatusIcon(task.status);
    const statusColor = getStatusColor(task.status);

    console.log(`  ${statusIcon} ${chalk.cyan(task.id)}: ${task.title}`);
    console.log(`    ${chalk.dim('Priority:')} ${task.priority}  ${chalk.dim('Status:')} ${statusColor(task.status)}`);

    if (task.description) {
      console.log(`    ${chalk.dim(truncate(task.description, 50))}`);
    }

    if (task.acceptanceCriteria.length > 0) {
      console.log(`    ${chalk.dim('Criteria:')} ${task.acceptanceCriteria.length} items`);
    }

    console.log('');
  }

  console.log(chalk.dim('─'.repeat(60)));
  console.log(chalk.dim(`  Total: ${tasks.length} task${tasks.length === 1 ? '' : 's'}\n`));
}

function getStatusIcon(status: TaskStatus): string {
  switch (status) {
    case 'completed':
      return chalk.green('✓');
    case 'in_progress':
      return chalk.yellow('→');
    case 'failed':
      return chalk.red('✗');
    case 'pending':
    default:
      return chalk.dim('○');
  }
}

function getStatusColor(status: TaskStatus): (text: string) => string {
  switch (status) {
    case 'completed':
      return chalk.green;
    case 'in_progress':
      return chalk.yellow;
    case 'failed':
      return chalk.red;
    case 'pending':
    default:
      return chalk.dim;
  }
}

function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) {
    return text;
  }
  return text.substring(0, maxLength - 3) + '...';
}
