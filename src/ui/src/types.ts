export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'failed';

export interface Task {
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

export interface StatusResponse {
  initialized: boolean;
  project?: string;
  branch?: string;
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  inProgressTasks: number;
  nextTask?: Task;
}

export interface AFKProgress {
  totalTasks: number;
  completedTasks: number;
  currentTask: Task | null;
  startTime: number;
  status: 'running' | 'paused' | 'completed' | 'failed' | 'stopped';
  results: TaskResult[];
}

export interface TaskResult {
  taskId: string;
  success: boolean;
  testsPass: boolean;
  hasCompletionTag: boolean;
  commitHash?: string;
  error?: string;
  duration: number;
  logFile: string;
}

export interface LogEntry {
  taskId: string;
  timestamp: string;
  message: string;
}

export interface GeneratedTask {
  title: string;
  description: string;
  acceptanceCriteria: string[];
}
