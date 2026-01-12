/**
 * Task (User Story) management for Ralph Wiggum UI
 */

import { readFileSync, writeFileSync, existsSync } from 'fs';
import type { PRD, UserStory, TaskStatus, StatusResponse } from '../types/index.js';
import { PRD_FILE } from '../types/index.js';
import { getRalphFilePath } from './config.js';

/**
 * Generate a new task ID
 */
export function generateTaskId(existingIds: string[]): string {
  // Find the highest existing number
  const numbers = existingIds
    .map((id) => {
      const match = id.match(/^US-(\d+)$/);
      return match ? parseInt(match[1] ?? '0', 10) : 0;
    })
    .filter((n) => n > 0);

  const nextNumber = numbers.length > 0 ? Math.max(...numbers) + 1 : 1;
  return `US-${String(nextNumber).padStart(3, '0')}`;
}

/**
 * Create an empty PRD
 */
export function createEmptyPRD(project: string, branch: string): PRD {
  return {
    version: '1.0.0',
    project,
    branchName: branch,
    description: '',
    createdAt: new Date().toISOString(),
    userStories: [],
  };
}

/**
 * Load the PRD file
 */
export function loadPRD(cwd: string): PRD {
  const prdPath = getRalphFilePath(cwd, PRD_FILE);

  if (!existsSync(prdPath)) {
    throw new Error(`PRD file not found: ${prdPath}`);
  }

  try {
    const content = readFileSync(prdPath, 'utf-8');
    return JSON.parse(content) as PRD;
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error(`Invalid JSON in PRD file: ${prdPath}`);
    }
    throw error;
  }
}

/**
 * Save the PRD file
 */
export function savePRD(cwd: string, prd: PRD): void {
  const prdPath = getRalphFilePath(cwd, PRD_FILE);
  prd.updatedAt = new Date().toISOString();
  const content = JSON.stringify(prd, null, 2);
  writeFileSync(prdPath, content, 'utf-8');
}

/**
 * Check if PRD file exists
 */
export function prdExists(cwd: string): boolean {
  const prdPath = getRalphFilePath(cwd, PRD_FILE);
  return existsSync(prdPath);
}

/**
 * Add a new task to the PRD
 */
export function addTask(
  cwd: string,
  task: Omit<UserStory, 'id' | 'createdAt' | 'status' | 'priority'>
): UserStory {
  const prd = loadPRD(cwd);
  const existingIds = prd.userStories.map((s) => s.id);
  const id = generateTaskId(existingIds);

  // Get the next priority (highest + 1)
  const priorities = prd.userStories.map((s) => s.priority);
  const nextPriority = priorities.length > 0 ? Math.max(...priorities) + 1 : 1;

  const newTask: UserStory = {
    id,
    title: task.title,
    description: task.description,
    acceptanceCriteria: task.acceptanceCriteria,
    priority: nextPriority,
    status: 'pending',
    createdAt: new Date().toISOString(),
    ...(task.notes ? { notes: task.notes } : {}),
  };

  prd.userStories.push(newTask);
  savePRD(cwd, prd);

  return newTask;
}

/**
 * Update an existing task
 */
export function updateTask(
  cwd: string,
  taskId: string,
  updates: Partial<Omit<UserStory, 'id' | 'createdAt'>>
): UserStory {
  const prd = loadPRD(cwd);
  const taskIndex = prd.userStories.findIndex((s) => s.id === taskId);

  if (taskIndex === -1) {
    throw new Error(`Task not found: ${taskId}`);
  }

  const task = prd.userStories[taskIndex];
  if (!task) {
    throw new Error(`Task not found: ${taskId}`);
  }

  const updatedTask: UserStory = {
    ...task,
    ...updates,
    updatedAt: new Date().toISOString(),
  };

  // If marking as completed, add completedAt
  if (updates.status === 'completed' && task.status !== 'completed') {
    updatedTask.completedAt = new Date().toISOString();
  }

  prd.userStories[taskIndex] = updatedTask;
  savePRD(cwd, prd);

  return updatedTask;
}

/**
 * Delete a task
 */
