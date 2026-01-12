/**
 * Ralph Wiggum UI - Task Generator
 *
 * Uses Claude Code CLI to generate atomic tasks from a high-level feature description
 */

import { spawn } from 'child_process';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export interface GeneratedTask {
  title: string;
  description: string;
  acceptanceCriteria: string[];
}

export interface GenerateTasksResult {
  success: boolean;
  tasks?: GeneratedTask[];
  error?: string;
}

/**
 * Load the planning prompt template
 */
function loadPlanningPrompt(): string {
  // The templates folder is at the package root
  // In built version: dist/server/generator.js -> ../../templates/
  // In dev with tsx: src/server/generator.ts -> ../../templates/
  const possiblePaths = [
    join(__dirname, '../../templates/planning-prompt.md'),  // From dist/server or src/server
    join(__dirname, '../templates/planning-prompt.md'),     // Fallback
    join(__dirname, '../../src/templates/planning-prompt.md'), // Dev fallback
  ];

  for (const path of possiblePaths) {
    try {
      return readFileSync(path, 'utf-8');
    } catch {
      // Try next path
    }
  }

  throw new Error('Could not find planning-prompt.md template');
}

/**
 * Generate tasks from a high-level feature description
 */
export async function generateTasks(
  cwd: string,
  featureDescription: string
): Promise<GenerateTasksResult> {
  return new Promise((resolve) => {
    try {
      // Load and prepare the prompt
      const template = loadPlanningPrompt();
      const prompt = template.replace('{USER_INPUT}', featureDescription);

      // Spawn Claude Code with the planning prompt
      // Use --dangerously-skip-permissions to avoid hanging on permission prompts
      // Use --output-format text to get plain text output
      const child = spawn('claude', [
        '-p',
        '--dangerously-skip-permissions',
        '--output-format', 'text',
      ], {
        cwd,
        stdio: ['pipe', 'pipe', 'pipe'],
      });

      let stdout = '';
      let stderr = '';

      // Set a timeout of 5 minutes for task generation
      const timeout = setTimeout(() => {
        child.kill('SIGTERM');
        resolve({
          success: false,
          error: 'Task generation timed out after 5 minutes',
        });
      }, 5 * 60 * 1000);

      // Write prompt to stdin
      child.stdin.write(prompt);
      child.stdin.end();

      // Capture stdout
      child.stdout.on('data', (data: Buffer) => {
        stdout += data.toString();
      });

      // Capture stderr
      child.stderr.on('data', (data: Buffer) => {
        stderr += data.toString();
      });

      // Handle process exit
      child.on('close', (code) => {
        clearTimeout(timeout);

        if (code !== 0) {
          resolve({
            success: false,
            error: `Claude exited with code ${code}: ${stderr}`,
          });
          return;
        }

        // Try to parse JSON from the output
        try {
          const tasks = parseTasksFromOutput(stdout);

          if (tasks.length === 0) {
            resolve({
              success: false,
              error: 'No valid tasks found in Claude output',
            });
            return;
          }

          resolve({
            success: true,
            tasks,
          });
        } catch (parseError) {
          resolve({
            success: false,
            error: `Failed to parse tasks: ${parseError instanceof Error ? parseError.message : 'Unknown error'}`,
          });
        }
      });

      // Handle spawn errors
      child.on('error', (error) => {
        clearTimeout(timeout);
        resolve({
          success: false,
          error: `Failed to spawn Claude: ${error.message}`,
        });
      });
    } catch (error) {
      resolve({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  });
}

/**
 * Parse tasks from Claude's output
 * Handles both pure JSON and JSON embedded in text
 */
function parseTasksFromOutput(output: string): GeneratedTask[] {
  // Try to find JSON array in the output
  // Claude might include explanation text before/after the JSON

  // First, try to parse the entire output as JSON
  try {
    const parsed = JSON.parse(output.trim());
    if (Array.isArray(parsed)) {
      return validateTasks(parsed);
    }
  } catch {
    // Not pure JSON, try to extract it
  }

  // Look for JSON array in the output
  const jsonMatches = output.match(/\[\s*\{[\s\S]*?\}\s*\]/g);

  if (jsonMatches) {
    for (const match of jsonMatches) {
      try {
        const parsed = JSON.parse(match);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return validateTasks(parsed);
        }
      } catch {
        // Try next match
      }
    }
  }

  // Try to extract JSON between code blocks
  const codeBlockMatch = output.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (codeBlockMatch && codeBlockMatch[1]) {
    try {
      const parsed = JSON.parse(codeBlockMatch[1].trim());
      if (Array.isArray(parsed)) {
        return validateTasks(parsed);
      }
    } catch {
      // Not valid JSON in code block
    }
  }

  throw new Error('Could not find valid JSON array in output');
}

/**
 * Validate and normalize task objects
 */
function validateTasks(tasks: unknown[]): GeneratedTask[] {
  const validTasks: GeneratedTask[] = [];

  for (const task of tasks) {
    if (
      task &&
      typeof task === 'object' &&
      'title' in task &&
      typeof (task as { title: unknown }).title === 'string'
    ) {
      const t = task as Record<string, unknown>;
      validTasks.push({
        title: String(t.title),
        description: typeof t.description === 'string' ? t.description : '',
        acceptanceCriteria: Array.isArray(t.acceptanceCriteria)
          ? t.acceptanceCriteria.filter((c): c is string => typeof c === 'string')
          : [],
      });
    }
  }

  return validTasks;
}
