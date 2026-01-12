/**
 * Template loading and processing for Ralph Wiggum UI
 */

import { readFileSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import type { Config } from '../types/index.js';
import {
  AGENTS_FILE,
  PROMPT_FILE,
  PRD_FILE,
} from '../types/index.js';
import { getRalphFilePath } from './config.js';
import { createEmptyPRD } from './tasks.js';
import { createProgressFile } from './progress.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

/**
 * Get the path to a template file
 */
function getTemplatePath(templateName: string): string {
  // Templates are at the package root in ./templates/
  // From dist/lib/, go up two levels to reach package root
  const rootPath = join(__dirname, '..', '..', 'templates', templateName);
  // In development, templates might be in src/templates
  const srcPath = join(__dirname, '..', 'templates', templateName);

  try {
    readFileSync(rootPath);
    return rootPath;
  } catch {
    return srcPath;
  }
}

/**
 * Load a template file
 */
export function loadTemplate(templateName: string): string {
  const templatePath = getTemplatePath(templateName);
  return readFileSync(templatePath, 'utf-8');
}

/**
 * Process template variables
 */
export function processTemplate(
  template: string,
  variables: Record<string, string>
): string {
  let result = template;

  for (const [key, value] of Object.entries(variables)) {
    const pattern = new RegExp(`\\{\\{${key}\\}\\}`, 'g');
    result = result.replace(pattern, value);
  }

  return result;
}

/**
 * Generate the AGENTS.md file from template
 */
export function generateAgentsFile(config: Config): string {
  const template = loadTemplate('AGENTS.md');

  const variables: Record<string, string> = {
    INSTALL_COMMAND: 'npm install',
    DEV_COMMAND: 'npm run dev',
    BUILD_COMMAND: config.commands.build || 'npm run build',
    TEST_COMMAND: config.commands.test || 'npm test',
    TYPECHECK_COMMAND: config.commands.typecheck || 'npm run typecheck',
    LINT_COMMAND: config.commands.lint || 'npm run lint',
    SOURCE_DIR: config.sourceDir,
  };

  return processTemplate(template, variables);
}

/**
 * Generate the prompt.md file from template
 */
export function generatePromptFile(): string {
  return loadTemplate('prompt.md');
}

/**
 * Write all template files to the Ralph directory
 */
export function writeTemplateFiles(
  cwd: string,
  config: Config,
  branch: string
): void {
  // Write AGENTS.md
  const agentsContent = generateAgentsFile(config);
  writeFileSync(getRalphFilePath(cwd, AGENTS_FILE), agentsContent, 'utf-8');

  // Write prompt.md
  const promptContent = generatePromptFile();
  writeFileSync(getRalphFilePath(cwd, PROMPT_FILE), promptContent, 'utf-8');

  // Write empty prd.json
  const prd = createEmptyPRD(config.project, branch);
  writeFileSync(
    getRalphFilePath(cwd, PRD_FILE),
    JSON.stringify(prd, null, 2),
    'utf-8'
  );

  // Write progress.txt
  createProgressFile(cwd, config.project);
}
