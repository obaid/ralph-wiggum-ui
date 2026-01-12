import { useState, useEffect, useCallback } from 'react';
import { DndContext, DragEndEvent, closestCenter } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { Header } from './components/Header';
import { KanbanColumn } from './components/KanbanColumn';
import { TaskCard } from './components/TaskCard';
import { AddTaskModal } from './components/AddTaskModal';
import { TaskDetailModal } from './components/TaskDetailModal';
import { GenerateTasksModal } from './components/GenerateTasksModal';
import { LogPanel } from './components/LogPanel';
import { AFKPanel } from './components/AFKPanel';
import { useSocket } from './hooks/useSocket';
import { api } from './api';
import type { Task, StatusResponse, TaskStatus } from './types';

type ColumnId = 'pending' | 'in_progress' | 'completed' | 'failed';

const COLUMNS: { id: ColumnId; title: string }[] = [
  { id: 'pending', title: 'Backlog' },
  { id: 'in_progress', title: 'In Progress' },
  { id: 'completed', title: 'Completed' },
  { id: 'failed', title: 'Failed' },
];

function App() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [status, setStatus] = useState<StatusResponse | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isGenerateModalOpen, setIsGenerateModalOpen] = useState(false);
  const [isLogsOpen, setIsLogsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);

  const {
    isConnected,
    afkProgress,
    logs,
    clearLogs,
    onTaskCreated,
    onTaskUpdated,
    onTaskDeleted,
  } = useSocket();

  // Initial data load
  useEffect(() => {
    const loadData = async () => {
      try {
        setIsLoading(true);
        const [tasksData, statusData] = await Promise.all([
          api.getTasks(),
          api.getStatus(),
        ]);
        setTasks(tasksData);
        setStatus(statusData);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load data');
      } finally {
        setIsLoading(false);
      }
    };

    loadData();
  }, []);

  // Socket event handlers
  useEffect(() => {
    const unsubCreate = onTaskCreated((task) => {
      setTasks((prev) => [...prev, task]);
    });

    const unsubUpdate = onTaskUpdated((task) => {
      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? task : t))
      );
    });

    const unsubDelete = onTaskDeleted(({ id }) => {
      setTasks((prev) => prev.filter((t) => t.id !== id));
    });

    return () => {
      unsubCreate();
      unsubUpdate();
      unsubDelete();
    };
  }, [onTaskCreated, onTaskUpdated, onTaskDeleted]);

  // Refresh status when tasks change
  useEffect(() => {
    const refreshStatus = async () => {
      try {
        const statusData = await api.getStatus();
        setStatus(statusData);
      } catch {
        // Ignore status refresh errors
      }
    };

    refreshStatus();
  }, [tasks]);

  const handleAddTask = useCallback(
    async (task: { title: string; description?: string; acceptanceCriteria?: string[] }) => {
      try {
        await api.createTask(task);
        setIsAddModalOpen(false);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to create task');
      }
    },
    []
  );

  const handleUpdateTaskStatus = useCallback(
    async (taskId: string, newStatus: TaskStatus) => {
      try {
        await api.updateTask(taskId, { status: newStatus });
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to update task');
      }
    },
    []
  );

  const handleDeleteTask = useCallback(async (taskId: string) => {
    try {
      await api.deleteTask(taskId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete task');
    }
  }, []);

  const handleDragEnd = useCallback(
    async (event: DragEndEvent) => {
      const { active, over } = event;

      if (!over) return;

      const taskId = active.id as string;
      const overId = over.id as string;

      // If dropped over a column, update the status
      if (COLUMNS.some((col) => col.id === overId)) {
        const newStatus = overId as TaskStatus;
        const task = tasks.find((t) => t.id === taskId);

        if (task && task.status !== newStatus) {
          await handleUpdateTaskStatus(taskId, newStatus);
        }
      }
    },
    [tasks, handleUpdateTaskStatus]
  );

  const getColumnTasks = (columnId: ColumnId): Task[] => {
    return tasks
      .filter((task) => task.status === columnId)
      .sort((a, b) => a.priority - b.priority);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-ralph-muted">Loading...</div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-ralph-bg overflow-hidden">
      <Header
        project={status?.project || 'Unknown Project'}
        branch={status?.branch || 'main'}
        isConnected={isConnected}
        onAddTask={() => setIsAddModalOpen(true)}
        onGenerateTasks={() => setIsGenerateModalOpen(true)}
        onToggleLogs={() => setIsLogsOpen(!isLogsOpen)}
        isLogsOpen={isLogsOpen}
        isRunning={afkProgress?.status === 'running'}
        pendingCount={status?.pendingTasks || 0}
      />

      {error && (
        <div className="bg-ralph-danger/20 border border-ralph-danger text-ralph-danger px-4 py-2 mx-4 mt-4 rounded">
          {error}
          <button
            onClick={() => setError(null)}
            className="ml-4 underline"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="flex flex-1 overflow-hidden min-h-0">
        <main className="flex-1 p-4 overflow-hidden min-h-0">
          <DndContext
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <div className="flex gap-4 h-full min-h-0">
              {COLUMNS.map((column) => {
                const columnTasks = getColumnTasks(column.id);

                return (
                  <KanbanColumn
                    key={column.id}
                    id={column.id}
                    title={column.title}
                    count={columnTasks.length}
                  >
                    <SortableContext
                      items={columnTasks.map((t) => t.id)}
                      strategy={verticalListSortingStrategy}
                    >
                      {columnTasks.map((task) => (
                        <TaskCard
                          key={task.id}
                          task={task}
                          onDelete={() => handleDeleteTask(task.id)}
                          onClick={() => setSelectedTask(task)}
                        />
                      ))}
                    </SortableContext>
                  </KanbanColumn>
                );
              })}
            </div>
          </DndContext>
        </main>

        {isLogsOpen && (
          <LogPanel
            logs={logs}
            onClear={clearLogs}
            onClose={() => setIsLogsOpen(false)}
          />
        )}
      </div>

      {afkProgress && afkProgress.status === 'running' && (
        <AFKPanel progress={afkProgress} />
      )}

      {isAddModalOpen && (
        <AddTaskModal
          onAdd={handleAddTask}
          onClose={() => setIsAddModalOpen(false)}
        />
      )}

      {isGenerateModalOpen && (
        <GenerateTasksModal
          onClose={() => setIsGenerateModalOpen(false)}
          onTasksAdded={() => {
            // Tasks are added via WebSocket events, just close the modal
          }}
        />
      )}

      {selectedTask && (
        <TaskDetailModal
          task={selectedTask}
          onClose={() => setSelectedTask(null)}
          isRunning={afkProgress?.status === 'running'}
        />
      )}
    </div>
  );
}

export default App;
