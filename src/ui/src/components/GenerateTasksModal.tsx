import { useState } from 'react';
import { X, Sparkles, Check, Loader2, ChevronDown, ChevronUp } from 'lucide-react';
import { api } from '../api';
import type { GeneratedTask } from '../types';

interface GenerateTasksModalProps {
  onClose: () => void;
  onTasksAdded: () => void;
}

interface SelectedTask extends GeneratedTask {
  selected: boolean;
  expanded: boolean;
}

export function GenerateTasksModal({ onClose, onTasksAdded }: GenerateTasksModalProps) {
  const [description, setDescription] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generatedTasks, setGeneratedTasks] = useState<SelectedTask[]>([]);

  const handleGenerate = async () => {
    if (!description.trim()) {
      setError('Please enter a feature description');
      return;
    }

    setIsGenerating(true);
    setError(null);
    setGeneratedTasks([]);

    try {
      const tasks = await api.generateTasks(description);
      setGeneratedTasks(
        tasks.map((task) => ({
          ...task,
          selected: true,
          expanded: false,
        }))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate tasks');
    } finally {
      setIsGenerating(false);
    }
  };

  const toggleTaskSelection = (index: number) => {
    setGeneratedTasks((prev) =>
      prev.map((task, i) =>
        i === index ? { ...task, selected: !task.selected } : task
      )
    );
  };

  const toggleTaskExpanded = (index: number) => {
    setGeneratedTasks((prev) =>
      prev.map((task, i) =>
        i === index ? { ...task, expanded: !task.expanded } : task
      )
    );
  };

  const updateTaskField = (
    index: number,
    field: 'title' | 'description',
    value: string
  ) => {
    setGeneratedTasks((prev) =>
      prev.map((task, i) =>
        i === index ? { ...task, [field]: value } : task
      )
    );
  };

  const updateAcceptanceCriteria = (
    taskIndex: number,
    criteriaIndex: number,
    value: string
  ) => {
    setGeneratedTasks((prev) =>
      prev.map((task, i) =>
        i === taskIndex
          ? {
              ...task,
              acceptanceCriteria: task.acceptanceCriteria.map((c, ci) =>
                ci === criteriaIndex ? value : c
              ),
            }
          : task
      )
    );
  };

  const handleAddSelected = async () => {
    const selectedTasks = generatedTasks.filter((t) => t.selected);
    if (selectedTasks.length === 0) {
      setError('Please select at least one task');
      return;
    }

    setIsAdding(true);
    setError(null);

    try {
      for (const task of selectedTasks) {
        await api.createTask({
          title: task.title,
          description: task.description,
          acceptanceCriteria: task.acceptanceCriteria,
        });
      }
      onTasksAdded();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add tasks');
    } finally {
      setIsAdding(false);
    }
  };

  const selectedCount = generatedTasks.filter((t) => t.selected).length;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-ralph-card border border-ralph-border rounded-lg w-full max-w-3xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-ralph-border">
          <h2 className="font-semibold text-lg flex items-center gap-2">
            <Sparkles size={20} className="text-ralph-accent" />
            Generate Tasks with AI
          </h2>
          <button
            onClick={onClose}
            className="text-ralph-muted hover:text-ralph-text"
          >
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 min-h-0">
          {/* Description Input */}
          <div>
            <label className="block text-sm font-medium text-ralph-muted mb-2">
              Describe what you want to build
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g., Add user authentication with JWT tokens, login/logout functionality, and protected routes..."
              className="w-full h-32 px-3 py-2 bg-ralph-bg border border-ralph-border rounded-lg text-ralph-text placeholder-ralph-muted/50 focus:outline-none focus:ring-2 focus:ring-ralph-accent resize-none"
              disabled={isGenerating}
            />
          </div>

          {/* Generate Button */}
          {generatedTasks.length === 0 && (
            <button
              onClick={handleGenerate}
              disabled={isGenerating || !description.trim()}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-ralph-accent text-white rounded-lg hover:bg-ralph-accent/80 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isGenerating ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  Analyzing codebase and generating tasks...
                </>
              ) : (
                <>
                  <Sparkles size={18} />
                  Generate Tasks
                </>
              )}
            </button>
          )}

          {/* Error Message */}
          {error && (
            <div className="bg-ralph-danger/20 border border-ralph-danger/30 text-ralph-danger px-4 py-2 rounded-lg text-sm">
              {error}
            </div>
          )}

          {/* Generated Tasks */}
          {generatedTasks.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium text-ralph-muted">
                  Generated Tasks ({selectedCount} selected)
                </h3>
                <button
                  onClick={handleGenerate}
                  disabled={isGenerating}
                  className="text-xs text-ralph-accent hover:underline"
                >
                  Regenerate
                </button>
              </div>

              {generatedTasks.map((task, index) => (
                <div
                  key={index}
                  className={`border rounded-lg transition-colors ${
                    task.selected
                      ? 'border-ralph-accent/50 bg-ralph-accent/5'
                      : 'border-ralph-border bg-ralph-bg'
                  }`}
                >
                  {/* Task Header */}
                  <div className="flex items-start gap-3 p-3">
                    <button
                      onClick={() => toggleTaskSelection(index)}
                      className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center shrink-0 ${
                        task.selected
                          ? 'bg-ralph-accent border-ralph-accent text-white'
                          : 'border-ralph-border'
                      }`}
                    >
                      {task.selected && <Check size={14} />}
                    </button>

                    <div className="flex-1 min-w-0">
                      <input
                        value={task.title}
                        onChange={(e) =>
                          updateTaskField(index, 'title', e.target.value)
                        }
                        className="w-full font-medium bg-transparent border-none focus:outline-none focus:ring-0"
                      />
                    </div>

                    <button
                      onClick={() => toggleTaskExpanded(index)}
                      className="text-ralph-muted hover:text-ralph-text shrink-0"
                    >
                      {task.expanded ? (
                        <ChevronUp size={18} />
                      ) : (
                        <ChevronDown size={18} />
                      )}
                    </button>
                  </div>

                  {/* Task Details (expanded) */}
                  {task.expanded && (
                    <div className="px-3 pb-3 space-y-3 border-t border-ralph-border/50 pt-3 ml-8">
                      <div>
                        <label className="block text-xs text-ralph-muted mb-1">
                          Description
                        </label>
                        <textarea
                          value={task.description}
                          onChange={(e) =>
                            updateTaskField(index, 'description', e.target.value)
                          }
                          className="w-full h-20 px-2 py-1 text-sm bg-ralph-bg border border-ralph-border rounded focus:outline-none focus:ring-1 focus:ring-ralph-accent resize-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs text-ralph-muted mb-1">
                          Acceptance Criteria
                        </label>
                        <div className="space-y-1">
                          {task.acceptanceCriteria.map((criterion, ci) => (
                            <input
                              key={ci}
                              value={criterion}
                              onChange={(e) =>
                                updateAcceptanceCriteria(index, ci, e.target.value)
                              }
                              className="w-full px-2 py-1 text-sm bg-ralph-bg border border-ralph-border rounded focus:outline-none focus:ring-1 focus:ring-ralph-accent"
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-4 py-3 border-t border-ralph-border">
          <div>
            {generatedTasks.length > 0 && (
              <span className="text-sm text-ralph-muted">
                {selectedCount} of {generatedTasks.length} tasks selected
              </span>
            )}
          </div>
          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 text-ralph-muted hover:text-ralph-text transition-colors"
            >
              Cancel
            </button>
            {generatedTasks.length > 0 && (
              <button
                onClick={handleAddSelected}
                disabled={isAdding || selectedCount === 0}
                className="flex items-center gap-2 px-4 py-2 bg-ralph-accent text-white rounded hover:bg-ralph-accent/80 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isAdding ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Adding...
                  </>
                ) : (
                  <>
                    <Check size={16} />
                    Add {selectedCount} Task{selectedCount !== 1 ? 's' : ''}
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
