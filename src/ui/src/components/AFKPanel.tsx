import { useState } from 'react';
import { Play, Square, Loader2 } from 'lucide-react';
import { api } from '../api';
import type { AFKProgress } from '../types';

interface AFKPanelProps {
  progress: AFKProgress;
}

export function AFKPanel({ progress }: AFKPanelProps) {
  const [isStopping, setIsStopping] = useState(false);

  const handleStop = async () => {
    setIsStopping(true);
    try {
      await api.stopRun();
    } catch (error) {
      console.error('Failed to stop:', error);
    } finally {
      setIsStopping(false);
    }
  };

  const getElapsedTime = () => {
    const elapsed = Date.now() - progress.startTime;
    const seconds = Math.floor(elapsed / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);

    if (hours > 0) {
      return `${hours}h ${minutes % 60}m`;
    }
    if (minutes > 0) {
      return `${minutes}m ${seconds % 60}s`;
    }
    return `${seconds}s`;
  };

  const progressPercent =
    progress.totalTasks > 0
      ? Math.round((progress.completedTasks / progress.totalTasks) * 100)
      : 0;

  return (
    <div className="fixed bottom-4 left-4 bg-ralph-card border border-ralph-border rounded-lg shadow-lg p-4 w-80 z-50">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Loader2 className="animate-spin text-ralph-accent" size={18} />
          <span className="font-semibold">AFK Mode Running</span>
        </div>
        <button
          onClick={handleStop}
          disabled={isStopping}
          className="flex items-center gap-1 px-2 py-1 bg-ralph-danger/20 hover:bg-ralph-danger/30 text-ralph-danger rounded text-sm transition-colors disabled:opacity-50"
        >
          <Square size={14} />
          {isStopping ? 'Stopping...' : 'Stop'}
        </button>
      </div>

      {progress.currentTask && (
        <div className="mb-3 text-sm">
          <div className="text-ralph-muted mb-1">Current task:</div>
          <div className="text-ralph-text truncate">
            <span className="text-ralph-muted font-mono">
              {progress.currentTask.id}:
            </span>{' '}
            {progress.currentTask.title}
          </div>
        </div>
      )}

      <div className="mb-2">
        <div className="flex items-center justify-between text-sm mb-1">
          <span className="text-ralph-muted">
            {progress.completedTasks} / {progress.totalTasks} tasks
          </span>
          <span className="text-ralph-muted">{getElapsedTime()}</span>
        </div>
        <div className="h-2 bg-ralph-bg rounded-full overflow-hidden">
          <div
            className="h-full bg-ralph-accent transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      <div className="flex items-center gap-2 text-xs text-ralph-muted">
        <Play size={12} className="text-ralph-success" />
        <span>
          {progress.results.filter((r) => r.success).length} passed
        </span>
        {progress.results.some((r) => !r.success) && (
          <>
            <span className="text-ralph-border">|</span>
            <Square size={12} className="text-ralph-danger" />
            <span>
              {progress.results.filter((r) => !r.success).length} failed
            </span>
          </>
        )}
      </div>
    </div>
  );
}
