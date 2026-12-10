import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Toaster, toast } from 'sonner';
import { PanelLeft } from 'lucide-react';
import { api } from '@/services/api';
import { TopBar } from '@/components/TopBar';
import { SourceBrowser } from '@/components/SourceBrowser';
import { PreviewWorkspace } from '@/components/PreviewWorkspace';
import { TransformationInspector } from '@/components/TransformationInspector';
import { ProcessingConsole } from '@/components/ProcessingConsole';
import { CommandPalette } from '@/components/CommandPalette';
import { SettingsModal } from '@/components/SettingsModal';

export default function App() {
  const [workspaceName, setWorkspaceName] = useState('default-batch');
  const [workerCount, setWorkerCount] = useState(3);
  const [health, setHealth] = useState(null);

  const [images, setImages] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [activeImageId, setActiveImageId] = useState(null);
  const [uploading, setUploading] = useState(false);

  const [pipeline, setPipeline] = useState([]);
  const [outputConfig, setOutputConfig] = useState({
    format: 'webp',
    quality: 85,
    prefix: '',
    suffix: '_proc',
    conflictMode: 'overwrite',
    preserveMetadata: false,
    watermarkImageId: null,
  });

  const [previewData, setPreviewData] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState(null);

  const [activeJob, setActiveJob] = useState(null);
  const [consoleOpen, setConsoleOpen] = useState(true);
  const [commandOpen, setCommandOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const previewTimerRef = useRef(null);

  // Poll system health
  const fetchHealth = useCallback(async () => {
    try {
      const data = await api.getHealth();
      setHealth(data);
    } catch {
      setHealth({ status: 'down', database: { mode: 'offline' } });
    }
  }, []);

  const loadImages = useCallback(async () => {
    try {
      const { images: list } = await api.listImages();
      setImages(list || []);
      if (list?.length > 0) {
        setActiveImageId((prev) => prev || list[0].imageId);
      }
    } catch {
      // Initial load silent if backend starting
    }
  }, []);

  useEffect(() => {
    fetchHealth();
    loadImages();
    const id = setInterval(fetchHealth, 15000);
    return () => clearInterval(id);
  }, [fetchHealth, loadImages]);

  // Debounced live preview whenever activeImageId, pipeline, or outputConfig changes
  const runPreview = useCallback(async () => {
    if (!activeImageId) {
      setPreviewData(null);
      return;
    }
    setPreviewLoading(true);
    setPreviewError(null);
    try {
      const data = await api.previewImage({
        imageId: activeImageId,
        pipeline,
        outputConfig,
      });
      setPreviewData(data);
    } catch (err) {
      setPreviewError(err.message);
    } finally {
      setPreviewLoading(false);
    }
  }, [activeImageId, pipeline, outputConfig]);

  useEffect(() => {
    clearTimeout(previewTimerRef.current);
    previewTimerRef.current = setTimeout(runPreview, 250);
    return () => clearTimeout(previewTimerRef.current);
  }, [runPreview]);

  // Poll active job progress
  useEffect(() => {
    if (!activeJob) return;
    if (activeJob.status !== 'PENDING' && activeJob.status !== 'PROCESSING') return;

    const timer = setInterval(async () => {
      try {
        const progress = await api.getJobProgress(activeJob.jobId);
        setActiveJob(progress);
        if (progress.status === 'COMPLETED') {
          toast.success(
            `Batch complete: ${progress.succeededFiles}/${progress.totalFiles} processed`
          );
          clearInterval(timer);
        } else if (progress.status === 'FAILED') {
          toast.error(`Batch failed (${progress.failedFiles} errors)`);
          clearInterval(timer);
        } else if (progress.status === 'CANCELLED') {
          toast.warning('Batch processing cancelled');
          clearInterval(timer);
        }
      } catch {
        clearInterval(timer);
      }
    }, 500);

    return () => clearInterval(timer);
  }, [activeJob?.jobId, activeJob?.status]);

  // Upload handler
  const handleUpload = async (files) => {
    setUploading(true);
    try {
      const { uploaded, errors } = await api.uploadImages(files);
      if (uploaded?.length) {
        setImages((prev) => [...uploaded, ...prev]);
        setSelectedIds((prev) => [
          ...new Set([...prev, ...uploaded.map((u) => u.imageId)]),
        ]);
        setActiveImageId(uploaded[0].imageId);
        toast.success(`Uploaded ${uploaded.length} image(s)`);
      }
      if (errors?.length) {
        errors.forEach((e) => toast.error(`${e.filename}: ${e.error}`));
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteImage = async (imageId) => {
    try {
      await api.deleteImage(imageId);
      setImages((prev) => prev.filter((img) => img.imageId !== imageId));
      setSelectedIds((prev) => prev.filter((id) => id !== imageId));
      if (activeImageId === imageId) {
        setActiveImageId(null);
      }
      toast.info('Image removed');
    } catch (err) {
      toast.error(err.message);
    }
  };

  // Pipeline handlers
  const handleAddStep = (catalogItem) => {
    const newStep = {
      id: `step_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type: catalogItem.type,
      enabled: true,
      params: { ...catalogItem.defaultParams },
    };
    setPipeline((prev) => [...prev, newStep]);
    toast.success(`Added ${catalogItem.label}`);
  };

  const handleUpdateStep = (stepId, paramPatch) => {
    setPipeline((prev) =>
      prev.map((s) =>
        s.id === stepId ? { ...s, params: { ...s.params, ...paramPatch } } : s
      )
    );
  };

  const handleToggleStep = (stepId) => {
    setPipeline((prev) =>
      prev.map((s) => (s.id === stepId ? { ...s, enabled: !s.enabled } : s))
    );
  };

  const handleMoveStep = (index, direction) => {
    setPipeline((prev) => {
      const next = [...prev];
      const target = index + direction;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const handleRemoveStep = (stepId) => {
    setPipeline((prev) => prev.filter((s) => s.id !== stepId));
  };

  const handleResetPipeline = () => {
    setPipeline([]);
    toast.info('Pipeline cleared');
  };

  // Job execution
  const handleRunBatch = async () => {
    if (selectedIds.length === 0) {
      toast.error('Select at least one image to process.');
      return;
    }
    try {
      setConsoleOpen(true);
      const { job } = await api.createJob({
        imageIds: selectedIds,
        pipeline,
        outputConfig,
        workerCount,
      });
      setActiveJob(job);
      toast.info(`Job ${job.jobId} started with ${job.workerCount} worker(s)`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleCancelBatch = async () => {
    if (!activeJob) return;
    try {
      await api.cancelJob(activeJob.jobId);
      toast.warning('Cancelling batch...');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const activeImage = images.find((i) => i.imageId === activeImageId) || null;
  const isProcessing =
    activeJob?.status === 'PENDING' || activeJob?.status === 'PROCESSING';

  return (
    <div className="h-screen w-screen flex flex-col bg-canvas text-text-primary overflow-hidden">
      <Toaster theme="dark" position="bottom-right" richColors />

      <TopBar
        workspaceName={workspaceName}
        health={health}
        isProcessing={isProcessing}
        selectedCount={selectedIds.length}
        onRunBatch={handleRunBatch}
        onCancelBatch={handleCancelBatch}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenCommandPalette={() => setCommandOpen(true)}
        onToggleConsole={() => setConsoleOpen((o) => !o)}
        consoleOpen={consoleOpen}
      />

      {/* Mobile Drawer Trigger */}
      <div className="lg:hidden px-3 py-1.5 bg-panel border-b border-border flex items-center justify-between">
        <button
          type="button"
          onClick={() => setMobileDrawerOpen((v) => !v)}
          className="flex items-center gap-1.5 text-xs font-mono text-text-primary"
        >
          <PanelLeft className="w-4 h-4 text-accent" />
          <span>{mobileDrawerOpen ? 'Hide Sources' : `Sources (${images.length})`}</span>
        </button>
      </div>

      {/* Main 3-Pane Workstation */}
      <div className="flex-1 flex flex-col lg:grid lg:grid-cols-[270px_1fr_320px] min-h-0 overflow-hidden">
        {/* LEFT: Source Browser */}
        <aside
          className={`${
            mobileDrawerOpen ? 'block h-64 lg:h-auto' : 'hidden lg:block'
          } min-h-0 overflow-hidden`}
        >
          <SourceBrowser
            images={images}
            selectedIds={selectedIds}
            activeImageId={activeImageId}
            uploading={uploading}
            onUpload={handleUpload}
            onToggleSelect={(id) =>
              setSelectedIds((prev) =>
                prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
              )
            }
            onSelectAll={() => setSelectedIds(images.map((i) => i.imageId))}
            onDeselectAll={() => setSelectedIds([])}
            onSetActive={setActiveImageId}
            onDeleteImage={handleDeleteImage}
          />
        </aside>

        {/* CENTER: Preview Workspace */}
        <main className="flex-1 min-h-0 overflow-hidden">
          <PreviewWorkspace
            activeImage={activeImage}
            previewData={previewData}
            previewLoading={previewLoading}
            previewError={previewError}
            onRefreshPreview={runPreview}
            isProcessing={isProcessing}
          />
        </main>

        {/* RIGHT: Transformation Inspector */}
        <aside className="min-h-0 overflow-hidden">
          <TransformationInspector
            pipeline={pipeline}
            outputConfig={outputConfig}
            images={images}
            onAddStep={handleAddStep}
            onUpdateStep={handleUpdateStep}
            onToggleStep={handleToggleStep}
            onMoveStep={handleMoveStep}
            onRemoveStep={handleRemoveStep}
            onResetPipeline={handleResetPipeline}
            onUpdateOutputConfig={(patch) =>
              setOutputConfig((prev) => ({ ...prev, ...patch }))
            }
          />
        </aside>
      </div>

      {/* BOTTOM: Collapsible Processing Console */}
      <ProcessingConsole
        open={consoleOpen}
        onToggle={() => setConsoleOpen((o) => !o)}
        activeJob={activeJob}
        workerCount={workerCount}
        discoveredCount={images.length}
      />

      <CommandPalette
        open={commandOpen}
        onOpenChange={setCommandOpen}
        onRunBatch={handleRunBatch}
        onResetPipeline={handleResetPipeline}
        onToggleConsole={() => setConsoleOpen((o) => !o)}
        onOpenSettings={() => setSettingsOpen(true)}
        onAddTransform={handleAddStep}
      />

      <SettingsModal
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        workspaceName={workspaceName}
        onWorkspaceNameChange={setWorkspaceName}
        workerCount={workerCount}
        onWorkerCountChange={setWorkerCount}
        health={health}
      />
    </div>
  );
}
