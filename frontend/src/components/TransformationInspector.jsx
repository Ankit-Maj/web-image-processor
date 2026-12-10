import React, { useState } from 'react';
import * as Collapsible from '@radix-ui/react-collapsible';
import * as Switch from '@radix-ui/react-switch';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  TRANSFORM_CATALOG,
  TRANSFORM_CATEGORIES,
  getTransformMeta,
  summarizeStep,
} from '@/features/pipeline/transformCatalog';
import { cn } from '@/lib/utils';

export function TransformationInspector({
  pipeline,
  outputConfig,
  images,
  onAddStep,
  onUpdateStep,
  onToggleStep,
  onMoveStep,
  onRemoveStep,
  onResetPipeline,
  onUpdateOutputConfig,
}) {
  const [openGroups, setOpenGroups] = useState({
    geometry: true,
    color: false,
    filters: false,
    watermark: false,
    output: true,
  });

  const toggleGroup = (id) =>
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));

  return (
    <div className="flex flex-col h-full bg-panel border-l border-border">
      {/* Header */}
      <div className="px-3 py-2.5 border-b border-border flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
          Transformation Inspector
        </span>
        <span className="text-[11px] font-mono text-text-muted">
          {pipeline.filter((s) => s.enabled).length}/{pipeline.length} active
        </span>
      </div>

      {/* Scrollable Inspector Groups */}
      <div className="flex-1 overflow-y-auto divide-y divide-border">
        {TRANSFORM_CATEGORIES.map((cat) => {
          const items = TRANSFORM_CATALOG.filter((t) => t.category === cat.id);
          const isOpen = !!openGroups[cat.id];

          return (
            <Collapsible.Root
              key={cat.id}
              open={isOpen}
              onOpenChange={() => toggleGroup(cat.id)}
            >
              <Collapsible.Trigger className="w-full px-3 py-2 flex items-center justify-between text-xs font-medium text-text-primary hover:bg-elevated transition-colors">
                <span>{cat.label}</span>
                <div className="flex items-center gap-2 text-text-muted">
                  <span className="text-[10px] font-mono">{items.length}</span>
                  {isOpen ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                </div>
              </Collapsible.Trigger>

              <Collapsible.Content className="px-2.5 pb-2.5 pt-1 bg-canvas/50 grid grid-cols-2 gap-1.5">
                {items.map((item) => (
                  <button
                    key={item.type}
                    type="button"
                    onClick={() => onAddStep(item)}
                    title={item.description}
                    className="flex items-center justify-between gap-1 px-2 py-1.5 rounded border border-border bg-panel hover:border-accent/60 hover:text-accent text-left text-[11px] text-text-primary transition-colors"
                  >
                    <span className="truncate">{item.label}</span>
                    <Plus className="w-3 h-3 shrink-0 text-text-muted" />
                  </button>
                ))}
              </Collapsible.Content>
            </Collapsible.Root>
          );
        })}

        {/* Output Configuration */}
        <Collapsible.Root
          open={openGroups.output}
          onOpenChange={() => toggleGroup('output')}
        >
          <Collapsible.Trigger className="w-full px-3 py-2 flex items-center justify-between text-xs font-medium text-text-primary hover:bg-elevated transition-colors">
            <span>Output Configuration</span>
            {openGroups.output ? (
              <ChevronDown className="w-3.5 h-3.5 text-text-muted" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-text-muted" />
            )}
          </Collapsible.Trigger>

          <Collapsible.Content className="px-3 pb-3 pt-1.5 bg-canvas/50 space-y-2.5 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-mono uppercase text-text-secondary mb-1">
                  Format
                </label>
                <select
                  value={outputConfig.format}
                  onChange={(e) => onUpdateOutputConfig({ format: e.target.value })}
                  className="w-full bg-panel border border-border rounded px-2 py-1 text-xs font-mono text-text-primary focus:outline-none focus:border-accent"
                >
                  <option value="webp">WebP</option>
                  <option value="jpeg">JPEG</option>
                  <option value="png">PNG</option>
                  <option value="tiff">TIFF</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-text-secondary mb-1">
                  Quality ({outputConfig.quality}%)
                </label>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={outputConfig.quality}
                  onChange={(e) =>
                    onUpdateOutputConfig({ quality: Number(e.target.value) })
                  }
                  className="w-full accent-[#C5F467] mt-1.5"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-mono uppercase text-text-secondary mb-1">
                  Prefix
                </label>
                <input
                  type="text"
                  value={outputConfig.prefix}
                  onChange={(e) => onUpdateOutputConfig({ prefix: e.target.value })}
                  placeholder="opt_"
                  className="w-full bg-panel border border-border rounded px-2 py-1 text-xs font-mono text-text-primary focus:outline-none focus:border-accent"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-text-secondary mb-1">
                  Suffix
                </label>
                <input
                  type="text"
                  value={outputConfig.suffix}
                  onChange={(e) => onUpdateOutputConfig({ suffix: e.target.value })}
                  placeholder="_proc"
                  className="w-full bg-panel border border-border rounded px-2 py-1 text-xs font-mono text-text-primary focus:outline-none focus:border-accent"
                />
              </div>
            </div>

            {images.length > 0 && (
              <div>
                <label className="block text-[10px] font-mono uppercase text-text-secondary mb-1">
                  Watermark Image (Optional)
                </label>
                <select
                  value={outputConfig.watermarkImageId || ''}
                  onChange={(e) =>
                    onUpdateOutputConfig({ watermarkImageId: e.target.value || null })
                  }
                  className="w-full bg-panel border border-border rounded px-2 py-1 text-xs font-mono text-text-primary focus:outline-none focus:border-accent"
                >
                  <option value="">None</option>
                  {images.map((img) => (
                    <option key={img.imageId} value={img.imageId}>
                      {img.originalName}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] text-text-secondary">Preserve EXIF/Metadata</span>
              <Switch.Root
                checked={!!outputConfig.preserveMetadata}
                onCheckedChange={(checked) =>
                  onUpdateOutputConfig({ preserveMetadata: checked })
                }
                className="w-8 h-4 rounded-full bg-border data-[state=checked]:bg-accent relative transition-colors"
              >
                <Switch.Thumb className="block w-3 h-3 rounded-full bg-canvas translate-x-0.5 data-[state=checked]:translate-x-[18px] transition-transform" />
              </Switch.Root>
            </div>
          </Collapsible.Content>
        </Collapsible.Root>
      </div>

      {/* Bottom: Compact Processing Pipeline Timeline */}
      <div className="border-t border-border bg-canvas flex flex-col max-h-[44%]">
        <div className="px-3 py-2 border-b border-border flex items-center justify-between bg-panel">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
            Pipeline Timeline
          </span>
          {pipeline.length > 0 && (
            <button
              type="button"
              onClick={onResetPipeline}
              className="flex items-center gap-1 text-[11px] font-mono text-text-secondary hover:text-warn transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-2">
          {pipeline.length === 0 ? (
            <div className="py-6 text-center text-[11px] text-text-muted font-mono">
              Pipeline empty. Click any transform above to append.
            </div>
          ) : (
            pipeline.map((step, index) => {
              const meta = getTransformMeta(step.type);
              return (
                <div
                  key={step.id}
                  className={cn(
                    'rounded border p-2 text-xs transition-colors',
                    step.enabled
                      ? 'bg-panel border-border'
                      : 'bg-canvas border-border/50 opacity-55'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[10px] font-mono text-accent w-4 shrink-0">
                        {index + 1}.
                      </span>
                      <span className="font-medium text-text-primary truncate">
                        {meta?.label || step.type}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onMoveStep(index, -1)}
                        disabled={index === 0}
                        className="p-0.5 text-text-muted hover:text-text-primary disabled:opacity-25"
                        title="Move Up"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onMoveStep(index, 1)}
                        disabled={index === pipeline.length - 1}
                        className="p-0.5 text-text-muted hover:text-text-primary disabled:opacity-25"
                        title="Move Down"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                      <Switch.Root
                        checked={step.enabled}
                        onCheckedChange={() => onToggleStep(step.id)}
                        className="w-7 h-3.5 rounded-full bg-border data-[state=checked]:bg-accent relative transition-colors mx-1"
                      >
                        <Switch.Thumb className="block w-2.5 h-2.5 rounded-full bg-canvas translate-x-0.5 data-[state=checked]:translate-x-[15px] transition-transform" />
                      </Switch.Root>
                      <button
                        type="button"
                        onClick={() => onRemoveStep(step.id)}
                        className="p-0.5 text-text-muted hover:text-warn"
                        title="Remove step"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  {/* Step Parameters */}
                  {meta?.fields?.length > 0 && step.enabled && (
                    <div className="mt-2 pt-2 border-t border-border/60 grid grid-cols-2 gap-2">
                      {meta.fields.map((field) => {
                        const val = step.params?.[field.key] ?? '';
                        return (
                          <div
                            key={field.key}
                            className={field.type === 'text' ? 'col-span-2' : ''}
                          >
                            <label className="block text-[10px] font-mono text-text-secondary mb-0.5">
                              {field.label}:{' '}
                              {field.type === 'slider' && (
                                <span className="text-accent">{val}</span>
                              )}
                            </label>
                            {field.type === 'slider' && (
                              <input
                                type="range"
                                min={field.min}
                                max={field.max}
                                step={field.step || 1}
                                value={val}
                                onChange={(e) =>
                                  onUpdateStep(step.id, {
                                    [field.key]: parseFloat(e.target.value),
                                  })
                                }
                                className="w-full accent-[#C5F467]"
                              />
                            )}
                            {field.type === 'number' && (
                              <input
                                type="number"
                                min={field.min}
                                max={field.max}
                                value={val}
                                onChange={(e) =>
                                  onUpdateStep(step.id, {
                                    [field.key]: parseInt(e.target.value || '0', 10),
                                  })
                                }
                                className="w-full bg-canvas border border-border rounded px-1.5 py-0.5 text-[11px] font-mono text-text-primary"
                              />
                            )}
                            {field.type === 'text' && (
                              <input
                                type="text"
                                value={val}
                                onChange={(e) =>
                                  onUpdateStep(step.id, { [field.key]: e.target.value })
                                }
                                className="w-full bg-canvas border border-border rounded px-1.5 py-0.5 text-[11px] font-mono text-text-primary"
                              />
                            )}
                            {field.type === 'color' && (
                              <input
                                type="color"
                                value={val}
                                onChange={(e) =>
                                  onUpdateStep(step.id, { [field.key]: e.target.value })
                                }
                                className="w-full h-6 bg-canvas border border-border rounded cursor-pointer"
                              />
                            )}
                            {field.type === 'select' && (
                              <select
                                value={val}
                                onChange={(e) =>
                                  onUpdateStep(step.id, { [field.key]: e.target.value })
                                }
                                className="w-full bg-canvas border border-border rounded px-1.5 py-0.5 text-[11px] font-mono text-text-primary"
                              >
                                {field.options.map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Pipeline Summary Strip */}
        {pipeline.length > 0 && (
          <div className="px-3 py-1.5 border-t border-border bg-panel text-[10px] font-mono text-text-secondary truncate">
            {pipeline
              .filter((s) => s.enabled)
              .map(summarizeStep)
              .join(' → ') || 'No active steps'}
            {' → '}
            <span className="text-accent uppercase">{outputConfig.format}</span>
          </div>
        )}
      </div>
    </div>
  );
}
