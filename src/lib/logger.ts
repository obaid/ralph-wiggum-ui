/**
 * Logging utilities for Ralph Wiggum UI
 */

import {
  writeFileSync,
  appendFileSync,
  readFileSync,
  readdirSync,
  unlinkSync,
  existsSync,
} from 'fs';
import { join } from 'path';
import { LOGS_DIR } from '../types/index.js';
import { getRalphDir, loadConfig } from './config.js';

export interface LogEntry {
  timestamp: string;
  message: string;
}

/**
 * Get the logs directory path
 */
export function getLogsDir(cwd: string): string {
  return join(getRalphDir(cwd), LOGS_DIR);
}

/**
 * Generate a log filename for a task
 */
export function generateLogFilename(taskId: string): string {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  return `${taskId}_${timestamp}.log`;
}

/**
 * Get the full path to a log file
 */
export function getLogFilePath(cwd: string, filename: string): string {
  return join(getLogsDir(cwd), filename);
}

/**
 * Create a new log file for a task
 */
export function createLogFile(cwd: string, taskId: string, taskTitle: string): string {
  const filename = generateLogFilename(taskId);
  const filePath = getLogFilePath(cwd, filename);

  const header = formatLogEntry(`Task started: ${taskId} - ${taskTitle}`);
  writeFileSync(filePath, header + '\n', 'utf-8');

  return filename;
}

/**
 * Append a message to a log file
 */
export function appendToLog(cwd: string, filename: string, message: string): void {
  const filePath = getLogFilePath(cwd, filename);
  const entry = formatLogEntry(message);
  appendFileSync(filePath, entry + '\n', 'utf-8');
}

/**
 * Append a completion message to a log file
 */
export function finalizeLog(
  cwd: string,
  filename: string,
  success: boolean,
  message?: string
): void {
  const filePath = getLogFilePath(cwd, filename);
  const status = success ? 'Task completed successfully' : `Task failed: ${message || 'Unknown error'}`;
  const entry = formatLogEntry(status);
  appendFileSync(filePath, entry + '\n', 'utf-8');
}

/**
 * Format a log entry with timestamp
 */
export function formatLogEntry(message: string): string {
  const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);
  return `[${timestamp}] ${message}`;
}

/**
 * Parse a log entry
 */
export function parseLogEntry(line: string): LogEntry | null {
  const match = line.match(/^\[(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})\] (.*)$/);
  if (match && match[1] && match[2]) {
    return {
      timestamp: match[1],
      message: match[2],
    };
  }
  return null;
}

/**
 * Read a log file
 */
export function readLogFile(cwd: string, filename: string): string {
  const filePath = getLogFilePath(cwd, filename);
  if (!existsSync(filePath)) {
    throw new Error(`Log file not found: ${filename}`);
  }
  return readFileSync(filePath, 'utf-8');
}

/**
 * Read log file as entries
 */
export function readLogEntries(cwd: string, filename: string): LogEntry[] {
  const content = readLogFile(cwd, filename);
  const lines = content.split('\n').filter((line) => line.trim());
  return lines
    .map(parseLogEntry)
    .filter((entry): entry is LogEntry => entry !== null);
}

/**
 * List all log files
 */
export function listLogFiles(cwd: string): string[] {
  const logsDir = getLogsDir(cwd);
  if (!existsSync(logsDir)) {
    return [];
  }

  return readdirSync(logsDir)
    .filter((file) => file.endsWith('.log'))
    .sort()
    .reverse(); // Most recent first
}

/**
 * List log files for a specific task
 */
export function listTaskLogFiles(cwd: string, taskId: string): string[] {
  return listLogFiles(cwd).filter((file) => file.startsWith(`${taskId}_`));
}

/**
 * Get the most recent log file for a task
 */
export function getLatestTaskLog(cwd: string, taskId: string): string | null {
  const logs = listTaskLogFiles(cwd, taskId);
  return logs[0] ?? null;
}

/**
 * Clean up old log files based on retention policy
 */
export function cleanupOldLogs(cwd: string): number {
  try {
    const config = loadConfig(cwd);
    const retention = config.logs.retention;
    const files = listLogFiles(cwd);

    if (files.length <= retention) {
      return 0;
    }

    const filesToDelete = files.slice(retention);
    let deleted = 0;

    for (const file of filesToDelete) {
      try {
        unlinkSync(getLogFilePath(cwd, file));
        deleted++;
      } catch {
        // Ignore deletion errors
      }
    }

    return deleted;
  } catch {
    return 0;
  }
}

/**
 * Create a log stream writer for real-time logging
 */
export function createLogWriter(cwd: string, taskId: string, taskTitle: string): {
  filename: string;
  write: (message: string) => void;
  finalize: (success: boolean, message?: string) => void;
} {
  const filename = createLogFile(cwd, taskId, taskTitle);

  return {
    filename,
    write: (message: string) => appendToLog(cwd, filename, message),
    finalize: (success: boolean, message?: string) => finalizeLog(cwd, filename, success, message),
  };
}
