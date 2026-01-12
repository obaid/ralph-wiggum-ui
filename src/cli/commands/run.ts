/**
 * run command - Run tasks using Claude Code
 */

import chalk from 'chalk';
import { spawn } from 'child_process';
import { readFileSync } from 'fs';
import {
  runOperationalPreflightChecks,
  getNextTask,
  getTasksByStatus,
  markTaskInProgress,
  markTaskCompleted,
  markTaskFailed,
  loadConfig,
  createLogWriter,
  cleanupOldLogs,
  appendProgressEntry,
  getRalphFilePath,
  PROMPT_FILE,
  TASK_COMPLETION_TAG,
} from '../../lib/index.js';

interface RunOptions {
  all?: boolean;
  stopOnFailure?: boolean;
}

/**
 * Parse Claude stream-json output to extract readable content
 */
interface ParsedStreamMessage {
  type: 'text' | 'tool_use' | 'tool_result' | 'system' | 'unknown';
  content: string;
}

function parseClaudeStreamJson(json: unknown): ParsedStreamMessage | null {
  if (!json || typeof json !== 'object') {
    return null;
  }

  const obj = json as Record<string, unknown>;

  // Handle assistant messages with text content
  if (obj.type === 'assistant' && obj.message) {
    const message = obj.message as Record<string, unknown>;
    if (message.content && Array.isArray(message.content)) {
      const textContent = message.content
        .filter((c: unknown) => c && typeof c === 'object' && (c as Record<string, unknown>).type === 'text')
        .map((c: unknown) => (c as Record<string, unknown>).text)
        .filter((t: unknown) => typeof t === 'string')
        .join('\n');
      if (textContent) {
        return { type: 'text', content: textContent };
      }
    }
  }

  // Handle content_block_delta (streaming text)
  if (obj.type === 'content_block_delta' && obj.delta) {
    const delta = obj.delta as Record<string, unknown>;
    if (delta.type === 'text_delta' && typeof delta.text === 'string') {
      return { type: 'text', content: delta.text };
    }
  }

  // Handle tool use events
  if (obj.type === 'assistant' && obj.message) {
    const message = obj.message as Record<string, unknown>;
    if (message.content && Array.isArray(message.content)) {
      const toolUses = message.content.filter((c: unknown) =>
        c && typeof c === 'object' && (c as Record<string, unknown>).type === 'tool_use'
      );
      if (toolUses.length > 0) {
        const toolInfo = toolUses.map((t: unknown) => {
          const tool = t as Record<string, unknown>;
          return `[Tool: ${tool.name}]`;
        }).join(', ');
        return { type: 'tool_use', content: toolInfo };
      }
    }
  }

  // Handle tool results (user messages with tool_result)
  if (obj.type === 'user' && obj.message) {
    const message = obj.message as Record<string, unknown>;
    if (message.content && Array.isArray(message.content)) {
      const toolResults = message.content.filter((c: unknown) =>
        c && typeof c === 'object' && (c as Record<string, unknown>).type === 'tool_result'
      );
      if (toolResults.length > 0) {
        // For tool results, just note that a result was received
        return { type: 'tool_result', content: '[Tool result received]' };
      }
    }
  }

  // Handle result type messages
  if (obj.type === 'result' && obj.result) {
    const result = obj.result as Record<string, unknown>;
    if (typeof result === 'string') {
      return { type: 'text', content: result };
    }
  }

  // Handle system messages
  if (obj.type === 'system' && typeof obj.message === 'string') {
    return { type: 'system', content: obj.message };
  }

  return null;
}

