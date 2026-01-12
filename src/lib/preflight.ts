/**
 * Pre-flight checks to ensure the environment is ready for Ralph Wiggum UI
 */

import { execSync } from 'child_process';
import { existsSync } from 'fs';
import { join } from 'path';
import which from 'which';
import type { PreflightCheckResult, PreflightResults } from '../types/index.js';
import { RALPH_DIR } from '../types/index.js';

/**
 * Check if Node.js version is 18+
 */
export function checkNodeVersion(): PreflightCheckResult {
  const version = process.version;
  const major = parseInt(version.slice(1).split('.')[0] ?? '0', 10);
  const passed = major >= 18;

  return {
    name: 'Node.js version',
    passed,
    message: passed
      ? `Node.js ${version} detected`
      : `Node.js 18+ required, found ${version}`,
    required: true,
  };
}

/**
 * Check if Claude Code CLI is installed
 */
export async function checkClaudeCodeInstalled(): Promise<PreflightCheckResult> {
  try {
    const claudePath = await which('claude');
    return {
      name: 'Claude Code CLI',
      passed: true,
      message: `Claude Code found at ${claudePath}`,
      required: true,
    };
  } catch {
    return {
      name: 'Claude Code CLI',
      passed: false,
      message: 'Claude Code CLI not found. Install from https://claude.ai/code',
      required: true,
    };
  }
}

/**
 * Check if Git is installed
 */
export async function checkGitInstalled(): Promise<PreflightCheckResult> {
  try {
    const gitPath = await which('git');
    return {
      name: 'Git',
      passed: true,
      message: `Git found at ${gitPath}`,
      required: true,
    };
  } catch {
    return {
      name: 'Git',
      passed: false,
      message: 'Git not found. Please install Git.',
      required: true,
    };
  }
}

/**
 * Check if current directory is a Git repository
 */
export function checkGitRepository(cwd: string): PreflightCheckResult {
  const gitDir = join(cwd, '.git');
  const isGitRepo = existsSync(gitDir);

  return {
    name: 'Git repository',
    passed: isGitRepo,
    message: isGitRepo
      ? 'Git repository detected'
      : 'Not a Git repository. Run `git init` first.',
    required: true,
  };
}

/**
 * Check if .ralph-wiggum-ui directory already exists
 */
export function checkRalphDirNotExists(cwd: string): PreflightCheckResult {
  const ralphDir = join(cwd, RALPH_DIR);
  const exists = existsSync(ralphDir);

  return {
    name: 'Ralph directory',
    passed: !exists,
    message: exists
      ? `${RALPH_DIR} already exists. Remove it or run from a different directory.`
      : `${RALPH_DIR} will be created`,
    required: true,
  };
}

/**
 * Check if .ralph-wiggum-ui directory exists (for commands that require it)
 */
export function checkRalphDirExists(cwd: string): PreflightCheckResult {
  const ralphDir = join(cwd, RALPH_DIR);
  const exists = existsSync(ralphDir);

  return {
    name: 'Ralph initialized',
    passed: exists,
    message: exists
      ? `${RALPH_DIR} found`
      : `${RALPH_DIR} not found. Run \`npx ralph-wiggum-ui init\` first.`,
    required: true,
  };
}

/**
 * Check if package.json exists (to detect project type)
 */
export function checkPackageJson(cwd: string): PreflightCheckResult {
  const packageJsonPath = join(cwd, 'package.json');
  const exists = existsSync(packageJsonPath);

  return {
    name: 'package.json',
    passed: exists,
    message: exists
      ? 'package.json found'
      : 'package.json not found. Some features may be limited.',
    required: false,
  };
}

/**
 * Get current Git branch
 */
export function getCurrentBranch(cwd: string): string | null {
  try {
    const branch = execSync('git branch --show-current', {
      cwd,
      encoding: 'utf-8',
    }).trim();
    return branch || null;
  } catch {
    return null;
  }
}

/**
 * Run all pre-flight checks for initialization
 */
export async function runInitPreflightChecks(
  cwd: string
): Promise<PreflightResults> {
  const checks: PreflightCheckResult[] = [
    checkNodeVersion(),
    await checkClaudeCodeInstalled(),
    await checkGitInstalled(),
    checkGitRepository(cwd),
    checkRalphDirNotExists(cwd),
    checkPackageJson(cwd),
  ];

  const requiredChecks = checks.filter((c) => c.required);
  const allPassed = requiredChecks.every((c) => c.passed);

  return { allPassed, checks };
}

/**
 * Run pre-flight checks for commands that require Ralph to be initialized
 */
export async function runOperationalPreflightChecks(
  cwd: string
): Promise<PreflightResults> {
  const checks: PreflightCheckResult[] = [
    checkRalphDirExists(cwd),
    await checkClaudeCodeInstalled(),
    await checkGitInstalled(),
  ];

  const requiredChecks = checks.filter((c) => c.required);
  const allPassed = requiredChecks.every((c) => c.passed);

  return { allPassed, checks };
}
