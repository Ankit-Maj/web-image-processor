import React, { useState } from 'react';
import {
  Eye,
  Image as ImageIcon,
  Maximize2,
  RefreshCw,
  SplitSquareHorizontal,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { api } from '@/services/api';
import { cn, formatBytes } from '@/lib/utils';

export function PreviewWorkspace({
  activeImage,
  previewData,
  previewLoading,
  previewError,
  onRefreshPreview,
  isProcessing,
}) {
  const [viewMode, setViewMode] = useState('split'); // 'original' | 'processed' | 'split'
  const [splitPct, setSplitPct] = useState(50);
  const [zoom, setZoom] = useState(100); // percentage or 'fit'

  const originalUrl = activeImage ? api.getImageUrl(activeImage.imageId, 'original') : null;
  const processedUrl = previewData?.dataUrl || null;

  return (
    <div className="flex flex-col h-full bg-canvas min-w-0">
      {/* Toolbar */}
      <div className="px-3 py-2 border-b border-border bg-panel flex flex-wrap items-center justify-between gap-2">
        {/* View Mode Switcher */}
        <div className="flex items-center gap-1 bg-canvas p-0.5 rounded border border-border">
          {[
            { id: 'original', label: 'Original' },
            { id: 'split', label: 'Split', icon: SplitSquareHorizontal },
            { id: 'processed', label: 'Processed', icon: Eye },
          ].map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => setViewMode(mode.id)}
              className={cn(
                'flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium transition-colors',
                viewMode === mode.id
                  ? 'bg-elevated text-accent border border-border'
                  : 'text-text-secondary hover:text-text-primary'
              )}
            >
              {mode.icon && <mode.icon className="w-3.5 h-3.5" />}
              <span>{mode.label}</span>
            </button>
          ))}
        </div>

        {/* Zoom Controls */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(25, (typeof z === 'number' ? z : 100) - 25))}
            className="p-1.5 rounded border border-border bg-canvas hover:bg-elevated text-text-secondary"
            title="Zoom Out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="w-12 text-center text-[11px] font-mono text-text-primary">
            {zoom === 'fit' ? 'FIT' : `${zoom}%`}
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(300, (typeof z === 'number' ? z : 100) + 25))}
            className="p-1.5 rounded border border-border bg-canvas hover:bg-elevated text-text-secondary"
            title="Zoom In"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom('fit')}
            className={cn(
              'px-2 py-1 rounded border text-[11px] font-mono transition-colors',
              zoom === 'fit'
                ? 'border-accent/50 bg-accent/10 text-accent'
                : 'border-border bg-canvas text-text-secondary hover:text-text-primary'
            )}
            title="Fit to Canvas"
          >
            <Maximize2 className="w-3 h-3 inline mr-1" />
            Fit
          </button>

          <button
            type="button"
            onClick={onRefreshPreview}
            disabled={!activeImage || previewLoading}
            className="ml-2 flex items-center gap-1 px-2.5 py-1 rounded border border-border bg-canvas hover:bg-elevated text-xs text-text-secondary hover:text-accent disabled:opacity-40 transition-colors"
            title="Re-render backend preview"
          >
            <RefreshCw className={cn('w-3.5 h-3.5', previewLoading && 'animate-spin text-accent')} />
            <span className="hidden sm:inline">Preview</span>
          </button>
        </div>
      </div>

      {/* Canvas Viewport */}
      <div
        className={cn(
          'flex-1 relative overflow-auto checkerboard-bg flex items-center justify-center p-4',
          isProcessing && 'border-2 active-processing-border'
        )}
      >
        {!activeImage ? (
          <div className="text-center text-text-muted max-w-xs">
            <ImageIcon className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="text-sm font-medium text-text-secondary">Preview Workspace</p>
            <p className="text-xs mt-1">
              Upload images in the Source Browser and click one to inspect live Sharp transformations.
            </p>
          </div>
        ) : (
          <div
            className="relative inline-block shadow-2xl border border-border bg-panel"
            style={
              zoom === 'fit'
                ? { maxWidth: '100%', maxHeight: '100%' }
                : { width: `${zoom}%`, maxWidth: 'none' }
            }
          >
            {/* Base image */}
            {viewMode === 'original' && (
              <img
                src={originalUrl}
                alt={activeImage.originalName}
                className="block max-w-full max-h-[62vh] object-contain mx-auto"
              />
            )}

            {viewMode === 'processed' && (
              <img
                src={processedUrl || originalUrl}
                alt="Processed preview"
                className="block max-w-full max-h-[62vh] object-contain mx-auto"
              />
            )}

            {viewMode === 'split' && (
              <div className="relative select-none overflow-hidden">
                <img
                  src={processedUrl || originalUrl}
                  alt="Processed"
                  className="block max-w-full max-h-[62vh] object-contain"
                />
                <div
                  className="absolute inset-0 overflow-hidden"
                  style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
                >
                  <img
                    src={originalUrl}
                    alt="Original"
                    className="block w-full h-full object-contain"
                  />
                </div>
                {/* Split Divider */}
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-accent pointer-events-none"
                  style={{ left: `${splitPct}%` }}
                >
                  <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-accent text-canvas flex items-center justify-center text-[10px] font-bold shadow">
                    ↔
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={splitPct}
                  onChange={(e) => setSplitPct(Number(e.target.value))}
                  aria-label="Before and after comparison slider"
                  className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize"
                />
                <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-canvas/85 border border-border text-[10px] font-mono text-text-primary pointer-events-none">
                  BEFORE
                </span>
                <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-canvas/85 border border-accent/40 text-[10px] font-mono text-accent pointer-events-none">
                  AFTER
                </span>
              </div>
            )}

            {previewLoading && (
              <div className="absolute bottom-2 right-2 px-2 py-1 rounded bg-panel/90 border border-accent/40 text-[11px] font-mono text-accent">
                Rendering...
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Metadata Strip */}
      <div className="px-3 py-1.5 border-t border-border bg-panel flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-text-secondary">
        {activeImage ? (
          <>
            <div className="flex items-center gap-3 truncate">
              <span className="text-text-primary truncate max-w-[200px]">
                {activeImage.originalName}
              </span>
              <span>
                SRC: {activeImage.width}×{activeImage.height} ({formatBytes(activeImage.size)})
              </span>
              {previewData && (
                <span className="text-accent">
                  OUT: {previewData.width}×{previewData.height} ({formatBytes(previewData.size)},{' '}
                  {previewData.durationMs}ms)
                </span>
              )}
            </div>
            {previewError && <span className="text-warn">{previewError}</span>}
          </>
        ) : (
          <span>No image selected</span>
        )}
      </div>
    </div>
  );
}
