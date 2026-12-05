import { api } from './api';
import type { BrochureDocument, DocumentDetailResponse } from '../types/document';

export const documentService = {
  async list(params?: { search?: string; vehicle_model?: string; status?: string }): Promise<BrochureDocument[]> {
    const { data } = await api.get<BrochureDocument[]>('/documents', { params });
    return data;
  },

  async upload(
    file: File,
    vehicleModel?: string,
    onProgress?: (percent: number) => void
  ): Promise<BrochureDocument> {
    const formData = new FormData();
    formData.append('file', file);
    if (vehicleModel) {
      formData.append('vehicle_model', vehicleModel);
    }

    const { data } = await api.post<BrochureDocument>('/documents/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (evt) => {
        if (evt.total && onProgress) {
          onProgress(Math.round((evt.loaded * 100) / evt.total));
        }
      },
    });
    return data;
  },

  async getDetail(documentId: number): Promise<DocumentDetailResponse> {
    const { data } = await api.get<DocumentDetailResponse>(`/documents/${documentId}`);
    return data;
  },

  async fetchPdfBlobUrl(documentId: number): Promise<string> {
    const { data } = await api.get<Blob>(`/documents/${documentId}/file`, {
      responseType: 'blob',
    });
    return URL.createObjectURL(data);
  },

  async loadSamples(): Promise<{ loaded_count: number; documents: BrochureDocument[] }> {
    const { data } = await api.post<{ loaded_count: number; documents: BrochureDocument[] }>(
      '/documents/load-samples'
    );
    return data;
  },

  async reprocess(documentId: number): Promise<BrochureDocument> {
    const { data } = await api.post<BrochureDocument>(`/documents/${documentId}/reprocess`);
    return data;
  },

  async remove(documentId: number): Promise<void> {
    await api.delete(`/documents/${documentId}`);
  },
};
