import { useDroppable } from '@dnd-kit/core';
import { ReactNode } from 'react';

interface KanbanColumnProps {
  id: string;
  title: string;
  count: number;
  children: ReactNode;
}

export function KanbanColumn({ id, title, count, children }: KanbanColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id });

  const getColumnColor = () => {
    switch (id) {
      case 'pending':
        return 'border-ralph-muted/30';
      case 'in_progress':
        return 'border-ralph-warning/30';
      case 'completed':
        return 'border-ralph-success/30';
      case 'failed':
        return 'border-ralph-danger/30';
      default:
        return 'border-ralph-border';
    }
  };

  const getHeaderColor = () => {
    switch (id) {
      case 'pending':
        return 'text-ralph-muted';
      case 'in_progress':
        return 'text-ralph-warning';
      case 'completed':
        return 'text-ralph-success';
      case 'failed':
        return 'text-ralph-danger';
      default:
        return 'text-ralph-text';
    }
  };

  return (
    <div
      ref={setNodeRef}
      className={`flex-1 min-w-[300px] max-w-[400px] h-full flex flex-col bg-ralph-card rounded-lg border-2 ${getColumnColor()} ${
        isOver ? 'ring-2 ring-ralph-accent' : ''
      }`}
    >
      <div className="px-4 py-3 border-b border-ralph-border shrink-0">
        <h2 className={`font-semibold flex items-center gap-2 ${getHeaderColor()}`}>
          <span>{title}</span>
          <span className="text-xs bg-ralph-bg px-2 py-0.5 rounded-full">
            {count}
          </span>
        </h2>
      </div>

      <div className="flex-1 p-3 overflow-y-auto space-y-3 min-h-0">{children}</div>
    </div>
  );
}
