import React, { useRef, useState } from 'react';
import {
  CheckSquare,
  FileImage,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import { api } from '@/services/api';
import { cn, formatBytes } from '@/lib/utils';

export function SourceBrowser({
  images,
  selectedIds,
  activeImageId,
  uploading,
  onUpload,
  onToggleSelect,
  onSelectAll,
  onDeselectAll,
  onSetActive,
  onDeleteImage,
}) {
  const inputRef = useRef(null);
  const [dragOver, setDragOver] = useState(false);

  const handleFiles = (fileList) => {
    const arr = Array.from(fileList || []);
    if (arr.length > 0) {
      onUpload(arr);
    }
  };

  const allSelected = images.length > 0 && selectedIds.length === images.length;

  return (
    <div className="flex flex-col h-full bg-panel border-r border-border">
      {/* Header */}
      <div className="px-3 py-2.5 border-b border-border flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
            Source Browser
          </span>
          <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-canvas border border-border text-text-secondary">
            {images.length}
          </span>
        </div>

        {images.length > 0 && (
          <button
            type="button"
            onClick={allSelected ? onDeselectAll : onSelectAll}
            className="text-[11px] font-mono text-text-secondary hover:text-accent transition-colors"
          >
            {allSelected ? 'None' : 'All'}
          </button>
        )}
      </div>

      {/* Dropzone */}
      <div className="p-2.5 border-b border-border">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            handleFiles(e.dataTransfer.files);
          }}
          onClick={() => inputRef.current?.click()}
          className={cn(
            'cursor-pointer rounded border border-dashed p-3 text-center transition-colors',
            dragOver
              ? 'border-accent bg-accent/10 text-accent'
              : 'border-border bg-canvas hover:border-text-muted text-text-secondary'
          )}
        >
          <input
            ref={inputRef}
            type="file"
            multiple
            accept=".jpg,.jpeg,.png,.webp,.tiff,.tif,.gif,.bmp,image/*"
            className="hidden"
            onChange={(e) => {
              handleFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <Upload className="w-4 h-4 mx-auto mb-1.5 text-accent" />
          <p className="text-xs font-medium text-text-primary">
            {uploading ? 'Uploading...' : 'Drop images or click to browse'}
          </p>
          <p className="text-[10px] font-mono text-text-muted mt-0.5">
            JPG, PNG, WebP, TIFF, GIF, BMP
          </p>
        </div>
      </div>

      {/* Image List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
        {images.length === 0 ? (
          <div className="h-40 flex flex-col items-center justify-center text-center px-4 text-text-muted">
            <FileImage className="w-6 h-6 mb-2 opacity-50" />
            <p className="text-xs">No source images loaded.</p>
            <p className="text-[11px] mt-0.5">Upload a batch to begin.</p>
          </div>
        ) : (
          images.map((img) => {
            const isSelected = selectedIds.includes(img.imageId);
            const isActive = activeImageId === img.imageId;

            return (
              <div
                key={img.imageId}
                onClick={() => onSetActive(img.imageId)}
                className={cn(
                  'group flex items-center gap-2.5 p-2 rounded border cursor-pointer transition-colors',
                  isActive
                    ? 'bg-elevated border-accent/60'
                    : 'bg-canvas border-border hover:border-text-muted'
                )}
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleSelect(img.imageId);
                  }}
                  className="text-text-secondary hover:text-accent shrink-0"
                  title="Select for batch"
                >
                  {isSelected ? (
                    <CheckSquare className="w-4 h-4 text-accent" />
                  ) : (
                    <Square className="w-4 h-4" />
                  )}
                </button>

                <img
                  src={api.getImageUrl(img.imageId, 'thumb')}
                  alt={img.originalName}
                  className="w-10 h-10 rounded object-cover bg-panel border border-border shrink-0"
                  loading="lazy"
                />

                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-text-primary truncate">
                    {img.originalName}
                  </p>
                  <div className="flex items-center gap-1.5 text-[10px] font-mono text-text-secondary mt-0.5">
                    <span>
                      {img.width}×{img.height}
                    </span>
                    <span className="text-text-muted">•</span>
                    <span>{formatBytes(img.size)}</span>
                    <span className="text-text-muted">•</span>
                    <span className="uppercase">{img.format}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteImage(img.imageId);
                  }}
                  className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-panel text-text-muted hover:text-warn transition-all shrink-0"
                  title="Remove image"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