export async function runCommand(
  countArg: string | undefined,
  options: RunOptions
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

  const config = loadConfig(cwd);

  // Determine how many tasks to run
  let tasksToRun: number;

  if (options.all) {
    const pendingTasks = getTasksByStatus(cwd, 'pending');
    tasksToRun = pendingTasks.length;
    console.log(chalk.bold(`\n🚀 AFK Mode: Running all ${tasksToRun} remaining tasks\n`));
  } else if (countArg) {
    tasksToRun = parseInt(countArg, 10);
    if (isNaN(tasksToRun) || tasksToRun < 1) {
      console.log(chalk.red('\nInvalid task count. Must be a positive number.\n'));
      process.exit(1);
    }
    console.log(chalk.bold(`\n🚀 AFK Mode: Running next ${tasksToRun} tasks\n`));
  } else {
    tasksToRun = 1;
    console.log(chalk.bold('\n▶ Running next task\n'));
  }

  const stopOnFailure = options.stopOnFailure !== false;

  let completedCount = 0;
  let failedCount = 0;

  for (let i = 0; i < tasksToRun; i++) {
    // Get next task
    const task = getNextTask(cwd);

    if (!task) {
      console.log(chalk.yellow('\n  No more pending tasks.\n'));
      break;
    }

    console.log(chalk.dim('─'.repeat(50)));
    console.log(`\n  [${i + 1}/${tasksToRun}] ${chalk.cyan(task.id)}: ${task.title}\n`);

    // Mark as in progress
    markTaskInProgress(cwd, task.id);

    // Create log writer
    const logWriter = createLogWriter(cwd, task.id, task.title);

    try {
      // Run the task
      const result = await runTaskWithClaude(cwd, config, logWriter);

      if (result.success) {
        markTaskCompleted(cwd, task.id);
        completedCount++;
        console.log(chalk.green(`\n  ✓ Task completed: ${task.id}\n`));

        // Append to progress file
        appendProgressEntry(cwd, {
          taskId: task.id,
          taskTitle: task.title,
          summary: `Completed task: ${task.title}`,
        });
      } else {
        markTaskFailed(cwd, task.id, result.error);
        failedCount++;
        console.log(chalk.red(`\n  ✗ Task failed: ${task.id}`));
        console.log(chalk.dim(`    ${result.error}\n`));

        if (stopOnFailure) {
          console.log(chalk.yellow('  Stopping due to failure (use --no-stop-on-failure to continue)\n'));
          break;
        }
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      markTaskFailed(cwd, task.id, errorMessage);
      logWriter.finalize(false, errorMessage);
      failedCount++;
      console.log(chalk.red(`\n  ✗ Task failed: ${task.id}`));
      console.log(chalk.dim(`    ${errorMessage}\n`));

      if (stopOnFailure) {
        break;
      }
    }
  }

  // Clean up old logs
  cleanupOldLogs(cwd);

  // Summary
  console.log(chalk.dim('─'.repeat(50)));
  console.log(chalk.bold('\n  Summary:\n'));
  console.log(`    ${chalk.green('✓')} Completed: ${completedCount}`);
  console.log(`    ${chalk.red('✗')} Failed: ${failedCount}`);
  console.log('');
}

interface TaskResult {
  success: boolean;
  error?: string;
  output: string;
}

async function runTaskWithClaude(
  cwd: string,
  _config: { commands: { test?: string; typecheck?: string } },
  logWriter: { write: (msg: string) => void; finalize: (success: boolean, msg?: string) => void }
): Promise<TaskResult> {
  return new Promise((resolve) => {
    // Read the prompt file
    const promptPath = getRalphFilePath(cwd, PROMPT_FILE);
    const prompt = readFileSync(promptPath, 'utf-8');

    logWriter.write('Starting Claude Code...');

    // Spawn Claude Code process
    const child = spawn('claude', [
      '-p',
      '--dangerously-skip-permissions',
      '--output-format', 'stream-json',
      '--verbose',
    ], {
      cwd,
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let output = '';
    let hasCompletionTag = false;

    // Write prompt to stdin
    child.stdin.write(prompt);
    child.stdin.end();

    // Capture stdout
    child.stdout.on('data', (data: Buffer) => {
      const text = data.toString();
      output += text;

      // Parse JSON stream and emit formatted logs
      const lines = text.split('\n').filter((line) => line.trim());
      for (const line of lines) {
        try {
          const jsonObj = JSON.parse(line);
          const parsed = parseClaudeStreamJson(jsonObj);

          if (parsed && parsed.content) {
            // Only log meaningful content, skip tool results which can be verbose
            if (parsed.type !== 'tool_result') {
              logWriter.write(parsed.content);
              console.log(chalk.dim(`    > ${truncate(parsed.content, 70)}`));
            }
          }
        } catch {
          // Not valid JSON, log raw text if it looks meaningful
          const trimmed = line.trim();
          // Skip logging raw JSON that failed to parse
          if (trimmed && !trimmed.startsWith('{') && !trimmed.startsWith('[')) {
            logWriter.write(trimmed);
          }
        }
      }

      // Check for completion tag
      if (output.includes(TASK_COMPLETION_TAG)) {
        hasCompletionTag = true;
      }
    });

    // Capture stderr
    child.stderr.on('data', (data: Buffer) => {
      const text = data.toString().trim();
      if (text) {
        logWriter.write(`[stderr] ${text}`);
      }
    });

    // Handle process exit
    child.on('close', (code) => {
      // Check for completion tag FIRST - if Claude marked the task as complete,
      // consider it a success regardless of exit code (Claude may exit with
      // non-zero code due to cleanup or other post-completion operations)
      if (hasCompletionTag) {
        logWriter.finalize(true);
        resolve({
          success: true,
          output,
        });
        return;
      }

      // No completion tag - check exit code for error details
      if (code !== 0) {
        logWriter.finalize(false, `Claude exited with code ${code}`);
        resolve({
          success: false,
          error: `Claude exited with code ${code}`,
          output,
        });
        return;
      }

      // Exit code 0 but no completion tag
      logWriter.finalize(false, 'Completion tag not found');
      resolve({
        success: false,
        error: `Claude did not output ${TASK_COMPLETION_TAG}`,
        output,
      });
    });

    // Handle errors
    child.on('error', (error) => {
      logWriter.finalize(false, error.message);
      resolve({
        success: false,
        error: error.message,
        output,
      });
    });
  });
}

function truncate(text: string, maxLength: number): string {
  const singleLine = text.replace(/\n/g, ' ');
  if (singleLine.length <= maxLength) {
    return singleLine;
  }
  return singleLine.substring(0, maxLength - 3) + '...';
}
