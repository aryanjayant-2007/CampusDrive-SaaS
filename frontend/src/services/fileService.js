import { api } from './api';

export const fileService = {
  async list(params = {}) {
    const { data } = await api.get('/files', { params });
    return data.data;
  },
  async getById(id) {
    const { data } = await api.get(`/files/${id}`);
    return data.data.file;
  },
  async upload(files, { folderId = null, description = '', onProgress = null } = {}) {
    const formData = new FormData();
    for (const file of files) {
      formData.append('files', file);
    }
    if (folderId) formData.append('folder_id', folderId);
    if (description) formData.append('description', description);

    const { data } = await api.post('/files', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: onProgress
        ? (evt) => {
            if (evt.total) onProgress(Math.round((evt.loaded * 100) / evt.total));
          }
        : undefined,
    });
    return data.data;
  },
  async update(id, payload) {
    const { data } = await api.patch(`/files/${id}`, payload);
    return data.data.file;
  },
  async remove(id, { permanent = false } = {}) {
    const { data } = await api.delete(`/files/${id}`, {
      params: permanent ? { permanent: 'true' } : undefined,
    });
    return data.data;
  },
  async getSignedUrl(id, mode = 'download') {
    const { data } = await api.post(`/files/${id}/download`, { mode });
    return data.data;
  },
};
