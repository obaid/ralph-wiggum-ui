/**
 * Ralph Wiggum UI - Type Definitions
 */

// ============================================================================
// Task / User Story Types
// ============================================================================

export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'failed';

export interface UserStory {
  id: string;
  title: string;
  description: string;
  acceptanceCriteria: string[];
  priority: number;
  status: TaskStatus;
  createdAt: string;
  updatedAt?: string;
  completedAt?: string;
  notes?: string;
}

export interface PRD {
  $schema?: string;
  version: string;
  project: string;
  branchName: string;
  description: string;
  createdAt: string;
  updatedAt?: string;
  userStories: UserStory[];
}

// ============================================================================
// Configuration Types
// ============================================================================

export interface CommandsConfig {
  test?: string;
  build?: string;
  typecheck?: string;
  lint?: string;
}

export interface ClaudeConfig {
  model: 'opus' | 'sonnet';
}

export interface AFKConfig {
  stopOnFailure: boolean;
  notifications: boolean;
  maxTasks?: number;
}

export interface LogsConfig {
  retention: number; // Number of logs to keep
}

export interface Config {
  version: string;
  project: string;
  sourceDir: string;
  commands: CommandsConfig;
  claude: ClaudeConfig;
  afk: AFKConfig;
  logs: LogsConfig;
}

// ============================================================================
// Execution Types
// ============================================================================

export interface TaskExecutionResult {
  taskId: string;
  success: boolean;
  testsPass: boolean;
  hasCompletionTag: boolean;
  commitHash?: string;
  error?: string;
  duration: number; // milliseconds
  logFile: string;
}

export interface AFKModeOptions {
  taskCount: number | 'all';
  stopOnFailure: boolean;
  notifications: boolean;
}

export interface AFKModeProgress {
  totalTasks: number;
  completedTasks: number;
  currentTask: UserStory | null;
  startTime: number;
  status: 'running' | 'paused' | 'completed' | 'failed' | 'stopped';
  results: TaskExecutionResult[];
}

// ============================================================================
// Pre-flight Check Types
// ============================================================================

export interface PreflightCheckResult {
  name: string;
  passed: boolean;
  message: string;
  required: boolean;
}

export interface PreflightResults {
  allPassed: boolean;
  checks: PreflightCheckResult[];
}

// ============================================================================
// WebSocket Event Types
// ============================================================================

export interface LogEvent {
  type: 'log';
  taskId: string;
  timestamp: string;
  message: string;
}

export interface TaskStatusEvent {
  type: 'task_status';
  taskId: string;
  status: TaskStatus;
  result?: TaskExecutionResult;
}

export interface AFKProgressEvent {
  type: 'afk_progress';
  progress: AFKModeProgress;
}

export type WebSocketEvent = LogEvent | TaskStatusEvent | AFKProgressEvent;

// ============================================================================
// API Response Types
// ============================================================================

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface StatusResponse {
  initialized: boolean;
  project?: string;
  branch?: string;
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  inProgressTasks: number;
  nextTask?: UserStory;
}

// ============================================================================
// Constants
// ============================================================================

export const RALPH_DIR = '.ralph-wiggum-ui';
export const CONFIG_FILE = 'config.json';
export const PRD_FILE = 'prd.json';
export const PROGRESS_FILE = 'progress.txt';
export const AGENTS_FILE = 'AGENTS.md';
export const PROMPT_FILE = 'prompt.md';
export const LOGS_DIR = 'logs';
export const STATE_DIR = '.state';
export const ARCHIVE_DIR = 'archive';

export const TASK_COMPLETION_TAG = '<TASK_STATUS>completed</TASK_STATUS>';

export const DEFAULT_CONFIG: Config = {
  version: '1.0.0',
  project: '',
  sourceDir: 'src',
  commands: {
    test: 'npm test',
    build: 'npm run build',
    typecheck: 'npm run typecheck',
  },
  claude: {
    model: 'opus',
  },
  afk: {
    stopOnFailure: true,
    notifications: true,
  },
  logs: {
    retention: 50,
  },
};
