import { useEffect, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import type { Task, AFKProgress, LogEntry } from '../types';

interface SocketEvents {
  connected: { project: string; taskRunner: AFKProgress };
  task_created: Task;
  task_updated: Task;
  task_deleted: { id: string };
  tasks_reordered: { taskIds: string[] };
  task_status: { taskId: string; status: string };
  task_log: LogEntry;
  afk_progress: AFKProgress;
}

export function useSocket() {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [afkProgress, setAfkProgress] = useState<AFKProgress | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);

  useEffect(() => {
    const newSocket = io({
      transports: ['websocket', 'polling'],
    });

    newSocket.on('connect', () => {
      setIsConnected(true);
    });

    newSocket.on('disconnect', () => {
      setIsConnected(false);
    });

    newSocket.on('connected', (data: SocketEvents['connected']) => {
      setAfkProgress(data.taskRunner);
    });

    newSocket.on('afk_progress', (progress: AFKProgress) => {
      setAfkProgress(progress);
    });

    newSocket.on('task_log', (logEntry: LogEntry) => {
      setLogs((prev) => [...prev.slice(-499), logEntry]);
    });

    setSocket(newSocket);

    return () => {
      newSocket.close();
    };
  }, []);

  const clearLogs = useCallback(() => {
    setLogs([]);
  }, []);

  const onTaskCreated = useCallback(
    (callback: (task: Task) => void) => {
      socket?.on('task_created', callback);
      return () => {
        socket?.off('task_created', callback);
      };
    },
    [socket]
  );

  const onTaskUpdated = useCallback(
    (callback: (task: Task) => void) => {
      socket?.on('task_updated', callback);
      return () => {
        socket?.off('task_updated', callback);
      };
    },
    [socket]
  );

  const onTaskDeleted = useCallback(
    (callback: (data: { id: string }) => void) => {
      socket?.on('task_deleted', callback);
      return () => {
        socket?.off('task_deleted', callback);
      };
    },
    [socket]
  );

  const onTasksReordered = useCallback(
    (callback: (data: { taskIds: string[] }) => void) => {
      socket?.on('tasks_reordered', callback);
      return () => {
        socket?.off('tasks_reordered', callback);
      };
    },
    [socket]
  );

  return {
    isConnected,
    afkProgress,
    logs,
    clearLogs,
    onTaskCreated,
    onTaskUpdated,
    onTaskDeleted,
    onTasksReordered,
  };
}
