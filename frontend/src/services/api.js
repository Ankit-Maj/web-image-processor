const API_BASE = import.meta.env.VITE_API_URL || '/api';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, options);
  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : null;
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  getHealth: () => request('/health'),

  listImages: () => request('/images'),

  uploadImages: async (files) => {
    const formData = new FormData();
    for (const file of files) {
      formData.append('images', file);
    }
    return request('/upload', {
      method: 'POST',
      body: formData,
    });
  },

  deleteImage: (imageId) =>
    request(`/images/${encodeURIComponent(imageId)}`, { method: 'DELETE' }),

  getImageUrl: (imageId, variant = 'original') =>
    `${API_BASE}/images/${encodeURIComponent(imageId)}/file?variant=${variant}`,

  previewImage: ({ imageId, pipeline, outputConfig }) =>
    request('/preview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageId, pipeline, outputConfig }),
    }),

  createJob: ({ imageIds, pipeline, outputConfig, workerCount }) =>
    request('/jobs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageIds, pipeline, outputConfig, workerCount }),
    }),

  listJobs: () => request('/jobs'),

  getJobProgress: (jobId) => request(`/jobs/${encodeURIComponent(jobId)}/progress`),

  cancelJob: (jobId) =>
    request(`/jobs/${encodeURIComponent(jobId)}/cancel`, { method: 'POST' }),

  getDownloadFileUrl: (jobId, imageId) =>
    `${API_BASE}/jobs/${encodeURIComponent(jobId)}/download?imageId=${encodeURIComponent(imageId)}`,

  getDownloadAllUrl: (jobId) =>
    `${API_BASE}/jobs/${encodeURIComponent(jobId)}/download-all`,
};
