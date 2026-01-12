import { useState } from 'react';
import { Plus, Terminal, GitBranch, Wifi, WifiOff, Play, Zap, Sparkles } from 'lucide-react';
import { api } from '../api';

interface HeaderProps {
  project: string;
  branch: string;
  isConnected: boolean;
  onAddTask: () => void;
  onGenerateTasks: () => void;
  onToggleLogs: () => void;
  isLogsOpen: boolean;
  isRunning: boolean;
  pendingCount: number;
}

export function Header({
  project,
  branch,
  isConnected,
  onAddTask,
  onGenerateTasks,
  onToggleLogs,
  isLogsOpen,
  isRunning,
  pendingCount,
}: HeaderProps) {
  const [isStarting, setIsStarting] = useState(false);

  const handleRunNext = async () => {
    setIsStarting(true);
    try {
      await api.startRun({ count: 1 });
    } catch (error) {
      console.error('Failed to start task:', error);
    } finally {
      setIsStarting(false);
    }
  };

  const handleRunAll = async () => {
    setIsStarting(true);
    try {
      await api.startRun({ all: true });
    } catch (error) {
      console.error('Failed to start AFK mode:', error);
    } finally {
      setIsStarting(false);
    }
  };

  return (
    <header className="bg-ralph-card border-b border-ralph-border px-4 py-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <h1 className="text-xl font-bold flex items-center gap-2">
            <span>Ralph Wiggum UI</span>
          </h1>
          <div className="flex items-center gap-2 text-ralph-muted text-sm">
            <span className="px-2 py-1 bg-ralph-bg rounded">
              {project}
            </span>
            <span className="flex items-center gap-1 px-2 py-1 bg-ralph-bg rounded">
              <GitBranch size={14} />
              {branch}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div
            className={`flex items-center gap-1 text-sm ${
              isConnected ? 'text-ralph-success' : 'text-ralph-danger'
            }`}
          >
            {isConnected ? <Wifi size={16} /> : <WifiOff size={16} />}
            <span>{isConnected ? 'Connected' : 'Disconnected'}</span>
          </div>

          <button
            onClick={onToggleLogs}
            className={`flex items-center gap-2 px-3 py-2 rounded transition-colors ${
              isLogsOpen
                ? 'bg-ralph-accent text-white'
                : 'bg-ralph-bg hover:bg-ralph-border'
            }`}
          >
            <Terminal size={16} />
            <span>Logs</span>
          </button>

          <button
            onClick={onGenerateTasks}
            className="flex items-center gap-2 px-3 py-2 bg-ralph-bg border border-ralph-accent text-ralph-accent hover:bg-ralph-accent/10 rounded transition-colors"
          >
            <Sparkles size={16} />
            <span>Generate</span>
          </button>

          <button
            onClick={onAddTask}
            className="flex items-center gap-2 px-3 py-2 bg-ralph-accent hover:bg-ralph-accent/80 text-white rounded transition-colors"
          >
            <Plus size={16} />
            <span>Add Task</span>
          </button>

          {!isRunning && pendingCount > 0 && (
            <>
              <button
                onClick={handleRunNext}
                disabled={isStarting}
                className="flex items-center gap-2 px-3 py-2 bg-ralph-success hover:bg-ralph-success/80 text-white rounded transition-colors disabled:opacity-50"
              >
                <Play size={16} />
                <span>Run Next</span>
              </button>

              {pendingCount > 1 && (
                <button
                  onClick={handleRunAll}
                  disabled={isStarting}
                  className="flex items-center gap-2 px-3 py-2 bg-ralph-warning hover:bg-ralph-warning/80 text-white rounded transition-colors disabled:opacity-50"
                  title={`Run all ${pendingCount} pending tasks`}
                >
                  <Zap size={16} />
                  <span>AFK Mode ({pendingCount})</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </header>
  );
}
