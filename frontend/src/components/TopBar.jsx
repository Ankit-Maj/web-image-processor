import React from 'react';
import {
  Activity,
  Command,
  Cpu,
  Layers,
  Play,
  Settings,
  Square,
  Terminal,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export function TopBar({
  workspaceName,
  health,
  isProcessing,
  selectedCount,
  onRunBatch,
  onCancelBatch,
  onOpenSettings,
  onOpenCommandPalette,
  onToggleConsole,
  consoleOpen,
}) {
  const healthOk = health?.status === 'ok';
  const dbMode = health?.database?.mode || 'checking';

  return (
    <header className="h-12 border-b border-border bg-panel px-3 flex items-center justify-between gap-3 shrink-0 select-none">
      {/* Left: Brand & Workspace */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded bg-accent/15 border border-accent/40 flex items-center justify-center text-accent">
            <Layers className="w-4 h-4" />
          </div>
          <span className="font-semibold text-sm tracking-tight text-text-primary">
            ImageForge
          </span>
          <span className="hidden sm:inline-block text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-elevated text-text-secondary border border-border">
            v1.0
          </span>
        </div>

        <div className="h-4 w-px bg-border hidden md:block" />

        <div className="hidden md:flex items-center gap-1.5 text-xs text-text-secondary font-mono truncate">
          <span className="text-text-muted">ws:</span>
          <span className="text-text-primary">{workspaceName}</span>
        </div>
      </div>

      {/* Center: Status & Health */}
      <div className="flex items-center gap-2 sm:gap-4">
        <div
          className={cn(
            'flex items-center gap-1.5 px-2 py-1 rounded border text-[11px] font-mono',
            isProcessing
              ? 'border-accent/50 bg-accent/10 text-accent'
              : 'border-border bg-canvas text-text-secondary'
          )}
        >
          <span
            className={cn(
              'w-1.5 h-1.5 rounded-full',
              isProcessing ? 'bg-accent animate-pulse' : 'bg-text-muted'
            )}
          />
          <span>{isProcessing ? 'PROCESSING' : 'IDLE'}</span>
        </div>

        <div
          title={`Backend: ${healthOk ? 'Online' : 'Offline'} | DB: ${dbMode}`}
          className="hidden sm:flex items-center gap-1.5 px-2 py-1 rounded border border-border bg-canvas text-[11px] font-mono text-text-secondary"
        >
          <Activity
            className={cn('w-3.5 h-3.5', healthOk ? 'text-accent' : 'text-warn')}
          />
          <span>{healthOk ? 'SYS OK' : 'SYS DOWN'}</span>
          <span className="text-text-muted">|</span>
          <span className="uppercase">{dbMode}</span>
        </div>
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded border border-border bg-canvas hover:bg-elevated text-xs text-text-secondary transition-colors"
          title="Command Palette (Ctrl+K)"
        >
          <Command className="w-3.5 h-3.5" />
          <span className="font-mono text-[11px]">Ctrl+K</span>
        </button>

        <button
          type="button"
          onClick={onToggleConsole}
          className={cn(
            'flex items-center gap-1.5 px-2.5 py-1 rounded border text-xs transition-colors',
            consoleOpen
              ? 'border-accent/50 bg-accent/10 text-accent'
              : 'border-border bg-canvas hover:bg-elevated text-text-secondary'
          )}
          title="Toggle Processing Console"
        >
          <Terminal className="w-3.5 h-3.5" />
          <span className="hidden md:inline">Console</span>
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          className="p-1.5 rounded border border-border bg-canvas hover:bg-elevated text-text-secondary hover:text-text-primary transition-colors"
          title="Workstation Settings"
        >
          <Settings className="w-4 h-4" />
        </button>

        {isProcessing ? (
          <button
            type="button"
            onClick={onCancelBatch}
            className="flex items-center gap-1.5 px-3 py-1 rounded bg-warn text-canvas font-medium text-xs hover:opacity-90 transition-opacity"
          >
            <Square className="w-3.5 h-3.5 fill-current" />
            <span>Cancel</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onRunBatch}
            disabled={selectedCount === 0}
            className="flex items-center gap-1.5 px-3 py-1 rounded bg-accent text-canvas font-semibold text-xs hover:brightness-105 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Process ({selectedCount})</span>
          </button>
        )}
      </div>
    </header>
  );
}
