import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Trash2, GripVertical, CheckCircle, AlertCircle } from 'lucide-react';
import type { Task } from '../types';

interface TaskCardProps {
  task: Task;
  onDelete: () => void;
  onClick: () => void;
}

export function TaskCard({ task, onDelete, onClick }: TaskCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const getStatusBadge = () => {
    if (task.status === 'failed') {
      return (
        <span className="flex items-center gap-1 text-xs text-ralph-danger bg-ralph-danger/20 px-2 py-0.5 rounded">
          <AlertCircle size={12} />
          Failed
        </span>
      );
    }
    if (task.status === 'completed') {
      return (
        <span className="flex items-center gap-1 text-xs text-ralph-success bg-ralph-success/20 px-2 py-0.5 rounded">
          <CheckCircle size={12} />
          Done
        </span>
      );
    }
    return null;
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      onClick={onClick}
      className={`bg-ralph-bg border border-ralph-border rounded-lg p-3 group cursor-pointer hover:border-ralph-accent/50 transition-colors ${
        isDragging ? 'opacity-50 ring-2 ring-ralph-accent' : ''
      }`}
    >
      <div className="flex items-start gap-2">
        <button
          {...attributes}
          {...listeners}
          onClick={(e) => e.stopPropagation()}
          className="mt-1 text-ralph-muted hover:text-ralph-text cursor-grab"
        >
          <GripVertical size={16} />
        </button>

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs text-ralph-muted font-mono">
                  {task.id}
                </span>
                {getStatusBadge()}
              </div>
              <h3 className="font-medium text-sm text-ralph-text">
                {task.title}
              </h3>
            </div>

            {task.status !== 'completed' && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete();
                }}
                className="opacity-0 group-hover:opacity-100 text-ralph-muted hover:text-ralph-danger transition-opacity"
              >
                <Trash2 size={14} />
              </button>
            )}
          </div>

          {task.description && (
            <p className="text-xs text-ralph-muted mt-2 line-clamp-2">
              {task.description}
            </p>
          )}

          {task.acceptanceCriteria.length > 0 && (
            <div className="mt-2 text-xs text-ralph-muted">
              {task.acceptanceCriteria.length} criteria
            </div>
          )}

          {task.notes && (
            <div className="mt-2 text-xs text-ralph-warning bg-ralph-warning/10 px-2 py-1 rounded">
              {task.notes}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
