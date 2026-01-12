/**
 * Progress file management for Ralph Wiggum UI
 *
 * The progress.txt file accumulates learnings across task executions,
 * providing context for future iterations.
 */

import { readFileSync, writeFileSync, appendFileSync, existsSync } from 'fs';
import { PROGRESS_FILE } from '../types/index.js';
import { getRalphFilePath } from './config.js';

/**
 * Create the initial progress file
 */
export function createProgressFile(cwd: string, project: string): void {
  const filePath = getRalphFilePath(cwd, PROGRESS_FILE);
  const content = `# Ralph Progress Log

Project: ${project}
Started: ${new Date().toISOString()}

---

## Codebase Patterns

<!-- Add reusable patterns discovered during implementation -->

---

## Progress

`;
  writeFileSync(filePath, content, 'utf-8');
}

/**
 * Check if progress file exists
 */
export function progressFileExists(cwd: string): boolean {
  const filePath = getRalphFilePath(cwd, PROGRESS_FILE);
  return existsSync(filePath);
}

/**
 * Read the progress file
 */
export function readProgressFile(cwd: string): string {
  const filePath = getRalphFilePath(cwd, PROGRESS_FILE);
  if (!existsSync(filePath)) {
    throw new Error(`Progress file not found: ${filePath}`);
  }
  return readFileSync(filePath, 'utf-8');
}

/**
 * Append a progress entry for a completed task
 */
export function appendProgressEntry(
  cwd: string,
  entry: {
    taskId: string;
    taskTitle: string;
    summary: string;
    filesChanged?: string[];
    learnings?: string[];
  }
): void {
  const filePath = getRalphFilePath(cwd, PROGRESS_FILE);
  const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);

  let content = `\n### ${timestamp} - ${entry.taskId}: ${entry.taskTitle}\n\n`;
  content += `${entry.summary}\n`;

  if (entry.filesChanged && entry.filesChanged.length > 0) {
    content += `\n**Files changed:**\n`;
    for (const file of entry.filesChanged) {
      content += `- ${file}\n`;
    }
  }

  if (entry.learnings && entry.learnings.length > 0) {
    content += `\n**Learnings for future iterations:**\n`;
    for (const learning of entry.learnings) {
      content += `- ${learning}\n`;
    }
  }

  content += `\n---\n`;

  appendFileSync(filePath, content, 'utf-8');
}

/**
 * Add a pattern to the Codebase Patterns section
 */
export function addCodebasePattern(cwd: string, pattern: string): void {
  const filePath = getRalphFilePath(cwd, PROGRESS_FILE);
  let content = readFileSync(filePath, 'utf-8');

  // Find the Codebase Patterns section and add the pattern
  const patternsMarker = '## Codebase Patterns';
  const progressMarker = '## Progress';

  const patternsIndex = content.indexOf(patternsMarker);
  const progressIndex = content.indexOf(progressMarker);

  if (patternsIndex === -1 || progressIndex === -1) {
    // Fallback: just append
    appendFileSync(filePath, `\n- ${pattern}\n`, 'utf-8');
    return;
  }

  // Insert the pattern before the Progress section
  const before = content.substring(0, progressIndex);
  const after = content.substring(progressIndex);

  const newContent = before.trimEnd() + `\n- ${pattern}\n\n` + after;
  writeFileSync(filePath, newContent, 'utf-8');
}

/**
 * Get the Codebase Patterns section
 */
export function getCodebasePatterns(cwd: string): string[] {
  const content = readProgressFile(cwd);

  const patternsMarker = '## Codebase Patterns';
  const progressMarker = '## Progress';

  const patternsIndex = content.indexOf(patternsMarker);
  const progressIndex = content.indexOf(progressMarker);

  if (patternsIndex === -1 || progressIndex === -1) {
    return [];
  }

  const patternsSection = content.substring(
    patternsIndex + patternsMarker.length,
    progressIndex
  );

  // Extract bullet points
  const patterns = patternsSection
    .split('\n')
    .filter((line) => line.trim().startsWith('-'))
    .map((line) => line.replace(/^-\s*/, '').trim())
    .filter((line) => line.length > 0);

  return patterns;
}

/**
 * Reset the progress file (for a new feature branch)
 */
export function resetProgressFile(cwd: string, project: string): void {
  createProgressFile(cwd, project);
}
