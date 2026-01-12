import { useEffect, useRef } from 'react';
import { X, Trash2 } from 'lucide-react';
import type { LogEntry } from '../types';

interface LogPanelProps {
  logs: LogEntry[];
  onClear: () => void;
  onClose: () => void;
}

export function LogPanel({ logs, onClear, onClose }: LogPanelProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs]);

  const formatTimestamp = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-US', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  return (
    <div className="w-96 border-l border-ralph-border bg-ralph-card flex flex-col">
      <div className="flex items-center justify-between px-4 py-3 border-b border-ralph-border">
        <h3 className="font-semibold">Live Logs</h3>
        <div className="flex items-center gap-2">
          <button
            onClick={onClear}
            className="text-ralph-muted hover:text-ralph-text"
            title="Clear logs"
          >
            <Trash2 size={16} />
          </button>
          <button
            onClick={onClose}
            className="text-ralph-muted hover:text-ralph-text"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-3 font-mono text-xs"
      >
        {logs.length === 0 ? (
          <div className="text-ralph-muted text-center py-8">
            No logs yet. Start running a task to see output.
          </div>
        ) : (
          <div className="space-y-1">
            {logs.map((log, index) => (
              <div key={index} className="flex gap-2">
                <span className="text-ralph-muted shrink-0">
                  [{formatTimestamp(log.timestamp)}]
                </span>
                <span className="text-ralph-text break-all">{log.message}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