export function deleteTask(cwd: string, taskId: string): void {
  const prd = loadPRD(cwd);
  const taskIndex = prd.userStories.findIndex((s) => s.id === taskId);

  if (taskIndex === -1) {
    throw new Error(`Task not found: ${taskId}`);
  }

  prd.userStories.splice(taskIndex, 1);
  savePRD(cwd, prd);
}

/**
 * Get all tasks
 */
export function getAllTasks(cwd: string): UserStory[] {
  const prd = loadPRD(cwd);
  return prd.userStories;
}

/**
 * Get tasks by status
 */
export function getTasksByStatus(cwd: string, status: TaskStatus): UserStory[] {
  const prd = loadPRD(cwd);
  return prd.userStories.filter((s) => s.status === status);
}

/**
 * Get the next pending task (highest priority)
 */
export function getNextTask(cwd: string): UserStory | null {
  const pendingTasks = getTasksByStatus(cwd, 'pending');

  if (pendingTasks.length === 0) {
    return null;
  }

  // Sort by priority (lower number = higher priority)
  pendingTasks.sort((a, b) => a.priority - b.priority);

  return pendingTasks[0] ?? null;
}

/**
 * Get a task by ID
 */
export function getTaskById(cwd: string, taskId: string): UserStory | null {
  const prd = loadPRD(cwd);
  return prd.userStories.find((s) => s.id === taskId) ?? null;
}

/**
 * Reorder tasks (update priorities)
 */
export function reorderTasks(cwd: string, taskIds: string[]): void {
  const prd = loadPRD(cwd);

  // Update priorities based on the new order
  taskIds.forEach((taskId, index) => {
    const task = prd.userStories.find((s) => s.id === taskId);
    if (task) {
      task.priority = index + 1;
      task.updatedAt = new Date().toISOString();
    }
  });

  savePRD(cwd, prd);
}

/**
 * Get status summary
 */
export function getStatusSummary(cwd: string): StatusResponse {
  if (!prdExists(cwd)) {
    return {
      initialized: false,
      totalTasks: 0,
      completedTasks: 0,
      pendingTasks: 0,
      inProgressTasks: 0,
    };
  }

  const prd = loadPRD(cwd);
  const tasks = prd.userStories;

  const completedTasks = tasks.filter((t) => t.status === 'completed').length;
  const pendingTasks = tasks.filter((t) => t.status === 'pending').length;
  const inProgressTasks = tasks.filter((t) => t.status === 'in_progress').length;

  const nextTask = getNextTask(cwd);

  const response: StatusResponse = {
    initialized: true,
    project: prd.project,
    branch: prd.branchName,
    totalTasks: tasks.length,
    completedTasks,
    pendingTasks,
    inProgressTasks,
  };

  if (nextTask) {
    response.nextTask = nextTask;
  }

  return response;
}

/**
 * Mark a task as in progress
 */
export function markTaskInProgress(cwd: string, taskId: string): UserStory {
  return updateTask(cwd, taskId, { status: 'in_progress' });
}

/**
 * Mark a task as completed
 */
export function markTaskCompleted(cwd: string, taskId: string, notes?: string): UserStory {
  const updates: Partial<Omit<UserStory, 'id' | 'createdAt'>> = {
    status: 'completed',
  };
  if (notes) {
    updates.notes = notes;
  }
  return updateTask(cwd, taskId, updates);
}

/**
 * Mark a task as failed
 */
export function markTaskFailed(cwd: string, taskId: string, error?: string): UserStory {
  const updates: Partial<Omit<UserStory, 'id' | 'createdAt'>> = {
    status: 'failed',
  };
  if (error) {
    updates.notes = error;
  }
  return updateTask(cwd, taskId, updates);
}

/**
 * Reset a failed task back to pending
 */
export function resetTask(cwd: string, taskId: string): UserStory {
  // Get the current task to clear notes
  const prd = loadPRD(cwd);
  const task = prd.userStories.find((s) => s.id === taskId);

  if (!task) {
    throw new Error(`Task not found: ${taskId}`);
  }

  // Remove notes and set to pending
  delete task.notes;
  task.status = 'pending';
  task.updatedAt = new Date().toISOString();

  savePRD(cwd, prd);
  return task;
}
