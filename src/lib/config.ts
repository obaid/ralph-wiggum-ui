/**
 * Configuration management for Ralph Wiggum UI
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';
import type { Config, CommandsConfig } from '../types/index.js';
import {
  RALPH_DIR,
  CONFIG_FILE,
  DEFAULT_CONFIG,
  LOGS_DIR,
  STATE_DIR,
  ARCHIVE_DIR,
} from '../types/index.js';

/**
 * Get the path to the Ralph directory
 */
export function getRalphDir(cwd: string): string {
  return join(cwd, RALPH_DIR);
}

/**
 * Get the path to a file within the Ralph directory
 */
export function getRalphFilePath(cwd: string, filename: string): string {
  return join(getRalphDir(cwd), filename);
}

/**
 * Check if Ralph is initialized in the given directory
 */
export function isRalphInitialized(cwd: string): boolean {
  const configPath = getRalphFilePath(cwd, CONFIG_FILE);
  return existsSync(configPath);
}

/**
 * Create the Ralph directory structure
 */
export function createRalphDirectories(cwd: string): void {
  const ralphDir = getRalphDir(cwd);
  const logsDir = join(ralphDir, LOGS_DIR);
  const stateDir = join(ralphDir, STATE_DIR);
  const archiveDir = join(ralphDir, ARCHIVE_DIR);

  mkdirSync(ralphDir, { recursive: true });
  mkdirSync(logsDir, { recursive: true });
  mkdirSync(stateDir, { recursive: true });
  mkdirSync(archiveDir, { recursive: true });
}

/**
 * Load the configuration file
 */
export function loadConfig(cwd: string): Config {
  const configPath = getRalphFilePath(cwd, CONFIG_FILE);

  if (!existsSync(configPath)) {
    throw new Error(`Config file not found: ${configPath}`);
  }

  try {
    const content = readFileSync(configPath, 'utf-8');
    const config = JSON.parse(content) as Config;
    return mergeWithDefaults(config);
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error(`Invalid JSON in config file: ${configPath}`);
    }
    throw error;
  }
}

/**
 * Save the configuration file
 */
export function saveConfig(cwd: string, config: Config): void {
  const configPath = getRalphFilePath(cwd, CONFIG_FILE);
  const content = JSON.stringify(config, null, 2);
  writeFileSync(configPath, content, 'utf-8');
}

/**
 * Create a new configuration with user inputs
 */
export function createConfig(options: {
  project: string;
  sourceDir: string;
  testCommand?: string;
  buildCommand?: string;
  typecheckCommand?: string;
}): Config {
  const commands: CommandsConfig = {};

  const testCmd = options.testCommand ?? DEFAULT_CONFIG.commands.test;
  const buildCmd = options.buildCommand ?? DEFAULT_CONFIG.commands.build;
  const typecheckCmd = options.typecheckCommand ?? DEFAULT_CONFIG.commands.typecheck;

  if (testCmd) {
    commands.test = testCmd;
  }
  if (buildCmd) {
    commands.build = buildCmd;
  }
  if (typecheckCmd) {
    commands.typecheck = typecheckCmd;
  }

  return {
    ...DEFAULT_CONFIG,
    project: options.project,
    sourceDir: options.sourceDir,
    commands,
  };
}

/**
 * Merge user config with defaults to ensure all fields are present
 */
function mergeWithDefaults(config: Partial<Config>): Config {
  return {
    version: config.version ?? DEFAULT_CONFIG.version,
    project: config.project ?? DEFAULT_CONFIG.project,
    sourceDir: config.sourceDir ?? DEFAULT_CONFIG.sourceDir,
    commands: {
      ...DEFAULT_CONFIG.commands,
      ...config.commands,
    },
    claude: {
      ...DEFAULT_CONFIG.claude,
      ...config.claude,
    },
    afk: {
      ...DEFAULT_CONFIG.afk,
      ...config.afk,
    },
    logs: {
      ...DEFAULT_CONFIG.logs,
      ...config.logs,
    },
  };
}

interface DetectedConfig {
  project: string;
  hasTest: boolean;
  hasBuild: boolean;
  hasTypecheck: boolean;
  testCommand?: string;
  buildCommand?: string;
  typecheckCommand?: string;
}

/**
 * Detect project configuration from package.json
 */
export function detectProjectConfig(cwd: string): DetectedConfig {
  const packageJsonPath = join(cwd, 'package.json');

  const result: DetectedConfig = {
    project: 'my-project',
    hasTest: false,
    hasBuild: false,
    hasTypecheck: false,
  };

  if (!existsSync(packageJsonPath)) {
    return result;
  }

  try {
    const content = readFileSync(packageJsonPath, 'utf-8');
    const packageJson = JSON.parse(content) as {
      name?: string;
      scripts?: Record<string, string>;
    };

    if (packageJson.name) {
      result.project = packageJson.name;
    }

    const scripts = packageJson.scripts || {};

    if (scripts['test']) {
      result.hasTest = true;
      result.testCommand = 'npm test';
    }

    if (scripts['build']) {
      result.hasBuild = true;
      result.buildCommand = 'npm run build';
    }

    if (scripts['typecheck']) {
      result.hasTypecheck = true;
      result.typecheckCommand = 'npm run typecheck';
    } else if (scripts['type-check']) {
      result.hasTypecheck = true;
      result.typecheckCommand = 'npm run type-check';
    } else if (scripts['tsc']) {
      result.hasTypecheck = true;
      result.typecheckCommand = 'npm run tsc';
    }
  } catch {
    // Ignore parse errors
  }

  return result;
}
