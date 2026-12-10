import React from 'react';
import NumberFlow from '@number-flow/react';
import {
  Archive,
  ChevronDown,
  ChevronUp,
  Download,
  Terminal,
} from 'lucide-react';
import { api } from '@/services/api';
import { cn, formatBytes } from '@/lib/utils';

export function ProcessingConsole({
  open,
  onToggle,
  activeJob,
  workerCount,
  discoveredCount,
}) {
  const total = activeJob?.totalFiles ?? discoveredCount;
  const processed = activeJob?.processedFiles ?? 0;
  const succeeded = activeJob?.succeededFiles ?? 0;
  const failed = activeJob?.failedFiles ?? 0;
  const progress = activeJob?.progress ?? 0;
  const durationSec = activeJob?.totalDurationMs
    ? Math.max(0.1, activeJob.totalDurationMs / 1000)
    : 0;
  const speed =
    durationSec > 0 && processed > 0 ? Number((processed / durationSec).toFixed(1)) : 0;

  return (
    <div className="border-t border-border bg-panel shrink-0">
      {/* Console Header / Stats Bar */}
      <div
        onClick={onToggle}
        className="px-3 py-1.5 flex flex-wrap items-center justify-between gap-3 cursor-pointer hover:bg-elevated/60 transition-colors select-none"
      >
        <div className="flex items-center gap-3 text-xs font-mono">
          <div className="flex items-center gap-1.5 text-text-primary font-medium">
            <Terminal className="w-3.5 h-3.5 text-accent" />
            <span>CONSOLE</span>
          </div>

          <div className="flex items-center gap-3 text-[11px] text-text-secondary">
            <span>
              DISCOVERED: <NumberFlow value={discoveredCount} className="text-text-primary" />
            </span>
            <span>
              PROCESSED: <NumberFlow value={processed} className="text-text-primary" />/
              {total}
            </span>
            <span className="text-accent">
              OK: <NumberFlow value={succeeded} />
            </span>
            <span className={failed > 0 ? 'text-warn' : 'text-text-muted'}>
              ERR: <NumberFlow value={failed} />
            </span>
            <span className="hidden md:inline">
              WORKERS: <NumberFlow value={activeJob?.workerCount ?? workerCount} className="text-text-primary" />
            </span>
            <span className="hidden lg:inline">
              SPEED: <NumberFlow value={speed} className="text-text-primary" /> img/s
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {activeJob?.status === 'COMPLETED' && succeeded > 0 && (
            <a
              href={api.getDownloadAllUrl(activeJob.jobId)}
              onClick={(e) => e.stopPropagation()}
              className="flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-accent text-canvas text-[11px] font-semibold hover:brightness-105"
            >
              <Archive className="w-3 h-3" />
              <span>Download ZIP</span>
            </a>
          )}

          <div className="flex items-center gap-2 text-[11px] font-mono">
            <div className="w-24 h-1.5 bg-canvas rounded-full overflow-hidden border border-border">
              <div
                className="h-full bg-accent transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
            <span className="text-accent w-9 text-right">
              <NumberFlow value={progress} />%
            </span>
          </div>

          {open ? (
            <ChevronDown className="w-4 h-4 text-text-muted" />
          ) : (
            <ChevronUp className="w-4 h-4 text-text-muted" />
          )}
        </div>
      </div>

      {/* Collapsible Body: Logs + Output Files */}
      {open && (
        <div className="h-44 border-t border-border bg-canvas grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-border">
          {/* Execution Logs */}
          <div className="p-2.5 overflow-y-auto font-mono text-[11px] space-y-1">
            {!activeJob?.logs?.length ? (
              <div className="text-text-muted">
                [ready] Waiting for batch job execution...
              </div>
            ) : (
              activeJob.logs.map((line, i) => (
                <div
                  key={i}
                  className={cn(
                    'leading-relaxed',
                    line.includes('FAILED') ? 'text-warn' : 'text-text-secondary'
                  )}
                >
                  {line}
                </div>
              ))
            )}
          </div>

          {/* Per-file Output Table */}
          <div className="p-2 overflow-y-auto">
            {!activeJob?.items?.length ? (
              <div className="h-full flex items-center justify-center text-[11px] font-mono text-text-muted">
                No job outputs yet.
              </div>
            ) : (
              <table className="w-full text-left font-mono text-[11px]">
                <thead className="text-text-muted border-b border-border">
                  <tr>
                    <th className="py-1 px-2">File</th>
                    <th className="py-1 px-2">Status</th>
                    <th className="py-1 px-2">Output</th>
                    <th className="py-1 px-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {activeJob.items.map((item) => (
                    <tr key={item.imageId} className="hover:bg-panel/60">
                      <td className="py-1 px-2 text-text-primary truncate max-w-[140px]">
                        {item.filename}
                      </td>
                      <td className="py-1 px-2">
                        <span
                          className={cn(
                            'px-1.5 py-0.5 rounded text-[10px]',
                            item.status === 'COMPLETED' && 'bg-accent/15 text-accent',
                            item.status === 'FAILED' && 'bg-warn/15 text-warn',
                            item.status === 'PROCESSING' && 'bg-elevated text-text-primary',
                            item.status === 'PENDING' && 'text-text-muted'
                          )}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td className="py-1 px-2 text-text-secondary">
                        {item.status === 'COMPLETED'
                          ? `${item.outputWidth}×${item.outputHeight} • ${formatBytes(
                              item.outputSize
                            )} • ${item.durationMs}ms`
                          : item.error || '—'}
                      </td>
                      <td className="py-1 px-2 text-right">
                        {item.status === 'COMPLETED' && (
                          <a
                            href={api.getDownloadFileUrl(activeJob.jobId, item.imageId)}
                            className="inline-flex items-center gap-1 text-accent hover:underline"
                          >
                            <Download className="w-3 h-3" />
                            <span>Get</span>
                          </a>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
