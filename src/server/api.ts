/**
 * Ralph Wiggum UI - REST API Routes
 */

import { Router } from 'express';
import {
  getAllTasks,
  getTasksByStatus,
  getNextTask,
  addTask,
  updateTask,
  deleteTask,
  reorderTasks,
  getStatusSummary,
  loadConfig,
  getCurrentBranch,
  listLogFiles,
  readLogFile,
} from '../lib/index.js';
import { generateTasks } from './generator.js';
import type { ServerContext } from './index.js';
import type { TaskStatus } from '../types/index.js';

export function createApiRouter(context: ServerContext): Router {
  const router = Router();
  const { cwd, taskRunner } = context;

  // ============================================================================
  // Status & Config
  // ============================================================================

  /**
   * GET /api/status
   * Get overall project status
   */
  router.get('/status', (_req, res) => {
    try {
      const status = getStatusSummary(cwd);
      res.json({ success: true, data: status });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ success: false, error: message });
    }
  });

  /**
   * GET /api/config
   * Get current configuration
   */
  router.get('/config', (_req, res) => {
    try {
      const config = loadConfig(cwd);
      const branch = getCurrentBranch(cwd);
      res.json({ success: true, data: { config, branch } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ success: false, error: message });
    }
  });

  // ============================================================================
  // Tasks CRUD
  // ============================================================================

  /**
   * GET /api/tasks
   * Get all tasks, optionally filtered by status
   */
  router.get('/tasks', (req, res) => {
    try {
      const status = req.query.status as TaskStatus | undefined;

      let tasks;
      if (status) {
        tasks = getTasksByStatus(cwd, status);
      } else {
        tasks = getAllTasks(cwd);
      }

      res.json({ success: true, data: tasks });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ success: false, error: message });
    }
  });

  /**
   * GET /api/tasks/next
   * Get the next task to work on
   */
  router.get('/tasks/next', (_req, res) => {
    try {
      const task = getNextTask(cwd);
      res.json({ success: true, data: task });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ success: false, error: message });
    }
  });

  /**
   * POST /api/tasks
   * Create a new task
   */
  router.post('/tasks', (req, res) => {
    try {
      const { title, description, acceptanceCriteria } = req.body;

      if (!title) {
        res.status(400).json({ success: false, error: 'Title is required' });
        return;
      }

      const task = addTask(cwd, {
        title,
        description: description || '',
        acceptanceCriteria: acceptanceCriteria || [],
      });

      // Notify connected clients
      context.io.emit('task_created', task);

      res.json({ success: true, data: task });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ success: false, error: message });
    }
  });

  /**
   * PUT /api/tasks/:id
   * Update a task
   */
  router.put('/tasks/:id', (req, res) => {
    try {
      const { id } = req.params;
      const updates = req.body;

      const task = updateTask(cwd, id, updates);

      // Notify connected clients
      context.io.emit('task_updated', task);

      res.json({ success: true, data: task });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ success: false, error: message });
    }
  });

  /**
   * DELETE /api/tasks/:id
   * Delete a task
   */
  router.delete('/tasks/:id', (req, res) => {
    try {
      const { id } = req.params;

      deleteTask(cwd, id);

      // Notify connected clients
      context.io.emit('task_deleted', { id });

      res.json({ success: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ success: false, error: message });
    }
  });

  /**
   * POST /api/tasks/reorder
   * Reorder tasks (for drag-and-drop)
   */
  router.post('/tasks/reorder', (req, res) => {
    try {
      const { taskIds } = req.body;

      if (!Array.isArray(taskIds)) {
        res.status(400).json({ success: false, error: 'taskIds must be an array' });
        return;
      }

      reorderTasks(cwd, taskIds);

      // Notify connected clients
      context.io.emit('tasks_reordered', { taskIds });

      res.json({ success: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ success: false, error: message });
    }
  });

  /**
   * POST /api/tasks/generate
   * Generate tasks from a high-level feature description using Claude
   */
  router.post('/tasks/generate', async (req, res) => {
    try {
      const { description } = req.body;

      if (!description || typeof description !== 'string') {
        res.status(400).json({ success: false, error: 'Description is required' });
        return;
      }

      const result = await generateTasks(cwd, description);

      if (!result.success) {
        res.status(500).json({ success: false, error: result.error });
        return;
      }

      res.json({ success: true, data: result.tasks });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ success: false, error: message });
    }
  });

  // ============================================================================
  // Task Execution
  // ============================================================================

  /**
   * POST /api/run
   * Start running tasks
   */
  router.post('/run', (req, res) => {
    try {
      const { count, all, stopOnFailure } = req.body;

      if (taskRunner.isRunning()) {
        res.status(400).json({ success: false, error: 'Already running tasks' });
        return;
      }

      let taskCount: number | 'all';
      if (all) {
        taskCount = 'all';
      } else if (count && typeof count === 'number') {
        taskCount = count;
      } else {
        taskCount = 1;
      }

      taskRunner.start({
        taskCount,
        stopOnFailure: stopOnFailure !== false,
        notifications: true,
      });

      res.json({ success: true, data: taskRunner.getState() });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ success: false, error: message });
    }
  });

  /**
   * POST /api/run/task/:id
   * Run a specific task by ID
   */
  router.post('/run/task/:id', (req, res) => {
    try {
      const { id } = req.params;
      const { stopOnFailure } = req.body;

      if (taskRunner.isRunning()) {
        res.status(400).json({ success: false, error: 'Already running tasks' });
        return;
      }

      taskRunner.startSpecific(id, {
        taskCount: 1,
        stopOnFailure: stopOnFailure !== false,
        notifications: true,
      });

      res.json({ success: true, data: taskRunner.getState() });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ success: false, error: message });
    }
  });

  /**
   * POST /api/run/stop
   * Stop running tasks
   */
  router.post('/run/stop', (_req, res) => {
    try {
      taskRunner.stop();
      res.json({ success: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ success: false, error: message });
    }
  });

  /**
   * GET /api/run/status
   * Get current execution status
   */
  router.get('/run/status', (_req, res) => {
    try {
      const state = taskRunner.getState();
      res.json({ success: true, data: state });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ success: false, error: message });
    }
  });

  // ============================================================================
  // Logs
  // ============================================================================

  /**
   * GET /api/logs
   * List all log files
   */
  router.get('/logs', (_req, res) => {
    try {
      const logs = listLogFiles(cwd);
      res.json({ success: true, data: logs });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ success: false, error: message });
    }
  });

  /**
   * GET /api/logs/:filename
   * Read a specific log file
   */
  router.get('/logs/:filename', (req, res) => {
    try {
      const { filename } = req.params;
      const content = readLogFile(cwd, filename);
      res.json({ success: true, data: { filename, content } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ success: false, error: message });
    }
  });

  /**
   * GET /api/tasks/:id/logs
   * Get all log files for a specific task
   */
  router.get('/tasks/:id/logs', (req, res) => {
    try {
      const { id } = req.params;
      const allLogs = listLogFiles(cwd);
      // Log files are named like {taskId}_{timestamp}.log
      const taskLogs = allLogs.filter((log) => log.startsWith(`${id}_`));
      res.json({ success: true, data: taskLogs });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ success: false, error: message });
    }
  });

  /**
   * GET /api/tasks/:id/logs/latest
   * Get the latest log content for a specific task
   */
  router.get('/tasks/:id/logs/latest', (req, res) => {
    try {
      const { id } = req.params;
      const allLogs = listLogFiles(cwd);
      // Log files are named like {taskId}_{timestamp}.log, sorted most recent first
      const taskLogs = allLogs.filter((log) => log.startsWith(`${id}_`));

      if (taskLogs.length === 0) {
        res.json({ success: true, data: null });
        return;
      }

      const latestLog = taskLogs[0]!; // Already sorted most recent first, checked length above
      const content = readLogFile(cwd, latestLog);
      res.json({ success: true, data: { filename: latestLog, content } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ success: false, error: message });
    }
  });

  return router;
}
