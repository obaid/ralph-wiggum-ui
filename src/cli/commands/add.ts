/**
 * add command - Add a new task
 */

import chalk from 'chalk';
import inquirer from 'inquirer';
import {
  runOperationalPreflightChecks,
  addTask,
} from '../../lib/index.js';

interface AddOptions {
  description?: string;
  criteria?: string[];
}

export async function addCommand(
  title: string | undefined,
  options: AddOptions
): Promise<void> {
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

  // If no title provided, prompt for it
  let taskTitle = title;
  let taskDescription = options.description;
  let taskCriteria = options.criteria || [];

  if (!taskTitle) {
    const answers = await inquirer.prompt([
      {
        type: 'input',
        name: 'title',
        message: 'Task title:',
        validate: (input: string) => {
          if (!input.trim()) {
            return 'Title is required';
          }
          return true;
        },
      },
      {
        type: 'input',
        name: 'description',
        message: 'Description (optional):',
        default: '',
      },
      {
        type: 'input',
        name: 'criteria',
        message: 'Acceptance criteria (comma-separated, optional):',
        default: '',
      },
    ]);

    taskTitle = answers.title;
    taskDescription = answers.description || undefined;

    if (answers.criteria) {
      taskCriteria = answers.criteria
        .split(',')
        .map((c: string) => c.trim())
        .filter((c: string) => c.length > 0);
    }
  }

  // Always add "Typecheck passes" as a criterion if not present
  const typecheckCriterion = 'Typecheck passes';
  if (!taskCriteria.some((c) => c.toLowerCase().includes('typecheck'))) {
    taskCriteria.push(typecheckCriterion);
  }

  // Add the task - taskTitle is guaranteed to be defined at this point
  if (!taskTitle) {
    console.log(chalk.red('\nTask title is required.\n'));
    process.exit(1);
  }

  const newTask = addTask(cwd, {
    title: taskTitle,
    description: taskDescription ?? '',
    acceptanceCriteria: taskCriteria,
  });

  console.log(chalk.green(`\n✅ Task added: ${chalk.cyan(newTask.id)}\n`));
  console.log(`  ${chalk.bold(newTask.title)}`);

  if (newTask.description) {
    console.log(`  ${chalk.dim(newTask.description)}`);
  }

  if (newTask.acceptanceCriteria.length > 0) {
    console.log(chalk.dim('\n  Acceptance Criteria:'));
    for (const criterion of newTask.acceptanceCriteria) {
      console.log(`    ${chalk.dim('•')} ${criterion}`);
    }
  }

  console.log(chalk.dim(`\n  Priority: ${newTask.priority}`));
  console.log('');
}
