import React, { useEffect } from 'react';
import { Command } from 'cmdk';
import { Play, Plus, RotateCcw, Settings, Terminal } from 'lucide-react';
import { TRANSFORM_CATALOG } from '@/features/pipeline/transformCatalog';

export function CommandPalette({
  open,
  onOpenChange,
  onRunBatch,
  onResetPipeline,
  onToggleConsole,
  onOpenSettings,
  onAddTransform,
}) {
  useEffect(() => {
    const down = (e) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    document.addEventListener('keydown', down);
    return () => document.removeEventListener('keydown', down);
  }, [open, onOpenChange]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 flex items-start justify-center pt-[14vh] px-4"
      onClick={() => onOpenChange(false)}
    >
      <div
        className="w-full max-w-lg rounded border border-border bg-panel shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <Command className="bg-panel text-text-primary">
          <Command.Input
            autoFocus
            placeholder="Type a command or transformation..."
            className="w-full px-3.5 py-3 bg-canvas border-b border-border text-sm text-text-primary placeholder:text-text-muted focus:outline-none font-mono"
          />
          <Command.List className="max-h-72 overflow-y-auto p-1.5 space-y-1">
            <Command.Empty className="py-6 text-center text-xs font-mono text-text-muted">
              No matching command.
            </Command.Empty>

            <Command.Group heading="Workstation Actions" className="text-[10px] font-mono uppercase text-text-muted px-2 py-1">
              <Command.Item
                onSelect={() => {
                  onRunBatch();
                  onOpenChange(false);
                }}
                className="flex items-center gap-2 px-2.5 py-2 rounded text-xs text-text-primary aria-selected:bg-elevated aria-selected:text-accent cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 text-accent" />
                <span>Process Selected Batch</span>
              </Command.Item>
              <Command.Item
                onSelect={() => {
                  onToggleConsole();
                  onOpenChange(false);
                }}
                className="flex items-center gap-2 px-2.5 py-2 rounded text-xs text-text-primary aria-selected:bg-elevated aria-selected:text-accent cursor-pointer"
              >
                <Terminal className="w-3.5 h-3.5" />
                <span>Toggle Processing Console</span>
              </Command.Item>
              <Command.Item
                onSelect={() => {
                  onResetPipeline();
                  onOpenChange(false);
                }}
                className="flex items-center gap-2 px-2.5 py-2 rounded text-xs text-text-primary aria-selected:bg-elevated aria-selected:text-warn cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Pipeline</span>
              </Command.Item>
              <Command.Item
                onSelect={() => {
                  onOpenSettings();
                  onOpenChange(false);
                }}
                className="flex items-center gap-2 px-2.5 py-2 rounded text-xs text-text-primary aria-selected:bg-elevated aria-selected:text-accent cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Open Workstation Settings</span>
              </Command.Item>
            </Command.Group>

            <Command.Group heading="Add Transformation" className="text-[10px] font-mono uppercase text-text-muted px-2 py-1">
              {TRANSFORM_CATALOG.map((item) => (
                <Command.Item
                  key={item.type}
                  value={`${item.label} ${item.category} ${item.description}`}
                  onSelect={() => {
                    onAddTransform(item);
                    onOpenChange(false);
                  }}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded text-xs text-text-primary aria-selected:bg-elevated aria-selected:text-accent cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <Plus className="w-3 h-3 text-text-muted" />
                    <span>{item.label}</span>
                  </div>
                  <span className="text-[10px] font-mono text-text-muted uppercase">
                    {item.category}
                  </span>
                </Command.Item>
              ))}
            </Command.Group>
          </Command.List>
        </Command>
      </div>
    </div>
  );
}
