/**
 * init command - Initialize Ralph Wiggum UI in the current directory
 */

import chalk from 'chalk';
import inquirer from 'inquirer';
import {
  runInitPreflightChecks,
  getCurrentBranch,
  createRalphDirectories,
  detectProjectConfig,
  createConfig,
  saveConfig,
  writeTemplateFiles,
} from '../../lib/index.js';

export async function initCommand(): Promise<void> {
  const cwd = process.cwd();

  console.log(chalk.bold('\n🎭 Ralph Wiggum UI - Initialization\n'));

  // Run pre-flight checks
  console.log(chalk.dim('Running pre-flight checks...\n'));
  const preflight = await runInitPreflightChecks(cwd);

  for (const check of preflight.checks) {
    const icon = check.passed ? chalk.green('✓') : chalk.red('✗');
    const message = check.passed
      ? chalk.dim(check.message)
      : chalk.red(check.message);
    console.log(`  ${icon} ${check.name}: ${message}`);
  }

  console.log('');

  if (!preflight.allPassed) {
    console.log(
      chalk.red('Pre-flight checks failed. Please fix the issues above and try again.\n')
    );
    process.exit(1);
  }

  console.log(chalk.green('All pre-flight checks passed!\n'));

  // Detect project configuration
  const detected = detectProjectConfig(cwd);

  // Prompt for configuration
  const answers = await inquirer.prompt([
    {
      type: 'input',
      name: 'project',
      message: 'Project name:',
      default: detected.project,
    },
    {
      type: 'input',
      name: 'sourceDir',
      message: 'Source directory:',
      default: 'src',
    },
    {
      type: 'input',
      name: 'testCommand',
      message: 'Test command:',
      default: detected.testCommand || 'npm test',
    },
    {
      type: 'input',
      name: 'buildCommand',
      message: 'Build command:',
      default: detected.buildCommand || 'npm run build',
    },
    {
      type: 'input',
      name: 'typecheckCommand',
      message: 'Typecheck command:',
      default: detected.typecheckCommand || 'npm run typecheck',
    },
  ]);

  // Get current branch
  const branch = getCurrentBranch(cwd) || 'main';

  console.log(chalk.dim('\nCreating Ralph directory structure...'));

  // Create directories
  createRalphDirectories(cwd);

  // Create and save config
  const config = createConfig({
    project: answers.project,
    sourceDir: answers.sourceDir,
    testCommand: answers.testCommand,
    buildCommand: answers.buildCommand,
    typecheckCommand: answers.typecheckCommand,
  });
  saveConfig(cwd, config);

  // Write template files
  writeTemplateFiles(cwd, config, branch);

  console.log(chalk.green('\n✅ Ralph Wiggum UI initialized successfully!\n'));

  console.log(chalk.bold('Next steps:\n'));
  console.log(`  1. Add tasks:     ${chalk.cyan('npx ralph-wiggum-ui add "Your first task"')}`);
  console.log(`  2. Open the UI:   ${chalk.cyan('npx ralph-wiggum-ui')}`);
  console.log(`  3. Or run tasks:  ${chalk.cyan('npx ralph-wiggum-ui run')}`);
  console.log('');

  console.log(chalk.dim(`Files created in ${chalk.white('.ralph-wiggum-ui/')}`));
  console.log(chalk.dim('  - config.json     (project configuration)'));
  console.log(chalk.dim('  - prd.json        (task list)'));
  console.log(chalk.dim('  - prompt.md       (Claude instructions)'));
  console.log(chalk.dim('  - AGENTS.md       (project guide)'));
  console.log(chalk.dim('  - progress.txt    (learnings log)'));
  console.log('');
}
