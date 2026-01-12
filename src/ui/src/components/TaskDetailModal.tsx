import { useState, useEffect } from 'react';
import { X, CheckCircle, AlertCircle, Clock, FileText, ChevronDown, ChevronUp, Play } from 'lucide-react';
import { api } from '../api';
import type { Task } from '../types';

interface TaskDetailModalProps {
  task: Task;
  onClose: () => void;
  isRunning?: boolean;
}

interface LogData {
  filename: string;
  content: string;
}

export function TaskDetailModal({ task, onClose, isRunning = false }: TaskDetailModalProps) {
  const [logData, setLogData] = useState<LogData | null>(null);
  const [logFiles, setLogFiles] = useState<string[]>([]);
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);
  const [showLogs, setShowLogs] = useState(true);
  const [selectedLogFile, setSelectedLogFile] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);

  useEffect(() => {
    loadLogs();
  }, [task.id]);

  const loadLogs = async () => {
    setIsLoadingLogs(true);
    try {
      // First get list of all log files for this task
      const files = await api.getTaskLogs(task.id);
      setLogFiles(files);

      // Then load the latest log
      const latestLog = await api.getTaskLatestLog(task.id);
      if (latestLog) {
        setLogData(latestLog);
        setSelectedLogFile(latestLog.filename);
      }
    } catch (error) {
      console.error('Failed to load logs:', error);
    } finally {
      setIsLoadingLogs(false);
    }
  };

  const loadSpecificLog = async (filename: string) => {
    setIsLoadingLogs(true);
    try {
      const log = await api.getLog(filename);
      setLogData(log);
      setSelectedLogFile(filename);
    } catch (error) {
      console.error('Failed to load log:', error);
    } finally {
      setIsLoadingLogs(false);
    }
  };

  const handleRunTask = async () => {
    setIsStarting(true);
    setRunError(null);
    try {
      await api.runSpecificTask(task.id);
      onClose(); // Close modal after starting, task progress shown in AFKPanel
    } catch (error) {
      setRunError(error instanceof Error ? error.message : 'Failed to start task');
    } finally {
      setIsStarting(false);
    }
  };

  const getStatusBadge = () => {
    switch (task.status) {
      case 'completed':
        return (
          <span className="flex items-center gap-1.5 text-sm text-ralph-success bg-ralph-success/20 px-3 py-1 rounded-full">
            <CheckCircle size={14} />
            Completed
          </span>
        );
      case 'failed':
        return (
          <span className="flex items-center gap-1.5 text-sm text-ralph-danger bg-ralph-danger/20 px-3 py-1 rounded-full">
            <AlertCircle size={14} />
            Failed
          </span>
        );
      case 'in_progress':
        return (
          <span className="flex items-center gap-1.5 text-sm text-ralph-warning bg-ralph-warning/20 px-3 py-1 rounded-full">
            <Clock size={14} />
            In Progress
          </span>
        );
      case 'pending':
        return (
          <span className="flex items-center gap-1.5 text-sm text-ralph-muted bg-ralph-muted/20 px-3 py-1 rounded-full">
            <Clock size={14} />
            Pending
          </span>
        );
      default:
        return null;
    }
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleString();
  };

  const extractTimestampFromFilename = (filename: string) => {
    // Format: {taskId}_{timestamp}.log
    const match = filename.match(/_(\d{4}-\d{2}-\d{2}T[\d-]+Z?)\.log$/);
    if (match && match[1]) {
      const timestamp = match[1].replace(/-/g, (m, offset) => {
        // Replace hyphens with colons for time part (after T)
        if (offset > 10) return ':';
        return m;
      });
      try {
        return new Date(timestamp).toLocaleString();
      } catch {
        return filename;
      }
    }
    return filename;
  };

  const formatLogLine = (line: string, index: number) => {
    // Check for timestamp prefix [YYYY-MM-DD HH:MM:SS]
    const timestampMatch = line.match(/^\[(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})\]\s*/);
    const time = timestampMatch ? timestampMatch[2] : null;
    const restOfLine = timestampMatch ? line.slice(timestampMatch[0].length) : line;

    // Check for special line types
    const isToolLine = restOfLine.startsWith('[Tool:');
    const isTaskStart = restOfLine.startsWith('Task started:');
    const isClaudeStart = restOfLine.startsWith('Starting Claude');
    const isStderr = restOfLine.startsWith('[stderr]');
    const isCompletionTag = restOfLine.includes('TASK_STATUS');

    // Truncate very long lines (likely file contents)
    const maxLength = 150;
    const displayLine = restOfLine.length > maxLength
      ? restOfLine.slice(0, maxLength) + '...'
      : restOfLine;

    // Skip empty lines
    if (!displayLine.trim()) return null;

    return (
      <div key={index} className={`flex gap-2 py-0.5 leading-relaxed ${isStderr ? 'text-ralph-danger' : ''}`}>
        {time && (
          <span className="text-ralph-muted/50 shrink-0 select-none text-[10px] font-mono">
            {time}
          </span>
        )}
        <span className={
          isToolLine ? 'text-ralph-accent/80' :
          isTaskStart ? 'text-ralph-success font-medium' :
          isClaudeStart ? 'text-ralph-warning' :
          isCompletionTag ? 'text-ralph-success font-medium' :
          ''
        }>
          {displayLine}
        </span>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-ralph-card border border-ralph-border rounded-lg w-full max-w-3xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-start justify-between px-4 py-3 border-b border-ralph-border">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 mb-1">
              <span className="text-sm text-ralph-muted font-mono">{task.id}</span>
              {getStatusBadge()}
            </div>
            <h2 className="font-semibold text-lg">{task.title}</h2>
          </div>
          <button
            onClick={onClose}
            className="text-ralph-muted hover:text-ralph-text ml-4"
          >
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 min-h-0">
          {/* Description */}
          {task.description && (
            <div>
              <h3 className="text-sm font-medium text-ralph-muted mb-1">Description</h3>
              <p className="text-sm">{task.description}</p>
            </div>
          )}

          {/* Acceptance Criteria */}
          {task.acceptanceCriteria.length > 0 && (
            <div>
              <h3 className="text-sm font-medium text-ralph-muted mb-2">Acceptance Criteria</h3>
              <ul className="space-y-1">
                {task.acceptanceCriteria.map((criterion, index) => (
                  <li key={index} className="flex items-start gap-2 text-sm">
                    <span className="text-ralph-muted">•</span>
                    <span>{criterion}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Error Message */}
          {task.status === 'failed' && task.notes && (
            <div className="bg-ralph-danger/10 border border-ralph-danger/30 rounded-lg p-3">
              <h3 className="text-sm font-medium text-ralph-danger mb-1 flex items-center gap-2">
                <AlertCircle size={14} />
                Error
              </h3>
              <p className="text-sm text-ralph-danger/90 font-mono">{task.notes}</p>
            </div>
          )}

          {/* Timestamps */}
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-ralph-muted">Created:</span>
              <span className="ml-2">{formatDate(task.createdAt)}</span>
            </div>
            {task.updatedAt && (
              <div>
                <span className="text-ralph-muted">Updated:</span>
                <span className="ml-2">{formatDate(task.updatedAt)}</span>
              </div>
            )}
            {task.completedAt && (
              <div>
                <span className="text-ralph-muted">Completed:</span>
                <span className="ml-2">{formatDate(task.completedAt)}</span>
              </div>
            )}
          </div>

          {/* Execution Logs */}
          <div className="border-t border-ralph-border pt-4">
            <button
              onClick={() => setShowLogs(!showLogs)}
              className="flex items-center gap-2 text-sm font-medium text-ralph-muted hover:text-ralph-text w-full"
            >
              <FileText size={14} />
              <span>Execution Logs</span>
              {logFiles.length > 0 && (
                <span className="text-xs bg-ralph-bg px-2 py-0.5 rounded-full">
                  {logFiles.length}
                </span>
              )}
              {showLogs ? <ChevronUp size={14} className="ml-auto" /> : <ChevronDown size={14} className="ml-auto" />}
            </button>

            {showLogs && (
              <div className="mt-3">
                {isLoadingLogs ? (
                  <div className="text-sm text-ralph-muted">Loading logs...</div>
                ) : logFiles.length === 0 ? (
                  <div className="text-sm text-ralph-muted">No execution logs available</div>
                ) : (
                  <div className="space-y-3">
                    {/* Log file selector */}
                    {logFiles.length > 1 && (
                      <div className="flex gap-2 flex-wrap">
                        {logFiles.map((file) => (
                          <button
                            key={file}
                            onClick={() => loadSpecificLog(file)}
                            className={`text-xs px-2 py-1 rounded ${
                              selectedLogFile === file
                                ? 'bg-ralph-accent text-white'
                                : 'bg-ralph-bg text-ralph-muted hover:text-ralph-text'
                            }`}
                          >
                            {extractTimestampFromFilename(file)}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Log content */}
                    {logData && (
                      <div className="bg-ralph-bg border border-ralph-border rounded-lg overflow-hidden flex flex-col max-h-[50vh]">
                        <div className="px-3 py-2 border-b border-ralph-border text-xs text-ralph-muted shrink-0">
                          {logData.filename}
                        </div>
                        <div className="p-3 text-xs font-mono overflow-x-auto overflow-y-auto flex-1 min-h-0">
                          {logData.content.split('\n').map((line, i) => formatLogLine(line, i))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-4 py-3 border-t border-ralph-border">
          <div>
            {runError && (
              <span className="text-sm text-ralph-danger">{runError}</span>
            )}
          </div>
          <div className="flex gap-3">
            {task.status === 'pending' && (
              <button
                onClick={handleRunTask}
                disabled={isStarting || isRunning}
                className="flex items-center gap-2 px-4 py-2 bg-ralph-accent text-white rounded hover:bg-ralph-accent/80 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Play size={16} />
                {isStarting ? 'Starting...' : isRunning ? 'Running...' : 'Run This Task'}
              </button>
            )}
            <button
              onClick={onClose}
              className="px-4 py-2 text-ralph-muted hover:text-ralph-text transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
