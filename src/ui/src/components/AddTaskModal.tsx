import { useState } from 'react';
import { X } from 'lucide-react';

interface AddTaskModalProps {
  onAdd: (task: { title: string; description?: string; acceptanceCriteria?: string[] }) => void;
  onClose: () => void;
}

export function AddTaskModal({ onAdd, onClose }: AddTaskModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [criteria, setCriteria] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim()) return;

    setIsSubmitting(true);

    const acceptanceCriteria = criteria
      .split('\n')
      .map((c) => c.trim())
      .filter((c) => c.length > 0);

    await onAdd({
      title: title.trim(),
      description: description.trim() || undefined,
      acceptanceCriteria: acceptanceCriteria.length > 0 ? acceptanceCriteria : undefined,
    });

    setIsSubmitting(false);
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-ralph-card border border-ralph-border rounded-lg w-full max-w-lg mx-4">
        <div className="flex items-center justify-between px-4 py-3 border-b border-ralph-border">
          <h2 className="font-semibold">Add New Task</h2>
          <button
            onClick={onClose}
            className="text-ralph-muted hover:text-ralph-text"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Title *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="What needs to be done?"
              className="w-full px-3 py-2 bg-ralph-bg border border-ralph-border rounded focus:outline-none focus:ring-2 focus:ring-ralph-accent"
              autoFocus
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional details about the task..."
              rows={3}
              className="w-full px-3 py-2 bg-ralph-bg border border-ralph-border rounded focus:outline-none focus:ring-2 focus:ring-ralph-accent resize-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">
              Acceptance Criteria
              <span className="text-ralph-muted font-normal ml-1">(one per line)</span>
            </label>
            <textarea
              value={criteria}
              onChange={(e) => setCriteria(e.target.value)}
              placeholder="Tests pass&#10;No TypeScript errors&#10;Documentation updated"
              rows={4}
              className="w-full px-3 py-2 bg-ralph-bg border border-ralph-border rounded focus:outline-none focus:ring-2 focus:ring-ralph-accent resize-none font-mono text-sm"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-ralph-muted hover:text-ralph-text transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!title.trim() || isSubmitting}
              className="px-4 py-2 bg-ralph-accent hover:bg-ralph-accent/80 text-white rounded transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? 'Adding...' : 'Add Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
