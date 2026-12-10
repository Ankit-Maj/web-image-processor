import React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';

export function SettingsModal({
  open,
  onOpenChange,
  workspaceName,
  onWorkspaceNameChange,
  workerCount,
  onWorkerCountChange,
  health,
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70" />
        <Dialog.Content className="fixed z-50 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md rounded border border-border bg-panel p-4 shadow-2xl">
          <div className="flex items-center justify-between pb-3 border-b border-border">
            <Dialog.Title className="text-sm font-semibold text-text-primary">
              Workstation Settings
            </Dialog.Title>
            <Dialog.Close className="p-1 text-text-muted hover:text-text-primary">
              <X className="w-4 h-4" />
            </Dialog.Close>
          </div>

          <div className="py-4 space-y-4 text-xs">
            <div>
              <label className="block text-[11px] font-mono uppercase text-text-secondary mb-1">
                Workspace Name
              </label>
              <input
                type="text"
                value={workspaceName}
                onChange={(e) => onWorkspaceNameChange(e.target.value)}
                className="w-full bg-canvas border border-border rounded px-2.5 py-1.5 font-mono text-text-primary focus:outline-none focus:border-accent"
              />
            </div>

            <div>
              <label className="block text-[11px] font-mono uppercase text-text-secondary mb-1">
                Concurrent Sharp Workers ({workerCount})
              </label>
              <input
                type="range"
                min={1}
                max={8}
                value={workerCount}
                onChange={(e) => onWorkerCountChange(Number(e.target.value))}
                className="w-full accent-[#C5F467]"
              />
              <p className="text-[11px] text-text-muted mt-1">
                Bounded worker pool prevents memory exhaustion on small EC2 instances.
              </p>
            </div>

            <div className="rounded border border-border bg-canvas p-3 font-mono text-[11px] space-y-1">
              <div className="text-text-secondary">SYSTEM TELEMETRY</div>
              <div className="flex justify-between">
                <span className="text-text-muted">API Status:</span>
                <span className="text-accent">{health?.status || 'unknown'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Database:</span>
                <span className="text-text-primary">{health?.database?.mode || '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Memory RSS:</span>
                <span className="text-text-primary">
                  {health?.system?.memoryRssMb ? `${health.system.memoryRssMb} MB` : '—'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Max Upload:</span>
                <span className="text-text-primary">
                  {health?.limits?.maxFileSizeMb ? `${health.limits.maxFileSizeMb} MB` : '—'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-2 border-t border-border">
            <Dialog.Close className="px-3 py-1.5 rounded bg-accent text-canvas font-semibold text-xs hover:brightness-105">
              Done
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
