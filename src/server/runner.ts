/**
 * Ralph Wiggum UI - Task Runner
 *
 * Manages task execution with Claude Code and streams logs via WebSocket
 */

import { spawn, ChildProcess } from 'child_process';
import { readFileSync } from 'fs';
import { Server as SocketServer } from 'socket.io';
import {
  getNextTask,
  getTaskById,
  getTasksByStatus,
  markTaskInProgress,
  markTaskCompleted,
  markTaskFailed,
  createLogWriter,
  cleanupOldLogs,
  appendProgressEntry,
  getRalphFilePath,
  PROMPT_FILE,
  TASK_COMPLETION_TAG,
} from '../lib/index.js';
import type {
  Config,
  AFKModeOptions,
  AFKModeProgress,
  TaskExecutionResult,
  UserStory,
} from '../types/index.js';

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

export interface TaskRunner {
  start(options: AFKModeOptions): void;
  startSpecific(taskId: string, options: AFKModeOptions): void;
  stop(): void;
  isRunning(): boolean;
  getState(): AFKModeProgress;
}

export function createTaskRunner(
  cwd: string,
  _config: Config,
  io: SocketServer
): TaskRunner {
  let state: AFKModeProgress = {
    totalTasks: 0,
    completedTasks: 0,
    currentTask: null,
    startTime: 0,
    status: 'completed',
    results: [],
  };

  let currentProcess: ChildProcess | null = null;
  let shouldStop = false;

  function emitProgress(): void {
    io.emit('afk_progress', state);
  }

  function emitLog(taskId: string, message: string): void {
    io.emit('task_log', {
      taskId,
      timestamp: new Date().toISOString(),
      message,
    });
  }

  function emitTaskStatus(taskId: string, status: string, result?: TaskExecutionResult): void {
    io.emit('task_status', {
      taskId,
      status,
      result,
    });
  }

  async function runSingleTask(task: UserStory): Promise<TaskExecutionResult> {
    const startTime = Date.now();
    const logWriter = createLogWriter(cwd, task.id, task.title);

    return new Promise((resolve) => {
      // Read the prompt file
      const promptPath = getRalphFilePath(cwd, PROMPT_FILE);
      const prompt = readFileSync(promptPath, 'utf-8');

      emitLog(task.id, 'Starting Claude Code...');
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

      currentProcess = child;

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
                emitLog(task.id, parsed.content);
                logWriter.write(parsed.content);
              }
            }
          } catch {
            // Not valid JSON, log raw text if it looks meaningful
            const trimmed = line.trim();
            // Skip logging raw JSON that failed to parse
            if (trimmed && !trimmed.startsWith('{') && !trimmed.startsWith('[')) {
              emitLog(task.id, trimmed);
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
          emitLog(task.id, `[stderr] ${text}`);
          logWriter.write(`[stderr] ${text}`);
        }
      });

      // Handle process exit
      child.on('close', (code) => {
        currentProcess = null;

        const duration = Date.now() - startTime;

        if (shouldStop) {
          logWriter.finalize(false, 'Stopped by user');
          resolve({
            taskId: task.id,
            success: false,
            testsPass: false,
            hasCompletionTag: false,
            error: 'Stopped by user',
            duration,
            logFile: logWriter.filename,
          });
          return;
        }

        // Check for completion tag FIRST - if Claude marked the task as complete,
        // consider it a success regardless of exit code (Claude may exit with
        // non-zero code due to cleanup or other post-completion operations)
        if (hasCompletionTag) {
          logWriter.finalize(true);
          resolve({
            taskId: task.id,
            success: true,
            testsPass: true,
            hasCompletionTag: true,
            duration,
            logFile: logWriter.filename,
          });
          return;
        }

        // No completion tag - check exit code for error details
        if (code !== 0) {
          logWriter.finalize(false, `Claude exited with code ${code}`);
          resolve({
            taskId: task.id,
            success: false,
            testsPass: false,
            hasCompletionTag: false,
            error: `Claude exited with code ${code}`,
            duration,
            logFile: logWriter.filename,
          });
          return;
        }

        // Exit code 0 but no completion tag
        logWriter.finalize(false, 'Completion tag not found');
        resolve({
          taskId: task.id,
          success: false,
          testsPass: false,
          hasCompletionTag: false,
          error: `Claude did not output ${TASK_COMPLETION_TAG}`,
          duration,
          logFile: logWriter.filename,
        });
      });

      // Handle errors
      child.on('error', (error) => {
        currentProcess = null;
        logWriter.finalize(false, error.message);
        resolve({
          taskId: task.id,
          success: false,
          testsPass: false,
          hasCompletionTag: false,
          error: error.message,
          duration: Date.now() - startTime,
          logFile: logWriter.filename,
        });
      });
    });
  }

  async function runTasks(options: AFKModeOptions): Promise<void> {
    // Determine how many tasks to run
    let tasksToRun: number;

    if (options.taskCount === 'all') {
      const pendingTasks = getTasksByStatus(cwd, 'pending');
      tasksToRun = pendingTasks.length;
    } else {
      tasksToRun = options.taskCount;
    }

    // Initialize state
    state = {
      totalTasks: tasksToRun,
      completedTasks: 0,
      currentTask: null,
      startTime: Date.now(),
      status: 'running',
      results: [],
    };

    emitProgress();

    for (let i = 0; i < tasksToRun; i++) {
      if (shouldStop) {
        state.status = 'stopped';
        emitProgress();
        break;
      }

      // Get next task
      const task = getNextTask(cwd);

      if (!task) {
        break;
      }

      // Update state
      state.currentTask = task;
      emitProgress();

      // Mark as in progress
      markTaskInProgress(cwd, task.id);
      emitTaskStatus(task.id, 'in_progress');

      // Emit task_updated so UI updates in real-time
      const inProgressTask = getTaskById(cwd, task.id);
      if (inProgressTask) {
        io.emit('task_updated', inProgressTask);
      }

      // Run the task
      const result = await runSingleTask(task);

      // Update based on result
      if (result.success) {
        markTaskCompleted(cwd, task.id);
        state.completedTasks++;
        emitTaskStatus(task.id, 'completed', result);

        // Emit task_updated so UI updates in real-time
        const updatedTask = getTaskById(cwd, task.id);
        if (updatedTask) {
          io.emit('task_updated', updatedTask);
        }

        // Append to progress file
        appendProgressEntry(cwd, {
          taskId: task.id,
          taskTitle: task.title,
          summary: `Completed task: ${task.title}`,
        });
      } else {
        markTaskFailed(cwd, task.id, result.error || 'Unknown error');
        emitTaskStatus(task.id, 'failed', result);

        // Emit task_updated so UI updates in real-time
        const updatedTask = getTaskById(cwd, task.id);
        if (updatedTask) {
          io.emit('task_updated', updatedTask);
        }

        if (options.stopOnFailure) {
          state.status = 'failed';
          state.results.push(result);
          emitProgress();
          break;
        }
      }

      state.results.push(result);
      emitProgress();
    }

    // Cleanup old logs
    cleanupOldLogs(cwd);

    // Final state
    if (state.status === 'running') {
      state.status = 'completed';
    }
    state.currentTask = null;
    emitProgress();
  }

  async function runSpecificTaskById(taskId: string, _options: AFKModeOptions): Promise<void> {
    // Get the specific task
    const task = getTaskById(cwd, taskId);

    if (!task) {
      throw new Error(`Task not found: ${taskId}`);
    }

    if (task.status !== 'pending') {
      throw new Error(`Task is not pending (current status: ${task.status})`);
    }

    // Initialize state for single task
    state = {
      totalTasks: 1,
      completedTasks: 0,
      currentTask: task,
      startTime: Date.now(),
      status: 'running',
      results: [],
    };

    emitProgress();

    // Mark as in progress
    markTaskInProgress(cwd, task.id);
    emitTaskStatus(task.id, 'in_progress');

    // Emit task_updated so UI updates in real-time
    const inProgressTask = getTaskById(cwd, task.id);
    if (inProgressTask) {
      io.emit('task_updated', inProgressTask);
    }

    // Run the task
    const result = await runSingleTask(task);

    // Update based on result
    if (result.success) {
      markTaskCompleted(cwd, task.id);
      state.completedTasks++;
      emitTaskStatus(task.id, 'completed', result);

      // Emit task_updated so UI updates in real-time
      const updatedTask = getTaskById(cwd, task.id);
      if (updatedTask) {
        io.emit('task_updated', updatedTask);
      }

      // Append to progress file
      appendProgressEntry(cwd, {
        taskId: task.id,
        taskTitle: task.title,
        summary: `Completed task: ${task.title}`,
      });
    } else {
      markTaskFailed(cwd, task.id, result.error || 'Unknown error');
      emitTaskStatus(task.id, 'failed', result);

      // Emit task_updated so UI updates in real-time
      const updatedTask = getTaskById(cwd, task.id);
      if (updatedTask) {
        io.emit('task_updated', updatedTask);
      }

      state.status = 'failed';
    }

    state.results.push(result);

    // Cleanup old logs
    cleanupOldLogs(cwd);

    // Final state
    if (state.status === 'running') {
      state.status = 'completed';
    }
    state.currentTask = null;
    emitProgress();
  }

  return {
    start(options: AFKModeOptions): void {
      if (state.status === 'running') {
        throw new Error('Already running');
      }

      shouldStop = false;
      runTasks(options).catch((error) => {
        console.error('Task runner error:', error);
        state.status = 'failed';
        emitProgress();
      });
    },

    startSpecific(taskId: string, options: AFKModeOptions): void {
      if (state.status === 'running') {
        throw new Error('Already running');
      }

      shouldStop = false;
      runSpecificTaskById(taskId, options).catch((error) => {
        console.error('Task runner error:', error);
        state.status = 'failed';
        emitProgress();
      });
    },

    stop(): void {
      shouldStop = true;

      if (currentProcess) {
        currentProcess.kill('SIGTERM');
      }
    },

    isRunning(): boolean {
      return state.status === 'running';
    },

    getState(): AFKModeProgress {
      return { ...state };
    },
  };
}
