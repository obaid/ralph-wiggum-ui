/**
 * status command - Show current status and next task
 */

import chalk from 'chalk';
import {
  runOperationalPreflightChecks,
  getStatusSummary,
  loadConfig,
  getCurrentBranch,
} from '../../lib/index.js';

export async function statusCommand(): Promise<void> {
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

  const config = loadConfig(cwd);
  const status = getStatusSummary(cwd);
  const branch = getCurrentBranch(cwd) || 'unknown';

  console.log(chalk.bold('\n🎭 Ralph Wiggum UI - Status\n'));
  console.log(chalk.dim('─'.repeat(50)));

  // Project info
  console.log(`  ${chalk.dim('Project:')}  ${chalk.white(config.project)}`);
  console.log(`  ${chalk.dim('Branch:')}   ${chalk.cyan(branch)}`);
  console.log('');

  // Task counts
  const progressPercent =
    status.totalTasks > 0
      ? Math.round((status.completedTasks / status.totalTasks) * 100)
      : 0;

  console.log(`  ${chalk.dim('Progress:')} ${chalk.white(`${status.completedTasks}/${status.totalTasks}`)} tasks (${progressPercent}%)`);

  // Progress bar
  const barWidth = 30;
  const filledWidth = Math.round((progressPercent / 100) * barWidth);
  const emptyWidth = barWidth - filledWidth;
  const progressBar =
    chalk.green('█'.repeat(filledWidth)) + chalk.dim('░'.repeat(emptyWidth));
  console.log(`            ${progressBar}`);
  console.log('');

  // Task breakdown
  console.log(`  ${chalk.green('✓')} Completed:   ${status.completedTasks}`);
  console.log(`  ${chalk.yellow('→')} In Progress: ${status.inProgressTasks}`);
  console.log(`  ${chalk.dim('○')} Pending:     ${status.pendingTasks}`);

  console.log(chalk.dim('\n─'.repeat(50)));

  // Next task
  if (status.nextTask) {
    console.log(chalk.bold('\n  Next Task:\n'));
    console.log(`    ${chalk.cyan(status.nextTask.id)}: ${status.nextTask.title}`);
    if (status.nextTask.description) {
      console.log(chalk.dim(`    ${status.nextTask.description}`));
    }
    console.log('');
    console.log(chalk.dim(`  Run: ${chalk.white('npx ralph-wiggum-ui run')}`));
  } else if (status.completedTasks === status.totalTasks && status.totalTasks > 0) {
    console.log(chalk.green('\n  🎉 All tasks completed!\n'));
  } else {
    console.log(chalk.yellow('\n  No pending tasks. Add some with:'));
    console.log(chalk.cyan('  npx ralph-wiggum-ui add "Your task"\n'));
  }

  console.log('');
}
